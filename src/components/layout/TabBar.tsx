import { NavLink } from 'react-router';
import { ChartPie, Layers, LayoutGrid, Settings, Users, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';

interface Tab {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

export const TABS: Tab[] = [
  { to: '/', label: 'Übersicht', icon: LayoutGrid, end: true },
  { to: '/projekte', label: 'Projekte', icon: Layers },
  { to: '/personen', label: 'Personen', icon: Users },
  { to: '/statistiken', label: 'Statistiken', icon: ChartPie },
  { to: '/einstellungen', label: 'Einstellungen', icon: Settings },
];

export function TabBar() {
  return (
    <nav
      aria-label="Hauptnavigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-separator bg-elevated pb-safe backdrop-blur-xl backdrop-saturate-150"
    >
      <ul className="mx-auto flex max-w-2xl">
        {TABS.map(({ to, label, icon: Icon, end }) => (
          <li key={to} className="flex-1">
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center gap-[3px] pb-1 pt-2 text-[10px] font-medium transition-colors',
                  isActive ? 'text-accent' : 'text-muted active:text-text',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className="h-[25px] w-[25px]" strokeWidth={isActive ? 2.2 : 1.8} aria-hidden />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
