import { useState } from 'react';
import { Table2, ChartColumn } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import type { ComputedStat, StatResult } from '@/services/statistics/types';
import { BarList } from './charts/BarList';
import { ColumnChart } from './charts/ColumnChart';
import { fmt } from '@/services/statistics/compute';

function rowsOf(result: StatResult, viewId: string | undefined): [string, string][] {
  switch (result.kind) {
    case 'kpis':
    case 'summary':
      return result.items.map((i) => [i.label, i.value]);
    case 'bars':
      return [...result.items.map((i): [string, string] => [`${i.leading ? `${i.leading} ` : ''}${i.label}`, fmt(i.value)]), ...(result.rest ? [[result.rest.label, fmt(result.rest.value)] as [string, string]] : [])];
    case 'columns': {
      const view = result.views.find((v) => v.id === viewId) ?? result.views[0];
      return view?.items.map((i) => [i.longLabel, fmt(i.value)]) ?? [];
    }
    default:
      return [];
  }
}

/** Card wrapper with title, optional view switch and an accessible table view. */
export function StatCard({ stat }: { stat: ComputedStat }) {
  const { result } = stat;
  const [view, setView] = useState(result.kind === 'columns' ? result.views[0]?.id : undefined);
  const [table, setTable] = useState(false);
  const canTable = result.kind === 'bars' || result.kind === 'columns';

  return (
    <Card className="p-4" role="group" aria-label={stat.title}>
      <div className="mb-3 flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-[17px] font-semibold tracking-tight">{stat.title}</h3>
          {stat.description && <p className="text-[13px] text-muted">{stat.description}</p>}
        </div>
        {canTable && (
          <button
            type="button"
            onClick={() => setTable((t) => !t)}
            aria-label={table ? 'Als Diagramm anzeigen' : 'Als Tabelle anzeigen'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-fill text-muted active:bg-fill-strong"
          >
            {table ? <ChartColumn className="h-4 w-4" /> : <Table2 className="h-4 w-4" />}
          </button>
        )}
      </div>

      {result.kind === 'columns' && result.views.length > 1 && (
        <SegmentedControl<string> ariaLabel="Zeitraum" value={view ?? ''} onChange={setView} options={result.views.map((v) => ({ value: v.id, label: v.label }))} className="mb-3" />
      )}

      {table ? (
        <table className="w-full text-[15px]">
          <tbody>
            {rowsOf(result, view).map(([label, value]) => (
              <tr key={label} className="border-b border-separator last:border-b-0">
                <td className="py-1.5 pr-3">{label}</td>
                <td className="py-1.5 text-right font-semibold tabular">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : result.kind === 'kpis' || result.kind === 'summary' ? (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          {result.items.map((item) => (
            <div key={item.label}>
              <dt className="text-[13px] text-muted">{item.label}</dt>
              <dd className="text-[24px] font-bold leading-tight tracking-tight tabular">{item.value}</dd>
            </div>
          ))}
        </dl>
      ) : result.kind === 'bars' ? (
        <BarList items={result.items} unit={result.unit} rest={result.rest} showPercent={result.showPercent} />
      ) : result.kind === 'columns' ? (
        <ColumnChart key={view} items={(result.views.find((v) => v.id === view) ?? result.views[0])?.items ?? []} unit={result.unit} />
      ) : (
        <p className="text-[15px] text-muted">{result.message}</p>
      )}
    </Card>
  );
}
