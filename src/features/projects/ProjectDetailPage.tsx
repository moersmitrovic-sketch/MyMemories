import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate, useParams } from 'react-router';
import { Archive, ArchiveRestore, CalendarHeart, CalendarPlus, Layers, Trash2, UserPlus, Users } from 'lucide-react';
import { NavBar, NavTextButton } from '@/components/ui/NavBar';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ListGroup, ListRow } from '@/components/ui/ListGroup';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { deleteProject, setProjectArchived } from '@/db/repositories/projects';
import { loadProjectDetail } from '@/services/projects';
import { formatNumber } from '@/lib/format';
import { PersonList } from '@/features/persons/components/PersonViews';
import { ExperienceList } from '@/features/experiences/components/ExperienceList';
import { ProjectCoverArt } from './components/ProjectTile';

type Tab = 'persons' | 'experiences';

export function ProjectDetailPage() {
  const { projectId = '' } = useParams();
  const navigate = useNavigate();
  const detail = useLiveQuery(() => loadProjectDetail(projectId), [projectId]);
  const [tab, setTab] = useState<Tab>('persons');
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (detail === null) {
    return (
      <>
        <NavBar backLabel="Projekte" backTo="/projekte" />
        <EmptyState className="pt-16" icon={Layers} title="Projekt nicht gefunden" description="Es wurde möglicherweise gelöscht." />
      </>
    );
  }

  const project = detail?.project;

  return (
    <>
      <NavBar
        backLabel="Projekte"
        backTo="/projekte"
        right={project && <NavTextButton onClick={() => navigate(`/projekte/${project.id}/bearbeiten`)}>Bearbeiten</NavTextButton>}
      />
      {!detail || !project ? (
        <div className="h-64 animate-pulse rounded-card bg-fill" />
      ) : (
        <div className="animate-fade-in space-y-6">
          <ProjectCoverArt project={project} className="h-64">
            {project.archived && (
              <span className="mb-2 inline-block rounded-full bg-white/25 px-2.5 py-0.5 text-[12px] font-semibold backdrop-blur">Archiviert</span>
            )}
            <h1 className="text-[30px] font-bold leading-tight tracking-tight">{project.name}</h1>
          </ProjectCoverArt>

          {project.description && <p className="px-1 text-[17px] leading-snug text-muted">{project.description}</p>}

          <div className="grid grid-cols-4 gap-2">
            {[
              ['Personen', detail.stats.persons],
              ['Erlebnisse', detail.stats.experiences],
              ['Länder', detail.stats.countries],
              ['Fotos', detail.stats.photos],
            ].map(([label, value]) => (
              <Card key={label} className="px-2 py-3 text-center">
                <p className="text-[22px] font-bold leading-none tabular">{formatNumber(value as number)}</p>
                <p className="mt-1 text-[12px] font-medium text-muted">{label}</p>
              </Card>
            ))}
          </div>

          <SegmentedControl<Tab>
            ariaLabel="Ansicht"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'persons', label: 'Personen' },
              { value: 'experiences', label: 'Erlebnisse' },
            ]}
          />

          {tab === 'persons' ? (
            <div className="space-y-3">
              {detail.persons.length === 0 ? (
                <Card>
                  <EmptyState icon={Users} title="Noch niemand in diesem Projekt" description="Füge Personen hinzu oder ordne bestehende Personen über ihr Profil zu." />
                </Card>
              ) : (
                <PersonList persons={detail.persons} />
              )}
              <Button variant="tinted" size="lg" onClick={() => navigate(`/personen/neu?projekt=${project.id}`)}>
                <UserPlus className="h-5 w-5" /> Person hinzufügen
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {detail.experiences.length === 0 ? (
                <Card>
                  <EmptyState icon={CalendarHeart} title="Noch keine Erlebnisse" description="Halte gemeinsame Momente in diesem Projekt fest." />
                </Card>
              ) : (
                <ExperienceList experiences={detail.experiences} personsById={detail.personsById} projectsById={detail.projectsById} />
              )}
              <Button variant="tinted" size="lg" onClick={() => navigate(`/erlebnisse/neu?projekt=${project.id}`)}>
                <CalendarPlus className="h-5 w-5" /> Erlebnis hinzufügen
              </Button>
            </div>
          )}

          <ListGroup footer="Archivierte Projekte erscheinen nicht mehr in der Übersicht. Beim Löschen bleiben Personen und Erlebnisse erhalten.">
            <ListRow
              icon={project.archived ? ArchiveRestore : Archive}
              iconClassName="bg-muted"
              label={project.archived ? 'Wiederherstellen' : 'Archivieren'}
              onClick={() => setProjectArchived(project.id, !project.archived)}
            />
            <ListRow icon={Trash2} iconClassName="bg-danger" label="Projekt löschen" destructive onClick={() => setConfirmDelete(true)} />
          </ListGroup>

          <ConfirmSheet
            open={confirmDelete}
            onClose={() => setConfirmDelete(false)}
            onConfirm={async () => {
              await deleteProject(project.id);
              void navigate('/projekte', { replace: true });
            }}
            title={`„${project.name}“ löschen?`}
            description="Das Projekt, seine Vorlagen, das Titelbild und die projektspezifischen Angaben werden gelöscht. Personen und Erlebnisse bleiben erhalten."
            confirmLabel="Projekt löschen"
            destructive
          />
        </div>
      )}
    </>
  );
}
