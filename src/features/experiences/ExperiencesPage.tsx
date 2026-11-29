import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router';
import { ArrowDownUp, CalendarHeart, ChevronDown, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { NavBar } from '@/components/ui/NavBar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PersonPickerSheet } from '@/components/form/PersonPickerSheet';
import { OptionPickerSheet } from '@/components/form/OptionPickerSheet';
import { personDisplayName, type ID } from '@/domain/types';
import { cn } from '@/lib/cn';
import { plural } from '@/lib/format';
import {
  activeFilterCount,
  availableYears,
  EMPTY_FILTERS,
  filterExperiences,
  groupByMonth,
  loadCoverPhotoIds,
  loadExperienceIndex,
  type ExperienceFilters,
} from '@/services/experiences';
import { TimelineCard } from './components/TimelineCard';

async function loadTimeline() {
  const index = await loadExperienceIndex();
  return { ...index, covers: await loadCoverPhotoIds(index.experiences) };
}

type Picker = 'project' | 'person' | 'year' | 'rating' | null;

export function ExperiencesPage() {
  const data = useLiveQuery(loadTimeline, []);
  const navigate = useNavigate();
  const [filters, setFilters] = useState<ExperienceFilters>(EMPTY_FILTERS);
  const [picker, setPicker] = useState<Picker>(null);
  const set = (patch: Partial<ExperienceFilters>) => setFilters((f) => ({ ...f, ...patch }));

  const visible = useMemo(() => (data ? filterExperiences(data.experiences, filters, data) : []), [data, filters]);
  const groups = useMemo(() => groupByMonth(visible), [visible]);
  const years = useMemo(() => availableYears(data?.experiences ?? []), [data]);

  const project = filters.projectId ? data?.projectsById.get(filters.projectId) : undefined;
  const person = filters.personId ? data?.personsById.get(filters.personId) : undefined;
  const filtering = activeFilterCount(filters) > 0 || filters.query.trim() !== '';

  return (
    <>
      <NavBar
        backLabel="Übersicht"
        backTo="/"
        right={
          <Button size="icon" className="h-9 w-9" aria-label="Erlebnis hinzufügen" onClick={() => navigate('/erlebnisse/neu')}>
            <Plus className="h-5 w-5" strokeWidth={2.5} />
          </Button>
        }
      />
      <h1 className="pb-4 text-[34px] font-bold leading-tight tracking-tight">Erlebnisse</h1>

      {data && data.experiences.length === 0 ? (
        <Card>
          <EmptyState
            icon={CalendarHeart}
            title="Noch keine Erlebnisse"
            description="Halte gemeinsame Momente mit Datum, Ort, Personen und Fotos fest."
            action={<Button onClick={() => navigate('/erlebnisse/neu')}>Erlebnis hinzufügen</Button>}
          />
        </Card>
      ) : (
        <>
          <div className="mb-3 flex h-10 items-center gap-2 rounded-xl bg-fill px-3">
            <Search className="h-4 w-4 shrink-0 text-muted" />
            <input
              value={filters.query}
              onChange={(e) => set({ query: e.target.value })}
              placeholder="Titel, Ort, Person …"
              aria-label="Erlebnisse durchsuchen"
              className="h-full min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-muted"
            />
            {filters.query && (
              <button type="button" aria-label="Suche leeren" onClick={() => set({ query: '' })} className="text-muted">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="-mx-5 mb-5 flex gap-2 overflow-x-auto px-5 pb-1 scrollbar-none" role="toolbar" aria-label="Filter">
            <FilterChip label={project?.name ?? 'Projekt'} active={Boolean(project)} onClick={() => setPicker('project')} onClear={() => set({ projectId: null })} />
            <FilterChip label={person ? personDisplayName(person) : 'Person'} active={Boolean(person)} onClick={() => setPicker('person')} onClear={() => set({ personId: null })} />
            <FilterChip label={filters.year ? String(filters.year) : 'Jahr'} active={filters.year !== null} onClick={() => setPicker('year')} onClear={() => set({ year: null })} />
            <FilterChip label={filters.minRating ? `ab ${filters.minRating} ★` : 'Bewertung'} active={filters.minRating !== null} onClick={() => setPicker('rating')} onClear={() => set({ minRating: null })} />
            <FilterChip label="Mit Fotos" active={filters.withPhotosOnly} onClick={() => set({ withPhotosOnly: !filters.withPhotosOnly })} toggle />
            <button
              type="button"
              onClick={() => set({ sort: filters.sort === 'newest' ? 'oldest' : 'newest' })}
              className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-fill px-3.5 text-[15px] font-medium active:bg-fill-strong"
            >
              <ArrowDownUp className="h-4 w-4" />
              {filters.sort === 'newest' ? 'Neueste zuerst' : 'Älteste zuerst'}
            </button>
          </div>

          {data && (
            <p className="mb-4 flex items-center gap-2 px-1 text-[13px] font-medium text-muted">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {filtering
                ? `${plural(visible.length, 'Treffer', 'Treffer')} von ${data.experiences.length}`
                : plural(data.experiences.length, 'Erlebnis', 'Erlebnisse')}
              {filtering && (
                <button type="button" className="ml-auto text-accent" onClick={() => setFilters({ ...EMPTY_FILTERS, sort: filters.sort })}>
                  Zurücksetzen
                </button>
              )}
            </p>
          )}

          {data && visible.length === 0 && <EmptyState icon={Search} title="Keine passenden Erlebnisse" description="Passe Suche oder Filter an." />}

          <div className="space-y-8">
            {groups.map((group) => (
              <section key={group.key} aria-label={group.label}>
                <h2 className="sticky top-[calc(env(safe-area-inset-top)+2.75rem)] z-10 -mx-5 mb-3 bg-bg/85 px-5 py-1.5 text-[20px] font-bold tracking-tight backdrop-blur-xl">
                  {group.label}
                  <span className="ml-2 text-[15px] font-medium text-muted">{group.experiences.length}</span>
                </h2>
                <ol className="relative space-y-4 border-l-2 border-separator pl-5">
                  {group.experiences.map((experience) => (
                    <li key={experience.id} className="relative">
                      <span
                        className="absolute -left-[27px] top-5 h-3 w-3 rounded-full border-2 border-bg bg-accent"
                        aria-hidden
                      />
                      <TimelineCard
                        experience={experience}
                        coverPhotoId={data?.covers.get(experience.id)}
                        personsById={data!.personsById}
                        project={experience.projectId ? data?.projectsById.get(experience.projectId) : undefined}
                      />
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        </>
      )}

      <OptionPickerSheet
        open={picker === 'project'}
        title="Nach Projekt filtern"
        value={filters.projectId}
        options={[{ value: null as ID | null, label: 'Alle Projekte' }, ...(data?.projects ?? []).map((p) => ({ value: p.id as ID | null, label: p.name }))]}
        onSelect={(projectId) => set({ projectId })}
        onClose={() => setPicker(null)}
      />
      <PersonPickerSheet
        open={picker === 'person'}
        title="Nach Person filtern"
        multiple={false}
        persons={data?.persons ?? []}
        selected={filters.personId ? [filters.personId] : []}
        onChange={(ids) => set({ personId: ids[0] ?? null })}
        onClose={() => setPicker(null)}
      />
      <OptionPickerSheet
        open={picker === 'year'}
        title="Nach Jahr filtern"
        value={filters.year}
        options={[{ value: null as number | null, label: 'Alle Jahre' }, ...years.map((y) => ({ value: y as number | null, label: String(y) }))]}
        onSelect={(year) => set({ year })}
        onClose={() => setPicker(null)}
      />
      <OptionPickerSheet
        open={picker === 'rating'}
        title="Mindestbewertung"
        value={filters.minRating}
        options={[
          { value: null as number | null, label: 'Alle Bewertungen' },
          ...[5, 4, 3, 2, 1].map((n) => ({ value: n as number | null, label: `${'★'.repeat(n)}${'☆'.repeat(5 - n)}  ab ${n}` })),
        ]}
        onSelect={(minRating) => set({ minRating })}
        onClose={() => setPicker(null)}
      />
    </>
  );
}

function FilterChip({ label, active, onClick, onClear, toggle }: { label: string; active: boolean; onClick: () => void; onClear?: () => void; toggle?: boolean }) {
  return (
    <span className={cn('flex h-9 shrink-0 items-center rounded-full text-[15px] font-medium', active ? 'bg-accent text-accent-contrast' : 'bg-fill text-text')}>
      <button type="button" onClick={onClick} aria-pressed={toggle ? active : undefined} className="flex h-full items-center gap-1 pl-3.5 pr-3">
        {label}
        {!toggle && !active && <ChevronDown className="h-4 w-4 opacity-60" />}
      </button>
      {active && onClear && (
        <button type="button" onClick={onClear} aria-label={`Filter ${label} entfernen`} className="-ml-1.5 flex h-full items-center pr-3">
          <X className="h-4 w-4" />
        </button>
      )}
    </span>
  );
}
