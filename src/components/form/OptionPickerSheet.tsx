import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { Sheet } from '@/components/ui/Sheet';
import { cn } from '@/lib/cn';

export interface PickerOption<T> {
  value: T;
  label: string;
  leading?: ReactNode;
}

interface OptionPickerSheetProps<T> {
  open: boolean;
  title: string;
  options: PickerOption<T>[];
  value: T;
  onClose: () => void;
  onSelect: (value: T) => void;
}

/** Single choice list in a bottom sheet. */
export function OptionPickerSheet<T>({ open, title, options, value, onClose, onSelect }: OptionPickerSheetProps<T>) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="max-h-[55dvh] overflow-y-auto overscroll-contain rounded-2xl bg-surface">
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={String(option.value)}
              type="button"
              onClick={() => {
                onSelect(option.value);
                onClose();
              }}
              className="group flex w-full items-center gap-3 pl-4 text-left active:bg-fill"
            >
              {option.leading}
              <span className="flex flex-1 items-center border-b border-separator py-3 pr-4 group-last:border-b-0">
                <span className={cn('flex-1 text-[17px]', active && 'font-semibold text-accent')}>{option.label}</span>
                {active && <Check className="h-4 w-4 text-accent" strokeWidth={3} />}
              </span>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
