import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Camera } from 'lucide-react';
import { PhotoImage } from '@/components/ui/PhotoImage';
import { Button } from '@/components/ui/Button';
import { assertSupportedImage, ImageImportError } from '@/services/images';
import { cn } from '@/lib/cn';
import type { ID } from '@/domain/types';

interface ImagePickerProps {
  /** Currently stored photo */
  photoId: ID | null;
  /** undefined = unchanged, null = removed, File = newly chosen */
  pending: File | null | undefined;
  onChange: (value: File | null) => void;
  shape: 'circle' | 'cover';
  fallback?: ReactNode;
  label: string;
}

/**
 * Lets the user choose a photo from the iPhone photo library via the system file picker.
 * The photo is only processed and stored when the form is saved.
 */
export function ImagePicker({ photoId, pending, onChange, shape, fallback, label }: ImagePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const showStored = pending === undefined && photoId;
  const hasImage = Boolean(pending) || Boolean(showStored);
  const frame = shape === 'circle' ? 'h-28 w-28 rounded-full' : 'aspect-[16/10] w-full rounded-2xl';

  return (
    <div className="flex flex-col items-center gap-3 p-4">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        aria-label={label}
        className={cn('relative overflow-hidden bg-fill shadow-card transition-transform active:scale-[0.98]', frame)}
      >
        {pending ? (
          <FilePreview file={pending} />
        ) : showStored ? (
          <PhotoImage photoId={photoId} variant="full" className="h-full w-full" />
        ) : (
          (fallback ?? (
            <span className="flex h-full w-full items-center justify-center text-muted">
              <Camera className="h-8 w-8" strokeWidth={1.6} />
            </span>
          ))
        )}
      </button>
      <div className="flex gap-2">
        <Button size="sm" variant="tinted" onClick={() => inputRef.current?.click()}>
          {hasImage ? 'Foto ändern' : 'Foto wählen'}
        </Button>
        {hasImage && (
          <Button size="sm" variant="secondary" onClick={() => onChange(null)}>
            Entfernen
          </Button>
        )}
      </div>
      {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          try {
            assertSupportedImage(file);
            setError(null);
            onChange(file);
          } catch (err) {
            setError(err instanceof ImageImportError ? err.message : 'Foto konnte nicht gewählt werden.');
          }
        }}
      />
    </div>
  );
}

/** Shows a not yet stored file via a temporary object URL (revoked on change/unmount). */
function FilePreview({ file }: { file: File }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (ref.current) ref.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <img ref={ref} alt="" className="h-full w-full object-cover" />;
}
