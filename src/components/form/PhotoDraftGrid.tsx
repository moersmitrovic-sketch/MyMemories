import { useEffect, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { PhotoImage } from '@/components/ui/PhotoImage';
import { assertSupportedImage, ImageImportError } from '@/services/images';
import type { ID } from '@/domain/types';

interface PhotoDraftGridProps {
  existingIds: ID[];
  pending: File[];
  onRemoveExisting: (id: ID) => void;
  onPendingChange: (files: File[]) => void;
}

/** Photo selection inside a form: stored photos plus newly chosen files, saved with the form. */
export function PhotoDraftGrid({ existingIds, pending, onRemoveExisting, onPendingChange }: PhotoDraftGridProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="p-4">
      <div className="grid grid-cols-4 gap-2">
        {existingIds.map((id, index) => (
          <Tile key={id} onRemove={() => onRemoveExisting(id)} label={`Foto ${index + 1} entfernen`} cover={index === 0}>
            <PhotoImage photoId={id} className="h-full w-full" />
          </Tile>
        ))}
        {pending.map((file, index) => (
          <Tile
            key={`${file.name}-${file.lastModified}-${index}`}
            onRemove={() => onPendingChange(pending.filter((_, i) => i !== index))}
            label={`Neues Foto ${index + 1} entfernen`}
            cover={existingIds.length === 0 && index === 0}
          >
            <FileThumb file={file} />
          </Tile>
        ))}
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          aria-label="Fotos hinzufügen"
          className="flex aspect-square flex-col items-center justify-center rounded-xl bg-fill text-accent active:bg-fill-strong"
        >
          <Plus className="h-6 w-6" />
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-[13px] text-danger">{error}</p>}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = '';
          const accepted: File[] = [];
          let rejected = 0;
          for (const file of files) {
            try {
              assertSupportedImage(file);
              accepted.push(file);
            } catch (err) {
              if (err instanceof ImageImportError) rejected++;
            }
          }
          setError(rejected ? `${rejected} Datei(en) übersprungen – nur Fotos werden unterstützt.` : null);
          if (accepted.length) onPendingChange([...pending, ...accepted]);
        }}
      />
    </div>
  );
}

function Tile({ children, onRemove, label, cover }: { children: React.ReactNode; onRemove: () => void; label: string; cover: boolean }) {
  return (
    <div className="relative aspect-square overflow-hidden rounded-xl bg-fill">
      {children}
      {cover && <span className="absolute bottom-1 left-1 rounded-full bg-black/55 px-1.5 py-0.5 text-[10px] font-semibold text-white">Titel</span>}
      <button
        type="button"
        onClick={onRemove}
        aria-label={label}
        className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur"
      >
        <X className="h-3.5 w-3.5" strokeWidth={3} />
      </button>
    </div>
  );
}

function FileThumb({ file }: { file: File }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (ref.current) ref.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <img ref={ref} alt="" className="h-full w-full object-cover" />;
}
