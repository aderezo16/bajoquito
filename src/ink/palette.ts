import * as THREE from 'three';
import { PALETTE } from '../world/config';
import { approved } from '../models';

/**
 * The three inks. Blue = the city, yellow (and its mixes) = what already works, red = your turn.
 * Nothing in the scenery may be red: it is kept for what needs a decision.
 */
export const INKS = { blue: '#2B4BA0', yellow: '#F7C552', red: '#C92F1E', ink: '#131B3D', paper: '#FBF7EC', sheet: '#F6F0E2' };
const n = (s: string) => parseInt(s.slice(1), 16);

const MODELS: Record<string, Record<string, string | string[]>> = {
  arbol: { hojas: '#9DBF6E', tronco: '#6E86BC' },
  'manzana-colonial': { pared: ['#FBF7EC', '#F9D9A0', '#FBF7EC', '#CBD6EC'], teja: ['#F4A93A', '#F4A93A', '#E98B3A'], madera: '#2B4BA0', zocalo: '#CBD6EC', vidrio: '#2B4BA0' },
  'estacion-superficie': { techo: '#3E5BA9', postes: '#FBF7EC', totem: '#F7C552', plaza: '#FBF7EC' },
  catedral: { pared: '#FBF7EC', teja: '#F4A93A', chapitel: '#7E97CC', vidrio: '#2B4BA0' },
  concejo: { cuerpo: '#CBD6EC', columnasColor: '#FBF7EC', cupula: '#F7C552', vidrio: '#2B4BA0' },
  casa: { puerta: '#2B4BA0', vidrio: '#2B4BA0' },
  edificio: { vidrio: '#2B4BA0', puerta: '#2B4BA0' },
  farol: { poste: '#1B2A5E', luz: '#FFE28A' },
  bus: { franja: '#FBF7EC', vidrio: '#2B4BA0' },
  municipio: { pared: '#FBF7EC', molduras: '#F9D9A0', vidrio: '#2B4BA0', colorBandera: '#F7C552' },
};
const PAL = {
  ground: n('#F6F0E2'), street: n('#E4DCCB'), walk: n('#FBF7EC'), avenue: n('#DAD2C0'), lot: n('#F6F0E2'),
  wallSouth: ['#FBF7EC', '#FBF7EC', '#F9D9A0', '#CBD6EC'].map(n), roofSouth: ['#F4A93A', '#F4A93A', '#F7C552', '#E98B3A'].map(n),
  towers: ['#FBF7EC', '#CBD6EC', '#F7C552', '#FBF7EC', '#3E5BA9', '#FBF7EC', '#F9D9A0', '#FBF7EC'],
  people: ['#F7C552', '#3E5BA9', '#FBF7EC', '#9DBF6E', '#F0A58C', '#7E97CC', '#F4A93A'].map(n), bus: ['#F7C552', '#FBF7EC', '#3E5BA9'].map(n),
};
/** Call before building the city: the workshop's models keep their shape and take the inks. */
export function useInks() {
  Object.assign(PALETTE, PAL);
  for (const [id, o] of Object.entries(MODELS)) {
    const d = approved(id).defaults as Record<string, unknown>;
    for (const [k, v] of Object.entries(o)) {
      if (Array.isArray(v)) { let i = 0; Object.defineProperty(d, k, { enumerable: true, configurable: true, get: () => v[i++ % v.length], set() { /* fixed by the inks */ } }); } else d[k] = v;
    }
  }
  (approved('municipio').defaults as Record<string, unknown>).fronton = false;
  (approved('municipio').defaults as Record<string, unknown>).bandera = false;      // it flies its own cloth, see toys.ts
  Object.assign(approved('persona').defaults, { altura: 0.37, cabeza: 0.066 });
}

const EXACT: Record<string, string> = { '1c4a3e': '#BBD08C', '22584a': '#BBD08C', '2c3a78': '#FBF7EC', '3a4c78': '#FBF7EC', '5a6aa8': '#FBF7EC', c9d5f2: '#FBF7EC', '3d8bff': '#2B4BA0' };
const known = new Set(Object.values(PAL).flat().map(v => (typeof v === 'number' ? v.toString(16).padStart(6, '0') : v.slice(1).toLowerCase())));
const cache = new Map<string, THREE.Color | null>();
function toInk(c: THREE.Color, glow: boolean): THREE.Color | null {
  const hex = c.getHexString(), key = (glow ? 'g' : 's') + hex, had = cache.get(key);
  if (had !== undefined) return had;
  let r: string | null = EXACT[hex] ?? null;
  if (!r && !known.has(hex)) {
    const h = { h: 0, s: 0, l: 0 }; c.getHSL(h, THREE.SRGBColorSpace);
    if (glow) r = h.h > 0.08 && h.h < 0.18 ? '#2B4BA0' : '#7FA6E0';                     // windows by day are blue; at night the sheet lights them
    else if (h.h > 0.25 && h.h < 0.48 && h.s > 0.12) r = h.l > 0.4 ? '#9DBF6E' : '#7FA65A';
    else if ((h.h < 0.08 || h.h > 0.95) && h.s > 0.3 && h.l < 0.65) r = '#F4A93A';
    else if (h.h > 0.5 && h.h < 0.75 && h.l < 0.4) r = '#2B4BA0';
    else if (h.h > 0.08 && h.h < 0.17 && h.s > 0.8 && h.l < 0.8) r = '#F7C552';
    else if (h.l < 0.3) r = '#2B4BA0';
  }
  const out = r ? new THREE.Color(r) : null; cache.set(key, out); return out;
}
/** Repaints colours that the models carry baked in. */
export function recolor(root: THREE.Object3D) {
  const c = new THREE.Color();
  root.traverse(o => {
    const m = o as THREE.Mesh; if (!m.isMesh || m.userData.inkColor) return;
    const at = m.geometry.getAttribute('color') as THREE.BufferAttribute | undefined; m.userData.inkColor = true; if (!at) return;
    const glow = (m.material as THREE.MeshBasicMaterial).isMeshBasicMaterial === true, a = at.array as Float32Array;
    let pr = -1, pg = -1, pb = -1, out: THREE.Color | null = null;
    for (let i = 0; i < a.length; i += 3) {
      if (a[i] !== pr || a[i + 1] !== pg || a[i + 2] !== pb) { pr = a[i]; pg = a[i + 1]; pb = a[i + 2]; out = toInk(c.setRGB(pr, pg, pb), glow); }
      if (out) { a[i] = out.r; a[i + 1] = out.g; a[i + 2] = out.b; }
    }
    at.needsUpdate = true;
  });
}
