import * as THREE from 'three';
import { Geo, rng } from '../engine/geo';
import { carsMayPass } from '../engine/traffic';
import { approved, buildModel } from '../models';
import { LANES, SLICE_X0, SLICE_X1, stationX } from '../world/config';
import type { Crossing } from '../world/surface';
import { FLAG, inkify } from './material';
import { recolor } from './palette';

type Kind = 'bus' | 'taxi' | 'auto';
interface Car {
  kind: Kind; color: number; x: number; v: number; dir: 1 | -1; len: number; top: number;
  /** Body on springs: pitch (nose), roll and height, each with its own speed. */
  p: number; pv: number; r: number; rv: number; y: number; yv: number; spin: number; acc: number;
  stop: number; dwell: number; seed: number; honk: number;
}
const RIDE = { bus: { k: 46, c: 5.2, g: .30, len: 1.6, top: 1.55 }, taxi: { k: 90, c: 8, g: .20, len: .92, top: 2.0 }, auto: { k: 90, c: 8, g: .20, len: .92, top: 1.9 } } as const;
const PAINT: Record<Kind, number[]> = { bus: [0xf7c552, 0xfbf7ec, 0x3e5ba9], taxi: [0xf7c552], auto: [0xfbf7ec, 0x7e97cc, 0x9dbf6e] };
const WHEEL_TAGS = ['ruedas'], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), O = new THREE.Vector3(1, 1, 1);

function bodyOf(kind: Kind, color: number) {
  const g = new Geo();
  if (kind === 'bus') {
    WHEEL_TAGS.forEach(t => g.hidden.add(t)); buildModel(approved('bus'), g, rng(1), { ...approved('bus').defaults, x: -.8, z: -.28, color } as never);
    g.tag('extra'); g.roundBox(-.25, .655, -.12, .5, .07, .24, 0xcbd6ec, .02); for (let k = 0; k < 4; k++) g.box(-.2 + k * .11, .727, -.09, .05, .008, .18, 0x7e97cc);
    g.roundBox(.55, .56, -.2, .262, .085, .4, 0x131b3d, .01); g.box(.81, .58, -.13, .006, .045, .26, 0xf7c552, true);       // destination sign
    for (const s of [-1, 1]) { g.box(.70, .40, s * .31 - .01, .02, .05, .02, 0x131b3d); g.roundBox(.70, .34, s * .335 - .025, .03, .09, .05, 0x131b3d, .01); }
    g.box(-.8, .13, -.24, 1.6, .035, .48, 0x131b3d); g.box(-.812, .22, -.2, .012, .05, .08, 0xe98b3a); g.box(-.812, .22, .12, .012, .05, .08, 0xe98b3a);
  } else {
    g.roundBox(-.46, .085, -.2, .92, .15, .4, color, .05); g.roundBox(-.25, .215, -.175, .50, .145, .35, color, .055);
    g.roundBox(-.262, .235, -.15, .524, .095, .30, 0x2b4ba0, .035, true); g.roundBox(-.21, .235, -.182, .19, .09, .364, 0x2b4ba0, .02, true); g.roundBox(.02, .235, -.182, .19, .09, .364, 0x2b4ba0, .02, true);
    for (const z of [-.15, .09]) { g.box(.452, .15, z, .014, .035, .06, 0xffe28a, true); g.box(-.466, .15, z, .014, .035, .06, 0xe98b3a); }
    g.box(-.47, .09, -.17, .94, .028, .34, 0x131b3d); if (kind === 'taxi') { g.roundBox(-.05, .355, -.08, .1, .05, .16, 0xfbf7ec, .012); for (let k = 0; k < 8; k++) if (k % 2) g.box(-.28 + k * .07, .15, .2, .035, .03, .003, 0x131b3d); }
  }
  return g;
}
/** Buses, taxis and cars. They brake, lean, bounce and wait like things that weigh something. */
export class Fleet {
  readonly group = new THREE.Group(); readonly list: Car[] = [];
  /** Average seconds between vehicles in each direction. */
  interval = 5.5;
  /** Something parked on a lane (the crane truck): x and lane. */
  readonly blocks: { x: number; dir: 1 | -1; len: number }[] = [];
  /** Someone waves these through the lights: from, to, direction. */
  rush: { x0: number; x1: number; dir: 1 | -1 } | null = null;
  private bodies = new Map<string, { meshes: THREE.InstancedMesh[]; n: number }>(); private wheels: THREE.InstancedMesh;
  private next = { 1: 0, [-1]: 2 } as Record<string, number>; private k = 0;
  constructor(private crossings: Crossing[], private busy: (x: number) => boolean) {
    const clip = [new THREE.Plane(new THREE.Vector3(1, 0, 0), -SLICE_X0), new THREE.Plane(new THREE.Vector3(-1, 0, 0), SLICE_X1)];
    const paint = inkify(new THREE.MeshLambertMaterial({ vertexColors: true, clippingPlanes: clip }), FLAG.live), light = inkify(new THREE.MeshBasicMaterial({ vertexColors: true, clippingPlanes: clip }), FLAG.glow);
    for (const kind of ['bus', 'taxi', 'auto'] as const) for (const c of PAINT[kind]) {
      const grp = bodyOf(kind, c).build(paint, light, kind); recolor(grp);
      const meshes = grp.children.map(o => { const m = o as THREE.Mesh, g = m.geometry, glow = m.material === light; if (glow) { const a = new Float32Array(g.getAttribute('position').count), col = g.getAttribute('color'); for (let i = 0; i < a.length; i++) a[i] = col.getZ(i) > col.getX(i) ? 14 : 0; g.setAttribute('aTex', new THREE.BufferAttribute(a, 1)); }
        const im = new THREE.InstancedMesh(g, m.material, 26); im.count = 0; im.castShadow = !glow; im.receiveShadow = true; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.userData.inkColor = true; this.group.add(im); return im; });
      this.bodies.set(kind + c, { meshes, n: 0 });
    }
    const w = new Geo(); w.wheel(0, 0, 0, 1, 1, 0x2a2f45); w.wheel(0, 0, 0, .52, 1.12, 0xcbd6ec); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; w.box(Math.cos(a) * .32 - .07, Math.sin(a) * .32 - .07, -.6, .14, .14, 1.2, 0x131b3d); }
    const wg = (w.build(paint, light).children[0] as THREE.Mesh).geometry; this.wheels = new THREE.InstancedMesh(wg, paint, 240); this.wheels.castShadow = true; this.wheels.frustumCulled = false; this.wheels.count = 0; this.wheels.userData.inkColor = true; this.group.add(this.wheels);
  }
  /** There is no room on the other side, so it would stop on top of the crossing. */
  private full(x: number, b: Car) { const need = b.len + .75; const jam = (ox: number, len: number, dir: number, v: number) => { const rear = (ox - x) * b.dir - len / 2; return dir === b.dir && v < .5 && rear > -.6 && rear < need; }; return this.list.some(o => o !== b && jam(o.x, o.len, o.dir, o.v)) || this.blocks.some(o => jam(o.x, o.len, o.dir, 0)); }
  /** Free distance ahead of something at x (its nose), up to the next vehicle or a crossing with people on it. */
  ahead(nose: number, dir: 1 | -1) { let g = Infinity; for (const o of this.list) if (o.dir === dir) { const d = (o.x - nose) * dir - o.len / 2; if (d > -.4) g = Math.min(g, d - .25); } for (const c of this.crossings) { const d = (c.x - nose) * dir - .5; if (d > -.1 && this.busy(c.x)) g = Math.min(g, d); } return Math.max(0, g); }
  /** Nobody is standing or rolling over the crossing at x. */
  clear(x: number) { return !this.list.some(b => Math.abs(b.x - x) < b.len / 2 + .36) && !this.blocks.some(b => Math.abs(b.x - x) < b.len / 2 + .3); }
  sweep(x: number, r: number, dir: 1 | -1) { for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i].dir === dir && Math.abs(this.list[i].x - x) < r) this.list.splice(i, 1); }
  update(dt: number, t: number) {
    for (const dir of [1, -1] as const) if (t >= this.next[dir]) {
      const x = dir === 1 ? SLICE_X0 - 1.4 : SLICE_X1 + 1.4; if (!this.list.every(b => b.dir !== dir || Math.abs(b.x - x) > 2.8)) continue;
      const kind = (['bus', 'taxi', 'auto', 'bus', 'auto', 'taxi', 'bus'] as Kind[])[this.k++ % 7], c = PAINT[kind][Math.floor(Math.random() * PAINT[kind].length)], R = RIDE[kind];
      this.list.push({ kind, color: c, x, v: 1.4, dir, len: R.len, top: R.top * (.92 + Math.random() * .16), p: 0, pv: 0, r: 0, rv: 0, y: 0, yv: 0, spin: 0, acc: 0, stop: -1, dwell: 0, seed: Math.random() * 9, honk: 0 });
      this.next[dir] = t + this.interval * (.7 + Math.random() * .7);
    }
    for (const b of this.list) {
      const front = b.x + b.dir * b.len / 2, go = !!this.rush && this.rush.dir === b.dir && b.x > this.rush.x0 && b.x < this.rush.x1; let limit = Infinity;
      for (const c of this.crossings) { const a = (c.x - b.dir * .58 - front) * b.dir; if (a > -.06 && a < 2.4 && ((!go && !carsMayPass(c, t)) || this.busy(c.x) || this.full(c.x, b))) limit = Math.min(limit, a); }
      for (const o of this.list) if (o !== b && o.dir === b.dir) { const g = (o.x - b.x) * b.dir - (o.len + b.len) / 2; if (g > -.2) limit = Math.min(limit, g - .3); }
      for (const o of this.blocks) if (o.dir === b.dir) { const g = (o.x - b.x) * b.dir - (o.len + b.len) / 2; if (g > -.2) limit = Math.min(limit, g - .45); }
      if (b.kind === 'bus' && !go) {                                            // buses pick people up in front of each station
        const i = Math.round((b.x + b.dir * .9 - stationX(0)) / 5.8), sx = stationX(i) - b.dir * .5, a = (sx - b.x) * b.dir;
        if (i >= 0 && i <= 14 && i !== b.stop && (i + Math.floor(b.seed)) % 2 === 0) { if (a > -.05 && a < 2.4) limit = Math.min(limit, a); if (Math.abs(a) < .09 && b.v < .06) { b.dwell += dt; if (b.dwell > 2.6) { b.stop = i; b.dwell = 0; } } }
      }
      const want = limit === Infinity ? b.top : Math.max(0, Math.min(b.top, Math.sqrt(Math.max(0, 2 * 1.35 * limit)))), v0 = b.v, up = b.kind === 'bus' ? .95 : 1.5;
      b.v += Math.sign(want - b.v) * Math.min(Math.abs(want - b.v), (want < b.v ? 3 : up) * dt); if (b.v < .012 && want < .02) b.v = 0;
      b.acc = (b.v - v0) / Math.max(dt, 1e-4); b.x += b.dir * b.v * dt; b.spin -= b.v * dt / (b.kind === 'bus' ? .1 : .085);
      // springs: the nose dives when braking, the body rolls over the bumps, and everything settles
      const R = RIDE[b.kind], h = Math.min(dt, .033); let left = dt;
      while (left > 1e-5) { const s = Math.min(h, left, .012); left -= s; const bump = Math.sin(b.x * 5.3 + b.seed) * Math.sin(b.x * 2.1 + b.seed * 3) * b.v, idle = b.v < .05 ? Math.sin(t * 46 + b.seed) * .05 : 0;
        b.pv += (-R.k * b.p - R.c * b.pv + b.acc * R.g) * s; b.p += b.pv * s; b.rv += (-R.k * b.r - R.c * b.rv + bump * .55 + idle) * s; b.r += b.rv * s; b.yv += (-R.k * 1.7 * b.y - R.c * b.yv + bump * .16 + idle * .06) * s; b.y += b.yv * s; }
    }
    for (let i = this.list.length - 1; i >= 0; i--) { const b = this.list[i]; if (b.dir === 1 ? b.x > SLICE_X1 + 1.6 : b.x < SLICE_X0 - 1.6) this.list.splice(i, 1); }
    this.bodies.forEach(b => (b.n = 0)); let w = 0;
    for (const b of this.list) {
      const lane = b.dir === 1 ? LANES.east : LANES.west, yaw = b.dir === 1 ? 0 : Math.PI, slot = this.bodies.get(b.kind + b.color)!; if (slot.n >= 26) continue;
      E.set(b.r, yaw, b.p, 'YZX'); Q.setFromEuler(E); M.compose(V.set(b.x, b.y, lane), Q, O); for (const m of slot.meshes) m.setMatrixAt(slot.n, M); slot.n++;
      const rad = b.kind === 'bus' ? .1 : .085, half = b.kind === 'bus' ? .285 : .19, ax = b.kind === 'bus' ? [-.48, .46] : [-.27, .28];
      for (const a of ax) for (const s of [-1, 1]) { E.set(0, yaw, b.spin * 1, 'YXZ'); Q.setFromEuler(E); M.compose(V.set(b.x + a * b.dir, rad, lane + s * half), Q, O.set(rad, rad, .075)); O.set(1, 1, 1); this.wheels.setMatrixAt(w++, M); }
    }
    this.bodies.forEach(b => b.meshes.forEach(m => { m.count = b.n; m.instanceMatrix.needsUpdate = true; })); this.wheels.count = w; this.wheels.instanceMatrix.needsUpdate = true;
  }
}
