import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ChevronRight } from 'lucide-react';

interface SectionHeaderProps {
  title: string;
  to?: string;
  linkLabel?: string;
  action?: ReactNode;
}

export function SectionHeader({ title, to, linkLabel = 'Alle', action }: SectionHeaderProps) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-[22px] font-bold tracking-tight">{title}</h2>
      {action}
      {to && (
        <Link to={to} className="flex items-center gap-0.5 text-[15px] font-medium text-accent active:opacity-60">
          {linkLabel}
          <ChevronRight className="h-4 w-4" strokeWidth={2.5} />
        </Link>
      )}
    </div>
  );
}
