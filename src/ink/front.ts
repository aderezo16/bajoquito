import * as THREE from 'three';
import { Geo, rng } from '../engine/geo';
import { PALETTE, SLAB, SLICE, SLICE_X0, SLICE_X1, SPACING, streetX } from '../world/config';
import { house, lamp, tree } from '../world/surface';
import { FLAG, inkify } from './material';
import { bakeTextures, chunk } from './chunks';
import { recolor } from './palette';

/** The neighbourhoods closest to us: without them the city ended in an empty sheet of paper. */
export function buildFront() {
  const g = new Geo(), r = rng(41), W = SLICE_X1 - SLICE_X0, rows = [[11.2, 13.7], [14.7, 17.1], [18.1, 20.5]];
  for (const [z0, z1] of rows) g.plane(SLICE_X0, .003, z0 - 1.0, W, 1.0, PALETTE.street), g.plane(SLICE_X0, .004, z1 + .02, W, .12, PALETTE.walk);
  for (let i = SLICE.from; i <= SLICE.to; i++) {
    const x0 = streetX(i) + .42, x1 = streetX(i + 1) - .42;
    rows.forEach(([z0, z1], k) => {
      g.plane(streetX(i) - .32, .005, k ? z0 - 1 : SLAB.z1, .64, z1 - z0 + 1.05, PALETTE.street);
      if ((i * 3 + k * 5) % 7 === 2) { g.plane(x0, .008, z0, x1 - x0, z1 - z0, 0x1c4a3e); for (let n = 0; n < 9; n++) tree(g, r, x0 + .4 + r.next() * (x1 - x0 - .8), z0 + .4 + r.next() * (z1 - z0 - .8), .8 + r.next() * .35); return; }
      let x = x0; while (x < x1 - .7) { const w = Math.min(x1 - x, r.pick([1.1, 1.4, 1.7])); if (r.next() < .16) tree(g, r, x + w / 2, z0 + 1, .95); else if (w > .8) house(g, r, x, z0 + .2, w - .14, z1 - z0 - .45, .34 + r.next() * .3, r.pick(PALETTE.wallSouth), r.pick(PALETTE.roofSouth)); x += w; }
      lamp(g, x0 + 1.2, z1 + .1);
    });
  }
  const o = g.build(inkify(new THREE.MeshLambertMaterial({ vertexColors: true }), FLAG.solid), inkify(new THREE.MeshBasicMaterial({ vertexColors: true }), FLAG.glow), 'frente');
  recolor(o); bakeTextures(o, { plaza: { x0: 0, x1: 0, z0: 0, z1: 0 }, stone: [] }); chunk(o, SPACING * 2, SLICE_X0); return o;
}
