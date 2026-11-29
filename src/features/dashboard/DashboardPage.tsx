import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarHeart, CalendarPlus, Plus, UserPlus, Users } from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { SecurityBanner } from '@/components/layout/SecurityBanner';
import { SearchButton } from '@/components/layout/SearchButton';
import { useQuickAdd } from '@/components/layout/QuickAdd';
import { loadDashboardSummary } from '@/services/dashboard';
import { formatToday } from '@/lib/format';
import { ProjectTile } from '@/features/projects/components/ProjectTile';
import { StatTiles } from './components/StatTiles';
import { ExperienceList } from '@/features/experiences/components/ExperienceList';
import { RecentPersons } from './components/RecentPersons';
import { WelcomeCard } from './components/WelcomeCard';

export function DashboardPage() {
  const summary = useLiveQuery(loadDashboardSummary, []);
  const quickAdd = useQuickAdd();
  // Keeps the welcome card visible while demo data is being imported step by step.
  const [importing, setImporting] = useState(false);

  return (
    <>
      <PageHeader
        eyebrow={formatToday()}
        title="Übersicht"
        actions={
          <>
            <SearchButton />
            <Button size="icon" onClick={quickAdd.open} aria-label="Hinzufügen" className="h-10 w-10">
              <Plus className="h-5 w-5" strokeWidth={2.5} />
            </Button>
          </>
        }
      />
      <SecurityBanner />

      {!summary ? (
        <DashboardSkeleton />
      ) : importing ||
        (summary.totals.persons === 0 && summary.totals.projects === 0 && summary.totals.experiences === 0) ? (
        <WelcomeCard onCreate={quickAdd.open} busy={importing} onBusyChange={setImporting} />
      ) : (
        <div className="space-y-9">
          <section className="animate-fade-up">
            <StatTiles summary={summary} />
            <div className="mt-3 grid grid-cols-2 gap-3">
              <QuickAction to="/personen/neu" icon={<UserPlus className="h-5 w-5" />} label="Person" />
              <QuickAction to="/erlebnisse/neu" icon={<CalendarPlus className="h-5 w-5" />} label="Erlebnis" />
            </div>
          </section>

          <section className="animate-fade-up [animation-delay:60ms]">
            <SectionHeader title="Projekte" to="/projekte" />
            {summary.projects.length === 0 ? (
              <Card>
                <EmptyState icon={CalendarHeart} title="Noch keine Projekte" description="Projekte bündeln Personen und Erlebnisse, z. B. „Reisen“ oder „Sport“." />
              </Card>
            ) : (
              <div className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-5 px-5 pb-2 scrollbar-none">
                {summary.projects.map(({ project, personCount, experienceCount }) => (
                  <ProjectTile
                    key={project.id}
                    project={project}
                    personCount={personCount}
                    experienceCount={experienceCount}
                    className="h-60 w-[78%] max-w-[340px] shrink-0 snap-start"
                  />
                ))}
              </div>
            )}
          </section>

          <section className="animate-fade-up [animation-delay:120ms]">
            <SectionHeader title="Neue Erlebnisse" to="/erlebnisse" />
            {summary.recentExperiences.length === 0 ? (
              <Card>
                <EmptyState icon={CalendarHeart} title="Noch keine Erlebnisse" description="Halte gemeinsame Momente mit Datum, Ort und Fotos fest." />
              </Card>
            ) : (
              <ExperienceList
                experiences={summary.recentExperiences}
                personsById={summary.personsById}
                projectsById={summary.projectsById}
              />
            )}
          </section>

          <section className="animate-fade-up [animation-delay:180ms]">
            <SectionHeader title="Zuletzt bearbeitet" to="/personen" />
            {summary.recentPersons.length === 0 ? (
              <Card>
                <EmptyState icon={Users} title="Noch keine Personen" />
              </Card>
            ) : (
              <RecentPersons persons={summary.recentPersons} />
            )}
          </section>
        </div>
      )}
    </>
  );
}

function QuickAction({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return (
    <Link
      to={to}
      className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-accent/12 text-[15px] font-semibold text-accent transition-transform active:scale-[0.97]"
    >
      {icon}
      {label} hinzufügen
    </Link>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Wird geladen">
      <div className="grid grid-cols-3 gap-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-[112px] animate-pulse rounded-card bg-fill" />
        ))}
      </div>
      <div className="h-[124px] animate-pulse rounded-card bg-fill" />
      <div className="h-60 animate-pulse rounded-card bg-fill" />
    </div>
  );
}
