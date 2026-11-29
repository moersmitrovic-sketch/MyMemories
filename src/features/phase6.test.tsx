import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from '@/app/router';
import { ThemeProvider } from '@/app/theme';
import { AppGate } from '@/app/AppGate';
import { deleteAllData } from '@/services/dataManagement';
import { loadDemoData } from '@/services/demo/demoData';
import { createBackup } from '@/services/backup';
import { countUnencrypted } from '@/db/reencrypt';
import { getSettings } from '@/db/repositories/meta';
import { db } from '@/db/database';
import { getVaultState, initVault, lockVault, setupProtection } from '@/security/vault';

const PIN = '482915';
const PASSWORD = 'Sonne-Berg-Kaffee-Fluss';

function renderApp(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <ThemeProvider>
      <AppGate>
        <RouterProvider router={router} />
      </AppGate>
    </ThemeProvider>,
  );
  return router;
}

async function typePin(user: ReturnType<typeof userEvent.setup>, pin: string) {
  for (const digit of pin) await user.click(screen.getByRole('button', { name: digit }));
  await user.click(screen.getByRole('button', { name: 'OK' }));
}

beforeEach(async () => {
  await deleteAllData();
  await initVault();
});

describe('security setup', () => {
  it('guides through PIN and password and encrypts all data', async () => {
    await loadDemoData();
    renderApp('/einstellungen/sicherheit/einrichten');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Weiter' }));

    await typePin(user, '123456');
    expect(await screen.findByText('Bitte keine einfache Zahlenfolge verwenden.')).toBeInTheDocument();
    for (let i = 0; i < 6; i++) await user.click(screen.getByRole('button', { name: 'Letzte Ziffer löschen' }));
    await typePin(user, PIN);
    expect(await screen.findByText('PIN wiederholen')).toBeInTheDocument();
    await typePin(user, PIN);

    await user.type(await screen.findByLabelText('Passwort'), PASSWORD);
    await user.type(screen.getByLabelText('Passwort wiederholen'), PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Verschlüsselung aktivieren' }));
    expect(await screen.findByText(/Bitte bestätige/)).toBeInTheDocument();
    await user.click(screen.getByRole('switch', { name: 'Verstanden' }));
    await user.click(screen.getByRole('button', { name: 'Verschlüsselung aktivieren' }));

    expect(await screen.findByRole('heading', { name: 'Geschützt' }, { timeout: 5000 })).toBeInTheDocument();
    expect(await countUnencrypted()).toBe(0);
    expect(getVaultState()).toMatchObject({ status: 'unlocked', hasPin: true });
  });
});

describe('lock screen', () => {
  it('blocks the app until the correct PIN is entered, with password fallback', async () => {
    await setupProtection(PIN, PASSWORD);
    lockVault();
    renderApp('/');
    const user = userEvent.setup();
    expect(await screen.findByText('MyMemories ist gesperrt')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Hauptnavigation' })).not.toBeInTheDocument();

    await typePin(user, '999999');
    expect(await screen.findByText('Falsche PIN.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Mit Passwort entsperren' }));
    await user.type(screen.getByLabelText('Passwort'), PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Entsperren' }));
    expect(await screen.findByRole('navigation', { name: 'Hauptnavigation' })).toBeInTheDocument();
  });

  it('shows the lock screen with PIN pad and unlocks', async () => {
    await setupProtection(PIN, PASSWORD);
    lockVault();
    renderApp('/einstellungen');
    const user = userEvent.setup();
    await screen.findByText('PIN eingeben');
    await typePin(user, PIN);
    expect(await screen.findByRole('button', { name: /Jetzt sperren/ })).toBeInTheDocument();
  });
});

describe('settings', () => {
  it('offers the setup while unprotected', async () => {
    renderApp('/einstellungen');
    expect(await screen.findByText('PIN & Verschlüsselung einrichten')).toBeInTheDocument();
  });
});

describe('backup pages', () => {
  it('creates a backup file and records the date', async () => {
    await loadDemoData();
    renderApp('/einstellungen/backup');
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Passwort'), 'Backup-Passwort-Lang-2026');
    await user.type(screen.getByLabelText('Passwort wiederholen'), 'Backup-Passwort-Lang-2026');
    await user.click(screen.getByRole('button', { name: 'Verschlüsseltes Backup erstellen' }));
    expect(await screen.findByRole('heading', { name: 'Backup erstellt' }, { timeout: 5000 })).toBeInTheDocument();
    expect((await getSettings()).lastBackupAt).not.toBeNull();
  });

  it('checks and restores a backup after typed confirmation', async () => {
    await loadDemoData();
    const { bytes, fileName } = await createBackup('Backup-Passwort-Lang-2026');
    await deleteAllData();
    await initVault();
    renderApp('/einstellungen/wiederherstellen');
    const user = userEvent.setup({ applyAccept: false });

    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    await user.upload(input, new File([bytes], fileName));
    expect(await screen.findByText(fileName)).toBeInTheDocument();

    await user.type(screen.getByLabelText('Passwort'), 'Falsch-Falsch-Falsch-1');
    await user.click(screen.getByRole('button', { name: 'Backup prüfen' }));
    expect(await screen.findByText('Das Passwort ist falsch.')).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Passwort'));
    await user.type(screen.getByLabelText('Passwort'), 'Backup-Passwort-Lang-2026');
    await user.click(screen.getByRole('button', { name: 'Backup prüfen' }));
    expect(await screen.findByText('Integrität und Passwort wurden erfolgreich geprüft.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Daten ersetzen und wiederherstellen' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByRole('textbox'), 'ERSETZEN');
    await user.click(within(dialog).getByRole('button', { name: 'Ersetzen' }));
    expect(await screen.findByRole('heading', { name: 'Wiederhergestellt' })).toBeInTheDocument();
    await waitFor(async () => expect(await db.persons.count()).toBe(26));
  });
});
