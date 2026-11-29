import { Link } from 'react-router';
import { MapPin, Star } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Avatar } from '@/components/ui/Avatar';
import { getProjectColor } from '@/domain/projectAppearance';
import { parseIsoDate } from '@/lib/format';
import type { Experience, ID, Person, Project } from '@/domain/types';

const dayFormat = new Intl.DateTimeFormat('de-DE', { day: 'numeric' });
const monthFormat = new Intl.DateTimeFormat('de-DE', { month: 'short' });
const yearFormat = new Intl.DateTimeFormat('de-DE', { year: 'numeric' });

interface ExperienceListProps {
  experiences: Experience[];
  personsById: Map<ID, Person>;
  projectsById: Map<ID, Project>;
  /** Person whose profile is shown – not repeated in the avatar stack. */
  hidePersonId?: ID;
}

/** Compact, date-led list of experiences (used on the dashboard, in projects and profiles). */
export function ExperienceList({ experiences, personsById, projectsById, hidePersonId }: ExperienceListProps) {
  return (
    <Card className="overflow-hidden">
      {experiences.map((experience) => {
        const date = parseIsoDate(experience.date);
        const project = experience.projectId ? projectsById.get(experience.projectId) : undefined;
        const persons = experience.personIds
          .filter((id) => id !== hidePersonId)
          .map((id) => personsById.get(id)).filter((p): p is Person => Boolean(p));
        return (
          <Link
            key={experience.id}
            to={`/erlebnisse/${experience.id}`}
            className="group flex items-center gap-4 pl-4 transition-colors active:bg-fill"
          >
            <div className="flex w-11 shrink-0 flex-col items-center rounded-xl bg-fill py-1.5">
              <span className="text-[11px] font-semibold uppercase text-danger">{monthFormat.format(date).replace('.', '')}</span>
              <span className="sr-only">{yearFormat.format(date)}</span>
              <span className="text-[20px] font-bold leading-tight tabular">{dayFormat.format(date)}</span>
            </div>
            <div className="flex min-w-0 flex-1 items-center gap-3 border-b border-separator py-3.5 pr-4 group-last:border-b-0">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[16px] font-semibold">{experience.title}</p>
                <p className="mt-0.5 flex items-center gap-1.5 truncate text-[13px] text-muted">
                  {project && (
                    <span
                      className="inline-block h-2 w-2 shrink-0 rounded-full"
                      style={{ background: getProjectColor(project.color).value }}
                      aria-hidden
                    />
                  )}
                  {experience.location ? (
                    <>
                      <MapPin className="h-3 w-3 shrink-0" />
                      <span className="truncate">{experience.location}</span>
                    </>
                  ) : (
                    <span>{yearFormat.format(date)}</span>
                  )}
                  {experience.rating ? (
                    <span className="ml-auto flex shrink-0 items-center gap-0.5 pl-1 tabular">
                      <Star className="h-3 w-3 fill-current text-[#f5b800]" />
                      {experience.rating}
                    </span>
                  ) : null}
                </p>
              </div>
              {persons.length > 0 && (
                <div className="flex shrink-0 -space-x-2">
                  {persons.slice(0, 3).map((person) => (
                    <Avatar
                      key={person.id}
                      photoId={person.profilePhotoId}
                      firstName={person.firstName}
                      lastName={person.lastName}
                      className="h-7 w-7 text-[28px] ring-2 ring-surface"
                    />
                  ))}
                </div>
              )}
            </div>
          </Link>
        );
      })}
    </Card>
  );
}
