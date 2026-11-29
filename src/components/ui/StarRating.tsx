import { Star } from 'lucide-react';
import { cn } from '@/lib/cn';

interface StarRatingProps {
  value: number | null;
  onChange?: (value: number | null) => void;
  size?: 'sm' | 'lg';
  className?: string;
}

/** 1–5 star rating. Interactive when `onChange` is given; tapping the current value clears it. */
export function StarRating({ value, onChange, size = 'sm', className }: StarRatingProps) {
  const icon = size === 'lg' ? 'h-8 w-8' : 'h-4 w-4';
  if (!onChange) {
    if (!value) return null;
    return (
      <span className={cn('inline-flex items-center gap-0.5', className)} role="img" aria-label={`${value} von 5 Sternen`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Star key={n} className={cn(icon, n <= value ? 'fill-[#f5b800] text-[#f5b800]' : 'text-subtle')} strokeWidth={1.8} />
        ))}
      </span>
    );
  }
  return (
    <div role="radiogroup" aria-label="Bewertung" className={cn('flex items-center gap-1', className)}>
      {[1, 2, 3, 4, 5].map((n) => {
        const active = value !== null && n <= value;
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} ${n === 1 ? 'Stern' : 'Sterne'}`}
            onClick={() => onChange(value === n ? null : n)}
            className="flex h-11 w-11 items-center justify-center rounded-full transition-transform active:scale-90"
          >
            <Star className={cn(icon, active ? 'fill-[#f5b800] text-[#f5b800]' : 'text-subtle')} strokeWidth={1.6} />
          </button>
        );
      })}
    </div>
  );
}
