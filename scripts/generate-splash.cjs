// Renders iOS launch images ("apple-touch-startup-image") for common iPhone sizes.
// Usage (repo root, Playwright + Chromium required): node scripts/generate-splash.cjs
// Prints the <link> tags for index.html.
const { chromium } = require('playwright');
const { readFileSync, mkdirSync } = require('node:fs');

// [css width, css height, device pixel ratio]
const DEVICES = [
  [440, 956, 3], // iPhone 16 Pro Max
  [402, 874, 3], // iPhone 16 Pro
  [430, 932, 3], // iPhone 14/15 Pro Max, 15/16 Plus
  [393, 852, 3], // iPhone 14/15 Pro, 15, 16
  [428, 926, 3], // iPhone 12/13 Pro Max, 14 Plus
  [390, 844, 3], // iPhone 12/13/14, 12/13 Pro
  [375, 812, 3], // iPhone X/XS/11 Pro, 12/13 mini
  [414, 896, 3], // iPhone XS Max, 11 Pro Max
  [414, 896, 2], // iPhone XR, 11
  [375, 667, 2], // iPhone SE 2/3, 8
];

(async () => {
  const svg = readFileSync('scripts/icon.svg', 'utf8').replace('width="512" height="512"', 'width="100%" height="100%"');
  mkdirSync('public/splash', { recursive: true });
  const browser = await chromium.launch();
  const links = [];
  for (const [w, h, dpr] of DEVICES) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
    await page.setContent(
      `<html><body style="margin:0;background:#0b0b0d;display:flex;align-items:center;justify-content:center;width:${w}px;height:${h}px">
       <div style="width:120px;height:120px;border-radius:27px;overflow:hidden">${svg}</div></body></html>`,
    );
    const file = `splash/splash-${w * dpr}x${h * dpr}.png`;
    await page.screenshot({ path: `public/${file}` });
    await page.close();
    links.push(
      `<link rel="apple-touch-startup-image" media="(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: portrait)" href="./${file}" />`,
    );
  }
  await browser.close();
  console.log(links.join('\n'));
})();
