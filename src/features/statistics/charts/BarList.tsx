import { Link } from 'react-router';
import { fmt } from '@/services/statistics/compute';
import type { BarItem } from '@/services/statistics/types';

interface BarListProps {
  items: BarItem[];
  unit: [string, string];
  rest?: { label: string; value: number };
  showPercent?: boolean;
}

/**
 * Ranked horizontal bars (single series → one hue, no legend). Value at the bar tip,
 * bars grow from one baseline, max. 12px thick with a rounded data end.
 */
export function BarList({ items, unit, rest, showPercent }: BarListProps) {
  const max = Math.max(1, ...items.map((i) => i.value));
  const total = items.reduce((sum, i) => sum + i.value, 0) + (rest?.value ?? 0);
  return (
    <ul className="space-y-2.5">
      {items.map((item) => {
        const width = item.value ? Math.max(2, (item.value / max) * 100) : 0;
        const percent = total ? Math.round((item.value / total) * 100) : 0;
        const label = (
          <span className="flex min-w-0 items-center gap-1.5 text-[15px]">
            {item.leading && <span aria-hidden>{item.leading}</span>}
            <span className="truncate">{item.label}</span>
          </span>
        );
        const title = `${item.label}: ${fmt(item.value)} ${item.value === 1 ? unit[0] : unit[1]}${showPercent ? ` (${percent} %)` : ''}`;
        const row = (
          <div className="grid grid-cols-[minmax(0,42%)_1fr] items-center gap-3" title={title}>
            {label}
            <div className="flex items-center gap-2">
              <div className="h-3 min-w-0 flex-1">
                <div className="h-full rounded-r-[4px] bg-accent transition-[width] duration-700 ease-[cubic-bezier(0.32,0.72,0,1)]" style={{ width: `${width}%` }} />
              </div>
              <span className="w-12 shrink-0 text-right text-[13px] font-semibold tabular">
                {fmt(item.value)}
                {showPercent && <span className="block text-[11px] font-normal text-muted">{percent} %</span>}
              </span>
            </div>
          </div>
        );
        return (
          <li key={item.key} aria-label={title}>
            {item.to ? (
              <Link to={item.to} className="block rounded-lg active:bg-fill">
                {row}
              </Link>
            ) : (
              row
            )}
          </li>
        );
      })}
      {rest && rest.value > 0 && (
        <li className="flex justify-between pt-1 text-[13px] text-muted">
          <span>{rest.label}</span>
          <span className="tabular">{fmt(rest.value)}</span>
        </li>
      )}
    </ul>
  );
}
