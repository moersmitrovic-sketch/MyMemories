import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';

export function ListGroup({ title, footer, children, className }: { title?: string; footer?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('mb-7', className)}>
      {title && <h2 className="mb-1.5 px-4 text-[13px] font-medium uppercase tracking-wide text-muted">{title}</h2>}
      <div className="overflow-hidden rounded-card bg-surface shadow-card">{children}</div>
      {footer && <p className="mt-1.5 px-4 text-[13px] leading-snug text-muted">{footer}</p>}
    </section>
  );
}

interface ListRowProps {
  icon?: LucideIcon;
  iconClassName?: string;
  label: ReactNode;
  detail?: ReactNode;
  to?: string;
  onClick?: () => void;
  disabled?: boolean;
  destructive?: boolean;
  trailing?: ReactNode;
}

export function ListRow({ icon: Icon, iconClassName, label, detail, to, onClick, disabled, destructive, trailing }: ListRowProps) {
  const interactive = Boolean(to || onClick) && !disabled;
  const content = (
    <>
      {Icon && (
        <span className={cn('flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[8px] bg-muted text-white', iconClassName)}>
          <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
        </span>
      )}
      <span className="flex min-h-[52px] min-w-0 flex-1 items-center gap-3 border-b border-separator py-2.5 pr-4 group-last:border-b-0">
        <span className={cn('min-w-0 flex-1 text-[17px]', destructive && 'text-danger', disabled && 'text-subtle')}>{label}</span>
        {detail !== undefined && <span className="shrink-0 truncate text-[17px] text-muted tabular">{detail}</span>}
        {trailing}
        {interactive && to && <ChevronRight className="h-4 w-4 shrink-0 text-subtle" strokeWidth={2.5} />}
      </span>
    </>
  );
  const className = cn(
    'group flex w-full items-center gap-3 pl-4 text-left transition-colors',
    interactive && 'active:bg-fill',
  );
  if (to && !disabled) {
    return (
      <Link to={to} className={className}>
        {content}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} disabled={disabled} className={className}>
        {content}
      </button>
    );
  }
  return <div className={className}>{content}</div>;
}
