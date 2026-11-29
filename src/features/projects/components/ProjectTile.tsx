import { Link } from 'react-router';
import { PhotoImage } from '@/components/ui/PhotoImage';
import { getProjectColor } from '@/domain/projectAppearance';
import { ProjectIcon } from './ProjectIcon';
import { plural } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { Project } from '@/domain/types';

interface ProjectTileProps {
  project: Project;
  personCount: number;
  experienceCount: number;
  className?: string;
}

/** Large, image-led project card. Falls back to a gradient in the project color. */
export function ProjectTile({ project, personCount, experienceCount, className }: ProjectTileProps) {
  const color = getProjectColor(project.color);
  const gradient = (
    <div className="h-full w-full" style={{ background: `linear-gradient(135deg, ${color.to}, ${color.from})` }} />
  );
  return (
    <Link
      to={`/projekte/${project.id}`}
      className={cn(
        'group relative block overflow-hidden rounded-card bg-fill shadow-card transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.98]',
        className,
      )}
    >
      <PhotoImage photoId={project.coverPhotoId} className="absolute inset-0 h-full w-full" fallback={gradient} />
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
      <div className="absolute left-4 top-4 flex h-10 w-10 items-center justify-center rounded-[14px] bg-white/20 text-white backdrop-blur-md">
        <ProjectIcon icon={project.icon} className="h-5 w-5" strokeWidth={2} />
      </div>
      <div className="absolute inset-x-0 bottom-0 p-4 text-white">
        <h3 className="truncate text-[22px] font-bold leading-tight tracking-tight">{project.name}</h3>
        <p className="mt-0.5 text-[13px] font-medium text-white/80">
          {plural(personCount, 'Person', 'Personen')} · {plural(experienceCount, 'Erlebnis', 'Erlebnisse')}
        </p>
      </div>
    </Link>
  );
}
