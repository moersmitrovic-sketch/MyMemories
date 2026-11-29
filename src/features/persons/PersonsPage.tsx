import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router';
import { ArrowDownUp, Plus, Search, Users, X } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { FilterChip } from '@/components/ui/FilterChip';
import { OptionPickerSheet } from '@/components/form/OptionPickerSheet';
import { SearchButton } from '@/components/layout/SearchButton';
import { getCountry } from '@/lib/countries';
import type { ConsentStatus, ID } from '@/domain/types';
import { countriesOf, EMPTY_PERSON_FILTERS, filterPersons, loadSearchData, type PersonFilters, type PersonSort } from '@/services/search';
import { PersonGallery, PersonList } from './components/PersonViews';

type ViewMode = 'list' | 'gallery';

const VIEW_KEY = 'mm.personsView';

function readView(): ViewMode {
  try {
    return localStorage.getItem(VIEW_KEY) === 'gallery' ? 'gallery' : 'list';
  } catch {
    return 'list';
  }
}

const SORT_LABEL: Record<PersonSort, string> = {
  name: 'Name A–Z',
  updated: 'Zuletzt bearbeitet',
  created: 'Zuletzt hinzugefügt',
  met: 'Zuletzt kennengelernt',
};

const CONSENT_LABEL: Record<ConsentStatus, string> = { unknown: 'Einwilligung offen', given: 'Einwilligung erteilt', 'not-required': 'Einwilligung nicht nötig' };

type Picker = 'project' | 'country' | 'consent' | 'sort' | null;

export function PersonsPage() {
  const data = useLiveQuery(loadSearchData, []);
  const [view, setViewState] = useState<ViewMode>(readView);
  const [filters, setFilters] = useState<PersonFilters>(EMPTY_PERSON_FILTERS);
  const [picker, setPicker] = useState<Picker>(null);
  const navigate = useNavigate();
  const set = (patch: Partial<PersonFilters>) => setFilters((f) => ({ ...f, ...patch }));

  const setView = (next: ViewMode) => {
    setViewState(next);
    try {
      localStorage.setItem(VIEW_KEY, next); // UI preference only, no personal data
    } catch {
      /* ignore */
    }
  };

  const visible = useMemo(() => (data ? filterPersons(data.persons, filters, data) : []), [data, filters]);
  const countries = useMemo(() => countriesOf(data?.persons ?? []), [data]);
  const persons = data?.persons;
  const project = filters.projectId ? data?.projectsById.get(filters.projectId) : undefined;
  const country = getCountry(filters.countryCode);

  return (
    <>
      <PageHeader
        title="Personen"
        actions={
          <>
            <SearchButton />
            <Button size="icon" className="h-10 w-10" aria-label="Person hinzufügen" onClick={() => navigate('/personen/neu')}>
              <Plus className="h-5 w-5" strokeWidth={2.5} />
            </Button>
          </>
        }
      />
      {persons && persons.length === 0 ? (
        <Card>
          <EmptyState
            icon={Users}
            title="Noch keine Personen"
            description="Halte fest, wen du wann und wo kennengelernt hast."
            action={<Button onClick={() => navigate('/personen/neu')}>Person hinzufügen</Button>}
          />
        </Card>
      ) : (
        <>
          <div className="mb-3 flex h-10 items-center gap-2 rounded-xl bg-fill px-3">
            <Search className="h-4 w-4 shrink-0 text-muted" />
            <input
              value={filters.query}
              onChange={(e) => set({ query: e.target.value })}
              placeholder="Name, Ort, Notiz, Zusatzfeld …"
              aria-label="Personen durchsuchen"
              className="h-full min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-muted"
            />
            {filters.query && (
              <button type="button" aria-label="Suche leeren" onClick={() => set({ query: '' })} className="text-muted">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="-mx-5 mb-3 flex gap-2 overflow-x-auto px-5 pb-1 scrollbar-none" role="toolbar" aria-label="Filter">
            <FilterChip label={project?.name ?? 'Projekt'} active={Boolean(project)} onClick={() => setPicker('project')} onClear={() => set({ projectId: null })} />
            <FilterChip label={country ? `${country.flag} ${country.name}` : 'Land'} active={Boolean(country)} onClick={() => setPicker('country')} onClear={() => set({ countryCode: null })} />
            <FilterChip label={filters.consent ? CONSENT_LABEL[filters.consent] : 'Einwilligung'} active={filters.consent !== null} onClick={() => setPicker('consent')} onClear={() => set({ consent: null })} />
            <button type="button" onClick={() => setPicker('sort')} className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-fill px-3.5 text-[15px] font-medium active:bg-fill-strong">
              <ArrowDownUp className="h-4 w-4" />
              {SORT_LABEL[filters.sort]}
            </button>
          </div>
          <SegmentedControl<ViewMode>
            ariaLabel="Darstellung"
            value={view}
            onChange={setView}
            options={[
              { value: 'list', label: 'Liste' },
              { value: 'gallery', label: 'Galerie' },
            ]}
            className="mb-4"
          />
          {persons && visible.length === 0 ? (
            <EmptyState icon={Search} title="Keine Treffer" description="Passe Suche oder Filter an." />
          ) : view === 'list' ? (
            <PersonList persons={visible} />
          ) : (
            <PersonGallery persons={visible} />
          )}
          {persons && persons.length > 0 && (
            <p className="mt-3 text-center text-[13px] text-muted">
              {visible.length === persons.length ? `${persons.length} Personen` : `${visible.length} von ${persons.length} Personen`}
            </p>
          )}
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
      <OptionPickerSheet
        open={picker === 'country'}
        title="Nach Land filtern"
        value={filters.countryCode}
        options={[
          { value: null as string | null, label: 'Alle Länder' },
          ...countries.map((code) => ({ value: code as string | null, label: `${getCountry(code)?.flag ?? ''}  ${getCountry(code)?.name ?? code}` })),
        ]}
        onSelect={(countryCode) => set({ countryCode })}
        onClose={() => setPicker(null)}
      />
      <OptionPickerSheet
        open={picker === 'consent'}
        title="Nach Einwilligung filtern"
        value={filters.consent}
        options={[
          { value: null as ConsentStatus | null, label: 'Alle' },
          ...(['unknown', 'given', 'not-required'] as ConsentStatus[]).map((c) => ({ value: c as ConsentStatus | null, label: CONSENT_LABEL[c] })),
        ]}
        onSelect={(consent) => set({ consent })}
        onClose={() => setPicker(null)}
      />
      <OptionPickerSheet
        open={picker === 'sort'}
        title="Sortierung"
        value={filters.sort}
        options={(Object.keys(SORT_LABEL) as PersonSort[]).map((sort) => ({ value: sort, label: SORT_LABEL[sort] }))}
        onSelect={(sort) => set({ sort })}
        onClose={() => setPicker(null)}
      />
    </>
  );
}
