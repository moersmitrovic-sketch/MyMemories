import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { PhotoImage } from '@/components/ui/PhotoImage';
import { Avatar } from '@/components/ui/Avatar';
import { getCountry } from '@/lib/countries';
import { personDisplayName, type Person } from '@/domain/types';

/** Contact poster style header with blurred photo backdrop. */
export function ProfileHero({ person }: { person: Person }) {
  const country = getCountry(person.countryCode);
  const location = [person.city, country?.name].filter(Boolean).join(', ');
  const phone = person.phone.replace(/[^\d+]/g, '');
  const actions = [
    phone && { href: `tel:${phone}`, label: 'Anrufen', icon: Phone },
    phone && { href: `sms:${phone}`, label: 'Nachricht', icon: MessageCircle },
    person.email && { href: `mailto:${person.email}`, label: 'E-Mail', icon: Mail },
  ].filter(Boolean) as { href: string; label: string; icon: typeof Phone }[];

  return (
    <div className="relative -mx-5 overflow-hidden px-5 pb-6 pt-4 text-center">
      {person.profilePhotoId && (
        <div className="absolute inset-0 -z-0 opacity-60 dark:opacity-45" aria-hidden>
          <PhotoImage photoId={person.profilePhotoId} className="h-full w-full scale-125 blur-3xl saturate-150" />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-bg/40 to-bg" />
        </div>
      )}
      <div className="relative flex flex-col items-center">
        <Avatar
          photoId={person.profilePhotoId}
          firstName={person.firstName || person.nickname}
          lastName={person.lastName}
          className="h-32 w-32 text-[128px] shadow-float ring-4 ring-surface"
        />
        <h1 className="mt-4 text-[28px] font-bold leading-tight tracking-tight">{personDisplayName(person)}</h1>
        {person.nickname && (person.firstName || person.lastName) && <p className="text-[17px] text-muted">„{person.nickname}“</p>}
        {location && (
          <p className="mt-1.5 flex items-center gap-1 text-[15px] text-muted">
            {country ? <span className="text-[17px]">{country.flag}</span> : <MapPin className="h-4 w-4" />}
            {location}
          </p>
        )}
        {actions.length > 0 && (
          <div className="mt-5 flex justify-center gap-3">
            {actions.map(({ href, label, icon: Icon }) => (
              <a
                key={label}
                href={href}
                className="flex w-20 flex-col items-center gap-1 rounded-2xl bg-surface/80 py-2.5 text-accent shadow-card backdrop-blur active:opacity-70"
              >
                <Icon className="h-5 w-5" />
                <span className="text-[12px] font-medium">{label}</span>
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
