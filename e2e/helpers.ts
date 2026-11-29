import type { Page } from '@playwright/test';

export const PIN = '482915';
export const PASSWORD = 'Sonne-Berg-Kaffee-Fluss';
export const BACKUP_PASSWORD = 'Backup-Passwort-Lang-2026';

export async function enterPin(page: Page, pin: string) {
  for (const digit of pin) await page.getByRole('button', { name: digit, exact: true }).click();
  await page.getByRole('button', { name: 'OK' }).click();
}

export async function loadDemo(page: Page) {
  await page.goto('./');
  await page.getByRole('button', { name: 'Demo-Daten laden' }).click();
  await page.getByText('Länder-Challenge').waitFor();
  // Demo import continues in the background – wait until all experiences exist.
  await page.waitForFunction(async () => {
    const count = await new Promise<number>((resolve) => {
      const req = indexedDB.open('mymemories');
      req.onsuccess = () => {
        const r = req.result.transaction('meta').objectStore('meta').get('demoData');
        r.onsuccess = () => resolve(r.result ? 1 : 0);
      };
    });
    return count === 1;
  });
}

export async function setupProtection(page: Page) {
  await page.goto('./#/einstellungen/sicherheit/einrichten');
  await page.getByRole('button', { name: 'Weiter' }).click();
  await enterPin(page, PIN);
  await page.getByText('PIN wiederholen').waitFor();
  await enterPin(page, PIN);
  await page.getByLabel('Passwort', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Passwort wiederholen').fill(PASSWORD);
  await page.getByRole('switch', { name: 'Verstanden' }).click();
  await page.getByRole('button', { name: 'Verschlüsselung aktivieren' }).click();
  await page.getByRole('heading', { name: 'Geschützt' }).waitFor({ timeout: 30_000 });
}

/** Scans IndexedDB for clear text content (runs in the page). */
export async function scanDatabase(page: Page) {
  return page.evaluate(
    () =>
      new Promise<{ unencrypted: number; leaks: boolean }>((resolve) => {
        const req = indexedDB.open('mymemories');
        req.onsuccess = () => {
          const names = ['projects', 'persons', 'memberships', 'experiences', 'templates', 'photos', 'photoBlobs', 'meta'];
          const tx = req.result.transaction(names);
          let pending = names.length;
          let unencrypted = 0;
          let leaks = false;
          for (const name of names) {
            const r = tx.objectStore(name).getAll();
            r.onsuccess = () => {
              const text = JSON.stringify(r.result, (_k, v) => (v instanceof ArrayBuffer || ArrayBuffer.isView(v) ? '[bin]' : v));
              unencrypted += (text.match(/"enc":"none"/g) ?? []).length;
              if (/Synthetischer Testdatensatz|Freundeskreis|example\\.com|482915|Sonne-Berg/.test(text)) leaks = true;
              if (--pending === 0) resolve({ unencrypted, leaks });
            };
          }
        };
      }),
  );
}
