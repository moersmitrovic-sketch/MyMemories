import { useState } from 'react';
import { fmt } from '@/services/statistics/compute';
import type { ColumnView } from '@/services/statistics/types';

const HEIGHT = 150;
const TOP = 18;
const BOTTOM = 22;
const MAX_BAR = 24;

function niceMax(value: number): number {
  if (value <= 4) return Math.max(1, value);
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].map((s) => s * magnitude).find((s) => s * 4 >= value) ?? magnitude * 10;
  return Math.ceil(value / step) * step;
}

/**
 * Column chart for counts over time. Single series in the accent color, 4px rounded tops,
 * hairline grid, the maximum labelled directly; tap/hover shows a tooltip for any column.
 */
export function ColumnChart({ items, unit }: { items: ColumnView['items']; unit: [string, string] }) {
  const [active, setActive] = useState<number | null>(null);
  const width = 340;
  const max = niceMax(Math.max(...items.map((i) => i.value), 0));
  const plotH = HEIGHT - TOP - BOTTOM;
  const slot = width / items.length;
  const bar = Math.min(MAX_BAR, slot - 6);
  const maxIndex = items.reduce((best, item, i) => (item.value > (items[best]?.value ?? -1) ? i : best), 0);
  const y = (v: number) => TOP + plotH - (v / max) * plotH;
  const ticks = [0, max / 2, max].filter((t, i, arr) => arr.indexOf(t) === i && (Number.isInteger(t) || max > 4));
  const shown = active ?? null;
  const tooltip = shown !== null ? items[shown] : undefined;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${width} ${HEIGHT}`} className="w-full touch-pan-y select-none" role="img" aria-label={`Säulendiagramm, Maximum ${fmt(items[maxIndex]?.value ?? 0)} ${unit[1]}`} onMouseLeave={() => setActive(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={0} x2={width} y1={y(t)} y2={y(t)} stroke="var(--separator)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
            {t > 0 && (
              <text x={width} y={y(t) - 3} textAnchor="end" className="fill-[var(--muted)] text-[9px] tabular">
                {fmt(t)}
              </text>
            )}
          </g>
        ))}
        {items.map((item, i) => {
          const cx = slot * i + slot / 2;
          const h = item.value ? Math.max(3, (item.value / max) * plotH) : 0;
          const top = TOP + plotH - h;
          const r = Math.min(4, h, bar / 2);
          const d = h
            ? `M${cx - bar / 2},${TOP + plotH} V${top + r} Q${cx - bar / 2},${top} ${cx - bar / 2 + r},${top} H${cx + bar / 2 - r} Q${cx + bar / 2},${top} ${cx + bar / 2},${top + r} V${TOP + plotH} Z`
            : '';
          const dim = shown !== null && shown !== i;
          return (
            <g key={item.key}>
              {d && <path d={d} className="fill-accent transition-opacity" opacity={dim ? 0.35 : 1} />}
              {i === maxIndex && item.value > 0 && shown === null && (
                <text x={cx} y={top - 4} textAnchor="middle" className="fill-[var(--text)] text-[10px] font-semibold tabular">
                  {fmt(item.value)}
                </text>
              )}
              <text x={cx} y={HEIGHT - 6} textAnchor="middle" className="fill-[var(--muted)] text-[9px]">
                {item.label}
              </text>
              {/* Hit target: the whole slot, larger than the mark */}
              <rect
                x={slot * i}
                y={0}
                width={slot}
                height={HEIGHT}
                fill="transparent"
                onMouseEnter={() => setActive(i)}
                onClick={() => setActive(active === i ? null : i)}
                aria-label={`${item.longLabel}: ${fmt(item.value)}`}
              />
            </g>
          );
        })}
      </svg>
      {tooltip && (
        <div
          className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-lg bg-text px-2.5 py-1 text-[12px] font-medium whitespace-nowrap text-bg shadow-float"
          style={{ left: `${Math.min(85, Math.max(15, ((shown! + 0.5) / items.length) * 100))}%` }}
        >
          {tooltip.longLabel}: <span className="font-semibold tabular">{fmt(tooltip.value)}</span> {tooltip.value === 1 ? unit[0] : unit[1]}
        </div>
      )}
    </div>
  );
}
