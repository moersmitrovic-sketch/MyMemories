import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from '@/app/router';
import { ThemeProvider } from '@/app/theme';
import { deleteAllData } from '@/services/dataManagement';
import { createProject } from '@/db/repositories/projects';
import { getTemplate, saveTemplateFields } from '@/db/repositories/templates';
import { listMemberships, listPersons } from '@/db/repositories/persons';
import { listExperiences } from '@/db/repositories/experiences';
import { createField } from '@/domain/fields';
import { savePerson } from '@/services/persons';
import { emptyPersonData, type FieldDefinition } from '@/domain/types';
import { validateFieldDefinition } from './templates/FieldEditorPage';

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <ThemeProvider>
      <RouterProvider router={router} />
    </ThemeProvider>,
  );
  return router;
}

const newProject = () => createProject({ name: 'Sport', description: '', icon: 'dumbbell', color: 'coral', coverPhotoId: null });

async function addFields(projectId: string, kind: 'person' | 'experience', fields: FieldDefinition[]) {
  const template = (await getTemplate(projectId, kind))!;
  await saveTemplateFields(template.id, fields);
}

const personData = (firstName: string) => {
  const { profilePhotoId: _p, ...data } = { ...emptyPersonData(), firstName };
  return data;
};

beforeEach(() => deleteAllData());

describe('template editor', () => {
  it('adds a select field with options, archives and restores it', async () => {
    const project = await newProject();
    renderAt(`/projekte/${project.id}/vorlagen?art=person`);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: /Feld hinzufügen/ }));
    await user.click(within(await screen.findByRole('dialog')).getByText(/^Einfachauswahl/));

    await user.click(await screen.findByRole('button', { name: 'Sichern' }));
    expect(await screen.findByText('Bitte einen Namen eingeben.')).toBeInTheDocument();
    expect(screen.getByText('Bitte mindestens eine Option anlegen.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Name'), 'Niveau');
    await user.click(screen.getByRole('button', { name: /Option hinzufügen/ }));
    await user.type(screen.getByLabelText('Option 1'), 'Anfänger');
    await user.click(screen.getByRole('button', { name: /Option hinzufügen/ }));
    await user.type(screen.getByLabelText('Option 2'), 'Profi');
    await user.click(screen.getByRole('switch', { name: 'Pflichtfeld' }));
    await user.click(screen.getByRole('button', { name: 'Sichern' }));

    expect(await screen.findByText('Niveau')).toBeInTheDocument();
    expect(screen.getByText(/Einfachauswahl · Pflichtfeld · 2 Optionen/)).toBeInTheDocument();

    await user.click(screen.getByText('Niveau'));
    await user.click(await screen.findByText('Feld archivieren'));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Archivieren' }));
    expect(await screen.findByText('Archivierte Felder')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Wiederherstellen/ }));
    await waitFor(async () => expect((await getTemplate(project.id, 'person'))!.fields[0]).toMatchObject({ label: 'Niveau', archived: false }));
  });

  it('validates field definitions', () => {
    const a = { ...createField('shortText', 0), label: 'Name' };
    const b = { ...createField('shortText', 1), label: 'name' };
    expect(validateFieldDefinition(b, [a, b]).label).toBe('Ein Feld mit diesem Namen gibt es bereits.');
    const select = { ...createField('multiSelect', 0), label: 'X', options: [{ id: '1', label: 'A' }, { id: '2', label: 'a' }] };
    expect(validateFieldDefinition(select, [select]).options).toBe('Optionen müssen eindeutig sein.');
  });
});

describe('custom fields in forms', () => {
  it('requires and stores project specific person values', async () => {
    const project = await newProject();
    const food = { ...createField('shortText', 0), label: 'Lieblingsessen', required: true };
    const vegan = { ...createField('boolean', 1), label: 'Vegan', defaultValue: true };
    await addFields(project.id, 'person', [food, vegan]);

    renderAt(`/personen/neu?projekt=${project.id}`);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Vorname'), 'Pia');
    expect(await screen.findByText('Sport · Zusatzfelder')).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Vegan' })).toHaveAttribute('aria-checked', 'true');
    await user.click(screen.getByRole('button', { name: 'Sichern' }));
    expect(await screen.findByText('Pflichtfeld')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Lieblingsessen *'), 'Ramen');
    await user.click(screen.getByRole('button', { name: 'Sichern' }));
    await screen.findByRole('heading', { name: 'Pia' });
    const [person] = await listPersons();
    const [membership] = await listMemberships({ personId: person!.id });
    expect(membership!.customValues).toEqual({ [food.id]: 'Ramen', [vegan.id]: true });

    await user.click(screen.getByRole('tab', { name: 'Stammdaten' }));
    const panel = await screen.findByRole('tabpanel');
    expect(within(panel).getByText('Ramen')).toBeInTheDocument();
    expect(within(panel).getByText('Ja')).toBeInTheDocument();
  });

  it('stores experience values and shows them on the detail page', async () => {
    const project = await newProject();
    const distance = { ...createField('number', 0), label: 'Distanz (km)' };
    await addFields(project.id, 'experience', [distance]);
    renderAt(`/erlebnisse/neu?projekt=${project.id}`);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Titel'), 'Halbmarathon');
    await user.type(screen.getByLabelText('Distanz (km)'), '21,1');
    await user.click(screen.getByRole('button', { name: 'Sichern' }));
    expect(await screen.findByRole('heading', { name: 'Halbmarathon' })).toBeInTheDocument();
    expect(screen.getByText('21,1')).toBeInTheDocument();
    expect((await listExperiences())[0]!.customValues).toEqual({ [distance.id]: 21.1 });
  });
});

describe('search and filters', () => {
  it('finds persons through custom field values in the global search', async () => {
    const project = await newProject();
    const food = { ...createField('shortText', 0), label: 'Lieblingsessen' };
    await addFields(project.id, 'person', [food]);
    await savePerson(null, { data: personData('Kim'), projectIds: [project.id], profilePhoto: undefined, projectValues: { [project.id]: { [food.id]: 'Kimchi-Pfannkuchen' } } });
    await savePerson(null, { data: personData('Lou'), projectIds: [], profilePhoto: undefined });

    renderAt('/suche?q=pfannkuchen');
    const persons = await screen.findByRole('region', { name: 'Personen' });
    expect(within(persons).getByText('Kim')).toBeInTheDocument();
    expect(within(persons).getByText(/Treffer in: Lieblingsessen/)).toBeInTheDocument();
    expect(screen.queryByText('Lou')).not.toBeInTheDocument();
  });

  it('filters project members by a custom select field', async () => {
    const project = await newProject();
    const level = { ...createField('singleSelect', 0), label: 'Niveau', options: [{ id: 'a', label: 'Anfänger' }, { id: 'p', label: 'Profi' }] };
    await addFields(project.id, 'person', [level]);
    await savePerson(null, { data: personData('Ada'), projectIds: [project.id], profilePhoto: undefined, projectValues: { [project.id]: { [level.id]: 'p' } } });
    await savePerson(null, { data: personData('Bo'), projectIds: [project.id], profilePhoto: undefined, projectValues: { [project.id]: { [level.id]: 'a' } } });

    renderAt(`/projekte/${project.id}`);
    const user = userEvent.setup();
    await screen.findByText('Ada');
    await user.click(screen.getByRole('button', { name: 'Niveau' }));
    await user.click(within(await screen.findByRole('dialog')).getByText('Profi'));
    expect(await screen.findByRole('button', { name: 'Niveau: Profi' })).toBeInTheDocument();
    expect(screen.getByText('Ada')).toBeInTheDocument();
    expect(screen.queryByText('Bo')).not.toBeInTheDocument();
  });
});
