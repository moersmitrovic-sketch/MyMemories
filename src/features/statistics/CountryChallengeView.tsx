import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ChevronRight, Search, UserPlus } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Avatar } from '@/components/ui/Avatar';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Sheet } from '@/components/ui/Sheet';
import { updateSettings } from '@/db/repositories/meta';
import { getCountry } from '@/lib/countries';
import { formatNumber, plural } from '@/lib/format';
import { personDisplayName, type ChallengeBasis, type Person } from '@/domain/types';
import { buildCountryChallenge, formatPercent } from '@/services/countryChallenge';
import { WorldMap } from './WorldMap';

const normalize = (v: string) => v.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function CountryChallengeView({ persons, basis }: { persons: Person[]; basis: ChallengeBasis }) {
  const challenge = useMemo(() => buildCountryChallenge(persons, basis), [persons, basis]);
  const counts = useMemo(() => new Map([...challenge.personsByCountry].map(([code, list]) => [code, list.length])), [challenge]);
  const [selected, setSelected] = useState<string | null>(null);
  const [list, setList] = useState<'represented' | 'missing'>('represented');
  const [query, setQuery] = useState('');
  const percent = formatPercent(challenge.ratio);
  const country = getCountry(selected);
  const selectedPersons = selected ? (challenge.personsByCountry.get(selected) ?? []) : [];

  const q = normalize(query.trim());
  const represented = challenge.represented.filter((r) => !q || normalize(r.country.name).includes(q));
  const missing = challenge.missing.filter((c) => !q || normalize(c.name).includes(q));

  return (
    <div className="space-y-5">
      {/* Hero: progress at a glance */}
      <Card className="relative overflow-hidden bg-[#0b0b0d] p-5 text-white shadow-float dark:bg-surface">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#f5b800]/20 blur-3xl" aria-hidden />
        <div className="relative grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center">
          <div>
            <p className="text-[40px] font-bold leading-none tracking-tight text-[#f5b800] tabular">
              {percent}
              <span className="text-[22px]">%</span>
            </p>
            <p className="mt-1.5 text-[15px] font-semibold text-white/60">Welt</p>
          </div>
          <ProgressRing value={challenge.ratio} size={88} stroke={12} className="text-[#f5b800]" label={`${percent} Prozent erreicht`} />
          <div>
            <p className="text-[40px] font-bold leading-none tracking-tight text-[#f5b800] tabular">{formatNumber(challenge.count)}</p>
            <p className="mt-1.5 text-[15px] font-semibold text-white/60">{challenge.count === 1 ? 'Land' : 'Länder'}</p>
          </div>
        </div>
        <div className="relative mt-5">
          <div className="h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuemin={0} aria-valuemax={challenge.total} aria-valuenow={challenge.count} aria-label="Fortschritt der Länder-Challenge">
            <div className="h-full rounded-full bg-[#f5b800] transition-[width] duration-1000 ease-[cubic-bezier(0.32,0.72,0,1)]" style={{ width: `${challenge.ratio * 100}%` }} />
          </div>
          <p className="mt-2 text-center text-[13px] text-white/60">
            {formatNumber(challenge.count)} von {challenge.total} {basis === 'sovereign' ? 'Staaten' : 'Ländern und Gebieten'} · noch {formatNumber(challenge.total - challenge.count)} offen
          </p>
        </div>
      </Card>

      {/* Map */}
      <Card className="overflow-hidden bg-[#0b0b0d] p-2 dark:bg-surface">
        <WorldMap
          counts={counts}
          selected={selected}
          onSelect={setSelected}
          footer={
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-white/60">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#f5b800]" />vertreten</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#2c2c2e] ring-1 ring-white/10" />noch offen</span>
              <span>Antippen zeigt Personen</span>
            </div>
          }
        />
      </Card>

      {/* Basis */}
      <section>
        <SegmentedControl<ChallengeBasis>
          ariaLabel="Bezugsgröße"
          value={basis}
          onChange={(challengeBasis) => void updateSettings({ challengeBasis })}
          options={[
            { value: 'sovereign', label: '195 Staaten' },
            { value: 'all', label: 'Alle 250 Gebiete' },
          ]}
        />
        <p className="mt-1.5 px-4 text-[13px] leading-snug text-muted">
          {basis === 'sovereign'
            ? '193 UN-Mitgliedstaaten plus Vatikanstadt und Palästina. Gebiete wie Puerto Rico oder Grönland werden angezeigt, zählen aber nicht mit.'
            : 'Alle ISO-3166-Codes inklusive abhängiger Gebiete sowie Kosovo.'}{' '}
          Grundlage ist das freiwillig eingetragene Land jeder Person.
        </p>
      </section>

      {/* Lists */}
      <section>
        <SegmentedControl<'represented' | 'missing'>
          ariaLabel="Länderliste"
          value={list}
          onChange={setList}
          options={[
            { value: 'represented', label: `Vertreten (${challenge.represented.length})` },
            { value: 'missing', label: `Fehlend (${challenge.missing.length})` },
          ]}
          className="mb-3"
        />
        <div className="mb-3 flex h-10 items-center gap-2 rounded-xl bg-fill px-3">
          <Search className="h-4 w-4 shrink-0 text-muted" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Land suchen" aria-label="Land suchen" className="h-full min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-muted" />
        </div>
        <Card className="overflow-hidden">
          {list === 'represented' ? (
            represented.length ? (
              represented.map(({ country: c, persons: list, counted }) => (
                <button key={c.code} type="button" onClick={() => setSelected(c.code)} className="group flex w-full items-center gap-3 pl-4 text-left active:bg-fill">
                  <span className="text-[24px]">{c.flag}</span>
                  <span className="flex min-h-[56px] min-w-0 flex-1 items-center gap-2 border-b border-separator py-2 pr-4 group-last:border-b-0">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[17px]">{c.name}</span>
                      <span className="block text-[13px] text-muted">
                        {plural(list.length, 'Person', 'Personen')}
                        {!counted && ' · zählt nicht (Gebiet)'}
                      </span>
                    </span>
                    <span className="flex -space-x-2">
                      {list.slice(0, 3).map((p) => (
                        <Avatar key={p.id} photoId={p.profilePhotoId} firstName={p.firstName || p.nickname} lastName={p.lastName} className="h-7 w-7 text-[28px] ring-2 ring-surface" />
                      ))}
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-subtle" strokeWidth={2.5} />
                  </span>
                </button>
              ))
            ) : (
              <p className="p-4 text-[15px] text-muted">{query ? 'Kein Land gefunden.' : 'Noch keine Länder vertreten. Trage bei Personen ihr Land ein.'}</p>
            )
          ) : missing.length ? (
            missing.map((c) => (
              <button key={c.code} type="button" onClick={() => setSelected(c.code)} className="group flex w-full items-center gap-3 pl-4 text-left active:bg-fill">
                <span className="text-[24px] opacity-70">{c.flag}</span>
                <span className="flex min-h-[48px] flex-1 items-center border-b border-separator pr-4 text-[17px] group-last:border-b-0">{c.name}</span>
              </button>
            ))
          ) : (
            <p className="p-4 text-[15px] text-muted">{query ? 'Kein Land gefunden.' : 'Alle Länder sind vertreten – Gratulation!'}</p>
          )}
        </Card>
      </section>

      <Sheet open={country !== undefined} onClose={() => setSelected(null)} title={country ? `${country.flag}  ${country.name}` : ''} description={selectedPersons.length ? plural(selectedPersons.length, 'Person', 'Personen') : 'Noch niemand aus diesem Land gespeichert.'}>
        {selectedPersons.length > 0 ? (
          <div className="max-h-[50dvh] overflow-y-auto rounded-2xl bg-surface">
            {selectedPersons.map((p) => (
              <Link key={p.id} to={`/personen/${p.id}`} className="group flex items-center gap-3 pl-4 active:bg-fill">
                <Avatar photoId={p.profilePhotoId} firstName={p.firstName || p.nickname} lastName={p.lastName} className="h-10 w-10 text-[40px]" />
                <span className="flex min-h-[56px] flex-1 items-center gap-2 border-b border-separator pr-4 group-last:border-b-0">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[17px]">{personDisplayName(p)}</span>
                    {p.city && <span className="block truncate text-[13px] text-muted">{p.city}</span>}
                  </span>
                  <ChevronRight className="h-4 w-4 text-subtle" strokeWidth={2.5} />
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <Link to="/personen/neu" className="flex h-13 items-center justify-center gap-2 rounded-2xl bg-accent/12 text-[17px] font-semibold text-accent active:scale-[0.98]">
            <UserPlus className="h-5 w-5" /> Person hinzufügen
          </Link>
        )}
      </Sheet>
    </div>
  );
}
