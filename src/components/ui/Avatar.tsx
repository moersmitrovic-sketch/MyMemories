import { PhotoImage } from './PhotoImage';
import { cn } from '@/lib/cn';
import { initials } from '@/lib/format';
import type { ID } from '@/domain/types';

interface AvatarProps {
  photoId: ID | null;
  /** Display name – the initials of the first two words are used as fallback. */
  name: string;
  className?: string;
}

export function Avatar({ photoId, name, className }: AvatarProps) {
  const fallback = (
    <div
      className={cn(
        'flex items-center justify-center bg-gradient-to-br from-subtle to-muted font-semibold text-white',
        className,
      )}
      aria-hidden
    >
      <span className="text-[0.38em] leading-none">{initials(...name.trim().split(/\s+/)) || '?'}</span>
    </div>
  );
  return (
    <div className={cn('relative shrink-0 overflow-hidden rounded-full bg-fill', className)}>
      <PhotoImage photoId={photoId} className="h-full w-full" fallback={fallback} alt="" />
    </div>
  );
}
