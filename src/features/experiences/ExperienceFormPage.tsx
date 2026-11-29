import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { CalendarHeart, X } from 'lucide-react';
import { NavBar, NavTextButton } from '@/components/ui/NavBar';
import { DateRow, FormSection, PickerRow, TextAreaRow, TextRow } from '@/components/form/FormFields';
import { CountryPickerSheet } from '@/components/form/CountryPickerSheet';
import { PersonPickerSheet } from '@/components/form/PersonPickerSheet';
import { OptionPickerSheet } from '@/components/form/OptionPickerSheet';
import { PhotoDraftGrid } from '@/components/form/PhotoDraftGrid';
import { StarRating } from '@/components/ui/StarRating';
import { Avatar } from '@/components/ui/Avatar';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProjectIcon } from '@/features/projects/components/ProjectIcon';
import { getProjectColor } from '@/domain/projectAppearance';
import { personDisplayName, type CustomValues, type ExperienceData, type ID } from '@/domain/types';
import { getCountry } from '@/lib/countries';
import { toIsoDate } from '@/lib/format';
import { useGoBack } from '@/hooks/useGoBack';
import { loadExperienceIndex, saveExperience, validateExperience } from '@/services/experiences';
import { getExperience } from '@/db/repositories/experiences';
import { ImageImportError } from '@/services/images';
import { CustomFieldsSection } from '@/components/form/CustomFields';
import { templateKey } from '@/db/repositories/templates';
import { initialValues, validateCustomValues } from '@/domain/fields';

type Draft = Omit<ExperienceData, 'photoIds' | 'customValues'>;

function emptyDraft(): Draft {
  return { title: '', date: toIsoDate(new Date()), time: null, location: '', countryCode: null, description: '', rating: null };
}

export function ExperienceFormPage() {
  const { experienceId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const goBack = useGoBack('/erlebnisse');
  const index = useLiveQuery(loadExperienceIndex, []);

  const [draft, setDraft] = useState<Draft | null>(() => (experienceId ? null : emptyDraft()));
  const [personIds, setPersonIds] = useState<ID[]>(() => {
    const preset = experienceId ? null : searchParams.get('person');
    return preset ? [preset] : [];
  });
  const [projectId, setProjectId] = useState<ID | null>(() => (experienceId ? null : searchParams.get('projekt')));
  const [existingPhotoIds, setExistingPhotoIds] = useState<ID[]>([]);
  const [removedPhotoIds, setRemovedPhotoIds] = useState<ID[]>([]);
  const [newPhotos, setNewPhotos] = useState<File[]>([]);
  const [customValues, setCustomValues] = useState<CustomValues | null>(null);
  const [picker, setPicker] = useState<'persons' | 'project' | 'country' | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!experienceId) return;
    let active = true;
    void getExperience(experienceId).then((experience) => {
      if (!active) return;
      if (!experience) return setNotFound(true);
      const { title, date, time, location, countryCode, description, rating } = experience;
      setDraft({ title, date, time, location, countryCode, description, rating });
      setPersonIds(experience.personIds);
      setProjectId(experience.projectId);
      setExistingPhotoIds(experience.photoIds);
      setCustomValues(experience.customValues);
    });
    return () => {
      active = false;
    };
  }, [experienceId]);

  const update = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const cancel = () => (experienceId ? navigate(`/erlebnisse/${experienceId}`, { replace: true }) : goBack());

  const selectedPersons = useMemo(
    () => personIds.map((id) => index?.personsById.get(id)).filter((p) => p !== undefined),
    [personIds, index],
  );

  const fields = projectId ? (index?.templates.get(templateKey(projectId, 'experience'))?.fields ?? []) : [];
  // New experiences start with the template defaults; existing values are kept (also of other projects).
  const values = customValues ?? initialValues(fields);

  const save = async () => {
    if (!draft) return;
    const data: Draft = { ...draft, title: draft.title.trim(), location: draft.location.trim(), description: draft.description.trim() };
    const validation = { ...validateExperience(data), ...validateCustomValues(fields, values) };
    setErrors(validation);
    if (Object.keys(validation).length) return window.scrollTo({ top: 0, behavior: 'smooth' });
    setSaving(true);
    try {
      const id = await saveExperience(experienceId ?? null, { data, projectId, personIds, newPhotos, removedPhotoIds, customValues: values });
      void navigate(`/erlebnisse/${id}`, { replace: true });
    } catch (err) {
      setErrors({ form: err instanceof ImageImportError ? err.message : 'Speichern fehlgeschlagen. Bitte erneut versuchen.' });
      setSaving(false);
    }
  };

  if (notFound) return <EmptyState className="pt-24" icon={CalendarHeart} title="Erlebnis nicht gefunden" />;

  const project = projectId ? index?.projectsById.get(projectId) : undefined;
  const country = getCountry(draft?.countryCode);
  const projectOptions = [
    { value: null as ID | null, label: 'Kein Projekt' },
    ...(index?.projects ?? [])
      .filter((p) => !p.archived || p.id === projectId)
      .map((p) => ({
        value: p.id as ID | null,
        label: p.archived ? `${p.name} (archiviert)` : p.name,
        leading: (
          <span className="flex h-8 w-8 items-center justify-center rounded-[9px] text-white" style={{ background: getProjectColor(p.color).value }}>
            <ProjectIcon icon={p.icon} className="h-4 w-4" />
          </span>
        ),
      })),
  ];

  return (
    <>
      <NavBar
        title={experienceId ? 'Bearbeiten' : 'Neues Erlebnis'}
        left={<NavTextButton onClick={cancel}>Abbrechen</NavTextButton>}
        right={
          <NavTextButton bold onClick={save} disabled={!draft || saving}>
            {saving ? 'Sichern …' : 'Sichern'}
          </NavTextButton>
        }
      />
      {draft && (
        <div className="animate-fade-in pt-2">
          {errors.form && <p role="alert" className="mb-4 rounded-2xl bg-danger/12 px-4 py-3 text-[15px] text-danger">{errors.form}</p>}

          <FormSection>
            <TextRow label="Titel" value={draft.title} onChange={(title) => update({ title })} placeholder="Was habt ihr erlebt?" maxLength={120} autoFocus={!experienceId} error={errors.title} />
            <DateRow label="Datum" value={draft.date} onChange={(date) => update({ date: date ?? '' })} clearable={false} error={errors.date} />
            <DateRow label="Uhrzeit (optional)" type="time" value={draft.time} onChange={(time) => update({ time })} error={errors.time} />
          </FormSection>

          <FormSection title="Ort">
            <TextRow label="Ort" value={draft.location} onChange={(location) => update({ location })} placeholder="z. B. Café am Markt" maxLength={120} autoComplete="off" />
            <PickerRow label="Land" placeholder="Land wählen" value={country ? `${country.flag}  ${country.name}` : null} onClick={() => setPicker('country')} />
          </FormSection>

          <FormSection title="Personen" footer="Ein Erlebnis kann mehreren Personen zugeordnet werden.">
            {selectedPersons.length > 0 && (
              <div className="flex flex-wrap gap-2 px-4 pt-4">
                {selectedPersons.map((p) => (
                  <span key={p.id} className="flex h-9 items-center gap-2 rounded-full bg-fill pl-1 pr-1.5 text-[15px] font-medium">
                    <Avatar photoId={p.profilePhotoId} firstName={p.firstName || p.nickname} lastName={p.lastName} className="h-7 w-7 text-[28px]" />
                    {personDisplayName(p)}
                    <button type="button" aria-label={`${personDisplayName(p)} entfernen`} onClick={() => setPersonIds(personIds.filter((id) => id !== p.id))} className="flex h-6 w-6 items-center justify-center rounded-full text-muted active:bg-fill-strong">
                      <X className="h-3.5 w-3.5" strokeWidth={2.5} />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <PickerRow label="Beteiligte" placeholder={index?.persons.length ? 'Personen wählen' : 'Noch keine Personen vorhanden'} value={selectedPersons.length ? `${selectedPersons.length} ausgewählt` : null} onClick={() => setPicker('persons')} />
          </FormSection>

          <FormSection title="Projekt">
            <PickerRow label="Projekt" placeholder="Kein Projekt" value={project?.name ?? null} onClick={() => setPicker('project')} />
          </FormSection>

          {project && (
            <CustomFieldsSection title={`${project.name} · Zusatzfelder`} fields={fields} values={values} onChange={setCustomValues} errors={errors} />
          )}

          <FormSection title="Beschreibung">
            <TextAreaRow label="Was ist passiert?" value={draft.description} onChange={(description) => update({ description })} rows={5} maxLength={10_000} />
          </FormSection>

          <FormSection title="Bewertung" footer="Optional. Tippe erneut auf den gewählten Stern, um die Bewertung zu entfernen.">
            <StarRating value={draft.rating} onChange={(rating) => update({ rating })} size="lg" className="justify-center py-2" />
          </FormSection>

          <FormSection title="Fotos" footer="Das erste Foto wird als Titelbild verwendet. Fotos werden ohne Standort- und Kameradaten gespeichert.">
            <PhotoDraftGrid
              existingIds={existingPhotoIds.filter((id) => !removedPhotoIds.includes(id))}
              pending={newPhotos}
              onRemoveExisting={(id) => setRemovedPhotoIds([...removedPhotoIds, id])}
              onPendingChange={setNewPhotos}
            />
          </FormSection>

          <CountryPickerSheet open={picker === 'country'} value={draft.countryCode} onClose={() => setPicker(null)} onSelect={(countryCode) => update({ countryCode })} />
          <PersonPickerSheet open={picker === 'persons'} persons={index?.persons ?? []} selected={personIds} onChange={setPersonIds} onClose={() => setPicker(null)} />
          <OptionPickerSheet open={picker === 'project'} title="Projekt wählen" options={projectOptions} value={projectId} onSelect={setProjectId} onClose={() => setPicker(null)} />
        </div>
      )}
    </>
  );
}
