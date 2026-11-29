import { Check } from 'lucide-react';
import { PROJECT_COLORS, PROJECT_ICONS } from '@/domain/projectAppearance';
import { ProjectIcon } from '@/features/projects/components/ProjectIcon';
import { cn } from '@/lib/cn';

export function IconPicker({ value, onChange }: { value: string; onChange: (key: string) => void }) {
  return (
    <div role="radiogroup" aria-label="Symbol" className="grid grid-cols-6 gap-2 p-4">
      {Object.entries(PROJECT_ICONS).map(([key, { label }]) => {
        const active = key === value;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            onClick={() => onChange(key)}
            className={cn(
              'flex aspect-square items-center justify-center rounded-xl transition-colors',
              active ? 'bg-accent-solid text-accent-contrast' : 'bg-fill text-text active:bg-fill-strong',
            )}
          >
            <ProjectIcon icon={key} className="h-5 w-5" strokeWidth={2} />
          </button>
        );
      })}
    </div>
  );
}

export function ColorPicker({ value, onChange }: { value: string; onChange: (key: string) => void }) {
  return (
    <div role="radiogroup" aria-label="Farbe" className="flex flex-wrap gap-3 p-4">
      {Object.entries(PROJECT_COLORS).map(([key, color]) => {
        const active = key === value;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={color.label}
            onClick={() => onChange(key)}
            className={cn(
              'flex h-9 w-9 items-center justify-center rounded-full transition-transform active:scale-90',
              active && 'ring-2 ring-offset-2 ring-offset-surface',
            )}
            style={{ background: color.value, ['--tw-ring-color' as string]: color.value }}
          >
            {active && <Check className="h-4 w-4 text-white" strokeWidth={3} />}
          </button>
        );
      })}
    </div>
  );
}
