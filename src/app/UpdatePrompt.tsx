import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';

/**
 * Registers the service worker (production only) and offers to reload when a new
 * version has been downloaded. Updates are never applied silently while the user works.
 */
export function UpdatePrompt() {
  const [update, setUpdate] = useState<null | ((reload?: boolean) => Promise<void>)>(null);

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    let cancelled = false;
    void import('virtual:pwa-register').then(({ registerSW }) => {
      if (cancelled) return;
      const updateSW = registerSW({
        onNeedRefresh: () => setUpdate(() => updateSW),
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!update) return null;
  return (
    <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-50 flex justify-center px-4">
      <div className="flex w-full max-w-md animate-fade-up items-center gap-3 rounded-2xl bg-surface-2 p-3 pl-4 shadow-float">
        <RefreshCw className="h-5 w-5 shrink-0 text-accent" />
        <p className="flex-1 text-[15px]">Eine neue Version ist verfügbar.</p>
        <Button size="sm" onClick={() => void update(true)}>
          Aktualisieren
        </Button>
      </div>
    </div>
  );
}
