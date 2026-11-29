// Renders scripts/icon.svg into the PNG icons required for the PWA / iOS.
// Usage (from the repo root, Playwright + Chromium required): node scripts/generate-icons.cjs
(async () => {
const { chromium } = require('playwright');
const { readFileSync } = require('node:fs');

const svg = readFileSync('scripts/icon.svg', 'utf8');
const targets = [
  { file: 'public/apple-touch-icon.png', size: 180, padding: 0 },
  { file: 'public/pwa-192.png', size: 192, padding: 0 },
  { file: 'public/pwa-512.png', size: 512, padding: 0 },
  // Maskable icons need a safe zone: the motif is scaled to 80 %.
  { file: 'public/pwa-512-maskable.png', size: 512, padding: 0.1 },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const { file, size, padding } of targets) {
  await page.setViewportSize({ width: size, height: size });
  const inner = size * (1 - padding * 2);
  await page.setContent(
    `<html><body style="margin:0;background:#000;display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px">
     <div style="width:${inner}px;height:${inner}px">${svg.replace('width="512" height="512"', 'width="100%" height="100%"')}</div></body></html>`,
  );
  await page.screenshot({ path: file, omitBackground: false });
  console.log('✓', file);
}
await browser.close();
})();
