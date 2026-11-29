import { useMemo, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useSearchParams } from 'react-router';
import { ChevronRight, Search, X } from 'lucide-react';
import { NavBar } from '@/components/ui/NavBar';
import { Card } from '@/components/ui/Card';
import { Avatar } from '@/components/ui/Avatar';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProjectIcon } from '@/features/projects/components/ProjectIcon';
import { getProjectColor } from '@/domain/projectAppearance';
import { personDisplayName } from '@/domain/types';
import { formatShortDate } from '@/lib/format';
import { loadSearchData, searchAll } from '@/services/search';

const MAX_PER_SECTION = 30;

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const data = useLiveQuery(loadSearchData, []);
  const results = useMemo(() => (data ? searchAll(data, query) : null), [data, query]);

  return (
    <>
      <NavBar backLabel="Zurück" backTo="/" title="Suche" />
      <div className="mb-5 mt-2 flex h-11 items-center gap-2 rounded-xl bg-fill px-3">
        <Search className="h-5 w-5 shrink-0 text-muted" />
        <input
          type="search"
          value={query}
          autoFocus
          enterKeyHint="search"
          onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })}
          placeholder="Personen, Erlebnisse, Projekte …"
          aria-label="Alles durchsuchen"
          className="h-full min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button type="button" aria-label="Suche leeren" onClick={() => setParams({}, { replace: true })} className="text-muted">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {!query.trim() ? (
        <Card className="p-5">
          <p className="text-[15px] leading-snug text-muted">
            Durchsucht Namen, Spitznamen, Länder, Orte, Projekte, Erlebnisse, Notizen, Projektnotizen und alle Zusatzfelder –
            auch archivierte. Mehrere Wörter werden kombiniert, z. B. „Lissabon Kaffee“.
          </p>
        </Card>
      ) : results && results.total === 0 ? (
        <EmptyState icon={Search} title="Keine Treffer" description={`Nichts gefunden für „${query}“.`} />
      ) : (
        results && (
          <div className="animate-fade-in space-y-7">
            <p className="px-1 text-[13px] font-medium text-muted">{results.total} Treffer</p>
            <ResultSection title="Personen" count={results.persons.length}>
              {results.persons.slice(0, MAX_PER_SECTION).map(({ item, matchedIn }) => (
                <ResultRow key={item.id} to={`/personen/${item.id}`} title={personDisplayName(item)} matchedIn={matchedIn}
                  leading={<Avatar photoId={item.profilePhotoId} firstName={item.firstName || item.nickname} lastName={item.lastName} className="h-10 w-10 text-[40px]" />} />
              ))}
            </ResultSection>
            <ResultSection title="Erlebnisse" count={results.experiences.length}>
              {results.experiences.slice(0, MAX_PER_SECTION).map(({ item, matchedIn }) => (
                <ResultRow key={item.id} to={`/erlebnisse/${item.id}`} title={item.title} subtitle={formatShortDate(item.date)} matchedIn={matchedIn} />
              ))}
            </ResultSection>
            <ResultSection title="Projekte" count={results.projects.length}>
              {results.projects.slice(0, MAX_PER_SECTION).map(({ item, matchedIn }) => (
                <ResultRow key={item.id} to={`/projekte/${item.id}`} title={item.name} matchedIn={matchedIn}
                  leading={
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl text-white" style={{ background: getProjectColor(item.color).value }}>
                      <ProjectIcon icon={item.icon} className="h-5 w-5" />
                    </span>
                  } />
              ))}
            </ResultSection>
          </div>
        )
      )}
    </>
  );
}

function ResultSection({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  if (!count) return null;
  return (
    <section aria-label={title}>
      <h2 className="mb-2 px-1 text-[20px] font-bold tracking-tight">
        {title} <span className="text-[15px] font-medium text-muted">{count}</span>
      </h2>
      <Card className="overflow-hidden">{children}</Card>
      {count > MAX_PER_SECTION && <p className="mt-1.5 px-4 text-[13px] text-muted">Die ersten {MAX_PER_SECTION} Treffer – verfeinere die Suche.</p>}
    </section>
  );
}

function ResultRow({ to, title, subtitle, matchedIn, leading }: { to: string; title: string; subtitle?: string; matchedIn: string[]; leading?: ReactNode }) {
  return (
    <Link to={to} className="group flex items-center gap-3 pl-4 active:bg-fill">
      {leading}
      <span className="flex min-h-[60px] min-w-0 flex-1 items-center gap-2 border-b border-separator py-2.5 pr-4 group-last:border-b-0">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] font-medium">{title}</span>
          <span className="block truncate text-[13px] text-muted">
            {[subtitle, matchedIn.length ? `Treffer in: ${matchedIn.slice(0, 3).join(', ')}` : null].filter(Boolean).join(' · ')}
          </span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-subtle" strokeWidth={2.5} />
      </span>
    </Link>
  );
}
