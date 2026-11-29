import { ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router';

/** Compact navigation bar with a back button for sub pages. */
export function BackHeader({ backLabel = 'Zurück', fallback = '/' }: { backLabel?: string; fallback?: string }) {
  const navigate = useNavigate();
  return (
    <div className="-ml-2 flex h-11 items-center">
      <button
        type="button"
        onClick={() => (window.history.length > 1 ? navigate(-1) : navigate(fallback))}
        className="flex items-center gap-0.5 rounded-lg px-1 py-1 text-[17px] text-accent active:opacity-60"
      >
        <ChevronLeft className="h-6 w-6" strokeWidth={2.4} />
        {backLabel}
      </button>
    </div>
  );
}
