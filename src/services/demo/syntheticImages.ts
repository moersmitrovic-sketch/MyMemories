/**
 * Generates purely synthetic SVG images for demo data (no real photos are ever bundled).
 * SVGs are rendered through <img>, where scripts never execute.
 */
import type { SeededRandom } from '@/lib/random';

export type CoverMotif = 'mountains' | 'waves' | 'orbs' | 'dunes';

function ridge(rand: SeededRandom, baseY: number, amplitude: number, width: number, steps: number): string {
  let d = `M0 ${baseY}`;
  for (let i = 1; i <= steps; i++) {
    const x = (width / steps) * i;
    const y = baseY - rand.next() * amplitude;
    const cx = x - width / steps / 2;
    d += ` Q${cx.toFixed(0)} ${(y - amplitude * 0.35).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)}`;
  }
  return `${d} L${width} 600 L0 600 Z`;
}

export function createCoverSvg(rand: SeededRandom, from: string, to: string, motif: CoverMotif): string {
  const w = 960;
  const h = 600;
  const layers: string[] = [];
  if (motif === 'mountains') {
    layers.push(`<path d="${ridge(rand, 330, 170, w, 5)}" fill="#fff" opacity=".16"/>`);
    layers.push(`<path d="${ridge(rand, 420, 160, w, 4)}" fill="#000" opacity=".18"/>`);
    layers.push(`<path d="${ridge(rand, 500, 120, w, 6)}" fill="#000" opacity=".28"/>`);
    layers.push(`<circle cx="${rand.int(560, 820)}" cy="${rand.int(110, 170)}" r="46" fill="#fff" opacity=".55"/>`);
  } else if (motif === 'waves') {
    for (let i = 0; i < 4; i++) {
      const y = 300 + i * 70;
      const a = 30 + rand.int(0, 25);
      layers.push(
        `<path d="M0 ${y} C240 ${y - a} 480 ${y + a} 720 ${y} S960 ${y - a} 960 ${y} V600 H0Z" fill="#fff" opacity="${(0.08 + i * 0.05).toFixed(2)}"/>`,
      );
    }
  } else if (motif === 'dunes') {
    layers.push(`<path d="M0 380 Q300 260 620 360 T960 330 V600 H0Z" fill="#fff" opacity=".18"/>`);
    layers.push(`<path d="M0 460 Q260 380 520 450 T960 420 V600 H0Z" fill="#000" opacity=".16"/>`);
    layers.push(`<circle cx="${rand.int(140, 360)}" cy="150" r="64" fill="#fff" opacity=".45"/>`);
  } else {
    for (let i = 0; i < 6; i++) {
      layers.push(
        `<circle cx="${rand.int(0, w)}" cy="${rand.int(0, h)}" r="${rand.int(80, 260)}" fill="#fff" opacity="${(0.05 + rand.next() * 0.12).toFixed(2)}"/>`,
      );
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${to}"/><stop offset="1" stop-color="${from}"/></linearGradient>
<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient></defs>
<rect width="${w}" height="${h}" fill="url(#g)"/>${layers.join('')}<rect width="${w}" height="${h}" fill="url(#s)"/></svg>`;
}

const AVATAR_PALETTES: [string, string][] = [
  ['#5b8def', '#2b4fa8'],
  ['#f29b72', '#c2553a'],
  ['#7fc8a9', '#2f8a63'],
  ['#c79be8', '#7b4bb0'],
  ['#f2c36b', '#b9811f'],
  ['#8fb3c9', '#4a6f86'],
  ['#e88aa5', '#a8405f'],
  ['#9aa0a6', '#5f6368'],
];

/** Abstract portrait: soft gradient background with a stylised head-and-shoulders silhouette. */
export function createAvatarSvg(rand: SeededRandom): string {
  const [a, b] = rand.pick(AVATAR_PALETTES);
  const headY = rand.int(150, 165);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
<linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".92"/><stop offset="1" stop-color="#fff" stop-opacity=".7"/></linearGradient></defs>
<rect width="400" height="400" fill="url(#g)"/>
<circle cx="${rand.int(40, 360)}" cy="${rand.int(20, 120)}" r="${rand.int(110, 170)}" fill="#fff" opacity=".1"/>
<circle cx="200" cy="${headY}" r="72" fill="url(#p)"/>
<path d="M60 400 C60 ${headY + 140} 120 ${headY + 100} 200 ${headY + 100} S340 ${headY + 140} 340 400 Z" fill="url(#p)"/></svg>`;
}

export function svgToBuffer(svg: string): ArrayBuffer {
  return new TextEncoder().encode(svg).buffer as ArrayBuffer;
}
