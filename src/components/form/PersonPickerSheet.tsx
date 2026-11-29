import { useMemo, useState } from 'react';
import { Check, Search } from 'lucide-react';
import { Sheet } from '@/components/ui/Sheet';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { personDisplayName, type ID, type Person } from '@/domain/types';
import { cn } from '@/lib/cn';

interface PersonPickerSheetProps {
  open: boolean;
  persons: Person[];
  selected: ID[];
  onClose: () => void;
  onChange: (selected: ID[]) => void;
  multiple?: boolean;
  title?: string;
}

const normalize = (v: string) => v.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Searchable person selection (multi select by default). */
export function PersonPickerSheet({ open, persons, selected, onClose, onChange, multiple = true, title = 'Personen wählen' }: PersonPickerSheetProps) {
  const [query, setQuery] = useState('');
  const visible = useMemo(() => {
    const q = normalize(query.trim());
    return q ? persons.filter((p) => normalize(`${p.firstName} ${p.lastName} ${p.nickname}`).includes(q)) : persons;
  }, [persons, query]);

  const toggle = (id: ID) => {
    if (!multiple) {
      onChange(selected.includes(id) ? [] : [id]);
      onClose();
      return;
    }
    onChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id]);
  };

  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="mb-3 flex h-10 items-center gap-2 rounded-xl bg-fill px-3">
        <Search className="h-4 w-4 shrink-0 text-muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Suchen"
          aria-label="Person suchen"
          className="h-full flex-1 bg-transparent text-[17px] outline-none placeholder:text-muted"
        />
      </div>
      <div className="max-h-[50dvh] overflow-y-auto overscroll-contain rounded-2xl bg-surface">
        {visible.map((person) => {
          const active = selected.includes(person.id);
          return (
            <button
              key={person.id}
              type="button"
              aria-pressed={active}
              onClick={() => toggle(person.id)}
              className="group flex w-full items-center gap-3 pl-4 text-left active:bg-fill"
            >
              <Avatar photoId={person.profilePhotoId} firstName={person.firstName || person.nickname} lastName={person.lastName} className="h-9 w-9 text-[36px]" />
              <span className="flex flex-1 items-center gap-2 border-b border-separator py-3 pr-4 group-last:border-b-0">
                <span className={cn('flex-1 truncate text-[17px]', active && 'font-semibold')}>{personDisplayName(person)}</span>
                <span
                  className={cn(
                    'flex h-6 w-6 items-center justify-center rounded-full border-2',
                    active ? 'border-accent-solid bg-accent-solid text-white' : 'border-fill-strong',
                  )}
                >
                  {active && <Check className="h-3.5 w-3.5" strokeWidth={3.5} />}
                </span>
              </span>
            </button>
          );
        })}
        {visible.length === 0 && <p className="p-4 text-center text-[15px] text-muted">Keine Person gefunden.</p>}
      </div>
      {multiple && (
        <Button size="lg" className="mt-3" onClick={onClose}>
          Fertig{selected.length ? ` (${selected.length})` : ''}
        </Button>
      )}
    </Sheet>
  );
}
