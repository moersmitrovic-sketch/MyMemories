import { Link } from 'react-router';
import { Images, MapPin } from 'lucide-react';
import { PhotoImage } from '@/components/ui/PhotoImage';
import { Avatar } from '@/components/ui/Avatar';
import { StarRating } from '@/components/ui/StarRating';
import { getProjectColor } from '@/domain/projectAppearance';
import { getCountry } from '@/lib/countries';
import { parseIsoDate } from '@/lib/format';
import type { Experience, ID, Person, Project } from '@/domain/types';

const dayFormat = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'short' });

interface TimelineCardProps {
  experience: Experience;
  coverPhotoId: ID | undefined;
  personsById: Map<ID, Person>;
  project: Project | undefined;
}

/** One experience in the timeline – image-led when a photo exists. */
export function TimelineCard({ experience, coverPhotoId, personsById, project }: TimelineCardProps) {
  const persons = experience.personIds.map((id) => personsById.get(id)).filter((p) => p !== undefined);
  const country = getCountry(experience.countryCode);
  const place = [experience.location, country?.name].filter(Boolean).join(', ');
  const color = project ? getProjectColor(project.color).value : undefined;

  return (
    <Link
      to={`/erlebnisse/${experience.id}`}
      className="block overflow-hidden rounded-card bg-surface shadow-card transition-transform duration-200 active:scale-[0.985]"
    >
      {coverPhotoId && (
        <div className="relative aspect-[16/9] bg-fill">
          <PhotoImage photoId={coverPhotoId} className="h-full w-full" />
          {experience.photoIds.length > 1 && (
            <span className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-black/50 px-2 py-0.5 text-[12px] font-semibold text-white backdrop-blur">
              <Images className="h-3.5 w-3.5" /> {experience.photoIds.length}
            </span>
          )}
        </div>
      )}
      <div className="p-4">
        <div className="flex items-center gap-2 text-[13px] font-medium text-muted">
          <span>{dayFormat.format(parseIsoDate(experience.date))}{experience.time ? ` · ${experience.time}` : ''}</span>
          {project && (
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />
              <span className="truncate">{project.name}</span>
            </span>
          )}
          <StarRating value={experience.rating} className="ml-auto shrink-0" />
        </div>
        <h3 className="mt-1 text-[19px] font-semibold leading-snug tracking-tight">{experience.title}</h3>
        {place && (
          <p className="mt-0.5 flex items-center gap-1 truncate text-[15px] text-muted">
            {country ? <span>{country.flag}</span> : <MapPin className="h-3.5 w-3.5 shrink-0" />}
            <span className="truncate">{place}</span>
          </p>
        )}
        {experience.description && !coverPhotoId && (
          <p className="mt-2 line-clamp-2 text-[15px] leading-snug text-muted">{experience.description}</p>
        )}
        {persons.length > 0 && (
          <div className="mt-3 flex items-center gap-2">
            <div className="flex -space-x-2">
              {persons.slice(0, 5).map((p) => (
                <Avatar key={p.id} photoId={p.profilePhotoId} firstName={p.firstName || p.nickname} lastName={p.lastName} className="h-7 w-7 text-[28px] ring-2 ring-surface" />
              ))}
            </div>
            <span className="truncate text-[13px] text-muted">
              {persons.slice(0, 2).map((p) => p.firstName || p.nickname || p.lastName).join(', ')}
              {persons.length > 2 ? ` +${persons.length - 2}` : ''}
            </span>
          </div>
        )}
      </div>
    </Link>
  );
}
