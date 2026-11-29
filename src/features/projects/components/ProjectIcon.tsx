import { createElement } from 'react';
import type { LucideProps } from 'lucide-react';
import { getProjectIcon } from '@/domain/projectAppearance';

/** Renders the icon stored for a project (by key). */
export function ProjectIcon({ icon, ...props }: LucideProps & { icon: string }) {
  return createElement(getProjectIcon(icon), props);
}
