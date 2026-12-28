import * as THREE from 'three';
import { TEX } from './material';

export interface BakeOptions { plaza: { x0: number; x1: number; z0: number; z1: number }; stone: THREE.Box3[] }
const C = new THREE.Color(), H = { h: 0, s: 0, l: 0 };

/** Decides, vertex by vertex, what each surface is made of: from its colour, where it faces and how high it is. */
export function bakeTextures(root: THREE.Object3D, o: BakeOptions) {
  root.traverse(n => {
    const m = n as THREE.Mesh; if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh) return;
    const g = m.geometry, p = g.getAttribute('position'), q = g.getAttribute('normal'), c = g.getAttribute('color') as THREE.BufferAttribute | undefined;
    if (!c || !q || g.getAttribute('aTex')) return;
    const glow = (m.material as THREE.MeshBasicMaterial).isMeshBasicMaterial === true, out = new Float32Array(p.count), a = c.array as Float32Array;
    let pr = -1, pg = -1, pb = -1, hex = '';
    for (let i = 0; i < p.count; i++) {
      if (a[i * 3] !== pr || a[i * 3 + 1] !== pg || a[i * 3 + 2] !== pb) { pr = a[i * 3]; pg = a[i * 3 + 1]; pb = a[i * 3 + 2]; C.setRGB(pr, pg, pb); hex = C.getHexString().toUpperCase(); C.getHSL(H, THREE.SRGBColorSpace); }
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ny = q.getY(i);
      out[i] = glow ? (H.h > .5 && H.h < .7 ? (y < .2 && x > o.plaza.x0 && x < o.plaza.x1 && z > o.plaza.z0 && z < o.plaza.z1 ? TEX.water : TEX.pane) : TEX.none) : pick(hex, x, y, z, ny, o);
    }
    if (!g.index && !glow) flatten(p as THREE.BufferAttribute, q as THREE.BufferAttribute, out);
    if (!g.index) for (let i = 0; i + 2 < p.count; i += 3) { const t = out[i] === out[i + 1] ? out[i] : out[i + 2]; out[i] = out[i + 1] = out[i + 2] = t; }   // one stuff per triangle
    g.setAttribute('aTex', new THREE.BufferAttribute(out, 1));
  });
}
/** Lintels, sills and frames stand out a finger's width: their thin sides face like the wall, or they would print a comb of loose marks. */
function flatten(p: THREE.BufferAttribute, q: THREE.BufferAttribute, t: Float32Array) {
  for (let i = 0; i + 2 < p.count; i += 3) {
    const x = Math.abs(q.getX(i)), y = q.getY(i), z = Math.abs(q.getZ(i)); if (z > .5 || p.getY(i) < .1 || t[i] === TEX.leaves || t[i] === TEX.tile) continue;
    const e = (g: 'getX' | 'getY' | 'getZ') => Math.max(p[g](i), p[g](i + 1), p[g](i + 2)) - Math.min(p[g](i), p[g](i + 1), p[g](i + 2)), dz = e('getZ'), dx = e('getX'), dy = e('getY');
    if (Math.abs(y) > .8 && dz < .045 && dx < .5) for (let k = 0; k < 3; k++) q.setXYZ(i + k, 0, 0, 1); else if (x > .8 && dz < .045 && dy < .6) for (let k = 0; k < 3; k++) q.setXYZ(i + k, 0, 0, 1); else if (Math.abs(y) > .8 && dx < .045 && dz < .5) for (let k = 0; k < 3; k++) q.setXYZ(i + k, 1, 0, 0);
  }
}
function pick(hex: string, x: number, y: number, z: number, ny: number, o: BakeOptions): number {
  const green = H.h > .2 && H.h < .45 && H.s > .15, flat = ny > .95;
  if (green) return flat && y < .05 ? TEX.grass : TEX.leaves;
  if (flat && y < .035) {
    if (Math.abs(z) < 1.32 && hex !== 'F6F0E2') return TEX.none;                                  // the avenue and its paint stay clean
    if (hex === 'FBF7EC') return x > o.plaza.x0 && x < o.plaza.x1 && z > o.plaza.z0 && z < o.plaza.z1 ? TEX.plaza : TEX.slab;
    if (hex === 'DAD2C0' || hex === 'E4DCCB') return TEX.asphalt;
    return hex === 'F6F0E2' ? TEX.dirt : TEX.none;
  }
  if (H.h > .05 && H.h < .14 && H.s > .6 && H.l < .72 && ny > .2 && ny < .97) return TEX.tile;
  if (hex === '3E5BA9' && flat && y > .8 && y < 1) return TEX.metal;
  if (Math.abs(ny) < .15 && H.l > .6 && y > .02) return o.stone.some(b => x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z) ? TEX.stone : TEX.wall;
  if (flat && y > .35 && H.l > .6) return TEX.gravel;
  return TEX.none;
}

/** Cuts one enormous mesh into slices along the line, so what is off camera costs nothing. */
export function chunk(group: THREE.Object3D, size: number, origin: number) {
  for (const n of [...group.children]) {
    const m = n as THREE.Mesh; if (!m.isMesh || m.geometry.index) continue;
    const g = m.geometry, p = g.getAttribute('position'), tri = p.count / 3, cell = new Int16Array(tri), sizes = new Map<number, number>();
    for (let t = 0; t < tri; t++) { const x = (p.getX(t * 3) + p.getX(t * 3 + 1) + p.getX(t * 3 + 2)) / 3, z = p.getZ(t * 3), k = Math.floor((x - origin) / size) * 2 + (z > 0 ? 1 : 0); cell[t] = k; sizes.set(k, (sizes.get(k) ?? 0) + 1); }
    for (const [k, n3] of sizes) {
      const ng = new THREE.BufferGeometry();
      for (const [name, at] of Object.entries(g.attributes)) {
        const src = at.array as Float32Array, w = at.itemSize, dst = new Float32Array(n3 * 3 * w); let j = 0;
        for (let t = 0; t < tri; t++) if (cell[t] === k) { dst.set(src.subarray(t * 3 * w, (t * 3 + 3) * w), j); j += 3 * w; }
        ng.setAttribute(name, new THREE.BufferAttribute(dst, w));
      }
      const c = new THREE.Mesh(ng, m.material); c.castShadow = m.castShadow; c.receiveShadow = m.receiveShadow; c.userData.inkColor = true; group.add(c);
    }
    group.remove(m); g.dispose();
  }
}
