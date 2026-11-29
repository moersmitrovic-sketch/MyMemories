import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { UserRound } from 'lucide-react';
import { NavBar, NavTextButton } from '@/components/ui/NavBar';
import { ChoiceChips, DateRow, FormSection, PickerRow, TextAreaRow, TextRow } from '@/components/form/FormFields';
import { CountryPickerSheet } from '@/components/form/CountryPickerSheet';
import { OrderedPhotoPicker } from '@/components/form/OrderedPhotoPicker';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { EmptyState } from '@/components/ui/EmptyState';
import { getPerson, listMemberships } from '@/db/repositories/persons';
import { listPhotosOfOwner } from '@/db/repositories/photos';
import { currentAge, MAX_AGE } from '@/domain/person';
import { indexTemplates, listTemplates, templateKey } from '@/db/repositories/templates';
import { CustomFieldsSection } from '@/components/form/CustomFields';
import { initialValues, validateCustomValues } from '@/domain/fields';
import { listProjects } from '@/db/repositories/projects';
import { getProjectColor } from '@/domain/projectAppearance';
import { emptyPersonData, type ConsentStatus, type CustomValues, type ID, type PersonData } from '@/domain/types';
import { getCountry } from '@/lib/countries';
import { toIsoDate } from '@/lib/format';
import { savePerson, validatePersonData, type PhotoDraftItem } from '@/services/persons';
import { ImageImportError } from '@/services/images';
import { useGoBack } from '@/hooks/useGoBack';

type Draft = Omit<PersonData, 'profilePhotoId' | 'legacy'>;

function emptyDraft(): Draft {
  const { profilePhotoId: _p, ...data } = emptyPersonData();
  return data;
}

function parseAge(text: string): number | null {
  const trimmed = text.trim();
  return trimmed ? Number(trimmed) : null;
}

const CONSENT_FOOTER: Record<ConsentStatus, string> = {
  unknown: 'Noch nicht geklärt. Speichere Daten anderer Menschen nur mit deren Einverständnis bzw. in angemessenem Umfang.',
  given: 'Die Person ist damit einverstanden, dass du diese Angaben speicherst.',
  'not-required': 'Nur wenige, allgemein bekannte Angaben – eine ausdrückliche Einwilligung ist aus deiner Sicht nicht nötig.',
};

export function PersonFormPage() {
  const { personId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const projects = useLiveQuery(() => listProjects({ includeArchived: true }), []);
  const templates = useLiveQuery(async () => indexTemplates(await listTemplates()), []);
  const [projectValues, setProjectValues] = useState<Record<ID, CustomValues>>({});

  const [draft, setDraft] = useState<Draft | null>(() => (personId ? null : emptyDraft()));
  const [projectIds, setProjectIds] = useState<ID[]>(() => {
    const preselected = personId ? null : searchParams.get('projekt');
    return preselected ? [preselected] : [];
  });
  const [photos, setPhotos] = useState<PhotoDraftItem[]>([]);
  const [photosChanged, setPhotosChanged] = useState(false);
  const [removedPhotoIds, setRemovedPhotoIds] = useState<ID[]>([]);
  const [ageText, setAgeText] = useState('');
  /** Age as shown when the form was opened – unchanged ages keep their original reference date. */
  const [initialAge, setInitialAge] = useState<number | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [countryOpen, setCountryOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!personId) return;
    let active = true;
    void Promise.all([getPerson(personId), listMemberships({ personId }), listPhotosOfOwner('person', personId)]).then(([person, memberships, stored]) => {
      if (!active) return;
      if (!person) return setNotFound(true);
      const { id: _id, createdAt: _c, updatedAt: _u, profilePhotoId, legacy: _legacy, ...data } = person;
      setDraft(data);
      const age = currentAge(person);
      setInitialAge(age);
      setAgeText(age === null ? '' : String(age));
      // Profile photo first, then the others in the order they were added.
      const ordered = [...stored].sort((a, b) => Number(b.id === profilePhotoId) - Number(a.id === profilePhotoId));
      setPhotos(ordered.map((p) => ({ kind: 'existing', id: p.id })));
      setProjectIds(memberships.map((m) => m.projectId));
      setProjectValues(Object.fromEntries(memberships.map((m) => [m.projectId, m.customValues])));
    });
    return () => {
      active = false;
    };
  }, [personId]);

  const update = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const fieldsOf = (projectId: ID) => templates?.get(templateKey(projectId, 'person'))?.fields ?? [];
  const valuesFor = (projectId: ID): CustomValues => projectValues[projectId] ?? initialValues(fieldsOf(projectId));
  const goBack = useGoBack('/personen');
  const cancel = () => {
    if (personId) void navigate(`/personen/${personId}`, { replace: true });
    else goBack();
  };

  const save = async () => {
    if (!draft) return;
    const age = parseAge(ageText);
    const ageUnchanged = age === initialAge && personId;
    const trimmed: Draft = {
      ...draft,
      name: draft.name.trim().replace(/\s+/g, ' '),
      nickname: draft.nickname.trim(),
      phone: draft.phone.trim(),
      metPlace: draft.metPlace.trim(),
      age: ageUnchanged ? draft.age : age,
      ageRecordedOn: ageUnchanged ? draft.ageRecordedOn : age === null ? null : today,
    };
    const validation = validatePersonData(trimmed);
    for (const projectId of projectIds) {
      for (const [fieldId, message] of Object.entries(validateCustomValues(fieldsOf(projectId), valuesFor(projectId)))) {
        validation[`${projectId}:${fieldId}`] = message;
      }
    }
    setErrors(validation);
    if (Object.keys(validation).length) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setSaving(true);
    try {
      const values = Object.fromEntries(projectIds.map((projectId) => [projectId, valuesFor(projectId)]));
      const id = await savePerson(personId ?? null, {
        data: trimmed,
        projectIds,
        projectValues: values,
        photos: photosChanged || !personId ? photos : undefined,
        removedPhotoIds,
      });
      void navigate(`/personen/${id}`, { replace: true });
    } catch (err) {
      setErrors({ form: err instanceof ImageImportError ? err.message : 'Speichern fehlgeschlagen. Bitte erneut versuchen.' });
      setSaving(false);
    }
  };

  const today = toIsoDate(new Date());

  if (notFound) return <EmptyState className="pt-24" icon={UserRound} title="Person nicht gefunden" />;

  const country = getCountry(draft?.countryCode);
  const archivedIds = new Set(projects?.filter((p) => p.archived).map((p) => p.id));
  const projectOptions = (projects ?? [])
    .filter((p) => !p.archived || projectIds.includes(p.id))
    .map((p) => ({ value: p.id, label: archivedIds.has(p.id) ? `${p.name} (archiviert)` : p.name, color: getProjectColor(p.color).value }));

  return (
    <>
      <NavBar
        title={personId ? 'Bearbeiten' : 'Neue Person'}
        left={
          <NavTextButton onClick={cancel}>Abbrechen</NavTextButton>
        }
        right={
          <NavTextButton bold onClick={save} disabled={!draft || saving}>
            {saving ? 'Sichern …' : 'Sichern'}
          </NavTextButton>
        }
      />
      {draft && (
        <div className="animate-fade-in pt-2">
          {errors.form && <p role="alert" className="mb-4 rounded-2xl bg-danger/12 px-4 py-3 text-[15px] text-danger">{errors.form}</p>}

          <FormSection
            title="Fotos"
            footer="Das erste Foto ist das Profilbild. Tippe auf ein anderes Foto, um es zum Profilbild zu machen. Standort- und Kameradaten werden entfernt."
          >
            <OrderedPhotoPicker
              items={photos}
              coverLabel="Profilbild"
              onChange={(next) => {
                setPhotos(next);
                setPhotosChanged(true);
              }}
              onRemoveExisting={(id) => setRemovedPhotoIds((ids) => [...ids, id])}
            />
          </FormSection>

          <FormSection
            title="Person"
            footer={errors.name || errors.age ? <span className="text-danger">{errors.name ?? errors.age}</span> : 'Nur Name oder Spitzname ist erforderlich, alle anderen Angaben sind optional.'}
          >
            <TextRow label="Name" value={draft.name} onChange={(name) => update({ name })} autoComplete="off" autoCapitalize="words" maxLength={120} placeholder="z. B. Lena Beispiel" />
            <TextRow label="Spitzname" value={draft.nickname} onChange={(nickname) => update({ nickname })} autoComplete="off" maxLength={60} />
            <TextRow
              label="Alter"
              value={ageText}
              onChange={(value) => setAgeText(value.replace(/\D/g, '').slice(0, 3))}
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              placeholder="Jahre"
              max={MAX_AGE}
              error={errors.age}
            />
          </FormSection>

          <FormSection title="Herkunft & Kontakt">
            <PickerRow
              label="Land"
              placeholder="Land wählen"
              value={country ? `${country.flag}  ${country.name}` : null}
              onClick={() => setCountryOpen(true)}
              error={errors.countryCode}
            />
            <TextRow label="Telefon" type="tel" inputMode="tel" value={draft.phone} onChange={(phone) => update({ phone })} autoComplete="off" maxLength={40} />
          </FormSection>

          <FormSection title="Kennengelernt">
            <DateRow label="Datum" value={draft.metDate} onChange={(metDate) => update({ metDate })} max={today} />
            <TextRow label="Ort" value={draft.metPlace} onChange={(metPlace) => update({ metPlace })} autoComplete="off" maxLength={120} />
          </FormSection>

          <FormSection title="Projekte" footer="Eine Person kann mehreren Projekten angehören – ihre Stammdaten werden nur einmal gespeichert.">
            {projectOptions.length ? (
              <ChoiceChips ariaLabel="Projekte" options={projectOptions} selected={projectIds} onChange={setProjectIds} />
            ) : (
              <p className="px-4 py-3 text-[15px] text-muted">Noch keine Projekte vorhanden.</p>
            )}
          </FormSection>

          {(projects ?? [])
            .filter((p) => projectIds.includes(p.id))
            .map((project) => (
              <CustomFieldsSection
                key={project.id}
                title={`${project.name} · Zusatzfelder`}
                fields={fieldsOf(project.id)}
                values={valuesFor(project.id)}
                onChange={(values) => setProjectValues((current) => ({ ...current, [project.id]: values }))}
                errors={Object.fromEntries(
                  Object.entries(errors)
                    .filter(([key]) => key.startsWith(`${project.id}:`))
                    .map(([key, message]) => [key.slice(project.id.length + 1), message]),
                )}
                footer="Diese Angaben gelten nur innerhalb dieses Projekts."
              />
            ))}

          <FormSection title="Notizen">
            <TextAreaRow label="Allgemeine Notizen" value={draft.notes} onChange={(notes) => update({ notes })} rows={5} maxLength={10_000} />
          </FormSection>

          <FormSection title="Einwilligung" footer={CONSENT_FOOTER[draft.consent]}>
            <div className="p-4">
              <SegmentedControl<ConsentStatus>
                ariaLabel="Einwilligung"
                value={draft.consent}
                onChange={(consent) => update({ consent })}
                options={[
                  { value: 'unknown', label: 'Offen' },
                  { value: 'given', label: 'Erteilt' },
                  { value: 'not-required', label: 'Nicht nötig' },
                ]}
              />
            </div>
          </FormSection>

          <CountryPickerSheet open={countryOpen} value={draft.countryCode} onClose={() => setCountryOpen(false)} onSelect={(countryCode) => update({ countryCode })} />
        </div>
      )}
    </>
  );
}
