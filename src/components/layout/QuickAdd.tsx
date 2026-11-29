import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { CalendarPlus, ChevronRight, FolderPlus, UserPlus, type LucideIcon } from 'lucide-react';
import { Sheet } from '@/components/ui/Sheet';

interface QuickAddContextValue {
  open: () => void;
}

const QuickAddContext = createContext<QuickAddContextValue | null>(null);

const ACTIONS: { to: string; label: string; description: string; icon: LucideIcon }[] = [
  { to: '/personen/neu', label: 'Person hinzufügen', description: 'Stammdaten, Foto und Projekte', icon: UserPlus },
  { to: '/erlebnisse/neu', label: 'Erlebnis hinzufügen', description: 'Moment mit Datum, Ort und Bildern', icon: CalendarPlus },
  { to: '/projekte/neu', label: 'Projekt erstellen', description: 'Eigener Bereich mit Vorlagen', icon: FolderPlus },
];

export function QuickAddProvider({ children }: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  const navigate = useNavigate();
  const open = useCallback(() => setOpen(true), []);
  const close = useCallback(() => setOpen(false), []);
  const value = useMemo(() => ({ open }), [open]);

  return (
    <QuickAddContext.Provider value={value}>
      {children}
      <Sheet open={isOpen} onClose={close} title="Hinzufügen">
        <div className="overflow-hidden rounded-2xl bg-surface">
          {ACTIONS.map(({ to, label, description, icon: Icon }) => (
            <button
              key={to}
              type="button"
              onClick={() => {
                close();
                void navigate(to);
              }}
              className="group flex w-full items-center gap-3.5 pl-4 text-left active:bg-fill"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/12 text-accent">
                <Icon className="h-5 w-5" strokeWidth={2} />
              </span>
              <span className="flex flex-1 items-center gap-2 border-b border-separator py-3.5 pr-4 group-last:border-b-0">
                <span className="flex-1">
                  <span className="block text-[17px] font-medium">{label}</span>
                  <span className="block text-[13px] text-muted">{description}</span>
                </span>
                <ChevronRight className="h-4 w-4 text-subtle" strokeWidth={2.5} />
              </span>
            </button>
          ))}
        </div>
      </Sheet>
    </QuickAddContext.Provider>
  );
}

export function useQuickAdd(): QuickAddContextValue {
  const context = useContext(QuickAddContext);
  if (!context) throw new Error('useQuickAdd must be used inside QuickAddProvider');
  return context;
}
