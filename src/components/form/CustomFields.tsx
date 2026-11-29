import { useId, useState } from 'react';
import { DateRow, FormSection, PickerRow, TextAreaRow, TextRow } from './FormFields';
import { CountryPickerSheet } from './CountryPickerSheet';
import { OptionPickerSheet } from './OptionPickerSheet';
import { StarRating } from '@/components/ui/StarRating';
import { Switch } from '@/components/ui/Switch';
import { FactList } from '@/components/ui/FactList';
import { activeFields, formatFieldValue, isEmptyValue, parseNumber } from '@/domain/fields';
import { getCountry } from '@/lib/countries';
import { cn } from '@/lib/cn';
import type { CustomValues, FieldDefinition, FieldValue } from '@/domain/types';

interface CustomFieldInputProps {
  field: FieldDefinition;
  value: FieldValue | undefined;
  onChange: (value: FieldValue) => void;
  error?: string;
}

function labelOf(field: FieldDefinition) {
  return `${field.label || 'Ohne Namen'}${field.required ? ' *' : ''}`;
}

function NumberInput({ field, value, onChange, error }: CustomFieldInputProps) {
  // Keep the raw text while typing so "1," or "-" are not swallowed.
  const [text, setText] = useState(() => (typeof value === 'number' ? String(value).replace('.', ',') : ''));
  const [invalid, setInvalid] = useState(false);
  return (
    <TextRow
      label={labelOf(field)}
      inputMode="decimal"
      value={text}
      placeholder={field.description || undefined}
      error={invalid ? 'Bitte eine Zahl eingeben.' : error}
      onChange={(next) => {
        setText(next);
        const parsed = parseNumber(next);
        setInvalid(next.trim() !== '' && parsed === null);
        onChange(parsed);
      }}
    />
  );
}

function RowWithControl({ label, description, children, error }: { label: string; description?: string; children: React.ReactNode; error?: string }) {
  const id = useId();
  return (
    <div className="relative flex min-h-[52px] items-center gap-3 px-4 py-2 after:absolute after:inset-x-4 after:bottom-0 after:h-px after:bg-separator last:after:hidden">
      <div id={id} className="min-w-0 flex-1">
        <p className="text-[17px]">{label}</p>
        {description && <p className="text-[13px] text-muted">{description}</p>}
        {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}
      </div>
      {children}
    </div>
  );
}

/** Renders the right input for each of the 14 field types. */
export function CustomFieldInput(props: CustomFieldInputProps) {
  const { field, value, onChange, error } = props;
  const [picker, setPicker] = useState(false);
  const label = labelOf(field);
  const placeholder = field.description || undefined;
  const text = typeof value === 'string' ? value : '';

  switch (field.type) {
    case 'longText':
      return <TextAreaRow label={label} value={text} onChange={(v) => onChange(v)} placeholder={placeholder} rows={3} maxLength={5000} />;
    case 'number':
      return <NumberInput {...props} />;
    case 'date':
      return <DateRow label={label} value={text || null} onChange={(v) => onChange(v)} error={error} />;
    case 'dateTime':
      return <DateRow label={label} type="datetime-local" value={text || null} onChange={(v) => onChange(v)} error={error} />;
    case 'boolean':
      return (
        <RowWithControl label={label} description={field.description} error={error}>
          <Switch label={field.label} checked={value === true} onChange={(v) => onChange(v)} />
        </RowWithControl>
      );
    case 'rating':
      return (
        <div className="relative px-4 py-2 after:absolute after:inset-x-4 after:bottom-0 after:h-px after:bg-separator last:after:hidden">
          <p className="text-[13px] font-medium text-muted">{label}</p>
          <StarRating value={typeof value === 'number' ? value : null} onChange={(v) => onChange(v)} className="-ml-2" />
          {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}
        </div>
      );
    case 'country': {
      const country = getCountry(text);
      return (
        <>
          <PickerRow label={label} placeholder={placeholder ?? 'Land wählen'} value={country ? `${country.flag}  ${country.name}` : null} onClick={() => setPicker(true)} error={error} />
          <CountryPickerSheet open={picker} value={text || null} onClose={() => setPicker(false)} onSelect={(code) => onChange(code)} />
        </>
      );
    }
    case 'singleSelect': {
      const options = field.options.filter((o) => !o.archived || o.id === value);
      return (
        <>
          <PickerRow label={label} placeholder={placeholder ?? 'Auswählen'} value={formatFieldValue(field, value) || null} onClick={() => setPicker(true)} error={error} />
          <OptionPickerSheet
            open={picker}
            title={field.label}
            value={text || null}
            options={[{ value: null as string | null, label: 'Keine Auswahl' }, ...options.map((o) => ({ value: o.id as string | null, label: o.label }))]}
            onSelect={(v) => onChange(v)}
            onClose={() => setPicker(false)}
          />
        </>
      );
    }
    case 'multiSelect': {
      const selected = Array.isArray(value) ? value : [];
      const options = field.options.filter((o) => !o.archived || selected.includes(o.id));
      return (
        <div className="relative px-4 py-2.5 after:absolute after:inset-x-4 after:bottom-0 after:h-px after:bg-separator last:after:hidden">
          <p className="mb-2 text-[13px] font-medium text-muted">{label}</p>
          <div role="group" aria-label={field.label} className="flex flex-wrap gap-2">
            {options.map((o) => {
              const active = selected.includes(o.id);
              return (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange(active ? selected.filter((s) => s !== o.id) : [...selected, o.id])}
                  className={cn('h-8 rounded-full px-3 text-[15px] font-medium', active ? 'bg-accent-solid text-accent-contrast' : 'bg-fill active:bg-fill-strong')}
                >
                  {o.label}
                </button>
              );
            })}
            {options.length === 0 && <span className="text-[15px] text-subtle">Keine Optionen definiert</span>}
          </div>
          {error && <p role="alert" className="mt-1 text-[13px] text-danger">{error}</p>}
        </div>
      );
    }
    default: {
      const inputProps =
        field.type === 'phone'
          ? { type: 'tel', inputMode: 'tel' as const }
          : field.type === 'email'
            ? { type: 'email', inputMode: 'email' as const, autoCapitalize: 'none' }
            : field.type === 'url'
              ? { type: 'url', inputMode: 'url' as const, autoCapitalize: 'none' }
              : {};
      return <TextRow label={label} value={text} onChange={(v) => onChange(v)} placeholder={placeholder} error={error} maxLength={500} autoComplete="off" {...inputProps} />;
    }
  }
}

interface CustomFieldsSectionProps {
  title: string;
  fields: FieldDefinition[];
  values: CustomValues;
  onChange: (values: CustomValues) => void;
  errors?: Record<string, string>;
  footer?: React.ReactNode;
}

/** Form section with all active fields of a template. Renders nothing without fields. */
export function CustomFieldsSection({ title, fields, values, onChange, errors, footer }: CustomFieldsSectionProps) {
  const visible = activeFields(fields);
  if (!visible.length) return null;
  return (
    <FormSection title={title} footer={footer}>
      {visible.map((field) => (
        <CustomFieldInput
          key={field.id}
          field={field}
          value={values[field.id]}
          error={errors?.[field.id]}
          onChange={(value) => onChange({ ...values, [field.id]: value })}
        />
      ))}
    </FormSection>
  );
}

/** Read-only display of custom values. Archived fields with stored values remain visible. */
export function CustomFieldValues({ fields, values, className }: { fields: FieldDefinition[]; values: CustomValues; className?: string }) {
  const items = [...fields]
    .sort((a, b) => Number(a.archived) - Number(b.archived) || a.sortOrder - b.sortOrder)
    .filter((f) => !isEmptyValue(values[f.id]) || (!f.archived && f.required))
    .map((f) => [`${f.label || 'Ohne Namen'}${f.archived ? ' (archiviert)' : ''}`, formatFieldValue(f, values[f.id])] as [string, string]);
  if (!items.length) return null;
  return <FactList items={items} className={className} />;
}
