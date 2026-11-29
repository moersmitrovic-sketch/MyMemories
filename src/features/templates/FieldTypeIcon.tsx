import {
  AlignLeft,
  Calendar,
  CalendarClock,
  CircleDot,
  Globe,
  Hash,
  Link2,
  ListChecks,
  Mail,
  MapPin,
  Phone,
  Star,
  ToggleRight,
  Type,
  type LucideIcon,
} from 'lucide-react';
import { createElement } from 'react';
import type { FieldType } from '@/domain/types';

const ICONS: Record<FieldType, LucideIcon> = {
  shortText: Type,
  longText: AlignLeft,
  number: Hash,
  date: Calendar,
  dateTime: CalendarClock,
  singleSelect: CircleDot,
  multiSelect: ListChecks,
  boolean: ToggleRight,
  phone: Phone,
  email: Mail,
  url: Link2,
  rating: Star,
  country: Globe,
  place: MapPin,
};

export function FieldTypeIcon({ type, className }: { type: FieldType; className?: string }) {
  return (
    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-fill text-muted ${className ?? ''}`}>
      {createElement(ICONS[type], { className: 'h-4 w-4', strokeWidth: 2 })}
    </span>
  );
}
