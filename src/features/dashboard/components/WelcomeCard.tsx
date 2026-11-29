import { Sparkles } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { loadDemoData } from '@/services/demo/demoData';

interface WelcomeCardProps {
  onCreate: () => void;
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
}

export function WelcomeCard({ onCreate, busy, onBusyChange }: WelcomeCardProps) {
  return (
    <Card className="animate-fade-up overflow-hidden">
      <div className="relative h-36 overflow-hidden bg-gradient-to-br from-[#1c3f8a] via-[#4f8ef0] to-[#f5b800]/70">
        <div className="absolute -left-10 top-6 h-40 w-40 rounded-full bg-white/15 blur-2xl" />
        <div className="absolute bottom-[-40px] right-[-20px] h-48 w-48 rounded-full bg-white/10" />
        <Sparkles className="absolute bottom-5 left-5 h-9 w-9 text-white" strokeWidth={1.6} />
      </div>
      <div className="p-5">
        <h2 className="text-[22px] font-bold tracking-tight">Willkommen bei MyMemories</h2>
        <p className="mt-1.5 text-[15px] leading-snug text-muted">
          Deine privaten Erinnerungen an Menschen und Erlebnisse – gespeichert ausschließlich auf diesem Gerät.
          Lade synthetische Demo-Daten, um die App kennenzulernen.
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <Button
            size="lg"
            disabled={busy}
            onClick={async () => {
              onBusyChange(true);
              try {
                await loadDemoData();
              } finally {
                onBusyChange(false);
              }
            }}
          >
            {busy ? 'Wird geladen …' : 'Demo-Daten laden'}
          </Button>
          <Button size="lg" variant="secondary" onClick={onCreate}>
            Selbst beginnen
          </Button>
        </div>
      </div>
    </Card>
  );
}
