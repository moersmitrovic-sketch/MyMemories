import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useSearchParams } from 'react-router';
import { ChartPie } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { FilterChip } from '@/components/ui/FilterChip';
import { OptionPickerSheet } from '@/components/form/OptionPickerSheet';
import { EmptyState } from '@/components/ui/EmptyState';
import { getSettings } from '@/db/repositories/meta';
import { buildStatsContext, computeStatistics, loadStatisticsData } from '@/services/statistics/registry';
import type { ID } from '@/domain/types';
import { StatCard } from './StatCard';
import { CountryChallengeView } from './CountryChallengeView';

type Section = 'auswertungen' | 'laender';

export function StatisticsPage() {
  const [params, setParams] = useSearchParams();
  const section: Section = params.get('bereich') === 'laender' ? 'laender' : 'auswertungen';
  const projectId = params.get('projekt');
  const data = useLiveQuery(loadStatisticsData, []);
  const settings = useLiveQuery(getSettings, []);
  const [picker, setPicker] = useState(false);

  const update = (patch: { bereich?: Section; projekt?: ID | null }) => {
    const next = new URLSearchParams(params);
    if (patch.bereich !== undefined) {
      if (patch.bereich === 'auswertungen') next.delete('bereich');
      else next.set('bereich', patch.bereich);
    }
    if (patch.projekt !== undefined) {
      if (patch.projekt) next.set('projekt', patch.projekt);
      else next.delete('projekt');
    }
    setParams(next, { replace: true });
  };

  const project = projectId ? data?.projectsById.get(projectId) : undefined;
  const ctx = useMemo(() => (data ? buildStatsContext(data, project ? project.id : null, data.photoCount) : null), [data, project]);
  const stats = useMemo(() => (ctx ? computeStatistics(ctx) : null), [ctx]);

  return (
    <>
      <PageHeader title="Statistiken" />
      <SegmentedControl<Section>
        ariaLabel="Bereich"
        value={section}
        onChange={(bereich) => update({ bereich })}
        options={[
          { value: 'auswertungen', label: 'Auswertungen' },
          { value: 'laender', label: 'Länder-Challenge' },
        ]}
        className="mb-3"
      />
      <div className="mb-5 flex gap-2">
        <FilterChip label={project ? project.name : 'Alle Projekte'} active={Boolean(project)} onClick={() => setPicker(true)} onClear={() => update({ projekt: null })} />
      </div>

      {!data || !ctx || !stats || !settings ? (
        <div className="space-y-3">
          <div className="h-40 animate-pulse rounded-card bg-fill" />
          <div className="h-56 animate-pulse rounded-card bg-fill" />
        </div>
      ) : section === 'laender' ? (
        <div className="animate-fade-in">
          <CountryChallengeView persons={ctx.persons} basis={settings.challengeBasis} />
        </div>
      ) : ctx.persons.length === 0 && ctx.experiences.length === 0 ? (
        <EmptyState icon={ChartPie} title="Noch keine Daten" description="Sobald Personen und Erlebnisse gespeichert sind, erscheinen hier Auswertungen." />
      ) : (
        <div className="animate-fade-in space-y-4">
          {stats.builtIn.map((stat) => (
            <StatCard key={`${project?.id ?? 'all'}:${stat.id}`} stat={stat} />
          ))}
          {stats.fields.length > 0 && (
            <>
              <h2 className="px-1 pt-4 text-[22px] font-bold tracking-tight">Zusatzfelder</h2>
              {stats.fields.map((stat) => (
                <StatCard key={stat.id} stat={stat} />
              ))}
            </>
          )}
        </div>
      )}

      <OptionPickerSheet
        open={picker}
        title="Projekt"
        value={project?.id ?? null}
        options={[
          { value: null as ID | null, label: 'Alle Projekte' },
          ...(data?.projects ?? []).filter((p) => !p.archived).map((p) => ({ value: p.id as ID | null, label: p.name })),
        ]}
        onSelect={(projekt) => update({ projekt })}
        onClose={() => setPicker(false)}
      />
    </>
  );
}
