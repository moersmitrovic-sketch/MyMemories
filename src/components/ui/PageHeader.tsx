import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface PageHeaderProps {
  title: string;
  eyebrow?: string;
  actions?: ReactNode;
  className?: string;
}

/** iOS style large title header. */
export function PageHeader({ title, eyebrow, actions, className }: PageHeaderProps) {
  return (
    <header className={cn('flex items-end justify-between gap-4 pb-5 pt-4', className)}>
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-0.5 text-[13px] font-semibold uppercase tracking-wide text-muted">{eyebrow}</p>
        )}
        <h1 className="truncate text-[34px] font-bold leading-tight tracking-tight">{title}</h1>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2 pb-1">{actions}</div>}
    </header>
  );
}
