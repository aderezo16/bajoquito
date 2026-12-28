import * as THREE from 'three';
import { Geo, rng } from '../engine/geo';
import { SLAB, SLICE_X0, SLICE_X1, stationX } from '../world/config';
import { FLAG, inkify } from './material';

/** The mountain behind the city, with neighbourhoods climbing it, and the sheet of ground in front. */
export function buildHills() {
  const root = new THREE.Group(), X0 = SLICE_X0 - 20, X1 = SLICE_X1 + 20, mid = (SLICE_X0 + SLICE_X1) / 2;
  const t = Array.from({ length: 512 }, (_, i) => rng(9 + i * 7).next());
  const noise = (x: number) => { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f), at = (k: number) => t[((k % 512) + 512) % 512]; return at(i) * (1 - s) + at(i + 1) * s; };
  const peak = (x: number, c: number, w: number, a: number) => a * Math.exp(-(((x - c) / w) ** 2));
  const ridge = (x: number, k: number) => k === 0 ? 0.9 + noise(x * 0.21) * 1.1 + noise(x * 0.7 + 40) * 0.35
    : k === 1 ? 1.9 + noise(x * 0.17 + 80) * 1.4 + noise(x * 0.6 + 9) * 0.4
    : 2.2 + noise(x * 0.09 + 30) * 2.2 + noise(x * 0.5 + 77) * 0.6 + peak(x, stationX(4), 4.5, 3.2) + peak(x, stationX(5) + 2.5, 3, 2.2) + peak(x, stationX(11), 6, 2.0);
  const COL = ['#DCE4F1', '#E6EBF2', '#EFEFEA'];
  const mat = inkify(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), FLAG.hill);
  const layer = (k: number, z0: number, depth: number) => {
    const step = k === 2 ? 1.5 : 1.0, nx = Math.round((X1 - X0) / step), nz = k === 2 ? 6 : 7, g = rng(30 + k), pos: number[] = [], col: number[] = [], C = new THREE.Color(COL[k]);
    const j = Array.from({ length: (nx + 1) * (nz + 1) }, () => [g.next() - 0.5, g.next() - 0.5, g.next() - 0.5]);
    const P = (i: number, q: number) => { const [a, b, c] = j[q * (nx + 1) + i], x = X0 + i * step + a * 0.6, s = q / nz; return [x, ridge(x, k) * Math.pow(s, 0.8) + (q && q < nz ? b * 0.4 : 0), z0 - s * depth + (q ? c * 0.4 : 0)]; };
    for (let q = 0; q < nz; q++) for (let i = 0; i < nx; i++) {
      const a = P(i, q), b = P(i + 1, q), c = P(i + 1, q + 1), d = P(i, q + 1);
      for (const tri of [[a, b, c], [a, c, d]]) for (const p of tri) { pos.push(p[0], p[1], p[2]); col.push(C.r, C.g, C.b); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
    root.add(new THREE.Mesh(geo, mat));
  };
  layer(2, -18.2, 4.5); layer(1, -15.2, 3.2); layer(0, SLAB.z0 - 0.1, 3.0);
  const hg = new Geo(), r = rng(77), houses = ['#FBF7EC', '#FBF7EC', '#F9D9A0', '#F4A93A', '#CBD6EC'];
  for (let k = 0; k < 2600; k++) {
    const l = r.next() < 0.62 ? 0 : 1, x = X0 + 3 + r.next() * (X1 - X0 - 6), s = 0.05 + r.next() * (l ? 0.6 : 0.95), z = (l ? -15.2 : SLAB.z0 - 0.1) - s * (l ? 3.2 : 3.0), y = ridge(x, l) * Math.pow(s, 0.8) - 0.12;
    const w = 0.15 + r.next() * 0.17, h = 0.12 + r.next() * 0.17;
    hg.box(x, y, z, w, h + 0.1, 0.18, parseInt(houses[Math.floor(r.next() * houses.length)].slice(1), 16));
    if (r.next() < 0.8) hg.box(x + w * 0.28, y + 0.13, z + 0.182, 0.065, 0.065, 0.006, 0x2b4ba0, true);
  }
  const glow = inkify(new THREE.MeshBasicMaterial({ vertexColors: true }), FLAG.glow);
  const b = hg.build(mat, glow, 'cerro'); b.children.forEach(c => { c.castShadow = false; }); root.add(b);
  const fg = new Geo(); fg.box(X0, -0.07, SLAB.z1, X1 - X0, 0.07, 16, 0xf6f0e2);
  for (const [x, w] of [[X0, SLICE_X0 - X0], [SLICE_X1, X1 - SLICE_X1]]) fg.box(x, -0.07, SLAB.z0, w, 0.07, SLAB.z1 - SLAB.z0, 0xf6f0e2);
  const f = fg.build(inkify(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), FLAG.solid), glow, 'hoja'); root.add(f);
  root.traverse(o => { o.userData.inkColor = true; });
  void mid; return root;
}
