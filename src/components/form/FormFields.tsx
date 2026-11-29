import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { cn } from '@/lib/cn';

/** Grouped form card (iOS style). */
export function FormSection({ title, footer, children }: { title?: string; footer?: ReactNode; children: ReactNode }) {
  return (
    <section className="mb-7">
      {title && <h2 className="mb-1.5 px-4 text-[13px] font-medium uppercase tracking-wide text-muted">{title}</h2>}
      <div className="overflow-hidden rounded-card bg-surface shadow-card">{children}</div>
      {footer && <div className="mt-1.5 px-4 text-[13px] leading-snug text-muted">{footer}</div>}
    </section>
  );
}

function RowShell({ label, htmlFor, error, children }: { label: string; htmlFor: string; error?: string; children: ReactNode }) {
  return (
    <div className="group relative px-4 pt-2.5 pb-2 after:absolute after:inset-x-4 after:bottom-0 after:h-px after:bg-separator last:after:hidden">
      <label htmlFor={htmlFor} className="block text-[13px] font-medium text-muted">
        {label}
      </label>
      {children}
      {error && (
        <p role="alert" className="pb-1 text-[13px] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

const inputClass =
  'w-full bg-transparent py-1 text-[17px] text-text outline-none placeholder:text-subtle [&::-webkit-date-and-time-value]:text-left';

interface TextRowProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

export function TextRow({ label, value, onChange, error, className, ...props }: TextRowProps) {
  const id = useId();
  return (
    <RowShell label={label} htmlFor={id} error={error}>
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        className={cn(inputClass, className)}
        {...props}
      />
    </RowShell>
  );
}

interface TextAreaRowProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange' | 'value'> {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

export function TextAreaRow({ label, value, onChange, rows = 4, ...props }: TextAreaRowProps) {
  const id = useId();
  return (
    <RowShell label={label} htmlFor={id}>
      <textarea
        id={id}
        value={value}
        rows={rows}
        onChange={(e) => onChange(e.target.value)}
        className={cn(inputClass, 'resize-none leading-snug')}
        {...props}
      />
    </RowShell>
  );
}

interface DateRowProps {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
  max?: string;
  type?: 'date' | 'time' | 'datetime-local';
  clearable?: boolean;
  error?: string;
}

/** Native date/time picker (opens the iOS wheel picker) with an optional clear button. */
export function DateRow({ label, value, onChange, max, type = 'date', clearable = true, error }: DateRowProps) {
  const id = useId();
  return (
    <RowShell label={label} htmlFor={id} error={error}>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type={type}
          value={value ?? ''}
          max={max}
          onChange={(e) => onChange(e.target.value || null)}
          className={cn(inputClass, 'min-h-[30px] flex-1', !value && 'text-subtle')}
        />
        {value && clearable && (
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label={`${label} entfernen`}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-fill text-muted active:bg-fill-strong"
          >
            <X className="h-3.5 w-3.5" strokeWidth={2.5} />
          </button>
        )}
      </div>
    </RowShell>
  );
}

interface PickerRowProps {
  label: string;
  value: ReactNode;
  placeholder: string;
  onClick: () => void;
  error?: string;
}

/** Row that opens a picker sheet. */
export function PickerRow({ label, value, placeholder, onClick, error }: PickerRowProps) {
  const id = useId();
  return (
    <RowShell label={label} htmlFor={id} error={error}>
      <button id={id} type="button" onClick={onClick} className="flex w-full items-center gap-2 py-1 text-left text-[17px]">
        <span className={cn('flex-1 truncate', !value && 'text-subtle')}>{value || placeholder}</span>
        <ChevronRight className="h-4 w-4 shrink-0 text-subtle" strokeWidth={2.5} />
      </button>
    </RowShell>
  );
}

interface ChoiceChipsProps<T extends string> {
  options: { value: T; label: string; color?: string }[];
  selected: T[];
  onChange: (selected: T[]) => void;
  ariaLabel: string;
}

/** Multi-select as toggleable chips. */
export function ChoiceChips<T extends string>({ options, selected, onChange, ariaLabel }: ChoiceChipsProps<T>) {
  return (
    <div role="group" aria-label={ariaLabel} className="flex flex-wrap gap-2 p-4">
      {options.map((option) => {
        const active = selected.includes(option.value);
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(active ? selected.filter((v) => v !== option.value) : [...selected, option.value])}
            className={cn(
              'flex h-9 items-center gap-2 rounded-full px-3.5 text-[15px] font-medium transition-colors',
              active ? 'bg-accent-solid text-accent-contrast' : 'bg-fill text-text active:bg-fill-strong',
            )}
          >
            {option.color && (
              <span className={cn('h-2.5 w-2.5 rounded-full', active && 'ring-2 ring-white/70')} style={{ background: option.color }} />
            )}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
