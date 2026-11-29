import { useEffect, useState } from 'react';
import { loadPhotoData } from '@/db/repositories/photos';
import type { ID } from '@/domain/types';

/**
 * Decodes a locally stored photo into a temporary object URL.
 * The URL only lives in memory and is revoked when the component unmounts.
 */
export function usePhotoUrl(photoId: ID | null | undefined, variant: 'thumbnail' | 'full' = 'thumbnail'): string | null {
  const [state, setState] = useState<{ key: string; url: string } | null>(null);
  const key = photoId ? `${photoId}:${variant}` : '';

  useEffect(() => {
    if (!photoId) return;
    let cancelled = false;
    let objectUrl: string | null = null;
    loadPhotoData(photoId, variant)
      .then((result) => {
        if (cancelled || !result) return;
        objectUrl = URL.createObjectURL(new Blob([result.data], { type: result.mimeType }));
        setState({ key: `${photoId}:${variant}`, url: objectUrl });
      })
      .catch((error: unknown) => console.error('Foto konnte nicht geladen werden', error instanceof Error ? error.name : 'unknown'));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [photoId, variant]);

  return state && state.key === key ? state.url : null;
}
