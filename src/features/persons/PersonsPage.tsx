import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router';
import { ChevronRight, Plus, Users } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Avatar } from '@/components/ui/Avatar';
import { EmptyState } from '@/components/ui/EmptyState';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { PhotoImage } from '@/components/ui/PhotoImage';
import { listPersons } from '@/db/repositories/persons';
import { getCountry } from '@/lib/countries';
import { initials } from '@/lib/format';
import { personDisplayName, type Person } from '@/domain/types';

type ViewMode = 'list' | 'gallery';

export function PersonsPage() {
  const persons = useLiveQuery(listPersons, []);
  const [view, setView] = useState<ViewMode>('list');
  const navigate = useNavigate();

  const sorted = useMemo(
    () => [...(persons ?? [])].sort((a, b) => personDisplayName(a).localeCompare(personDisplayName(b), 'de')),
    [persons],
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
          <EmptyState icon={Users} title="Noch keine Personen" description="Personen kannst du ab Phase 2 anlegen – oder lade Demo-Daten in den Einstellungen." />
        </Card>
      ) : (
        <>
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
          {view === 'list' ? <PersonList persons={sorted} /> : <PersonGallery persons={sorted} />}
        </>
      )}
    </>
  );
}

function PersonList({ persons }: { persons: Person[] }) {
  return (
    <Card className="animate-fade-in overflow-hidden">
      {persons.map((person) => {
        const country = getCountry(person.countryCode);
        return (
          <Link key={person.id} to={`/personen/${person.id}`} className="group flex items-center gap-3 pl-4 active:bg-fill">
            <Avatar photoId={person.profilePhotoId} firstName={person.firstName} lastName={person.lastName} className="h-11 w-11 text-[44px]" />
            <div className="flex min-w-0 flex-1 items-center gap-2 border-b border-separator py-3 pr-4 group-last:border-b-0">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[17px] font-medium">{personDisplayName(person)}</p>
                <p className="truncate text-[13px] text-muted">
                  {[country ? `${country.flag} ${country.name}` : null, person.city].filter(Boolean).join(' · ') || ' '}
                </p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-subtle" strokeWidth={2.5} />
            </div>
          </Link>
        );
      })}
    </Card>
  );
}

function PersonGallery({ persons }: { persons: Person[] }) {
  return (
    <div className="grid animate-fade-in grid-cols-2 gap-3 sm:grid-cols-3">
      {persons.map((person) => {
        const country = getCountry(person.countryCode);
        const fallback = (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-subtle to-muted text-[44px] font-semibold text-white">
            {initials(person.firstName, person.lastName) || '?'}
          </div>
        );
        return (
          <Link
            key={person.id}
            to={`/personen/${person.id}`}
            className="relative block aspect-[3/4] overflow-hidden rounded-card bg-fill shadow-card transition-transform active:scale-[0.97]"
          >
            <PhotoImage photoId={person.profilePhotoId} className="absolute inset-0 h-full w-full" fallback={fallback} />
            <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-3 text-white">
              <p className="truncate text-[15px] font-semibold">{personDisplayName(person)}</p>
              {country && <p className="truncate text-[12px] text-white/80">{country.flag} {country.name}</p>}
            </div>
          </Link>
        );
      })}
    </div>
  );
}
