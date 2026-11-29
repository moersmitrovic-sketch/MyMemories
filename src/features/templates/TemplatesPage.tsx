import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { ArchiveRestore, ArrowDown, ArrowUp, ChevronRight, Plus, SlidersHorizontal } from 'lucide-react';
import { NavBar } from '@/components/ui/NavBar';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { OptionPickerSheet } from '@/components/form/OptionPickerSheet';
import { getProject } from '@/db/repositories/projects';
import { getTemplate, saveTemplateFields } from '@/db/repositories/templates';
import { FIELD_TYPE_META } from '@/domain/fields';
import { FIELD_TYPES, type FieldDefinition, type FieldType, type TemplateKind } from '@/domain/types';
import { FieldTypeIcon } from './FieldTypeIcon';
import { KIND_LABEL, KIND_SLUG, kindFromSlug } from './templateRoutes';

export function TemplatesPage() {
  const { projectId = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const kind = kindFromSlug(searchParams.get('art'));
  const project = useLiveQuery(() => getProject(projectId), [projectId]);
  const template = useLiveQuery(() => getTemplate(projectId, kind), [projectId, kind]);
  const [typePicker, setTypePicker] = useState(false);

  const fields = template?.fields ?? [];
  const active = fields.filter((f) => !f.archived);
  const archived = fields.filter((f) => f.archived);

  const persist = async (next: FieldDefinition[]) => {
    if (template) await saveTemplateFields(template.id, next);
  };

  const move = (index: number, delta: number) => {
    const ordered = [...active];
    const target = index + delta;
    if (target < 0 || target >= ordered.length) return;
    [ordered[index], ordered[target]] = [ordered[target]!, ordered[index]!];
    void persist([...ordered, ...archived]);
  };

  const restore = (field: FieldDefinition) => void persist([...active, { ...field, archived: false }, ...archived.filter((f) => f.id !== field.id)]);
  const base = `/projekte/${projectId}/vorlagen/${KIND_SLUG[kind]}`;

  return (
    <>
      <NavBar backLabel={project?.name ?? 'Projekt'} backTo={`/projekte/${projectId}`} title="Vorlagen" />
      <div className="pt-2">
        <SegmentedControl<TemplateKind>
          ariaLabel="Vorlage"
          value={kind}
          onChange={(k) => setSearchParams({ art: KIND_SLUG[k] }, { replace: true })}
          options={[
            { value: 'person', label: KIND_LABEL.person },
            { value: 'experience', label: KIND_LABEL.experience },
          ]}
          className="mb-3"
        />
        <p className="mb-5 px-1 text-[13px] leading-snug text-muted">
          {kind === 'person'
            ? 'Zusatzfelder für Personen in diesem Projekt. Die Werte gelten nur innerhalb dieses Projekts.'
            : 'Zusatzfelder für Erlebnisse, die diesem Projekt zugeordnet sind.'}{' '}
          Entfernte Felder werden archiviert – gespeicherte Werte bleiben erhalten.
        </p>

        {template && active.length === 0 ? (
          <Card>
            <EmptyState icon={SlidersHorizontal} title="Noch keine Zusatzfelder" description="Füge Felder wie „Lieblingsessen“, „Niveau“ oder „Distanz“ hinzu." />
          </Card>
        ) : (
          <Card className="overflow-hidden">
            {active.map((field, index) => (
              <div key={field.id} className="group flex items-center gap-1 pl-4">
                <div className="flex min-w-0 flex-1 items-center gap-1 border-b border-separator group-last:border-b-0">
                <Link to={`${base}/${field.id}`} className="flex min-w-0 flex-1 items-center gap-3 py-2.5 active:opacity-60">
                  <FieldTypeIcon type={field.type} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[17px]">{field.label || 'Ohne Namen'}</span>
                    <span className="block text-[13px] text-muted">
                      {FIELD_TYPE_META[field.type].label}
                      {field.required && ' · Pflichtfeld'}
                      {FIELD_TYPE_META[field.type].hasOptions && ` · ${field.options.filter((o) => !o.archived).length} Optionen`}
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-subtle" strokeWidth={2.5} />
                </Link>
                <Button size="icon" variant="ghost" aria-label={`${field.label} nach oben`} disabled={index === 0} onClick={() => move(index, -1)}>
                  <ArrowUp className="h-5 w-5" />
                </Button>
                <Button size="icon" variant="ghost" className="mr-2" aria-label={`${field.label} nach unten`} disabled={index === active.length - 1} onClick={() => move(index, 1)}>
                  <ArrowDown className="h-5 w-5" />
                </Button>
                </div>
              </div>
            ))}
          </Card>
        )}

        <Button size="lg" variant="tinted" className="mt-4" onClick={() => setTypePicker(true)} disabled={!template}>
          <Plus className="h-5 w-5" /> Feld hinzufügen
        </Button>

        {archived.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-1.5 px-4 text-[13px] font-medium uppercase tracking-wide text-muted">Archivierte Felder</h2>
            <Card className="overflow-hidden">
              {archived.map((field) => (
                <div key={field.id} className="group flex items-center gap-3 pl-4">
                  <FieldTypeIcon type={field.type} className="opacity-60" />
                  <span className="flex min-h-[52px] flex-1 items-center gap-2 border-b border-separator pr-2 group-last:border-b-0">
                    <span className="flex-1 truncate text-[17px] text-muted">{field.label || 'Ohne Namen'}</span>
                    <Button size="sm" variant="ghost" onClick={() => restore(field)}>
                      <ArchiveRestore className="h-4 w-4" /> Wiederherstellen
                    </Button>
                  </span>
                </div>
              ))}
            </Card>
            <p className="mt-1.5 px-4 text-[13px] text-muted">Werte archivierter Felder bleiben gespeichert und werden weiterhin angezeigt.</p>
          </section>
        )}
      </div>

      <OptionPickerSheet<FieldType | null>
        open={typePicker}
        title="Feldtyp wählen"
        value={null}
        options={FIELD_TYPES.map((type) => ({
          value: type,
          label: `${FIELD_TYPE_META[type].label} – ${FIELD_TYPE_META[type].description}`,
          leading: <FieldTypeIcon type={type} />,
        }))}
        onSelect={(type) => type && navigate(`${base}/neu?typ=${type}`)}
        onClose={() => setTypePicker(false)}
      />
    </>
  );
}
