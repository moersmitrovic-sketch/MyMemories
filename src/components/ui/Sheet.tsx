import { useEffect, useId, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/cn';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}

/** iOS style bottom sheet rendered as an accessible modal dialog. */
export function Sheet({ open, onClose, title, description, children, className }: SheetProps) {
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div className="absolute inset-0 animate-fade-in bg-black/40 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'relative w-full max-w-lg animate-sheet-up rounded-t-[28px] bg-surface-2 px-5 pb-safe pt-2 shadow-float sm:mb-8 sm:animate-fade-up sm:rounded-[28px]',
          className,
        )}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-fill-strong sm:hidden" aria-hidden />
        <h2 id={titleId} className="text-[20px] font-bold tracking-tight">
          {title}
        </h2>
        {description && <p className="mt-1 text-[15px] text-muted">{description}</p>}
        <div className="mb-5 mt-4">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
