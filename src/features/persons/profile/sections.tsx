import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { CalendarHeart, CalendarPlus, ChevronRight, Images, Layers, NotebookPen, Star, Trash2, UserRound } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { FactList } from '@/components/ui/FactList';
import { CustomFieldValues } from '@/components/form/CustomFields';
import { isEmptyValue } from '@/domain/fields';
import { Avatar } from '@/components/ui/Avatar';
import { PhotoGrid } from '@/components/ui/PhotoGrid';
import { PhotoImage } from '@/components/ui/PhotoImage';
import { PhotoLightbox } from '@/components/ui/PhotoLightbox';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { Sheet } from '@/components/ui/Sheet';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { ExperienceList } from '@/features/experiences/components/ExperienceList';
import { ProjectIcon } from '@/features/projects/components/ProjectIcon';
import { getProjectColor } from '@/domain/projectAppearance';
import { personDisplayName, type ConsentStatus, type ID } from '@/domain/types';
import { getCountry } from '@/lib/countries';
import { formatDate, formatNumber, plural } from '@/lib/format';
import { updateMembership, updatePerson } from '@/db/repositories/persons';
import { importPhotos, removePhoto } from '@/services/photos';
import { ImageImportError } from '@/services/images';
import type { PersonProfile } from '@/services/persons';

const CONSENT_LABEL: Record<ConsentStatus, string> = { unknown: 'Offen', given: 'Erteilt', 'not-required': 'Nicht nötig' };

function knownForLabel(days: number): string {
  if (days < 31) return plural(days, 'Tag', 'Tagen');
  if (days < 365) return plural(Math.floor(days / 30.4), 'Monat', 'Monaten');
  return plural(Math.floor(days / 365.25), 'Jahr', 'Jahren');
}

// ---------------------------------------------------------------------------

export function OverviewSection({ profile, onShowTab }: { profile: PersonProfile; onShowTab: (tab: 'erlebnisse' | 'fotos') => void }) {
  const { person, stats } = profile;
  const facts: [string, string][] = [];
  if (stats.knownSince) facts.push(['Bekannt seit', `${formatDate(stats.knownSince)} · ${knownForLabel(stats.knownForDays ?? 0)}`]);
  if (stats.age !== null) facts.push(['Alter', `${stats.age} Jahre`]);
  if (person.metPlace) facts.push(['Kennengelernt in', person.metPlace]);

  return (
    <div className="space-y-7">
      <div className="grid grid-cols-3 gap-3">
        {[
          ['Erlebnisse', stats.experienceCount],
          ['Fotos', stats.photoCount],
          ['Projekte', stats.projectCount],
        ].map(([label, value]) => (
          <Card key={label} className="p-3 text-center">
            <p className="text-[24px] font-bold leading-none tabular">{formatNumber(value as number)}</p>
            <p className="mt-1 text-[13px] text-muted">{label}</p>
          </Card>
        ))}
      </div>

      {facts.length > 0 && <FactList items={facts} />}

      {profile.memberships.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {profile.memberships.map((m) => {
            const project = profile.projectsById.get(m.projectId);
            if (!project) return null;
            return (
              <Link key={m.id} to={`/projekte/${project.id}`} className="flex h-8 items-center gap-1.5 rounded-full bg-fill px-3 text-[14px] font-medium active:bg-fill-strong">
                <ProjectIcon icon={project.icon} className="h-4 w-4" style={{ color: getProjectColor(project.color).value }} />
                {project.name}
              </Link>
            );
          })}
        </div>
      )}

      {profile.experiences.length > 0 && (
        <section>
          <SectionHeader title="Gemeinsame Erlebnisse" action={<Button variant="ghost" size="sm" onClick={() => onShowTab('erlebnisse')}>Alle</Button>} />
          <ExperienceList experiences={profile.experiences.slice(0, 3)} personsById={profile.personsById} projectsById={profile.projectsById} hidePersonId={person.id} />
        </section>
      )}

      {profile.photos.length > 0 && (
        <section>
          <SectionHeader title="Fotos" action={<Button variant="ghost" size="sm" onClick={() => onShowTab('fotos')}>Alle</Button>} />
          <div className="grid grid-cols-4 gap-1 overflow-hidden rounded-2xl">
            {profile.photos.slice(0, 4).map((p) => (
              <button key={p.id} type="button" onClick={() => onShowTab('fotos')} className="aspect-square bg-fill">
                <PhotoThumb id={p.id} />
              </button>
            ))}
          </div>
        </section>
      )}

      {person.notes && (
        <Card className="p-4">
          <p className="mb-1 text-[13px] font-medium uppercase tracking-wide text-muted">Notizen</p>
          <p className="line-clamp-4 whitespace-pre-line text-[15px] leading-snug">{person.notes}</p>
        </Card>
      )}
    </div>
  );
}

function PhotoThumb({ id }: { id: ID }) {
  return <PhotoImage photoId={id} className="h-full w-full" />;
}

// ---------------------------------------------------------------------------

export function MasterDataSection({ profile }: { profile: PersonProfile }) {
  const { person } = profile;
  const country = getCountry(person.countryCode);
  const rows: [string, string | null][] = [
    ['Name', person.name],
    ['Spitzname', person.nickname],
    ['Alter', profile.stats.age !== null ? `${profile.stats.age} Jahre` : null],
    ['Land', country ? `${country.flag} ${country.name}` : null],
    ['Telefon', person.phone],
    ['Kennengelernt am', person.metDate ? formatDate(person.metDate) : null],
    ['Kennengelernt in', person.metPlace],
    ['Einwilligung', CONSENT_LABEL[person.consent]],
  ];
  const legacyRows: [string, string][] = [
    ['Wohnort', person.legacy?.city ?? ''],
    ['E-Mail', person.legacy?.email ?? ''],
    ['Geburtstag', person.legacy?.birthday ? formatDate(person.legacy.birthday) : ''],
  ].filter((row): row is [string, string] => Boolean(row[1]));
  const projectFields = profile.memberships
    .map((m) => ({ membership: m, project: profile.projectsById.get(m.projectId), template: profile.personTemplates.get(m.projectId) }))
    .filter((x) => x.project && x.template && x.template.fields.length > 0);
  return (
    <div className="space-y-4">
      <FactList items={rows} />
      {legacyRows.length > 0 && (
        <section>
          <h3 className="mb-1.5 mt-6 px-4 text-[13px] font-medium uppercase tracking-wide text-muted">Frühere Angaben</h3>
          <FactList items={legacyRows} />
          <p className="mt-1.5 px-4 text-[13px] text-muted">Diese Felder werden nicht mehr erfasst. Die Werte bleiben erhalten und sind im Export enthalten.</p>
        </section>
      )}
      {projectFields.map(({ membership, project, template }) => (
        <section key={membership.id}>
          <h3 className="mb-1.5 mt-6 px-4 text-[13px] font-medium uppercase tracking-wide text-muted">{project!.name}</h3>
          <CustomFieldValues fields={template!.fields} values={membership.customValues} />
          {template!.fields.every((f) => isEmptyValue(membership.customValues[f.id])) && (
            <p className="px-4 text-[15px] text-subtle">Noch keine Angaben.</p>
          )}
        </section>
      ))}
      <FactList
        items={[
          ['Angelegt', new Date(person.createdAt).toLocaleDateString('de-DE')],
          ['Zuletzt geändert', new Date(person.updatedAt).toLocaleDateString('de-DE')],
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------

export function ExperiencesSection({ profile }: { profile: PersonProfile }) {
  const addLink = (
    <Link
      to={`/erlebnisse/neu?person=${profile.person.id}`}
      className="flex h-13 items-center justify-center gap-2 rounded-2xl bg-accent/12 text-[17px] font-semibold text-accent active:scale-[0.98]"
    >
      <CalendarPlus className="h-5 w-5" /> Erlebnis hinzufügen
    </Link>
  );
  if (profile.experiences.length === 0) {
    return (
      <div className="space-y-4">
        <Card>
          <EmptyState icon={CalendarHeart} title="Noch keine gemeinsamen Erlebnisse" description="Halte fest, was ihr zusammen erlebt habt." />
        </Card>
        {addLink}
      </div>
    );
  }
  // Group by year for a timeline feel.
  const byYear = new Map<string, typeof profile.experiences>();
  for (const e of profile.experiences) {
    const year = e.date.slice(0, 4);
    byYear.set(year, [...(byYear.get(year) ?? []), e]);
  }
  return (
    <div className="space-y-6">
      {addLink}
      {[...byYear].map(([year, experiences]) => (
        <section key={year}>
          <h3 className="mb-2 px-1 text-[20px] font-bold tracking-tight">
            {year} <span className="text-[15px] font-medium text-muted">· {plural(experiences.length, 'Erlebnis', 'Erlebnisse')}</span>
          </h3>
          <ExperienceList experiences={experiences} personsById={profile.personsById} projectsById={profile.projectsById} hidePersonId={profile.person.id} />
        </section>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------

export function PhotosSection({ profile }: { profile: PersonProfile }) {
  const { person, photos } = profile;
  const inputRef = useRef<HTMLInputElement>(null);
  const [index, setIndex] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<ID | null>(null);
  const ids = photos.map((p) => p.id);

  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setAdding(true);
    setError(null);
    try {
      await importPhotos(Array.from(files), 'person', person.id);
    } catch (err) {
      setError(err instanceof ImageImportError ? err.message : 'Fotos konnten nicht importiert werden.');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="space-y-3">
      <PhotoGrid photoIds={ids} onOpen={setIndex} onAdd={() => inputRef.current?.click()} adding={adding} highlightId={person.profilePhotoId} />
      {error && <p role="alert" className="px-1 text-[13px] text-danger">{error}</p>}
      <p className="px-1 text-[13px] leading-snug text-muted">
        Fotos werden aus deiner Mediathek importiert, lokal verkleinert und ohne Standort- und Kameradaten gespeichert.
      </p>
      {photos.length === 0 && <EmptyState icon={Images} title="Noch keine Fotos" />}
      <input ref={inputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { void add(e.target.files); e.target.value = ''; }} />
      <PhotoLightbox
        photoIds={ids}
        index={index}
        onIndexChange={setIndex}
        actions={(photoId) => (
          <>
            <Button
              variant="secondary"
              className="bg-white/15 text-white"
              disabled={photoId === person.profilePhotoId}
              onClick={() => updatePerson(person.id, { profilePhotoId: photoId })}
            >
              <UserRound className="h-4 w-4" />
              {photoId === person.profilePhotoId ? 'Profilbild' : 'Als Profilbild'}
            </Button>
            <Button variant="danger" className="bg-white/15 text-[#ff6b6b]" onClick={() => setToDelete(photoId)}>
              <Trash2 className="h-4 w-4" /> Löschen
            </Button>
          </>
        )}
      />
      <ConfirmSheet
        open={toDelete !== null}
        onClose={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return;
          if (toDelete === person.profilePhotoId) await updatePerson(person.id, { profilePhotoId: null });
          await removePhoto(toDelete);
          setIndex(null);
        }}
        title="Foto löschen?"
        description="Das Foto wird endgültig von diesem Gerät entfernt."
        confirmLabel="Foto löschen"
        destructive
      />
    </div>
  );
}

// ---------------------------------------------------------------------------

export function ProjectsSection({ profile, onManage }: { profile: PersonProfile; onManage: () => void }) {
  const [editing, setEditing] = useState<{ projectId: ID; notes: string } | null>(null);
  const memberships = profile.memberships.filter((m) => profile.projectsById.has(m.projectId));

  return (
    <div className="space-y-4">
      {memberships.length === 0 ? (
        <Card>
          <EmptyState icon={Layers} title="Keinem Projekt zugeordnet" />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {memberships.map((m) => {
            const project = profile.projectsById.get(m.projectId)!;
            const experienceCount = profile.experiences.filter((e) => e.projectId === project.id).length;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setEditing({ projectId: project.id, notes: m.notes })}
                className="group flex w-full items-start gap-3 pl-4 text-left active:bg-fill"
              >
                <span className="mt-3.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-white" style={{ background: getProjectColor(project.color).value }}>
                  <ProjectIcon icon={project.icon} className="h-[18px] w-[18px]" />
                </span>
                <span className="flex min-w-0 flex-1 items-center gap-2 border-b border-separator py-3 pr-4 group-last:border-b-0">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[17px] font-medium">
                      {project.name}
                      {project.archived && <span className="text-[13px] font-normal text-muted"> · archiviert</span>}
                    </span>
                    <span className="block text-[13px] text-muted">{plural(experienceCount, 'gemeinsames Erlebnis', 'gemeinsame Erlebnisse')}</span>
                    {m.notes ? (
                      <span className="mt-1 line-clamp-2 block text-[15px] leading-snug">{m.notes}</span>
                    ) : (
                      <span className="mt-1 block text-[15px] text-subtle">Projektnotiz hinzufügen</span>
                    )}
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-subtle" strokeWidth={2.5} />
                </span>
              </button>
            );
          })}
        </Card>
      )}
      <p className="px-1 text-[13px] leading-snug text-muted">Projektnotizen gelten nur innerhalb des jeweiligen Projekts.</p>
      <Button variant="tinted" size="lg" onClick={onManage}>
        Projekte verwalten
      </Button>

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing ? `Notiz · ${profile.projectsById.get(editing.projectId)?.name ?? ''}` : ''}>
        {editing && (
          <>
            <textarea
              value={editing.notes}
              onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
              rows={6}
              maxLength={5000}
              aria-label="Projektnotiz"
              placeholder="Was ist in diesem Projekt wichtig?"
              className="w-full resize-none rounded-2xl bg-surface p-4 text-[17px] leading-snug outline-none ring-accent focus:ring-2"
            />
            <div className="mt-3 flex flex-col gap-2">
              <Button
                size="lg"
                onClick={async () => {
                  await updateMembership(profile.person.id, editing.projectId, { notes: editing.notes.trim() });
                  setEditing(null);
                }}
              >
                Sichern
              </Button>
              <Link to={`/projekte/${editing.projectId}`} className="py-2 text-center text-[15px] font-medium text-accent">
                Projekt öffnen
              </Link>
            </div>
          </>
        )}
      </Sheet>
    </div>
  );
}

// ---------------------------------------------------------------------------

export function NotesSection({ profile }: { profile: PersonProfile }) {
  const [draft, setDraft] = useState<string | null>(null);
  const { person } = profile;

  if (draft !== null) {
    return (
      <div className="space-y-3">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={10}
          maxLength={10_000}
          autoFocus
          aria-label="Notizen"
          className="w-full resize-none rounded-card bg-surface p-4 text-[17px] leading-snug shadow-card outline-none ring-accent focus:ring-2"
        />
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => setDraft(null)}>
            Abbrechen
          </Button>
          <Button
            onClick={async () => {
              await updatePerson(person.id, { notes: draft.trim() });
              setDraft(null);
            }}
          >
            Sichern
          </Button>
        </div>
      </div>
    );
  }
  return person.notes ? (
    <Card className="p-5">
      <p className="select-text whitespace-pre-line text-[17px] leading-relaxed">{person.notes}</p>
      <Button variant="ghost" size="sm" className="-ml-3 mt-3" onClick={() => setDraft(person.notes)}>
        <NotebookPen className="h-4 w-4" /> Bearbeiten
      </Button>
    </Card>
  ) : (
    <Card>
      <EmptyState icon={NotebookPen} title="Noch keine Notizen" action={<Button onClick={() => setDraft('')}>Notiz schreiben</Button>} />
    </Card>
  );
}

// ---------------------------------------------------------------------------

export function StatisticsSection({ profile }: { profile: PersonProfile }) {
  const { stats } = profile;
  const maxPerYear = Math.max(1, ...stats.experiencesPerYear.map((y) => y.count));
  const tiles: [string, string][] = [
    ['Erlebnisse', formatNumber(stats.experienceCount)],
    ['Ø Bewertung', stats.averageRating !== null ? stats.averageRating.toLocaleString('de-DE') : '–'],
    ['Bekannt seit', stats.knownForDays !== null ? knownForLabel(stats.knownForDays) : '–'],
    ['Alter', stats.age === null ? '–' : `${stats.age} Jahre`],
  ];

  return (
    <div className="space-y-7">
      <div className="grid grid-cols-2 gap-3">
        {tiles.map(([label, value]) => (
          <Card key={label} className="p-4">
            <p className="text-[13px] font-medium text-muted">{label}</p>
            <p className="mt-1 flex items-center gap-1 text-[22px] font-bold tracking-tight tabular">
              {label === 'Ø Bewertung' && stats.averageRating !== null && <Star className="h-4 w-4 fill-current text-[#f5b800]" />}
              {value}
            </p>
          </Card>
        ))}
      </div>

      <section>
        <h3 className="mb-3 px-1 text-[20px] font-bold tracking-tight">Erlebnisse pro Jahr</h3>
        <Card className="p-4">
          {stats.experiencesPerYear.length === 0 ? (
            <p className="text-[15px] text-muted">Noch keine Erlebnisse.</p>
          ) : (
            <div className="flex h-36 items-end gap-3" role="img" aria-label="Erlebnisse pro Jahr">
              {stats.experiencesPerYear.map(({ year, count }) => (
                <div key={year} className="flex flex-1 flex-col items-center gap-1.5">
                  <span className="text-[13px] font-semibold tabular">{count}</span>
                  <div className="w-full max-w-10 rounded-t-lg bg-accent" style={{ height: `${(count / maxPerYear) * 96}px` }} />
                  <span className="text-[12px] text-muted tabular">{year}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </section>

      <section>
        <h3 className="mb-3 px-1 text-[20px] font-bold tracking-tight">Häufig gemeinsam dabei</h3>
        {stats.topCompanions.length === 0 ? (
          <Card className="p-4 text-[15px] text-muted">Noch keine gemeinsamen Erlebnisse mit anderen Personen.</Card>
        ) : (
          <Card className="overflow-hidden">
            {stats.topCompanions.map(({ personId, count }) => {
              const other = profile.personsById.get(personId);
              if (!other) return null;
              return (
                <Link key={personId} to={`/personen/${personId}`} className="group flex items-center gap-3 pl-4 active:bg-fill">
                  <Avatar photoId={other.profilePhotoId} name={personDisplayName(other)} className="h-9 w-9 text-[36px]" />
                  <span className="flex flex-1 items-center gap-2 border-b border-separator py-3 pr-4 group-last:border-b-0">
                    <span className="flex-1 truncate text-[17px]">{personDisplayName(other)}</span>
                    <span className="text-[15px] text-muted tabular">{plural(count, 'Erlebnis', 'Erlebnisse')}</span>
                  </span>
                </Link>
              );
            })}
          </Card>
        )}
      </section>

      {stats.firstExperience && stats.lastExperience && (
        <FactList
          items={[
            ['Erstes Erlebnis', formatDate(stats.firstExperience)],
            ['Letztes Erlebnis', formatDate(stats.lastExperience)],
          ]}
        />
      )}
    </div>
  );
}
