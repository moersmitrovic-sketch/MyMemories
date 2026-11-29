import { Link } from 'react-router';
import { Avatar } from '@/components/ui/Avatar';
import { getCountry } from '@/lib/countries';
import type { Person } from '@/domain/types';

export function RecentPersons({ persons }: { persons: Person[] }) {
  return (
    <div className="-mx-5 flex snap-x gap-4 overflow-x-auto scroll-px-5 px-5 pb-1 scrollbar-none">
      {persons.map((person) => {
        const country = getCountry(person.countryCode);
        return (
          <Link
            key={person.id}
            to={`/personen/${person.id}`}
            className="flex w-[72px] shrink-0 snap-start flex-col items-center text-center transition-transform active:scale-95"
          >
            <div className="relative">
              <Avatar
                photoId={person.profilePhotoId}
                firstName={person.firstName}
                lastName={person.lastName}
                className="h-[68px] w-[68px] text-[68px] shadow-card"
              />
              {country && (
                <span
                  className="absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-surface text-[14px] shadow-card"
                  title={country.name}
                >
                  {country.flag}
                </span>
              )}
            </div>
            <span className="mt-2 w-full truncate text-[13px] font-medium">{person.firstName || person.nickname || person.lastName}</span>
          </Link>
        );
      })}
    </div>
  );
}
