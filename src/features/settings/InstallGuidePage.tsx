import { Share, SquarePlus, Smartphone, WifiOff } from 'lucide-react';
import { BackHeader } from '@/components/ui/BackHeader';
import { Card } from '@/components/ui/Card';

const STEPS = [
  { icon: Smartphone, title: 'In Safari öffnen', text: 'Öffne die Adresse der App in Safari auf deinem iPhone. Andere Browser können auf iOS keine Web-Apps installieren.' },
  { icon: Share, title: 'Teilen antippen', text: 'Tippe unten in der Symbolleiste auf das Teilen-Symbol (Quadrat mit Pfeil nach oben).' },
  { icon: SquarePlus, title: '„Zum Home-Bildschirm“', text: 'Scrolle in der Liste nach unten, wähle „Zum Home-Bildschirm“ und bestätige mit „Hinzufügen“.' },
  { icon: WifiOff, title: 'Offline nutzen', text: 'Starte MyMemories ab jetzt über das neue Symbol. Nach dem ersten Start funktioniert die App auch ohne Internet.' },
];

export function InstallGuidePage() {
  return (
    <>
      <BackHeader backLabel="Einstellungen" fallback="/einstellungen" />
      <h1 className="pb-5 pt-1 text-[28px] font-bold tracking-tight">Auf dem iPhone installieren</h1>
      <Card className="overflow-hidden">
        {STEPS.map(({ icon: Icon, title, text }, index) => (
          <div key={title} className="flex gap-4 border-b border-separator p-4 last:border-b-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/12 text-accent">
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[13px] font-semibold text-muted">Schritt {index + 1}</p>
              <p className="text-[17px] font-semibold">{title}</p>
              <p className="mt-0.5 text-[15px] leading-snug text-muted">{text}</p>
            </div>
          </div>
        ))}
      </Card>
      <p className="mt-4 px-4 text-[13px] leading-snug text-muted">
        Hinweis: Die Installation erfordert eine HTTPS-Adresse. Daten der installierten App und von Safari werden getrennt
        gespeichert. Erstelle regelmäßig Backups – wird die App vom Home-Bildschirm gelöscht, löscht iOS auch ihre Daten.
      </p>
    </>
  );
}
