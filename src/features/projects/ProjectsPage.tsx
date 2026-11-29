import { useLiveQuery } from 'dexie-react-hooks';
import { Layers, Plus } from 'lucide-react';
import { useNavigate } from 'react-router';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { loadDashboardSummary } from '@/services/dashboard';
import { ProjectTile } from './components/ProjectTile';

export function ProjectsPage() {
  const summary = useLiveQuery(loadDashboardSummary, []);
  const navigate = useNavigate();

  return (
    <>
      <PageHeader
        title="Projekte"
        actions={
          <Button size="icon" className="h-10 w-10" aria-label="Projekt erstellen" onClick={() => navigate('/projekte/neu')}>
            <Plus className="h-5 w-5" strokeWidth={2.5} />
          </Button>
        }
      />
      {summary && summary.projects.length === 0 && (
        <Card>
          <EmptyState
            icon={Layers}
            title="Noch keine Projekte"
            description="Lege Bereiche wie „Freundeskreis“, „Reisen“ oder „Sport“ an."
            action={<Button onClick={() => navigate('/projekte/neu')}>Projekt erstellen</Button>}
          />
        </Card>
      )}
      <div className="grid animate-fade-up gap-4 sm:grid-cols-2">
        {summary?.projects.map(({ project, personCount, experienceCount }) => (
          <ProjectTile
            key={project.id}
            project={project}
            personCount={personCount}
            experienceCount={experienceCount}
            className="h-52"
          />
        ))}
      </div>
    </>
  );
}
