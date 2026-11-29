import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { PhotoImage } from './PhotoImage';
import type { ID } from '@/domain/types';

interface PhotoLightboxProps {
  photoIds: ID[];
  index: number | null;
  onIndexChange: (index: number | null) => void;
  actions?: (photoId: ID) => ReactNode;
  caption?: (photoId: ID) => string | undefined;
}

/** Full screen photo viewer with swipe and keyboard navigation. */
export function PhotoLightbox({ photoIds, index, onIndexChange, actions, caption }: PhotoLightboxProps) {
  const touchStart = useRef<number | null>(null);
  const open = index !== null && photoIds.length > 0;
  const current = open ? Math.min(index, photoIds.length - 1) : 0;
  const photoId = open ? photoIds[current] : undefined;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onIndexChange(null);
      if (e.key === 'ArrowRight') onIndexChange(Math.min(current + 1, photoIds.length - 1));
      if (e.key === 'ArrowLeft') onIndexChange(Math.max(current - 1, 0));
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, current, photoIds.length, onIndexChange]);

  if (!open || !photoId) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Fotoansicht"
      className="fixed inset-0 z-50 flex animate-fade-in flex-col bg-black text-white"
      onTouchStart={(e) => (touchStart.current = e.touches[0]?.clientX ?? null)}
      onTouchEnd={(e) => {
        const start = touchStart.current;
        const end = e.changedTouches[0]?.clientX;
        touchStart.current = null;
        if (start === null || end === undefined) return;
        if (end - start > 60 && current > 0) onIndexChange(current - 1);
        if (start - end > 60 && current < photoIds.length - 1) onIndexChange(current + 1);
      }}
    >
      <div className="flex items-center justify-between px-3 pt-safe">
        <button type="button" onClick={() => onIndexChange(null)} aria-label="Schließen" className="flex h-11 w-11 items-center justify-center rounded-full active:bg-white/10">
          <X className="h-6 w-6" />
        </button>
        <span className="text-[15px] font-semibold tabular">
          {current + 1} von {photoIds.length}
        </span>
        <span className="w-11" />
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center">
        <PhotoImage key={photoId} photoId={photoId} variant="full" className="max-h-full max-w-full object-contain" />
        {current > 0 && (
          <button type="button" onClick={() => onIndexChange(current - 1)} aria-label="Vorheriges Foto" className="absolute left-2 hidden h-11 w-11 items-center justify-center rounded-full bg-white/10 sm:flex">
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}
        {current < photoIds.length - 1 && (
          <button type="button" onClick={() => onIndexChange(current + 1)} aria-label="Nächstes Foto" className="absolute right-2 hidden h-11 w-11 items-center justify-center rounded-full bg-white/10 sm:flex">
            <ChevronRight className="h-6 w-6" />
          </button>
        )}
      </div>
      {caption?.(photoId) && <p className="px-6 pt-3 text-center text-[15px] leading-snug text-white/85">{caption(photoId)}</p>}
      {actions && <div className="flex justify-center gap-3 px-4 pb-safe pt-3 [&>*]:mb-4">{actions(photoId)}</div>}
    </div>,
    document.body,
  );
}
