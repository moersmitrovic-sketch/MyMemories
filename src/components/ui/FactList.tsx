import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Read-only label/value rows with the label above the value (iOS contact card style). */
export function FactList({ items, className }: { items: [string, ReactNode | null | undefined][]; className?: string }) {
  return (
    <div className={cn('overflow-hidden rounded-card bg-surface shadow-card', className)}>
      {items.map(([label, value], index) => (
        <div key={`${index}-${label}`} className="relative px-4 py-2.5 after:absolute after:inset-x-4 after:bottom-0 after:h-px after:bg-separator last:after:hidden">
          <p className="text-[13px] font-medium text-muted">{label}</p>
          <p className={cn('select-text break-words text-[17px]', !value && 'text-subtle')}>{value || '–'}</p>
        </div>
      ))}
    </div>
  );
}
