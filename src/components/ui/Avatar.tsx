import { PhotoImage } from './PhotoImage';
import { cn } from '@/lib/cn';
import { initials } from '@/lib/format';
import type { ID } from '@/domain/types';

interface AvatarProps {
  photoId: ID | null;
  firstName: string;
  lastName?: string;
  className?: string;
}

export function Avatar({ photoId, firstName, lastName, className }: AvatarProps) {
  const fallback = (
    <div
      className={cn(
        'flex items-center justify-center bg-gradient-to-br from-subtle to-muted font-semibold text-white',
        className,
      )}
      aria-hidden
    >
      <span className="text-[0.38em] leading-none">{initials(firstName, lastName) || '?'}</span>
    </div>
  );
  return (
    <div className={cn('relative shrink-0 overflow-hidden rounded-full bg-fill', className)}>
      <PhotoImage photoId={photoId} className="h-full w-full" fallback={fallback} alt="" />
    </div>
  );
}
