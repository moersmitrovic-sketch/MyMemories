import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from '@/app/router';
import { ThemeProvider } from '@/app/theme';
import { deleteAllData } from '@/services/dataManagement';
import { createPerson } from '@/db/repositories/persons';
import { createProject } from '@/db/repositories/projects';
import { createExperience, listExperiences } from '@/db/repositories/experiences';
import { getSettings } from '@/db/repositories/meta';
import { db } from '@/db/database';
import { emptyPersonData, type ExperienceData } from '@/domain/types';

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <ThemeProvider>
      <RouterProvider router={router} />
    </ThemeProvider>,
  );
  return router;
}

const exp = (title: string, date: string, extra: Partial<ExperienceData> = {}): ExperienceData => ({
  title, date, time: null, location: '', countryCode: null, description: '', rating: null, customValues: {}, photoIds: [], ...extra,
});

beforeEach(() => deleteAllData());

describe('experience form', () => {
  it('creates an experience with preselected person, extra person, project and rating', async () => {
    const mia = await createPerson({ ...emptyPersonData(), firstName: 'Mia' });
    await createPerson({ ...emptyPersonData(), firstName: 'Tom' });
    await createProject({ name: 'Reisen', description: '', icon: 'plane', color: 'sand', coverPhotoId: null });
    renderAt(`/erlebnisse/neu?person=${mia.id}`);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Sichern' }));
    expect(await screen.findByText('Bitte gib dem Erlebnis einen Titel.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Titel'), 'Sonnenuntergang am Meer');
    await user.type(screen.getByLabelText('Ort'), 'Cabo da Roca');
    expect(await screen.findByText('Mia')).toBeInTheDocument();

    await user.click(screen.getByLabelText('Beteiligte'));
    const personSheet = await screen.findByRole('dialog');
    await user.click(within(personSheet).getByRole('button', { name: /Tom/ }));
    await user.click(within(personSheet).getByRole('button', { name: /Fertig/ }));

    await user.click(screen.getByLabelText('Projekt'));
    await user.click(within(await screen.findByRole('dialog')).getByText('Reisen'));
    await user.click(screen.getByRole('radio', { name: '4 Sterne' }));
    await user.click(screen.getByRole('button', { name: 'Sichern' }));

    expect(await screen.findByRole('heading', { name: 'Sonnenuntergang am Meer' })).toBeInTheDocument();
    const [saved] = await listExperiences();
    expect(saved).toMatchObject({ title: 'Sonnenuntergang am Meer', location: 'Cabo da Roca', rating: 4 });
    expect(saved!.personIds).toHaveLength(2);
    expect(saved!.projectId).not.toBeNull();
  });
});

describe('timeline', () => {
  it('groups by month and filters by search and rating', async () => {
    await createExperience(exp('Bergtour', '2025-07-12', { rating: 5 }));
    await createExperience(exp('Kinoabend', '2025-07-02', { rating: 2 }));
    await createExperience(exp('Neujahr', '2024-01-01'));
    renderAt('/erlebnisse');
    const user = userEvent.setup();

    expect(await screen.findByRole('region', { name: 'Juli 2025' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Januar 2024' })).toBeInTheDocument();

    await user.type(screen.getByLabelText('Erlebnisse durchsuchen'), 'kino');
    expect(screen.queryByText('Bergtour')).not.toBeInTheDocument();
    expect(screen.getByText('Kinoabend')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Zurücksetzen' }));

    await user.click(screen.getByRole('button', { name: /Bewertung/ }));
    await user.click(within(await screen.findByRole('dialog')).getByText(/ab 4/));
    expect(screen.getByText('Bergtour')).toBeInTheDocument();
    expect(screen.queryByText('Kinoabend')).not.toBeInTheDocument();
    expect(screen.queryByText('Neujahr')).not.toBeInTheDocument();
  });
});

describe('experience detail', () => {
  it('shows details and deletes after confirmation', async () => {
    const person = await createPerson({ ...emptyPersonData(), firstName: 'Ida' });
    const e = await createExperience(exp('Hochzeit', '2025-06-14', { location: 'Weingut', countryCode: 'IT', description: 'Getanzt.' }), { personIds: [person.id] });
    const router = renderAt(`/erlebnisse/${e.id}`);
    const user = userEvent.setup();
    expect(await screen.findByRole('heading', { name: 'Hochzeit' })).toBeInTheDocument();
    expect(screen.getByText('Weingut, Italien')).toBeInTheDocument();
    expect(screen.getByText('Getanzt.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ida/ })).toHaveAttribute('href', `/personen/${person.id}`);

    await user.click(screen.getByText('Erlebnis löschen'));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Erlebnis löschen' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/erlebnisse'));
    expect(await db.experiences.count()).toBe(0);
    expect(await db.persons.count()).toBe(1);
  });
});

describe('photo settings', () => {
  it('toggles image compression in the settings', async () => {
    renderAt('/einstellungen');
    const user = userEvent.setup();
    const toggle = await screen.findByRole('switch', { name: 'Fotos verkleinern' });
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    await user.click(screen.getByRole('radio', { name: '3072 px' }));
    await waitFor(async () => expect((await getSettings()).imageCompression.maxDimension).toBe(3072));
    await user.click(toggle);
    await waitFor(async () => expect((await getSettings()).imageCompression.enabled).toBe(false));
  });
});
