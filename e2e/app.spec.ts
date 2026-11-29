import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { BACKUP_PASSWORD, enterPin, loadDemo, PIN, scanDatabase, setupProtection } from './helpers';

test.describe('first start', () => {
  test('shows the welcome card, installs the service worker and loads demo data', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByText('Willkommen bei MyMemories')).toBeVisible();
    await expect(page.getByText('Noch nicht verschlüsselt.')).toBeVisible();
    await page.evaluate(() => navigator.serviceWorker.ready);
    await loadDemo(page);
    await expect(page.getByRole('navigation', { name: 'Hauptnavigation' })).toBeVisible();
    await page.getByRole('link', { name: 'Personen' }).last().click();
    await expect(page.getByRole('heading', { name: 'Personen' })).toBeVisible();
  });
});

test('protection: encrypts everything, locks and unlocks', async ({ page }) => {
  await loadDemo(page);
  await setupProtection(page);
  expect(await scanDatabase(page)).toEqual({ unencrypted: 0, leaks: false });

  await page.goto('./#/einstellungen');
  await page.getByRole('button', { name: 'Jetzt sperren' }).click();
  await expect(page.getByText('MyMemories ist gesperrt')).toBeVisible();
  await enterPin(page, '000001');
  await expect(page.getByText('Falsche PIN.')).toBeVisible();
  await enterPin(page, PIN);
  await expect(page.getByRole('heading', { name: 'Einstellungen' })).toBeVisible();

  // A fresh start is always locked.
  await page.reload();
  await expect(page.getByText('MyMemories ist gesperrt')).toBeVisible();
});

test('offline: the installed app starts without network', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('Willkommen bei MyMemories')).toBeVisible();
  await page.goto('./#/statistiken?bereich=laender');
  await expect(page.getByText('Länder-Challenge').first()).toBeVisible();
  await context.setOffline(false);
});

test('backup: download, wipe and restore', async ({ page }, testInfo) => {
  await loadDemo(page);
  await page.goto('./#/einstellungen/backup');
  await page.getByLabel('Passwort', { exact: true }).fill(BACKUP_PASSWORD);
  await page.getByLabel('Passwort wiederholen').fill(BACKUP_PASSWORD);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Verschlüsseltes Backup erstellen' }).click(),
  ]);
  const file = testInfo.outputPath(download.suggestedFilename());
  await download.saveAs(file);
  expect(download.suggestedFilename()).toMatch(/^MyMemories-Backup-\d{4}-\d{2}-\d{2}\.mymemories$/);

  await page.goto('./#/einstellungen');
  await page.getByRole('button', { name: 'Sämtliche Daten löschen' }).click();
  await page.getByRole('dialog').getByRole('textbox').fill('LÖSCHEN');
  await page.getByRole('dialog').getByRole('button', { name: 'Endgültig löschen' }).click();
  await expect(page.getByText('Willkommen bei MyMemories')).toBeVisible();

  await page.goto('./#/einstellungen/wiederherstellen');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByText('Datei auswählen').click()]);
  await chooser.setFiles(file);
  await page.getByLabel('Passwort', { exact: true }).fill(BACKUP_PASSWORD);
  await page.getByRole('button', { name: 'Backup prüfen' }).click();
  await expect(page.getByText('Integrität und Passwort wurden erfolgreich geprüft.')).toBeVisible();
  await page.getByRole('button', { name: 'Daten ersetzen und wiederherstellen' }).click();
  await page.getByRole('dialog').getByRole('textbox').fill('ERSETZEN');
  await page.getByRole('dialog').getByRole('button', { name: 'Ersetzen' }).click();
  await page.getByRole('button', { name: 'App neu starten' }).click();
  await expect(page.getByText('Länder-Challenge')).toBeVisible();
  await expect(page.getByRole('link', { name: /26\s*Personen/ })).toBeVisible();
});

test('person form: several photos at once, second one becomes the profile photo', async ({ page }) => {
  await page.goto('./');
  // Three small JPEGs in different colours, created in the browser.
  const jpegs = await page.evaluate(async () => {
    const out: number[][] = [];
    for (const color of ['#d33', '#3a3', '#33d']) {
      const c = document.createElement('canvas');
      c.width = 600;
      c.height = 400;
      const g = c.getContext('2d')!;
      g.fillStyle = color;
      g.fillRect(0, 0, 600, 400);
      const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/jpeg', 0.9));
      out.push([...new Uint8Array(await blob.arrayBuffer())]);
    }
    return out;
  });
  await page.goto('./#/personen/neu');
  await page.getByLabel('Name', { exact: true }).fill('Foto Testperson');
  await page.getByLabel('Alter').fill('29');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /Fotos auswählen/ }).click()]);
  expect(chooser.isMultiple()).toBe(true);
  await chooser.setFiles(jpegs.map((bytes, i) => ({ name: `IMG_${i}.jpg`, mimeType: 'image/jpeg', buffer: Buffer.from(bytes) })));
  await expect(page.getByRole('button', { name: /Foto 1 \(Profilbild\)/ })).toBeVisible();
  await page.getByRole('button', { name: 'Foto 2 als Profilbild' }).click();
  await page.getByRole('button', { name: 'Sichern' }).click();

  await expect(page.getByRole('heading', { name: 'Foto Testperson' })).toBeVisible();
  await expect(page.getByText('29 Jahre').first()).toBeVisible();
  await page.getByRole('tab', { name: /Fotos/ }).click();
  await expect(page.getByRole('button', { name: /Foto \d öffnen/ })).toHaveCount(3);
  await expect(page.getByText('Profilbild', { exact: true })).toHaveCount(1);
});

test('refuses to run inside a frame (clickjacking protection)', async ({ page, baseURL }) => {
  // A page that embeds the app. (Cross-origin local frames are blocked by the test sandbox,
  // so a same-origin host page is used – the frame check in public/theme-init.js is identical.)
  await page.route(`${baseURL}__embed.html`, (route) =>
    route.fulfill({ contentType: 'text/html', body: `<!doctype html><title>embed</title><iframe src="${baseURL}" width="390" height="800"></iframe>` }),
  );
  await page.goto(`${baseURL}__embed.html`);
  // The embedded app breaks out: the top window navigates to the app itself …
  await page.waitForURL((url) => !url.pathname.endsWith('__embed.html'), { timeout: 10_000 });
  // … and runs there unframed.
  expect(page.frames()).toHaveLength(1);
  await expect(page.getByText('Willkommen bei MyMemories')).toBeVisible();
});

test.describe('accessibility (axe, WCAG 2.1 A/AA)', () => {
  const pages = [
    ['Übersicht', './'],
    ['Personen', './#/personen'],
    ['Erlebnisse', './#/erlebnisse'],
    ['Statistiken', './#/statistiken'],
    ['Länder-Challenge', './#/statistiken?bereich=laender'],
    ['Einstellungen', './#/einstellungen'],
    ['Suche', './#/suche?q=a'],
  ] as const;

  for (const scheme of ['light', 'dark'] as const) {
    test(`main screens have no serious or critical violations (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await loadDemo(page);
      const problems: string[] = [];
      for (const [name, url] of pages) {
        await page.goto(url);
        await page.waitForTimeout(800);
        const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        for (const v of result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')) {
          problems.push(`${name}: ${v.id} (${v.nodes.length}×) ${v.nodes[0]?.target.join(' ')}`);
        }
      }
      expect(problems).toEqual([]);
    });
  }

  test('lock screen is accessible', async ({ page }) => {
    await setupProtection(page);
    await page.goto('./#/einstellungen');
    await page.getByRole('button', { name: 'Jetzt sperren' }).click();
    await expect(page.getByText('MyMemories ist gesperrt')).toBeVisible();
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
  });
});
