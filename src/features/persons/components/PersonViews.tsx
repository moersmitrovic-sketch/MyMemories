import { Link } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Avatar } from '@/components/ui/Avatar';
import { PhotoImage } from '@/components/ui/PhotoImage';
import { getCountry } from '@/lib/countries';
import { initials } from '@/lib/format';
import { personDisplayName, type Person } from '@/domain/types';
import { currentAge } from '@/domain/person';

function ageLabel(person: Person): string | null {
  const age = currentAge(person);
  return age === null ? null : `${age} Jahre`;
}

export function PersonList({ persons }: { persons: Person[] }) {
  return (
    <Card className="animate-fade-in overflow-hidden">
      {persons.map((person) => {
        const country = getCountry(person.countryCode);
        const subtitle = [country ? `${country.flag} ${country.name}` : null, ageLabel(person)].filter(Boolean).join(' · ');
        return (
          <Link key={person.id} to={`/personen/${person.id}`} className="group flex items-center gap-3 pl-4 active:bg-fill">
            <Avatar photoId={person.profilePhotoId} name={personDisplayName(person)} className="h-11 w-11 text-[44px]" />
            <div className="flex min-h-[62px] min-w-0 flex-1 items-center gap-2 border-b border-separator py-2.5 pr-4 group-last:border-b-0">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[17px] font-medium">
                  {personDisplayName(person)}
                  {person.nickname && person.name.trim() && <span className="font-normal text-muted"> „{person.nickname}“</span>}
                </p>
                {subtitle && <p className="truncate text-[13px] text-muted">{subtitle}</p>}
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-subtle" strokeWidth={2.5} />
            </div>
          </Link>
        );
      })}
    </Card>
  );
}

export function PersonGallery({ persons }: { persons: Person[] }) {
  return (
    <div className="grid animate-fade-in grid-cols-2 gap-3 sm:grid-cols-3">
      {persons.map((person) => {
        const country = getCountry(person.countryCode);
        const fallback = (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-subtle to-muted text-[44px] font-semibold text-white">
            {initials(...personDisplayName(person).split(/\s+/)) || '?'}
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
              {country && (
                <p className="truncate text-[12px] text-white/80">
                  {country.flag} {country.name}
                </p>
              )}
            </div>
          </Link>
        );
      })}
    </div>
  );
}
