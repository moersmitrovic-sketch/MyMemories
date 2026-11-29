import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowDown, ArrowUp, ChevronDown, Layers, Plus } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { PageHeader } from '@/components/ui/PageHeader';
import { SearchButton } from '@/components/layout/SearchButton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { reorderProjects } from '@/db/repositories/projects';
import { loadProjectsOverview, type ProjectCounts } from '@/services/projects';
import { getProjectColor } from '@/domain/projectAppearance';
import { plural } from '@/lib/format';
import { cn } from '@/lib/cn';
import { ProjectTile } from './components/ProjectTile';
import { ProjectIcon } from './components/ProjectIcon';

export function ProjectsPage() {
  const overview = useLiveQuery(loadProjectsOverview, []);
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  const move = async (index: number, delta: number) => {
    if (!overview) return;
    const ids = overview.active.map((c) => c.project.id);
    const target = index + delta;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target]!, ids[index]!];
    // Archived projects keep their relative order behind the active ones.
    await reorderProjects([...ids, ...overview.archived.map((c) => c.project.id)]);
  };

  const hasProjects = overview && overview.active.length + overview.archived.length > 0;

  return (
    <>
      <PageHeader
        title="Projekte"
        actions={
          <>
            {overview && overview.active.length > 1 && (
              <Button variant="ghost" size="sm" onClick={() => setEditing((e) => !e)} className="text-[17px] font-normal">
                {editing ? 'Fertig' : 'Sortieren'}
              </Button>
            )}
            <SearchButton />
            <Button size="icon" className="h-10 w-10" aria-label="Projekt erstellen" onClick={() => navigate('/projekte/neu')}>
              <Plus className="h-5 w-5" strokeWidth={2.5} />
            </Button>
          </>
        }
      />

      {overview && !hasProjects && (
        <Card>
          <EmptyState
            icon={Layers}
            title="Noch keine Projekte"
            description="Lege Bereiche wie „Freundeskreis“, „Reisen“ oder „Sport“ an."
            action={<Button onClick={() => navigate('/projekte/neu')}>Projekt erstellen</Button>}
          />
        </Card>
      )}

      {editing && overview ? (
        <Card className="animate-fade-in overflow-hidden">
          {overview.active.map((counts, index) => (
            <div key={counts.project.id} className="group flex items-center gap-3 pl-4">
              <ProjectBadge counts={counts} />
              <div className="flex min-h-[60px] flex-1 items-center gap-1 border-b border-separator pr-2 group-last:border-b-0">
                <span className="flex-1 truncate text-[17px] font-medium">{counts.project.name}</span>
                <Button size="icon" variant="ghost" aria-label={`${counts.project.name} nach oben`} disabled={index === 0} onClick={() => move(index, -1)}>
                  <ArrowUp className="h-5 w-5" />
                </Button>
                <Button size="icon" variant="ghost" aria-label={`${counts.project.name} nach unten`} disabled={index === overview.active.length - 1} onClick={() => move(index, 1)}>
                  <ArrowDown className="h-5 w-5" />
                </Button>
              </div>
            </div>
          ))}
        </Card>
      ) : (
        <div className="grid animate-fade-up gap-4 sm:grid-cols-2">
          {overview?.active.map(({ project, personCount, experienceCount }) => (
            <ProjectTile key={project.id} project={project} personCount={personCount} experienceCount={experienceCount} className="h-52" />
          ))}
        </div>
      )}

      {overview && overview.archived.length > 0 && (
        <section className="mt-8">
          <button
            type="button"
            onClick={() => setShowArchived((s) => !s)}
            aria-expanded={showArchived}
            className="mb-2 flex items-center gap-1.5 px-1 text-[15px] font-semibold text-muted"
          >
            Archiviert ({overview.archived.length})
            <ChevronDown className={cn('h-4 w-4 transition-transform', showArchived && 'rotate-180')} />
          </button>
          {showArchived && (
            <Card className="animate-fade-in overflow-hidden">
              {overview.archived.map((counts) => (
                <Link key={counts.project.id} to={`/projekte/${counts.project.id}`} className="group flex items-center gap-3 pl-4 active:bg-fill">
                  <ProjectBadge counts={counts} />
                  <div className="flex min-h-[60px] flex-1 flex-col justify-center border-b border-separator pr-4 group-last:border-b-0">
                    <span className="truncate text-[17px]">{counts.project.name}</span>
                    <span className="text-[13px] text-muted">{plural(counts.personCount, 'Person', 'Personen')}</span>
                  </div>
                </Link>
              ))}
            </Card>
          )}
        </section>
      )}
    </>
  );
}

function ProjectBadge({ counts }: { counts: ProjectCounts }) {
  return (
    <span
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-white"
      style={{ background: getProjectColor(counts.project.color).value }}
    >
      <ProjectIcon icon={counts.project.icon} className="h-[18px] w-[18px]" />
    </span>
  );
}
