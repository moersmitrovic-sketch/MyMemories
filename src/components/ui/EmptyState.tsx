import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-10 text-center', className)}>
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-fill">
        <Icon className="h-7 w-7 text-muted" strokeWidth={1.75} />
      </div>
      <h3 className="text-[17px] font-semibold">{title}</h3>
      {description && <p className="mt-1 max-w-xs text-[15px] leading-snug text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
