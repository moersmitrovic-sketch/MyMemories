import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from '@/app/router';
import { ThemeProvider } from '@/app/theme';
import { deleteAllData } from '@/services/dataManagement';
import { createProject, listProjects } from '@/db/repositories/projects';
import { createPerson, listMemberships, listPersons } from '@/db/repositories/persons';
import { emptyPersonData } from '@/domain/types';
import { db } from '@/db/database';

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <ThemeProvider>
      <RouterProvider router={router} />
    </ThemeProvider>,
  );
  return router;
}

const project = (name: string) => ({ name, description: '', icon: 'users', color: 'ocean', coverPhotoId: null });

beforeEach(() => deleteAllData());

describe('project management', () => {
  it('creates a project via the form and opens its detail page', async () => {
    const router = renderAt('/projekte/neu');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Sichern' }));
    expect(await screen.findByText('Bitte gib dem Projekt einen Namen.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Name'), 'Wandern');
    await user.type(screen.getByLabelText('Beschreibung'), 'Gipfel und Hütten');
    await user.click(screen.getByRole('radio', { name: 'Berge' }));
    await user.click(screen.getByRole('radio', { name: 'Wald' }));
    await user.click(screen.getByRole('button', { name: 'Sichern' }));

    expect(await screen.findByRole('heading', { name: 'Wandern' })).toBeInTheDocument();
    const [saved] = await listProjects();
    expect(saved).toMatchObject({ name: 'Wandern', description: 'Gipfel und Hütten', icon: 'mountain', color: 'forest' });
    expect(router.state.location.pathname).toBe(`/projekte/${saved!.id}`);
  });

  it('archives and deletes a project after confirmation', async () => {
    const p = await createProject(project('Sport'));
    renderAt(`/projekte/${p.id}`);
    const user = userEvent.setup();
    await user.click(await screen.findByText('Archivieren'));
    expect(await screen.findByText('Wiederherstellen')).toBeInTheDocument();
    expect((await listProjects({ includeArchived: true }))[0]?.archived).toBe(true);

    await user.click(screen.getByText('Projekt löschen'));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Projekt löschen' }));
    await waitFor(async () => expect(await db.projects.count()).toBe(0));
  });

  it('reorders projects in sort mode', async () => {
    await createProject(project('Erstes'));
    await createProject(project('Zweites'));
    renderAt('/projekte');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Sortieren' }));
    await user.click(screen.getByRole('button', { name: 'Zweites nach oben' }));
    await waitFor(async () => expect((await listProjects()).map((p) => p.name)).toEqual(['Zweites', 'Erstes']));
  });
});

describe('person management', () => {
  it('creates a person with project, country and consent', async () => {
    const p = await createProject(project('Reisen'));
    renderAt(`/personen/neu?projekt=${p.id}`);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Sichern' }));
    expect(await screen.findByText(/Bitte einen Namen oder Spitznamen angeben/)).toBeInTheDocument();

    await user.type(screen.getByLabelText('Name'), 'Marta Beispiel');
    await user.type(screen.getByLabelText('Alter'), '34');
    await user.click(screen.getByLabelText('Land'));
    const sheet = await screen.findByRole('dialog');
    await user.type(within(sheet).getByLabelText('Land suchen'), 'portu');
    await user.click(within(sheet).getByText('Portugal'));
    await user.click(screen.getByRole('radio', { name: 'Erteilt' }));
    expect(screen.getByRole('button', { name: 'Reisen' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Sichern' }));

    expect(await screen.findByRole('heading', { name: 'Marta Beispiel' })).toBeInTheDocument();
    const [person] = await listPersons();
    expect(person).toMatchObject({ name: 'Marta Beispiel', age: 34, countryCode: 'PT', consent: 'given' });
    expect(person!.ageRecordedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect((await listMemberships({ personId: person!.id })).map((m) => m.projectId)).toEqual([p.id]);
  });

  it('shows all profile sections and edits notes inline', async () => {
    const person = await createPerson({ ...emptyPersonData(), name: 'Nora', phone: '+49 30 123456' });
    renderAt(`/personen/${person.id}`);
    const user = userEvent.setup();
    const tabs = await screen.findByRole('tablist', { name: 'Profilbereiche' });
    expect(within(tabs).getAllByRole('tab').map((t) => t.textContent)).toEqual([
      'Übersicht', 'Stammdaten', 'Erlebnisse', 'Fotos', 'Projekte', 'Notizen', 'Statistiken',
    ]);

    await user.click(within(tabs).getByRole('tab', { name: 'Stammdaten' }));
    expect(within(await screen.findByRole('tabpanel')).getByText('+49 30 123456')).toBeInTheDocument();

    await user.click(within(tabs).getByRole('tab', { name: 'Notizen' }));
    await user.click(await screen.findByRole('button', { name: 'Notiz schreiben' }));
    await user.type(screen.getByLabelText('Notizen'), 'Mag Kaffee.');
    await user.click(screen.getByRole('button', { name: 'Sichern' }));
    await waitFor(async () => expect((await listPersons())[0]?.notes).toBe('Mag Kaffee.'));

    await user.click(within(tabs).getByRole('tab', { name: 'Statistiken' }));
    expect(await screen.findByText('Erlebnisse pro Jahr')).toBeInTheDocument();
  });

  it('edits an existing person', async () => {
    const person = await createPerson({ ...emptyPersonData(), name: 'Alt' });
    renderAt(`/personen/${person.id}/bearbeiten`);
    const user = userEvent.setup();
    const input = await screen.findByLabelText('Name');
    await user.clear(input);
    await user.type(input, 'Neu');
    await user.click(screen.getByRole('button', { name: 'Sichern' }));
    expect(await screen.findByRole('heading', { name: 'Neu' })).toBeInTheDocument();
  });

  it('deletes a person after confirmation', async () => {
    const person = await createPerson({ ...emptyPersonData(), name: 'Weg' });
    const router = renderAt(`/personen/${person.id}`);
    const user = userEvent.setup();
    await user.click(await screen.findByText('Person löschen'));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Endgültig löschen' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/personen'));
    expect(await db.persons.count()).toBe(0);
  });

  it('filters persons by name, place and country', async () => {
    await createPerson({ ...emptyPersonData(), name: 'Zoë', metPlace: 'Lyon', countryCode: 'FR' });
    await createPerson({ ...emptyPersonData(), name: 'Ben', metPlace: 'Berlin' });
    renderAt('/personen');
    const user = userEvent.setup();
    await screen.findByText('Zoë');
    await user.type(screen.getByLabelText('Personen durchsuchen'), 'frankreich lyon');
    expect(screen.getByText('Zoë')).toBeInTheDocument();
    expect(screen.queryByText('Ben')).not.toBeInTheDocument();
  });
});

describe('person form (data model 1.1)', () => {
  it('only asks for name, nickname, age, country and phone – plus photos', async () => {
    renderAt('/personen/neu');
    await screen.findByLabelText('Name');
    for (const label of ['Spitzname', 'Alter', 'Land', 'Telefon']) expect(screen.getByLabelText(label)).toBeInTheDocument();
    for (const removed of ['Vorname', 'Nachname', 'Geburtstag', 'Wohnort', 'E-Mail']) expect(screen.queryByLabelText(removed)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Fotos auswählen/ })).toBeInTheDocument();
    expect(document.querySelector('input[type="file"]')).toHaveAttribute('multiple');
  });

  it('shows values of no longer used fields under "Frühere Angaben"', async () => {
    await db.persons.add({
      id: 'legacy',
      createdAt: 1,
      updatedAt: 1,
      payload: { enc: 'none', data: { firstName: 'Kai', lastName: 'Früher', city: 'Bremen', email: 'kai@example.com', birthday: '1991-03-02' } as never },
    });
    renderAt('/personen/legacy?bereich=stammdaten');
    const panel = await screen.findByRole('tabpanel');
    expect(within(panel).getByText('Kai Früher')).toBeInTheDocument();
    expect(within(panel).getByText('Frühere Angaben')).toBeInTheDocument();
    expect(within(panel).getByText('Bremen')).toBeInTheDocument();
    expect(within(panel).getByText('kai@example.com')).toBeInTheDocument();
  });
});
