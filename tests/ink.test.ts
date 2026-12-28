import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { useInks } from '../src/ink/palette';
import { PALETTE } from '../src/world/config';
import { approved } from '../src/models';

/** Red is kept for what needs a decision, so nothing in the scenery may use it. */
describe('Tinta viva', () => {
  it('leaves red out of the city', () => {
    useInks();
    const seen: string[] = Object.values(PALETTE).flat().map(v => (typeof v === 'number' ? '#' + v.toString(16).padStart(6, '0') : v));
    for (const id of ['arbol', 'manzana-colonial', 'estacion-superficie', 'catedral', 'concejo', 'bus', 'municipio']) for (const v of Object.values(approved(id).defaults)) if (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) seen.push(v);
    const red = seen.filter(c => { const h = { h: 0, s: 0, l: 0 }; new THREE.Color(c).getHSL(h, THREE.SRGBColorSpace); return (h.h < 0.035 || h.h > 0.965) && h.s > 0.45 && h.l < 0.62; });
    expect(red).toEqual([]);
  });
});
