import { useMemo, useState } from 'react';
import { Check, Search } from 'lucide-react';
import { Sheet } from '@/components/ui/Sheet';
import { COUNTRIES } from '@/lib/countries';
import { cn } from '@/lib/cn';

interface CountryPickerSheetProps {
  open: boolean;
  value: string | null;
  onClose: () => void;
  onSelect: (code: string | null) => void;
}

function normalize(value: string): string {
  return value.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Searchable list of all countries (offline). */
export function CountryPickerSheet({ open, value, onClose, onSelect }: CountryPickerSheetProps) {
  const [query, setQuery] = useState('');
  const results = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return COUNTRIES;
    return COUNTRIES.filter((c) => normalize(c.name).includes(q) || c.code.toLowerCase() === q);
  }, [query]);

  const choose = (code: string | null) => {
    onSelect(code);
    setQuery('');
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Land wählen">
      <div className="mb-3 flex h-10 items-center gap-2 rounded-xl bg-fill px-3">
        <Search className="h-4 w-4 shrink-0 text-muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Suchen"
          aria-label="Land suchen"
          className="h-full flex-1 bg-transparent text-[17px] outline-none placeholder:text-muted"
        />
      </div>
      <div className="max-h-[55dvh] overflow-y-auto overscroll-contain rounded-2xl bg-surface">
        {!query && (
          <CountryButton label="Kein Land" flag="" selected={value === null} onClick={() => choose(null)} />
        )}
        {results.map((country) => (
          <CountryButton
            key={country.code}
            label={country.name}
            flag={country.flag}
            selected={country.code === value}
            onClick={() => choose(country.code)}
          />
        ))}
        {results.length === 0 && <p className="p-4 text-center text-[15px] text-muted">Kein Land gefunden.</p>}
      </div>
    </Sheet>
  );
}

function CountryButton({ label, flag, selected, onClick }: { label: string; flag: string; selected: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="group flex w-full items-center gap-3 pl-4 text-left active:bg-fill">
      <span className="w-6 text-[20px]">{flag}</span>
      <span className="flex flex-1 items-center border-b border-separator py-3 pr-4 group-last:border-b-0">
        <span className={cn('flex-1 text-[17px]', selected && 'font-semibold text-accent')}>{label}</span>
        {selected && <Check className="h-4 w-4 text-accent" strokeWidth={3} />}
      </span>
    </button>
  );
}
