import type { TemplateKind } from '@/domain/types';

/** URL slugs are German; the stored kind is English. */
export const KIND_SLUG: Record<TemplateKind, string> = { person: 'person', experience: 'erlebnis' };

export function kindFromSlug(slug: string | null | undefined): TemplateKind {
  return slug === 'erlebnis' ? 'experience' : 'person';
}

export const KIND_LABEL: Record<TemplateKind, string> = { person: 'Personenprofil', experience: 'Erlebnis' };
