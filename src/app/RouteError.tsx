import { TriangleAlert } from 'lucide-react';
import { useRouteError } from 'react-router';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';

export function RouteError() {
  const error = useRouteError();
  // Log only the technical error type – never user content.
  console.error('Unerwarteter Fehler', error instanceof Error ? error.name : 'unknown');
  return (
    <div className="mx-auto max-w-md px-6 pt-24">
      <EmptyState
        icon={TriangleAlert}
        title="Etwas ist schiefgelaufen"
        description="Deine Daten sind davon nicht betroffen. Bitte lade die App neu."
        action={<Button onClick={() => window.location.reload()}>Neu laden</Button>}
      />
    </div>
  );
}
