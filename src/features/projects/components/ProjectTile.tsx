import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { PhotoImage } from '@/components/ui/PhotoImage';
import { getProjectColor } from '@/domain/projectAppearance';
import { plural } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { Project } from '@/domain/types';
import { ProjectIcon } from './ProjectIcon';

/** Cover image (or color gradient) with icon badge and bottom content. */
export function ProjectCoverArt({ project, children, className }: { project: Project; children?: ReactNode; className?: string }) {
  const color = getProjectColor(project.color);
  const gradient = <div className="h-full w-full" style={{ background: `linear-gradient(135deg, ${color.to}, ${color.from})` }} />;
  return (
    <div className={cn('relative overflow-hidden rounded-card bg-fill shadow-card', className)}>
      <PhotoImage photoId={project.coverPhotoId} variant="full" className="absolute inset-0 h-full w-full" fallback={gradient} />
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
      <div className="absolute left-4 top-4 flex h-10 w-10 items-center justify-center rounded-[14px] bg-white/20 text-white backdrop-blur-md">
        <ProjectIcon icon={project.icon} className="h-5 w-5" strokeWidth={2} />
      </div>
      <div className="absolute inset-x-0 bottom-0 p-4 text-white">{children}</div>
    </div>
  );
}

interface ProjectTileProps {
  project: Project;
  personCount: number;
  experienceCount: number;
  className?: string;
}

/** Large, image-led project card linking to the project. */
export function ProjectTile({ project, personCount, experienceCount, className }: ProjectTileProps) {
  return (
    <Link
      to={`/projekte/${project.id}`}
      className={cn('group block transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.98]', className)}
    >
      <ProjectCoverArt project={project} className="h-full w-full">
        <h3 className="truncate text-[22px] font-bold leading-tight tracking-tight">{project.name}</h3>
        <p className="mt-0.5 text-[13px] font-medium text-white/80">
          {plural(personCount, 'Person', 'Personen')} · {plural(experienceCount, 'Erlebnis', 'Erlebnisse')}
        </p>
      </ProjectCoverArt>
    </Link>
  );
}
