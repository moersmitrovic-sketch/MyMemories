import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { ArchiveRestore, Plus, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { NavBar, NavTextButton } from '@/components/ui/NavBar';
import { FormSection, TextAreaRow, TextRow } from '@/components/form/FormFields';
import { CustomFieldInput } from '@/components/form/CustomFields';
import { Switch } from '@/components/ui/Switch';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ListGroup, ListRow } from '@/components/ui/ListGroup';
import { getTemplate, saveTemplateFields } from '@/db/repositories/templates';
import { createField, FIELD_TYPE_META, isEmptyValue, validateFieldValue } from '@/domain/fields';
import { FIELD_TYPES, type FieldDefinition, type FieldType, type Template } from '@/domain/types';
import { createId } from '@/lib/id';
import { FieldTypeIcon } from './FieldTypeIcon';
import { KIND_LABEL, KIND_SLUG, kindFromSlug } from './templateRoutes';

/** Validates a field definition. Returns German errors keyed by "label", "options" or "default". */
export function validateFieldDefinition(field: FieldDefinition, siblings: FieldDefinition[]): Record<string, string> {
  const errors: Record<string, string> = {};
  const label = field.label.trim();
  if (!label) errors.label = 'Bitte einen Namen eingeben.';
  else if (siblings.some((f) => f.id !== field.id && !f.archived && f.label.trim().toLowerCase() === label.toLowerCase())) {
    errors.label = 'Ein Feld mit diesem Namen gibt es bereits.';
  }
  if (FIELD_TYPE_META[field.type].hasOptions) {
    const active = field.options.filter((o) => !o.archived);
    const labels = active.map((o) => o.label.trim().toLowerCase());
    if (active.length === 0) errors.options = 'Bitte mindestens eine Option anlegen.';
    else if (labels.some((l) => !l)) errors.options = 'Optionen dürfen nicht leer sein.';
    else if (new Set(labels).size !== labels.length) errors.options = 'Optionen müssen eindeutig sein.';
  }
  if (!isEmptyValue(field.defaultValue)) {
    const error = validateFieldValue({ ...field, required: false }, field.defaultValue);
    if (error) errors.default = error;
  }
  return errors;
}

export function FieldEditorPage() {
  const { projectId = '', kind: kindSlug, fieldId = 'neu' } = useParams();
  const [searchParams] = useSearchParams();
  const kind = kindFromSlug(kindSlug);
  const template = useLiveQuery(() => getTemplate(projectId, kind), [projectId, kind]);
  if (template === undefined) return <NavBar backLabel="Vorlagen" />;
  if (!template) return <EmptyState className="pt-24" icon={SlidersHorizontal} title="Vorlage nicht gefunden" />;
  const isNew = fieldId === 'neu';
  const typeParam = searchParams.get('typ') as FieldType | null;
  const existing = template.fields.find((f) => f.id === fieldId);
  if (!isNew && !existing) return <EmptyState className="pt-24" icon={SlidersHorizontal} title="Feld nicht gefunden" />;
  const initial = existing ?? createField(typeParam && FIELD_TYPES.includes(typeParam) ? typeParam : 'shortText', template.fields.length);
  return <FieldEditor key={initial.id} template={template} initial={initial} isNew={isNew} />;
}

function FieldEditor({ template, initial, isNew }: { template: Template; initial: FieldDefinition; isNew: boolean }) {
  const navigate = useNavigate();
  const [field, setField] = useState<FieldDefinition>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [saving, setSaving] = useState(false);
  const back = `/projekte/${template.projectId}/vorlagen?art=${KIND_SLUG[template.kind]}`;
  const update = (patch: Partial<FieldDefinition>) => setField((f) => ({ ...f, ...patch }));
  const meta = FIELD_TYPE_META[field.type];

  const persist = async (next: FieldDefinition) => {
    const others = template.fields.filter((f) => f.id !== next.id);
    const active = others.filter((f) => !f.archived);
    const archived = others.filter((f) => f.archived);
    const position = isNew ? active.length : template.fields.filter((f) => !f.archived).findIndex((f) => f.id === next.id);
    const ordered = [...active];
    if (!next.archived) ordered.splice(position < 0 ? ordered.length : position, 0, next);
    await saveTemplateFields(template.id, [...ordered, ...archived, ...(next.archived ? [next] : [])]);
  };

  const save = async () => {
    const cleaned: FieldDefinition = {
      ...field,
      label: field.label.trim(),
      description: field.description.trim(),
      options: field.options.map((o) => ({ ...o, label: o.label.trim() })),
    };
    const validation = validateFieldDefinition(cleaned, template.fields);
    setErrors(validation);
    if (Object.keys(validation).length) return;
    setSaving(true);
    await persist(cleaned);
    void navigate(back, { replace: true });
  };

  const setOption = (id: string, patch: Partial<FieldDefinition['options'][number]>) =>
    update({ options: field.options.map((o) => (o.id === id ? { ...o, ...patch } : o)) });

  // Options that were never saved can be removed completely; saved ones are archived to keep values readable.
  const savedOptionIds = new Set(initial.options.map((o) => o.id));

  return (
    <>
      <NavBar
        title={isNew ? 'Neues Feld' : 'Feld bearbeiten'}
        left={<NavTextButton onClick={() => navigate(back, { replace: true })}>Abbrechen</NavTextButton>}
        right={<NavTextButton bold onClick={save} disabled={saving}>Sichern</NavTextButton>}
      />
      <div className="animate-fade-in pt-2">
        <div className="mb-5 flex items-center gap-3 px-1">
          <FieldTypeIcon type={field.type} className="h-10 w-10" />
          <div>
            <p className="text-[17px] font-semibold">{meta.label}</p>
            <p className="text-[13px] text-muted">
              {KIND_LABEL[template.kind]}-Vorlage · Der Typ ist fest, damit gespeicherte Werte gültig bleiben.
            </p>
          </div>
        </div>

        <FormSection>
          <TextRow label="Name" value={field.label} onChange={(label) => update({ label })} placeholder="z. B. Lieblingsessen" maxLength={60} autoFocus={isNew} error={errors.label} />
          <TextAreaRow label="Beschreibung (optional)" value={field.description} onChange={(description) => update({ description })} placeholder="Hinweis, der im Formular angezeigt wird" rows={2} maxLength={200} />
        </FormSection>

        <ListGroup footer="Pflichtfelder müssen beim Speichern ausgefüllt sein. Bereits gespeicherte Einträge bleiben unverändert.">
          <ListRow label="Pflichtfeld" trailing={<Switch label="Pflichtfeld" checked={field.required} onChange={(required) => update({ required })} />} />
        </ListGroup>

        {meta.hasOptions && (
          <FormSection title="Optionen" footer={errors.options ? <span className="text-danger">{errors.options}</span> : 'Entfernte Optionen werden archiviert; bereits gewählte Werte bleiben lesbar.'}>
            {field.options.map((option, index) =>
              option.archived ? (
                <div key={option.id} className="flex min-h-[52px] items-center gap-2 border-b border-separator px-4">
                  <span className="flex-1 text-[17px] text-muted line-through">{option.label}</span>
                  <Button size="sm" variant="ghost" onClick={() => setOption(option.id, { archived: false })}>
                    <ArchiveRestore className="h-4 w-4" /> Zurück
                  </Button>
                </div>
              ) : (
                <div key={option.id} className="flex items-center gap-2 border-b border-separator pr-3">
                  <input
                    value={option.label}
                    onChange={(e) => setOption(option.id, { label: e.target.value })}
                    placeholder={`Option ${index + 1}`}
                    aria-label={`Option ${index + 1}`}
                    maxLength={60}
                    className="h-[52px] min-w-0 flex-1 bg-transparent px-4 text-[17px] outline-none placeholder:text-subtle"
                  />
                  <button
                    type="button"
                    aria-label={`Option ${option.label || index + 1} entfernen`}
                    onClick={() =>
                      savedOptionIds.has(option.id)
                        ? setOption(option.id, { archived: true })
                        : update({ options: field.options.filter((o) => o.id !== option.id) })
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-fill text-muted active:bg-fill-strong"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ),
            )}
            <button
              type="button"
              onClick={() => update({ options: [...field.options, { id: createId(), label: '' }] })}
              className="flex h-[52px] w-full items-center gap-2 px-4 text-[17px] text-accent active:bg-fill"
            >
              <Plus className="h-5 w-5" /> Option hinzufügen
            </button>
          </FormSection>
        )}

        <FormSection
          title="Standardwert"
          footer={errors.default ? <span className="text-danger">{errors.default}</span> : 'Wird bei neuen Einträgen automatisch vorausgefüllt.'}
        >
          <CustomFieldInput
            key={field.options.map((o) => o.id + o.label).join()}
            field={{ ...field, label: 'Standardwert', required: false }}
            value={field.defaultValue}
            onChange={(defaultValue) => update({ defaultValue })}
          />
          {!isEmptyValue(field.defaultValue) && (
            <button type="button" onClick={() => update({ defaultValue: field.type === 'multiSelect' ? [] : null })} className="h-11 w-full px-4 text-left text-[15px] text-accent active:bg-fill">
              Standardwert entfernen
            </button>
          )}
        </FormSection>

        {!isNew && (
          <ListGroup footer="Archivierte Felder verschwinden aus den Formularen. Alle gespeicherten Werte bleiben erhalten und das Feld kann wiederhergestellt werden.">
            <ListRow icon={Trash2} iconClassName="bg-danger" label="Feld archivieren" destructive onClick={() => setConfirmArchive(true)} />
          </ListGroup>
        )}
      </div>

      <ConfirmSheet
        open={confirmArchive}
        onClose={() => setConfirmArchive(false)}
        onConfirm={async () => {
          await persist({ ...initial, archived: true });
          void navigate(back, { replace: true });
        }}
        title={`„${initial.label}“ archivieren?`}
        description="Das Feld wird in Formularen ausgeblendet. Gespeicherte Werte werden nicht gelöscht."
        confirmLabel="Archivieren"
        destructive
      />
    </>
  );
}
