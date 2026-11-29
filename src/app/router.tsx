import { createHashRouter } from 'react-router';
import { CalendarHeart, CalendarPlus } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { ProjectsPage } from '@/features/projects/ProjectsPage';
import { PersonsPage } from '@/features/persons/PersonsPage';
import { PersonFormPage } from '@/features/persons/PersonFormPage';
import { PersonProfilePage } from '@/features/persons/PersonProfilePage';
import { ProjectFormPage } from '@/features/projects/ProjectFormPage';
import { ProjectDetailPage } from '@/features/projects/ProjectDetailPage';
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
      { path: 'projekte/neu', element: <ProjectFormPage /> },
      { path: 'projekte/:projectId', element: <ProjectDetailPage /> },
      { path: 'projekte/:projectId/bearbeiten', element: <ProjectFormPage /> },
      { path: 'personen', element: <PersonsPage /> },
      { path: 'personen/neu', element: <PersonFormPage /> },
      { path: 'personen/:personId', element: <PersonProfilePage /> },
      { path: 'personen/:personId/bearbeiten', element: <PersonFormPage /> },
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
