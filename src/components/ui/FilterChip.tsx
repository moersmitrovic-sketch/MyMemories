import { ChevronDown, X } from 'lucide-react';
import { cn } from '@/lib/cn';

interface FilterChipProps {
  label: string;
  active: boolean;
  onClick: () => void;
  onClear?: () => void;
  /** Toggle chips switch on/off directly instead of opening a picker. */
  toggle?: boolean;
}

/** Pill used in horizontal filter bars. */
export function FilterChip({ label, active, onClick, onClear, toggle }: FilterChipProps) {
  return (
    <span className={cn('flex h-9 shrink-0 items-center rounded-full text-[15px] font-medium', active ? 'bg-accent-solid text-accent-contrast' : 'bg-fill text-text')}>
      <button type="button" onClick={onClick} aria-pressed={toggle ? active : undefined} className="flex h-full items-center gap-1 pl-3.5 pr-3">
        {label}
        {!toggle && !active && <ChevronDown className="h-4 w-4 opacity-60" />}
      </button>
      {active && onClear && (
        <button type="button" onClick={onClear} aria-label={`Filter ${label} entfernen`} className="-ml-1.5 flex h-full items-center pr-3">
          <X className="h-4 w-4" />
        </button>
      )}
    </span>
  );
}
