// Generates src/data/world-map.json: pre-projected SVG paths per ISO 3166-1 alpha-2 code.
// Source: world-atlas (Natural Earth 1:50m, public domain). Runs at development time only –
// the app ships the generated file and needs no map library or network at runtime.
// Usage: node scripts/build-world-map.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { feature } from 'topojson-client';
import { presimplify, simplify, quantile } from 'topojson-simplify';
import { geoEqualEarth, geoPath } from 'd3-geo';
import countries from 'i18n-iso-countries';

const require = createRequire(import.meta.url);
const topology = JSON.parse(readFileSync(require.resolve('world-atlas/countries-50m.json'), 'utf8'));

// Light simplification keeps small countries but removes invisible detail.
const simplified = simplify(presimplify(topology), quantile(presimplify(topology), 0.35));
const collection = feature(simplified, simplified.objects.countries);

const WIDTH = 1000;
// Antarctica is left out of the drawing (it still counts in the lists).
const features = collection.features.filter((f) => f.properties.name !== 'Antarctica');
const projection = geoEqualEarth().fitWidth(WIDTH, { type: 'FeatureCollection', features });
const path = geoPath(projection);
const [[, y0], [, y1]] = path.bounds({ type: 'FeatureCollection', features });
projection.translate([projection.translate()[0], projection.translate()[1] - y0]);
const HEIGHT = Math.ceil(y1 - y0);

// Features without an official numeric code in Natural Earth.
const BY_NAME = { Kosovo: 'XK', 'N. Cyprus': null, Somaliland: null, 'Siachen Glacier': null, 'Indian Ocean Ter.': null, 'Ashmore and Cartier Is.': null };

const round = (d) => d.replace(/-?\d+\.\d+/g, (n) => String(Math.round(Number(n) * 10) / 10));
const out = {};
const skipped = [];
// Countries too small to see or tap get a marker position (bounding box centre).
const markers = {};
const featuresByCode = {};
let unassigned = '';
for (const f of features) {
  let code = f.id ? countries.numericToAlpha2(String(f.id).padStart(3, '0')) : undefined;
  if (!code && f.properties.name in BY_NAME) code = BY_NAME[f.properties.name] ?? undefined;
  if (!code) {
    // Disputed/unassigned areas are drawn neutrally so the map has no holes.
    skipped.push(f.properties.name);
    unassigned += round(path(f) ?? '');
    continue;
  }
  const d = path(f);
  if (!d) continue;
  (featuresByCode[code] ??= []).push(f);
  out[code] = out[code] ? out[code] + round(d) : round(d);
}

for (const [code, list] of Object.entries(featuresByCode)) {
  const [[x0, by0], [x1, by1]] = path.bounds({ type: 'FeatureCollection', features: list });
  if (Math.max(x1 - x0, by1 - by0) < 6) {
    markers[code] = [Math.round(((x0 + x1) / 2) * 10) / 10, Math.round(((by0 + by1) / 2) * 10) / 10];
  }
}

const file = new URL('../src/data/world-map.json', import.meta.url);
writeFileSync(file, JSON.stringify({ source: 'Natural Earth 1:50m via world-atlas (public domain)', width: WIDTH, height: HEIGHT, countries: out, unassigned, markers }));
console.log(`${Object.keys(out).length} countries, ${Object.keys(markers).length} markers, ${HEIGHT}px high, ${(JSON.stringify(out).length / 1024).toFixed(0)} KB. Unassigned: ${skipped.join(', ')}`);
