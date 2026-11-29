import { Search } from 'lucide-react';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/Button';

/** Opens the global search. */
export function SearchButton() {
  const navigate = useNavigate();
  return (
    <Button size="icon" variant="secondary" className="h-10 w-10" aria-label="Suche" onClick={() => navigate('/suche')}>
      <Search className="h-5 w-5" strokeWidth={2.2} />
    </Button>
  );
}
