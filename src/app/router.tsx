import { createHashRouter } from 'react-router';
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
import { ExperiencesPage } from '@/features/experiences/ExperiencesPage';
import { ExperienceFormPage } from '@/features/experiences/ExperienceFormPage';
import { ExperienceDetailPage } from '@/features/experiences/ExperienceDetailPage';
import { NotFoundPage } from '@/features/NotFoundPage';
import { TemplatesPage } from '@/features/templates/TemplatesPage';
import { FieldEditorPage } from '@/features/templates/FieldEditorPage';
import { SearchPage } from '@/features/search/SearchPage';
import { SecuritySetupPage } from '@/features/security/SecuritySetupPage';
import { ChangePasswordPage, ChangePinPage } from '@/features/security/ChangeSecretPage';
import { BackupCreatePage, BackupRestorePage } from '@/features/security/BackupPage';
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
      { path: 'projekte/:projectId/vorlagen', element: <TemplatesPage /> },
      { path: 'projekte/:projectId/vorlagen/:kind/:fieldId', element: <FieldEditorPage /> },
      { path: 'personen', element: <PersonsPage /> },
      { path: 'personen/neu', element: <PersonFormPage /> },
      { path: 'personen/:personId', element: <PersonProfilePage /> },
      { path: 'personen/:personId/bearbeiten', element: <PersonFormPage /> },
      { path: 'erlebnisse', element: <ExperiencesPage /> },
      { path: 'erlebnisse/neu', element: <ExperienceFormPage /> },
      { path: 'erlebnisse/:experienceId', element: <ExperienceDetailPage /> },
      { path: 'erlebnisse/:experienceId/bearbeiten', element: <ExperienceFormPage /> },
      { path: 'suche', element: <SearchPage /> },
      { path: 'statistiken', element: <StatisticsPage /> },
      { path: 'einstellungen', element: <SettingsPage /> },
      { path: 'einstellungen/datenbank', element: <DatabasePage /> },
      { path: 'einstellungen/installation', element: <InstallGuidePage /> },
      { path: 'einstellungen/datenschutz', element: <PrivacyPage /> },
      { path: 'einstellungen/sicherheit/einrichten', element: <SecuritySetupPage /> },
      { path: 'einstellungen/sicherheit/pin', element: <ChangePinPage /> },
      { path: 'einstellungen/sicherheit/passwort', element: <ChangePasswordPage /> },
      { path: 'einstellungen/backup', element: <BackupCreatePage /> },
      { path: 'einstellungen/wiederherstellen', element: <BackupRestorePage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export const createAppRouter = () => createHashRouter(routes);
