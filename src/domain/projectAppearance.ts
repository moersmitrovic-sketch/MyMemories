import {
  Backpack,
  Bike,
  BookOpen,
  Briefcase,
  Camera,
  Coffee,
  Dumbbell,
  Gamepad2,
  GraduationCap,
  Heart,
  House,
  Mountain,
  Music,
  Palette,
  PartyPopper,
  Plane,
  ShoppingBag,
  Sparkles,
  Trophy,
  Users,
  UtensilsCrossed,
  Waves,
  type LucideIcon,
} from 'lucide-react';

/**
 * Curated set of project icons. Only these are bundled (tree-shaking keeps the app small).
 * The key is stored in the database, so keys must never be renamed.
 */
export const PROJECT_ICONS: Record<string, { icon: LucideIcon; label: string }> = {
  users: { icon: Users, label: 'Freunde' },
  heart: { icon: Heart, label: 'Herz' },
  house: { icon: House, label: 'Zuhause' },
  plane: { icon: Plane, label: 'Reisen' },
  mountain: { icon: Mountain, label: 'Berge' },
  backpack: { icon: Backpack, label: 'Rucksack' },
  'shopping-bag': { icon: ShoppingBag, label: 'Shopping' },
  briefcase: { icon: Briefcase, label: 'Beruf' },
  'graduation-cap': { icon: GraduationCap, label: 'Studium' },
  dumbbell: { icon: Dumbbell, label: 'Sport' },
  bike: { icon: Bike, label: 'Radfahren' },
  waves: { icon: Waves, label: 'Wasser' },
  trophy: { icon: Trophy, label: 'Erfolge' },
  music: { icon: Music, label: 'Musik' },
  camera: { icon: Camera, label: 'Fotografie' },
  palette: { icon: Palette, label: 'Kunst' },
  'book-open': { icon: BookOpen, label: 'Lesen' },
  coffee: { icon: Coffee, label: 'Café' },
  utensils: { icon: UtensilsCrossed, label: 'Essen' },
  gamepad: { icon: Gamepad2, label: 'Spiele' },
  party: { icon: PartyPopper, label: 'Feiern' },
  sparkles: { icon: Sparkles, label: 'Besonderes' },
};

export const DEFAULT_PROJECT_ICON = 'sparkles';

export function getProjectIcon(key: string): LucideIcon {
  return (PROJECT_ICONS[key] ?? PROJECT_ICONS[DEFAULT_PROJECT_ICON]!).icon;
}

/**
 * Muted, harmonious accent colors for projects. Stored by key.
 * `from`/`to` are used for generated cover gradients when no photo is set.
 */
export const PROJECT_COLORS: Record<string, { label: string; value: string; from: string; to: string }> = {
  graphite: { label: 'Graphit', value: '#6e6e73', from: '#3a3a3c', to: '#8e8e93' },
  ocean: { label: 'Ozean', value: '#2f6fde', from: '#1c3f8a', to: '#4f8ef0' },
  sky: { label: 'Himmel', value: '#3b9ad9', from: '#1f5f8b', to: '#6cc3f0' },
  forest: { label: 'Wald', value: '#2f8f5b', from: '#1d5638', to: '#5dbb84' },
  sage: { label: 'Salbei', value: '#7c9a7e', from: '#4b634d', to: '#a9c3a9' },
  sand: { label: 'Sand', value: '#c49a5a', from: '#7f5f30', to: '#e3c08a' },
  amber: { label: 'Bernstein', value: '#e0a100', from: '#94630a', to: '#f5c542' },
  coral: { label: 'Koralle', value: '#e0674f', from: '#8f3324', to: '#f09a85' },
  rose: { label: 'Rosé', value: '#d4587c', from: '#86304b', to: '#ef93ad' },
  plum: { label: 'Pflaume', value: '#8e5bc4', from: '#4f2d7a', to: '#b993e3' },
  indigo: { label: 'Indigo', value: '#5a5fd6', from: '#2e3189', to: '#8c90f0' },
};

export const DEFAULT_PROJECT_COLOR = 'ocean';

export function getProjectColor(key: string) {
  return PROJECT_COLORS[key] ?? PROJECT_COLORS[DEFAULT_PROJECT_COLOR]!;
}
