import { createHashRouter } from 'react-router';
import { CalendarHeart, CalendarPlus, FolderPlus, Layers, UserPlus, UserRound } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { ProjectsPage } from '@/features/projects/ProjectsPage';
import { PersonsPage } from '@/features/persons/PersonsPage';
import { StatisticsPage } from '@/features/statistics/StatisticsPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { DatabasePage } from '@/features/settings/DatabasePage';
import { InstallGuidePage } from '@/features/settings/InstallGuidePage';
import { PrivacyPage } from '@/features/settings/PrivacyPage';
import { PlannedPage } from '@/features/PlannedPage';
import { NotFoundPage } from '@/features/NotFoundPage';
import { RouteError } from './RouteError';

/**
 * Hash based routing works on any static host (and offline) without server rewrites.
 * URL slugs are German because they may be visible to the user.
 */
export const routes = [
  {
    path: '/',
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'projekte', element: <ProjectsPage /> },
      {
        path: 'projekte/neu',
        element: (
          <PlannedPage icon={FolderPlus} phase={2} title="Neues Projekt" backLabel="Projekte" fallback="/projekte"
            features={['Name, Beschreibung, Symbol und Farbe', 'Titelbild aus der Fotomediathek', 'Eigene Vorlagen für Personen und Erlebnisse (Phase 4)']} />
        ),
      },
      {
        path: 'projekte/:projectId',
        element: (
          <PlannedPage icon={Layers} phase={2} title="Projekt" backLabel="Zurück" fallback="/projekte"
            features={['Personen- und Erlebnisübersicht des Projekts', 'Bearbeiten, sortieren, archivieren, löschen', 'Projektstatistiken (Phase 5)']} />
        ),
      },
      { path: 'personen', element: <PersonsPage /> },
      {
        path: 'personen/neu',
        element: (
          <PlannedPage icon={UserPlus} phase={2} title="Neue Person" backLabel="Zurück" fallback="/personen"
            features={['Stammdaten mit optionalen Feldern', 'Profilbild und weitere Fotos', 'Zuordnung zu mehreren Projekten', 'Einwilligungsstatus']} />
        ),
      },
      {
        path: 'personen/:personId',
        element: (
          <PlannedPage icon={UserRound} phase={2} title="Personenprofil" backLabel="Zurück" fallback="/personen"
            features={['Übersicht, Stammdaten, Notizen', 'Gemeinsame Erlebnisse und Fotogalerie', 'Projekte und Statistiken', 'Export und vollständiges Löschen']} />
        ),
      },
      {
        path: 'erlebnisse',
        element: (
          <PlannedPage icon={CalendarHeart} phase={3} title="Erlebnisse" backLabel="Zurück" fallback="/"
            features={['Chronologische Timeline', 'Suchen und filtern', 'Mehrere Personen pro Erlebnis', 'Bildergalerie mit Vollbildansicht']} />
        ),
      },
      {
        path: 'erlebnisse/neu',
        element: (
          <PlannedPage icon={CalendarPlus} phase={3} title="Neues Erlebnis" backLabel="Zurück" fallback="/"
            features={['Titel, Datum, Uhrzeit, Ort, Beschreibung', 'Personen und Projekt zuordnen', 'Beliebig viele Bilder, Bewertung', 'Individuelle Zusatzfelder (Phase 4)']} />
        ),
      },
      {
        path: 'erlebnisse/:experienceId',
        element: (
          <PlannedPage icon={CalendarHeart} phase={3} title="Erlebnis" backLabel="Zurück" fallback="/"
            features={['Detailansicht mit Bildern', 'Beteiligte Personen', 'Bearbeiten und Löschen']} />
        ),
      },
      { path: 'statistiken', element: <StatisticsPage /> },
      { path: 'einstellungen', element: <SettingsPage /> },
      { path: 'einstellungen/datenbank', element: <DatabasePage /> },
      { path: 'einstellungen/installation', element: <InstallGuidePage /> },
      { path: 'einstellungen/datenschutz', element: <PrivacyPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export const createAppRouter = () => createHashRouter(routes);
