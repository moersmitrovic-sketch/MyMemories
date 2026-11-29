import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { useGoBack } from '@/hooks/useGoBack';
import { cn } from '@/lib/cn';

interface NavBarProps {
  title?: string;
  /** Left side: either a back button (with label) or a custom node */
  backLabel?: string;
  backTo?: string;
  left?: ReactNode;
  right?: ReactNode;
  className?: string;
}

/** Sticky, translucent iOS navigation bar for detail and form screens. */
export function NavBar({ title, backLabel, backTo, left, right, className }: NavBarProps) {
  const goBack = useGoBack(backTo ?? '/');
  return (
    <div
      className={cn(
        'sticky top-0 z-30 -mx-5 -mt-[env(safe-area-inset-top)] mb-2 grid grid-cols-[1fr_auto_1fr] items-center bg-bg/80 px-3 pt-safe backdrop-blur-xl backdrop-saturate-150',
        className,
      )}
    >
      <div className="flex h-11 items-center justify-start">
        {left ??
          (backLabel !== undefined && (
            <button
              type="button"
              onClick={goBack}
              className="-ml-1 flex items-center gap-0.5 rounded-lg px-1 py-1 text-[17px] text-accent active:opacity-60"
            >
              <ChevronLeft className="h-6 w-6" strokeWidth={2.4} />
              <span className="max-w-[9rem] truncate">{backLabel}</span>
            </button>
          ))}
      </div>
      <div className="max-w-[50vw] truncate text-center text-[17px] font-semibold">{title}</div>
      <div className="flex h-11 items-center justify-end gap-1">{right}</div>
    </div>
  );
}

export function NavTextButton({
  children,
  onClick,
  bold,
  disabled,
}: {
  children: ReactNode;
  onClick: () => void;
  bold?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn('rounded-lg px-2 py-1 text-[17px] text-accent active:opacity-60 disabled:opacity-35', bold && 'font-semibold')}
    >
      {children}
    </button>
  );
}
