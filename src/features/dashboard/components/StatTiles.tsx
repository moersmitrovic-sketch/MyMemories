import { Link } from 'react-router';
import { CalendarHeart, Layers, Users, type LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { formatNumber } from '@/lib/format';
import type { DashboardSummary } from '@/services/dashboard';

function StatTile({ icon: Icon, label, value, to }: { icon: LucideIcon; label: string; value: number; to: string }) {
  return (
    <Link to={to} className="block transition-transform active:scale-[0.97]">
      <Card className="flex h-full flex-col justify-between p-4">
        <Icon className="h-5 w-5 text-muted" strokeWidth={2} />
        <div className="mt-5">
          <p className="text-[28px] font-bold leading-none tracking-tight tabular">{formatNumber(value)}</p>
          <p className="mt-1.5 text-[13px] font-medium text-muted">{label}</p>
        </div>
      </Card>
    </Link>
  );
}

export function StatTiles({ summary }: { summary: DashboardSummary }) {
  const { totals, challenge } = summary;
  const ratio = challenge.total ? challenge.represented / challenge.total : 0;
  const percent = Math.round(ratio * 1000) / 10;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-3">
        <StatTile icon={Users} label="Personen" value={totals.persons} to="/personen" />
        <StatTile icon={CalendarHeart} label="Erlebnisse" value={totals.experiences} to="/erlebnisse" />
        <StatTile icon={Layers} label="Projekte" value={totals.projects} to="/projekte" />
      </div>
      <Link to="/statistiken?bereich=laender" className="block transition-transform active:scale-[0.985]">
        <Card className="relative overflow-hidden bg-[#0b0b0d] p-5 text-white shadow-float dark:bg-surface">
          <div
            className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#f5b800]/25 blur-3xl"
            aria-hidden
          />
          <div className="relative flex items-center gap-5">
            <div className="flex-1">
              <p className="text-[13px] font-semibold uppercase tracking-wide text-white/60">Länder-Challenge</p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-[40px] font-bold leading-none tracking-tight text-[#f5b800] tabular">
                  {formatNumber(totals.countries)}
                </span>
                <span className="text-[17px] font-semibold text-white/90">
                  {totals.countries === 1 ? 'Land' : 'Länder'}
                </span>
              </div>
              <p className="mt-2 text-[13px] text-white/60">
                {formatNumber(challenge.represented)} von {challenge.total} {challenge.total === 195 ? 'Staaten' : 'Gebieten'} · {percent.toLocaleString('de-DE')} %
              </p>
            </div>
            <ProgressRing
              value={ratio}
              size={76}
              stroke={10}
              className="shrink-0 text-[#f5b800]"
              label={`${percent} Prozent der Staaten vertreten`}
            />
          </div>
        </Card>
      </Link>
    </div>
  );
}
