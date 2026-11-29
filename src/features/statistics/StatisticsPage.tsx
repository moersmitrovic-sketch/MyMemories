import { ChartPie, Earth } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { ComingSoon } from '@/components/ui/ComingSoon';

export function StatisticsPage() {
  return (
    <>
      <PageHeader title="Statistiken" />
      <div className="space-y-4">
        <ComingSoon
          icon={Earth}
          phase={5}
          title="Länder-Challenge"
          features={[
            'Interaktive Weltkarte – offline, ohne Karten-API',
            'Fortschritt in Prozent und als Balken',
            'Vertretene und fehlende Länder',
            'Personen pro Land, Auswahl direkt auf der Karte',
          ]}
        />
        <ComingSoon
          icon={ChartPie}
          phase={5}
          title="Auswertungen"
          features={[
            'Personen nach Ländern',
            'Erlebnisse nach Monaten und Jahren',
            'Neue Personen pro Zeitraum',
            'Auswertung individueller Auswahl- und Zahlenfelder',
            'Statistiken je Projekt',
          ]}
        />
      </div>
    </>
  );
}
