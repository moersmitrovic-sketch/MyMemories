import { useState, type ImgHTMLAttributes } from 'react';
import { usePhotoUrl } from '@/hooks/usePhotoUrl';
import { useInView } from '@/hooks/useInView';
import { cn } from '@/lib/cn';
import type { ID } from '@/domain/types';

interface PhotoImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  photoId: ID | null | undefined;
  variant?: 'thumbnail' | 'full';
  fallback?: React.ReactNode;
}

/** Displays a locally stored photo with a soft fade-in once decoded. */
export function PhotoImage({ photoId, variant = 'thumbnail', fallback = null, className, alt = '', ...props }: PhotoImageProps) {
  // Decrypt only when the image is (nearly) visible.
  const [ref, inView] = useInView<HTMLDivElement>();
  const url = usePhotoUrl(inView ? photoId : null, variant);
  const [loaded, setLoaded] = useState(false);
  if (!photoId) return <>{fallback}</>;
  if (!url) return <div ref={ref} className={cn('animate-pulse bg-fill', className)} />;
  return (
    <img
      src={url}
      alt={alt}
      draggable={false}
      onLoad={() => setLoaded(true)}
      className={cn('object-cover transition-opacity duration-500', loaded ? 'opacity-100' : 'opacity-0', className)}
      {...props}
    />
  );
}
