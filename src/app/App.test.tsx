import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from './router';
import { ThemeProvider } from './theme';
import { deleteAllData } from '@/services/dataManagement';
import { loadDemoData } from '@/services/demo/demoData';

function renderApp(path = '/') {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <ThemeProvider>
      <RouterProvider router={router} />
    </ThemeProvider>,
  );
  return router;
}

beforeEach(() => deleteAllData());

describe('App shell', () => {
  it('shows the five main tabs in German', async () => {
    renderApp();
    const nav = await screen.findByRole('navigation', { name: 'Hauptnavigation' });
    expect(within(nav).getAllByRole('link').map((l) => l.textContent)).toEqual([
      'Übersicht',
      'Projekte',
      'Personen',
      'Statistiken',
      'Einstellungen',
    ]);
  });

  it('shows the welcome card on an empty database and loads demo data', async () => {
    renderApp();
    expect(await screen.findByText('Willkommen bei MyMemories')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Demo-Daten laden' }));
    expect(await screen.findByText('Länder-Challenge', {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getAllByText('Reisen').length).toBeGreaterThan(0);
    expect(screen.getByText('Neue Erlebnisse')).toBeInTheDocument();
  });

  it('renders dashboard totals for existing data', async () => {
    await loadDemoData();
    renderApp();
    const personsTile = (await screen.findByText('Personen', { selector: 'p' })).closest('a')!;
    expect(personsTile).toHaveTextContent('26');
  });

  it('opens the quick add sheet', async () => {
    await loadDemoData();
    renderApp();
    await userEvent.click(await screen.findByRole('button', { name: 'Hinzufügen' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Person hinzufügen')).toBeInTheDocument();
    expect(within(dialog).getByText('Erlebnis hinzufügen')).toBeInTheDocument();
  });

  it('switches the person overview between list and gallery', async () => {
    await loadDemoData();
    renderApp('/personen');
    const gallery = await screen.findByRole('radio', { name: 'Galerie' });
    await userEvent.click(gallery);
    expect(gallery).toHaveAttribute('aria-checked', 'true');
  });
});
