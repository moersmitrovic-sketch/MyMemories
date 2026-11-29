import { useEffect, useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { PhotoImage } from '@/components/ui/PhotoImage';
import { assertSupportedImage, ImageImportError } from '@/services/images';
import { cn } from '@/lib/cn';
import type { PhotoDraftItem } from '@/services/persons';

interface OrderedPhotoPickerProps {
  items: PhotoDraftItem[];
  onChange: (items: PhotoDraftItem[]) => void;
  /** Called when a stored photo is removed (it is deleted when the form is saved). */
  onRemoveExisting: (id: string) => void;
  /** Badge of the first photo, e.g. "Profilbild" */
  coverLabel: string;
}

const keyOf = (item: PhotoDraftItem, index: number) =>
  item.kind === 'existing' ? item.id : `new-${index}-${item.file.name}-${item.file.lastModified}`;

/**
 * Several photos in a form. The first one is the cover/profile photo; tapping another photo
 * moves it to the front. New files are only processed (and stripped of metadata) on save.
 */
export function OrderedPhotoPicker({ items, onChange, onRemoveExisting, coverLabel }: OrderedPhotoPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const add = (files: File[]) => {
    const accepted: PhotoDraftItem[] = [];
    let rejected = 0;
    for (const file of files) {
      try {
        assertSupportedImage(file);
        accepted.push({ kind: 'new', file });
      } catch (err) {
        if (err instanceof ImageImportError) rejected++;
      }
    }
    setError(rejected ? `${rejected} Datei(en) übersprungen – nur Fotos werden unterstützt.` : null);
    if (accepted.length) onChange([...items, ...accepted]);
  };

  const remove = (index: number) => {
    const item = items[index];
    if (item?.kind === 'existing') onRemoveExisting(item.id);
    onChange(items.filter((_, i) => i !== index));
  };

  const makeCover = (index: number) => {
    const item = items[index];
    if (!item || index === 0) return;
    onChange([item, ...items.filter((_, i) => i !== index)]);
  };

  return (
    <div className="p-4">
      {items.length === 0 ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-fill-strong py-8 text-accent active:bg-fill"
        >
          <ImagePlus className="h-8 w-8" strokeWidth={1.7} />
          <span className="text-[17px] font-semibold">Fotos auswählen</span>
          <span className="text-[13px] text-muted">Mehrere Fotos aus der Mediathek möglich</span>
        </button>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {items.map((item, index) => (
            <div key={keyOf(item, index)} className="relative aspect-square overflow-hidden rounded-xl bg-fill">
              <button
                type="button"
                onClick={() => makeCover(index)}
                aria-label={index === 0 ? `Foto ${index + 1} (${coverLabel})` : `Foto ${index + 1} als ${coverLabel}`}
                className="block h-full w-full"
              >
                {item.kind === 'existing' ? <PhotoImage photoId={item.id} className="h-full w-full" /> : <FileThumb file={item.file} />}
              </button>
              {index === 0 && (
                <span className="pointer-events-none absolute bottom-1.5 left-1.5 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur">
                  {coverLabel}
                </span>
              )}
              <button
                type="button"
                onClick={() => remove(index)}
                aria-label={`Foto ${index + 1} entfernen`}
                className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur"
              >
                <X className="h-4 w-4" strokeWidth={3} />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            aria-label="Weitere Fotos hinzufügen"
            className={cn('flex aspect-square flex-col items-center justify-center gap-1 rounded-xl bg-fill text-accent active:bg-fill-strong')}
          >
            <ImagePlus className="h-6 w-6" />
            <span className="text-[13px] font-medium">Hinzufügen</span>
          </button>
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-[13px] text-danger">{error}</p>}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        aria-label="Fotos auswählen"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = '';
          add(files);
        }}
      />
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
