import { Compass } from 'lucide-react';
import { useNavigate } from 'react-router';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';

export function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <EmptyState
      className="pt-24"
      icon={Compass}
      title="Seite nicht gefunden"
      description="Diese Ansicht existiert nicht."
      action={<Button onClick={() => navigate('/')}>Zur Übersicht</Button>}
    />
  );
}
