import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router';
import { Plus, Search, Users, X } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { listPersons } from '@/db/repositories/persons';
import { getCountry } from '@/lib/countries';
import { personDisplayName, type Person } from '@/domain/types';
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

const normalize = (v: string) => v.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Simple local filter; the full global search follows in phase 4. */
export function matchesPerson(person: Person, query: string): boolean {
  const q = normalize(query.trim());
  if (!q) return true;
  const haystack = [person.firstName, person.lastName, person.nickname, person.city, getCountry(person.countryCode)?.name ?? '']
    .map(normalize)
    .join(' ');
  return q.split(/\s+/).every((part) => haystack.includes(part));
}

export function PersonsPage() {
  const persons = useLiveQuery(listPersons, []);
  const [view, setViewState] = useState<ViewMode>(readView);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const setView = (next: ViewMode) => {
    setViewState(next);
    try {
      localStorage.setItem(VIEW_KEY, next); // UI preference only, no personal data
    } catch {
      /* ignore */
    }
  };

  const visible = useMemo(
    () =>
      (persons ?? [])
        .filter((p) => matchesPerson(p, query))
        .sort((a, b) => personDisplayName(a).localeCompare(personDisplayName(b), 'de')),
    [persons, query],
  );

  return (
    <>
      <PageHeader
        title="Personen"
        actions={
          <Button size="icon" className="h-10 w-10" aria-label="Person hinzufügen" onClick={() => navigate('/personen/neu')}>
            <Plus className="h-5 w-5" strokeWidth={2.5} />
          </Button>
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
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Name, Ort oder Land"
              aria-label="Personen durchsuchen"
              className="h-full min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-muted"
            />
            {query && (
              <button type="button" aria-label="Suche leeren" onClick={() => setQuery('')} className="text-muted">
                <X className="h-4 w-4" />
              </button>
            )}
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
            <EmptyState icon={Search} title="Keine Treffer" description={`Niemand passt zu „${query}“.`} />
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
    </>
  );
}
