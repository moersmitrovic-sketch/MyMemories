import { useEffect, useRef, useState } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/cn';
import { getCountry } from '@/lib/countries';

interface MapData {
  width: number;
  height: number;
  countries: Record<string, string>;
  unassigned: string;
  markers: Record<string, number[]>;
}

interface WorldMapProps {
  /** Country code → number of persons */
  counts: Map<string, number>;
  selected: string | null;
  onSelect: (code: string) => void;
  className?: string;
  /** Rendered left of the zoom controls below the map (e.g. a legend). */
  footer?: React.ReactNode;
}

const LAND = '#2c2c2e';
const REPRESENTED = '#f5b800';
const SELECTED = '#ffd95c';
const MAX_ZOOM = 12;

let cache: Promise<MapData> | null = null;
/** The geometry (~130 KB gzip) is a separate, lazily loaded chunk – also precached for offline use. */
function loadMap(): Promise<MapData> {
  cache ??= import('@/data/world-map.json').then((m) => m.default as MapData);
  return cache;
}

interface View {
  k: number;
  x: number;
  y: number;
}

/** Interactive, fully offline world map (pre-projected Natural Earth geometry). */
export function WorldMap({ counts, selected, onSelect, className, footer }: WorldMapProps) {
  const [map, setMap] = useState<MapData | null>(null);
  const [view, setView] = useState<View>({ k: 1, x: 0, y: 0 });
  const svgRef = useRef<SVGSVGElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ moved: number; startDist?: number; startView?: View }>({ moved: 0 });

  useEffect(() => {
    let active = true;
    void loadMap().then((data) => active && setMap(data));
    return () => {
      active = false;
    };
  }, []);

  if (!map) return <div className={cn('aspect-[1000/447] animate-pulse rounded-2xl bg-white/5', className)} />;

  const clamp = (v: View): View => {
    const k = Math.min(MAX_ZOOM, Math.max(1, v.k));
    return { k, x: Math.min(0, Math.max(map.width * (1 - k), v.x)), y: Math.min(0, Math.max(map.height * (1 - k), v.y)) };
  };

  /** Converts client pixels to SVG units. */
  const scale = () => map.width / (svgRef.current?.getBoundingClientRect().width || map.width);
  const toSvg = (clientX: number, clientY: number) => {
    const rect = svgRef.current!.getBoundingClientRect();
    return { x: (clientX - rect.left) * scale(), y: (clientY - rect.top) * scale() };
  };

  const zoomAt = (factor: number, cx = map.width / 2, cy = map.height / 2) =>
    setView((v) => {
      const k = Math.min(MAX_ZOOM, Math.max(1, v.k * factor));
      const ratio = k / v.k;
      return clamp({ k, x: cx - (cx - v.x) * ratio, y: cy - (cy - v.y) * ratio });
    });

  const distance = () => {
    const [a, b] = [...pointers.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };

  const markerRadius = 3.2 / Math.sqrt(view.k);

  return (
    <div className={className}>
      <div className="overflow-hidden rounded-2xl">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${map.width} ${map.height}`}
        className="block w-full select-none"
        style={{ touchAction: view.k > 1 ? 'none' : 'pan-y' }}
        role="img"
        aria-label="Weltkarte der vertretenen Länder"
        onWheel={(e) => {
          if (!e.ctrlKey && Math.abs(e.deltaY) < 4) return;
          const p = toSvg(e.clientX, e.clientY);
          zoomAt(e.deltaY < 0 ? 1.25 : 0.8, p.x, p.y);
        }}
        onPointerDown={(e) => {
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          gesture.current = { moved: 0, startDist: pointers.current.size === 2 ? distance() : undefined, startView: view };
        }}
        onPointerMove={(e) => {
          const previous = pointers.current.get(e.pointerId);
          if (!previous) return;
          const next = { x: e.clientX, y: e.clientY };
          pointers.current.set(e.pointerId, next);
          gesture.current.moved += Math.hypot(next.x - previous.x, next.y - previous.y);
          if (pointers.current.size === 2 && gesture.current.startDist) {
            const [a, b] = [...pointers.current.values()];
            const center = toSvg((a!.x + b!.x) / 2, (a!.y + b!.y) / 2);
            const factor = distance() / gesture.current.startDist;
            const start = gesture.current.startView!;
            const k = Math.min(MAX_ZOOM, Math.max(1, start.k * factor));
            setView(clamp({ k, x: center.x - (center.x - start.x) * (k / start.k), y: center.y - (center.y - start.y) * (k / start.k) }));
          } else if (pointers.current.size === 1 && view.k > 1) {
            const s = scale();
            setView((v) => clamp({ ...v, x: v.x + (next.x - previous.x) * s, y: v.y + (next.y - previous.y) * s }));
          }
        }}
        onPointerUp={(e) => pointers.current.delete(e.pointerId)}
        onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
        onClick={(e) => {
          if (gesture.current.moved > 8) return; // was a drag, not a tap
          const code = (e.target as Element).getAttribute('data-code');
          if (code) onSelect(code);
        }}
      >
        <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
          <path d={map.unassigned} fill={LAND} />
          {Object.entries(map.countries).map(([code, d]) => {
            const represented = counts.has(code);
            return (
              <path
                key={code}
                d={d}
                data-code={code}
                fill={code === selected ? SELECTED : represented ? REPRESENTED : LAND}
                stroke="#0b0b0d"
                strokeWidth={0.6}
                vectorEffect="non-scaling-stroke"
                className="cursor-pointer transition-[fill] duration-300"
              >
                <title>{getCountry(code)?.name ?? code}</title>
              </path>
            );
          })}
          {Object.entries(map.markers).map(([code, [cx = 0, cy = 0]]) => {
            const represented = counts.has(code);
            return (
              <g key={code}>
                {(represented || code === selected) && (
                  <circle cx={cx} cy={cy} r={markerRadius} fill={code === selected ? SELECTED : REPRESENTED} stroke="#0b0b0d" strokeWidth={1.5} vectorEffect="non-scaling-stroke" pointerEvents="none" />
                )}
                {/* Generous invisible tap target for micro states */}
                <circle cx={cx} cy={cy} r={markerRadius * 2.4} fill="transparent" data-code={code}>
                  <title>{getCountry(code)?.name ?? code}</title>
                </circle>
              </g>
            );
          })}
        </g>
      </svg>
      </div>
      <div className="flex items-center gap-2 px-2 pt-2">
        <div className="min-w-0 flex-1">{footer}</div>
        <MapButton label="Hineinzoomen" onClick={() => zoomAt(1.6)}>
          <Plus className="h-4 w-4" />
        </MapButton>
        <MapButton label="Herauszoomen" onClick={() => zoomAt(1 / 1.6)} disabled={view.k <= 1}>
          <Minus className="h-4 w-4" />
        </MapButton>
        {view.k > 1 && (
          <MapButton label="Ansicht zurücksetzen" onClick={() => setView({ k: 1, x: 0, y: 0 })}>
            <RotateCcw className="h-4 w-4" />
          </MapButton>
        )}
      </div>
    </div>
  );
}

function MapButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md active:bg-white/25 disabled:opacity-30"
    >
      {children}
    </button>
  );
}
