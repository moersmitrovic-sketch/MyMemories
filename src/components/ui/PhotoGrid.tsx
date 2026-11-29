import { Plus } from 'lucide-react';
import { PhotoImage } from './PhotoImage';
import type { ID } from '@/domain/types';

interface PhotoGridProps {
  photoIds: ID[];
  onOpen: (index: number) => void;
  onAdd?: () => void;
  adding?: boolean;
  highlightId?: ID | null;
}

/** Square thumbnail grid (Photos app style). */
export function PhotoGrid({ photoIds, onOpen, onAdd, adding, highlightId }: PhotoGridProps) {
  return (
    <div className="grid grid-cols-3 gap-1 overflow-hidden rounded-card">
      {onAdd && (
        <button
          type="button"
          onClick={onAdd}
          disabled={adding}
          aria-label="Fotos hinzufügen"
          className="flex aspect-square flex-col items-center justify-center gap-1 bg-fill text-accent active:bg-fill-strong disabled:opacity-50"
        >
          <Plus className="h-7 w-7" strokeWidth={2} />
          <span className="text-[13px] font-medium">{adding ? 'Import …' : 'Hinzufügen'}</span>
        </button>
      )}
      {photoIds.map((id, index) => (
        <button
          key={id}
          type="button"
          onClick={() => onOpen(index)}
          aria-label={`Foto ${index + 1} öffnen`}
          className="relative aspect-square overflow-hidden bg-fill active:opacity-80"
        >
          <PhotoImage photoId={id} className="h-full w-full" />
          {highlightId === id && (
            <span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur">
              Profilbild
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
