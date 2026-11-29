import { cn } from '@/lib/cn';

export const PROFILE_TABS = [
  { id: 'uebersicht', label: 'Übersicht' },
  { id: 'stammdaten', label: 'Stammdaten' },
  { id: 'erlebnisse', label: 'Erlebnisse' },
  { id: 'fotos', label: 'Fotos' },
  { id: 'projekte', label: 'Projekte' },
  { id: 'notizen', label: 'Notizen' },
  { id: 'statistiken', label: 'Statistiken' },
] as const;

export type ProfileTabId = (typeof PROFILE_TABS)[number]['id'];

export function isProfileTab(value: string | null): value is ProfileTabId {
  return PROFILE_TABS.some((t) => t.id === value);
}

/** Horizontally scrolling pill tabs, sticky below the navigation bar. */
export function ProfileTabs({ value, onChange, counts }: { value: ProfileTabId; onChange: (id: ProfileTabId) => void; counts: Partial<Record<ProfileTabId, number>> }) {
  return (
    <div className="sticky top-[calc(env(safe-area-inset-top)+2.75rem)] z-20 -mx-5 mb-5 bg-bg/80 py-2 backdrop-blur-xl">
      <div role="tablist" aria-label="Profilbereiche" className="flex gap-2 overflow-x-auto px-5 scrollbar-none">
        {PROFILE_TABS.map((tab) => {
          const active = tab.id === value;
          const count = counts[tab.id];
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(tab.id)}
              className={cn(
                'flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-[15px] font-medium transition-colors',
                active ? 'bg-text text-bg' : 'bg-fill text-text active:bg-fill-strong',
              )}
            >
              {tab.label}
              {count ? <span className={cn('text-[13px] tabular', active ? 'opacity-70' : 'text-muted')}>{count}</span> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
