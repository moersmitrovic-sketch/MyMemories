import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from '@/app/router';
import { ThemeProvider } from '@/app/theme';
import { deleteAllData } from '@/services/dataManagement';
import { createPerson } from '@/db/repositories/persons';
import { createProject } from '@/db/repositories/projects';
import { createExperience } from '@/db/repositories/experiences';
import { getSettings } from '@/db/repositories/meta';
import { emptyPersonData } from '@/domain/types';

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <ThemeProvider>
      <RouterProvider router={router} />
    </ThemeProvider>,
  );
  return router;
}

beforeEach(() => deleteAllData());

async function seed() {
  const sport = await createProject({ name: 'Sport', description: '', icon: 'dumbbell', color: 'coral', coverPhotoId: null });
  const ana = await createPerson({ ...emptyPersonData(), firstName: 'Ana', countryCode: 'PT' }, [sport.id]);
  await createPerson({ ...emptyPersonData(), firstName: 'Kai', countryCode: 'PT' });
  await createPerson({ ...emptyPersonData(), firstName: 'Ola', countryCode: 'NO' });
  await createPerson({ ...emptyPersonData(), firstName: 'Rico', countryCode: 'PR' });
  await createExperience(
    { title: 'Lauf', date: '2025-05-01', time: null, location: '', countryCode: null, description: '', rating: 5, customValues: {}, photoIds: [] },
    { projectId: sport.id, personIds: [ana.id] },
  );
  return { sport };
}

describe('statistics page', () => {
  it('shows built-in statistics and filters by project', async () => {
    const { sport } = await seed();
    const router = renderAt('/statistiken');
    const user = userEvent.setup();
    const overview = await screen.findByRole('group', { name: 'Auf einen Blick' });
    expect(within(overview).getByText('Personen').nextSibling).toHaveTextContent('4');
    const countries = screen.getByRole('group', { name: 'Personen nach Ländern' });
    expect(within(countries).getByText('Portugal')).toBeInTheDocument();

    // table view for accessibility
    await user.click(within(countries).getByRole('button', { name: 'Als Tabelle anzeigen' }));
    expect(within(countries).getByRole('table')).toHaveTextContent('Portugal');

    await user.click(screen.getByRole('button', { name: 'Alle Projekte' }));
    await user.click(within(await screen.findByRole('dialog')).getByText('Sport'));
    await waitFor(() => expect(router.state.location.search).toBe(`?projekt=${sport.id}`));
    const scoped = await screen.findByRole('group', { name: 'Auf einen Blick' });
    await waitFor(() => expect(within(scoped).getByText('Personen').nextSibling).toHaveTextContent('1'));
    expect(screen.queryByRole('group', { name: 'Personen je Projekt' })).not.toBeInTheDocument();
  });
});

describe('country challenge', () => {
  it('shows progress, lists and persons per country, and switches the basis', async () => {
    await seed();
    renderAt('/statistiken?bereich=laender');
    const user = userEvent.setup();
    expect(await screen.findByText(/2 von 195 Staaten/)).toBeInTheDocument();
    expect(screen.getByText(/zählt nicht \(Gebiet\)/)).toBeInTheDocument(); // Puerto Rico

    await user.click(screen.getByRole('button', { name: /Portugal/ }));
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByText('2 Personen')).toBeInTheDocument();
    expect(within(sheet).getByText('Ana')).toBeInTheDocument();
    await user.keyboard('{Escape}');

    await user.click(screen.getByRole('radio', { name: /Fehlend/ }));
    expect(screen.getByRole('button', { name: /Deutschland/ })).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Alle 250 Gebiete' }));
    expect(await screen.findByText(/3 von 250 Ländern und Gebieten/)).toBeInTheDocument();
    expect((await getSettings()).challengeBasis).toBe('all');
  });

  it('renders the offline world map with represented countries highlighted', async () => {
    await seed();
    const { container } = render(
      <ThemeProvider>
        <RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/statistiken?bereich=laender'] })} />
      </ThemeProvider>,
    );
    await screen.findByRole('img', { name: 'Weltkarte der vertretenen Länder' });
    await waitFor(() => expect(container.querySelector('path[data-code="PT"]')).not.toBeNull());
    expect(container.querySelector('path[data-code="PT"]')).toHaveAttribute('fill', '#f5b800');
    expect(container.querySelector('path[data-code="DE"]')).toHaveAttribute('fill', '#2c2c2e');
  });
});
