import * as THREE from 'three';
import { Geo } from '../engine/geo';
import { pedCanCross } from '../engine/traffic';
import { SLICE, stationX, streetX } from '../world/config';
import type { Crossing } from '../world/surface';
import { FLAG, inkify } from './material';
import type { Move, People, Person } from './people';
import type { Pigeons } from './toys';
import { wear } from './rig';

const V = (x: number, z: number, y = 0) => new THREE.Vector3(x, y, z), rnd = (a: number, b: number) => a + Math.random() * (b - a), any = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
const n = (s: string) => parseInt(s.slice(1), 16);
/** Pavement lanes, by side of the avenue and direction: people keep to their right. */
const LANE = { back: { [1]: -1.74, [-1]: -2.36 }, front: { [1]: 1.62, [-1]: 2.86 } } as const;
const ROWS = 4, KERB = 1.5, ROW = .19;

/** The stair that goes down to each station, cut in the pavement. It descends to the right, so its steps can be seen. */
export function buildStairs() {
  const g = new Geo(), step = n('#CBD6EC'), wall = n('#9FB1D8'), dark = n('#131B3D');
  for (let i = SLICE.from; i <= SLICE.to; i++) {
    const x = stationX(i), x0 = x - .46; for (let k = 0; k < 8; k++) { const y = -.075 * (k + 1) - .02; g.box(x0 + .115 * k, y - .22, 1.78, .116, .22, .76, step); g.box(x0 + .115 * (k + 1) - .02, y - .002, 1.78, .02, .008, .76, n('#3E5BA9')); }
    g.box(x0, -1, 1.76, .92, 1, .02, wall); g.box(x0, -1, 2.54, .92, 1, .02, wall); g.box(x0 - .02, -1, 1.76, .02, 1, .8, wall); g.box(x + .46, -1, 1.76, .02, .86, .8, dark); g.box(x + .44, -.14, 1.76, .04, .14, .8, n('#3E5BA9'));
  }
  const o = g.build(inkify(new THREE.MeshLambertMaterial({ vertexColors: true }), FLAG.solid), inkify(new THREE.MeshBasicMaterial({ vertexColors: true }), FLAG.glow), 'gradas'); o.traverse(m => { m.userData.inkColor = true; });
  const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(1.08, .022, .018).rotateZ(-.578).translate(0, .06, 2.16), inkify(new THREE.MeshLambertMaterial({ color: '#1B2A5E' }), FLAG.solid), 15); const m = new THREE.Matrix4(); for (let i = 0; i < 15; i++) rails.setMatrixAt(i, m.makeTranslation(stationX(i), 0, 0)); rails.frustumCulled = false; o.add(rails); return o;
}

/** A place to wait at a crossing. Everyone has a spot, in two files, and the first row goes first. */
class Queue {
  private spot: (Person | null)[] = Array(ROWS * 2).fill(null);
  constructor(readonly c: Crossing, readonly side: 1 | -1, private green: () => boolean) {}
  get free() { return this.spot.filter(s => !s || !s.alive).length; }
  at(k: number) { const r = Math.floor(k / 2), q = k % 2; return V(this.c.x + (this.side < 0 ? -1 : 1) * (.08 + q * .15) + (r % 2) * .02, this.side * (KERB + r * ROW)); }
  /** Walk to the crossing, wait for the light in line, and cross straight ahead. */
  moves(): Move[] {
    let k = -1, since = 0; const far = V(0, 0), out = V(0, 0), { side } = this;
    return [{ run: (a, dt) => {
      for (let i = 0; i < this.spot.length; i++) if (this.spot[i] && !this.spot[i]!.alive) this.spot[i] = null;
      if (k < 0) { k = this.spot.findIndex(s => !s); if (k < 0) return false; this.spot[k] = a; }
      while (k >= 2 && !this.spot[k - 2]) { this.spot[k] = null; k -= 2; this.spot[k] = a; since = 0; }
      const p = this.at(k), d = Math.hypot(p.x - a.pos.x, p.z - a.pos.z), go = this.green();
      if (go && d < .32) { since += dt; if (since > .12 + Math.floor(k / 2) * .22 + a.seed * .2) { this.spot[k] = null; far.set(p.x, 0, -side * (KERB - .02)); out.set(p.x + (side < 0 ? -.05 : .05), 0, -side * (KERB + .22)); a.look = null; return true; } }
      if (d < .04) { a.look = side < 0 ? 0 : Math.PI; return false; } return p;
    } }, { to: far, fast: true }, { to: out }];
  }
}

/** Where people come from and go to. Nobody appears out of nothing: they use doors, side streets and station stairs. */
export class Citizens {
  readonly group = new THREE.Group(); private q: { back: Queue; front: Queue }[]; private next = 0; private doors: { x: number; z: number }[]; private waves: { i: number; left: number; next: number }[] = [];
  people = 170; spread = 2.4; focusX = 0; happy = .6; private kids: { a: Person; t: number; tx: number; tz: number }[] = [];
  constructor(private crowd: People, crossings: Crossing[], doors: { x: number; z: number }[], private clock: { t: number }, clear: (x: number) => boolean = () => true) {
    this.q = crossings.map(c => { const g = () => pedCanCross(c, clock.t) && clear(c.x); return { back: new Queue(c, -1, g), front: new Queue(c, 1, g) }; });
    this.doors = doors.filter(d => d.z < -2.5 && d.z > -3.6);
  }
  /** The whole line has people; a bit more than half of what happens, happens where you look. */
  private near(x: number, r = this.spread * 5.8) { return Math.abs(x - this.focusX) < r; }
  /** Along the pavement, going round whoever waits at the crossings. */
  private along(side: 'back' | 'front', x0: number, x1: number): Move[] {
    const d = x1 > x0 ? 1 : -1, z = LANE[side][d] + rnd(-.05, .05), m: Move[] = [{ to: V(x0 + d * .12, z) }], around = side === 'back' ? -2.28 : 2.34;
    if (d > 0) for (const { back } of this.q) { const c = back.c.x; if (c > x0 + .3 && c < x1 - .3) m.push({ to: V(c - .72, z) }, { to: V(c - .4, around) }, { to: V(c + .4, around) }, { to: V(c + .72, z) }); }
    if (Math.abs(x1 - x0) > .3) m.push({ to: V(x1 - d * .12, z) }); return m;
  }
  /** Into the station: from the left straight in, from the right round the front. */
  private down(i: number, from: number): Move[] { const x = stationX(i), z = rnd(2.24, 2.42); return [...(from < x ? [{ to: V(x - 1.12, 1.72) }, { to: V(x - 1.0, 2.2) }] : [{ to: V(x + 1.2, 2.86) }, { to: V(x - .5, 2.86) }, { to: V(x - .8, 2.62) }]), { to: V(x - .62, z) }, { to: V(x - .46, z) }, { to: V(x + .46, z, -.62) }, { to: V(x + .95, z, -1) }, { vanish: true }]; }
  private up(i: number): { at: THREE.Vector3; m: Move[]; x: number } { const x = stationX(i), z = rnd(1.88, 2.06); return { at: V(x + .95, z, -1), x: x - .84, m: [{ to: V(x + .46, z, -.62) }, { to: V(x - .46, z) }, { to: V(x - .84, z - .04) }] }; }
  private best(a: number, b: number, side: 'back' | 'front') { let q: Queue | null = null, bd = 1e9; for (const o of this.q) { const k = o[side], d = Math.abs(a - k.c.x) + Math.abs(k.c.x - b) + (ROWS * 2 - k.free) * .5; if (k.free > 1 && d < bd) { bd = d; q = k; } } return bd < 26 ? q : null; }
  private station() { const l: number[] = []; for (let i = SLICE.from; i <= SLICE.to; i++) l.push(i); const c = l.filter(i => this.near(stationX(i))); return Math.random() < .55 && c.length ? any(c) : any(l); }
  private door(x?: number) { const c = this.doors.filter(d => (x === undefined ? this.near(d.x) : Math.abs(d.x - x) < 13)); if (x !== undefined) return c.length ? any(c) : null; return Math.random() < .55 && c.length ? any(c) : any(this.doors); }
  private go(at: THREE.Vector3, m: Move[]) {
    const a = this.crowd.spawn(at, m, { tag: 'sup' }); if (!a) return;
    a.mood = Math.random() < this.happy ? 'h' : 's'; a.scale = 1;
  }
  /** Home → metro. */
  private leave() { const i = this.station(), d = this.door(stationX(i)); if (!d) return; const q = this.best(d.x, stationX(i), 'back'); if (!q) return; const land = q.c.x - .15; this.go(V(d.x, d.z - .3), [{ to: V(d.x, d.z + .12) }, ...this.along('back', d.x, q.c.x - .15), ...q.moves(), ...(Math.abs(stationX(i) - land) < 1.2 ? [] : this.along('front', land, stationX(i) + (stationX(i) > land ? -1.1 : 1.25))), ...this.down(i, land)]); }
  /** Metro → home. */
  private arrive(i: number) { const u = this.up(i), d = this.door(stationX(i)); if (!d) return; const q = this.best(u.x, d.x, 'front'); if (!q) return; const c = q.c.x, R = c > u.x; this.go(u.at, [...u.m, ...(R ? [...this.along('front', u.x - .1, c - .5), { to: V(c - .3, 2.3) }] : [{ to: V(u.x - .2, 2.6) }, { to: V(c + .75, 2.86) }, { to: V(c + .3, 2.42) }]), ...q.moves(), ...this.along('back', c + .15, d.x), { to: V(d.x, d.z + .14) }, { to: V(d.x, d.z - .3) }, { vanish: true }]); }
  /** A walk to the shops and back in. */
  private stroll() { const a = this.door(), b = a && this.door(a.x); if (!a || !b || Math.abs(a.x - b.x) < 2) return; this.go(V(a.x, a.z - .3), [{ to: V(a.x, a.z + .12) }, ...this.along('back', a.x, b.x), ...(Math.random() < .35 ? [{ face: rnd(-.6, .6) } as Move, { stand: rnd(2, 6) } as Move] : []), { to: V(b.x, b.z + .14) }, { to: V(b.x, b.z - .3) }, { vanish: true }]); }
  /** From the streets below, up to the metro. */
  private climb() { const i = this.station(), c = any([streetX(i), streetX(i + 1)]), L = c < stationX(i), x = c + rnd(-.16, .16); this.go(V(x, 9.8), [{ to: V(x, 3.4) }, { to: V(x + (L ? .3 : -.3), 2.8) }, ...(L ? [{ to: V(stationX(i) - 1.0, 2.66) }] : []), ...this.down(i, stationX(i) + 2).slice(L ? 3 : 0)]); }
  private descend(i: number) { const u = this.up(i), c = any([streetX(i), streetX(i + 1)]), x = c + rnd(-.16, .16); this.go(u.at, [...u.m, { to: V(u.x - .15, 2.6) }, { to: V(u.x + (c > u.x ? .25 : -.3), 2.88) }, { to: V(c + (c > u.x ? -.4 : .4), 2.88) }, { to: V(x, 3.4) }, { to: V(x, 9.8) }, { vanish: true }]); }
  /** A train came in: people come up in a wave. */
  train(i: number) { this.waves.push({ i, left: (this.near(stationX(i)) ? 2 : 1) + Math.floor(Math.random() * 3), next: this.clock.t + .8 }); }

  update(dt: number) {
    const t = this.clock.t; let alive = 0; for (const a of this.crowd.agents) if (a.alive && a.tag === 'sup') alive++;
    for (let k = this.waves.length - 1; k >= 0; k--) { const w = this.waves[k]; if (t < w.next) continue; if (alive < this.people * 1.15) { Math.random() < .7 ? this.arrive(w.i) : this.descend(w.i); alive++; } w.next = t + rnd(.45, .9); if (--w.left <= 0) this.waves.splice(k, 1); }
    if (t > this.next) { this.next = t + 26 / this.people; if (alive < this.people) { const r = Math.random(); r < .5 ? this.leave() : r < .78 ? this.stroll() : this.climb(); } }
    for (const k of this.kids) {                                       // children after the pigeons
      k.t -= dt; const there = this.crowd.drive(k.a, k.tx, k.tz, k.t > 0 && k.t < 90 ? .95 : .3, dt); if (there && k.t < 0) { k.t = rnd(5, 11); if (this.birds) { const b = any(this.birds.list.filter(q => q.fly <= 0)); if (b) { k.tx = b.x; k.tz = b.z; k.t = 100; } } } else if (there && k.t > 90) { this.birds?.scare(k.a.pos.x, k.a.pos.z, 1.2); this.crowd.gesture(k.a, 'cheer', 1.3); k.t = rnd(4, 9); }
    }
  }
  birds: Pigeons | null = null;
  /** The square: benches, conversations, children and two carts. */
  square(p: { x0: number; x1: number; z0: number; z1: number }, cx: number, cz: number, birds: Pigeons) {
    this.birds = birds; const C = this.crowd, sit = [0, 1, 1, 2, 3];
    sit.forEach((k, j) => { const x = p.x0 + 1.545 + k * .9 + (j === 2 ? .12 : j === 1 ? -.1 : 0), a = C.spawn(V(x, p.z1 - .42, .06), [], { puppet: true, tag: 'plaza', stance: 'sit', speed: .4 }); if (a) { a.heading = rnd(-.1, .1); a.pos.y = .122 - .099 * a.tall; a.mask &= ~(2 ** 7 | 2 ** 11 | 2 ** 16); } });
    const talk = (x: number, z: number, h = 0) => { for (const s of [-1, 1]) { const a = C.spawn(V(x + Math.cos(h) * .13 * s, z + Math.sin(h) * .13 * s), [], { puppet: true, tag: 'plaza', stance: s < 0 ? 'talk' : 'idle' }); if (a) a.heading = Math.atan2(-Math.cos(h) * s, -Math.sin(h) * s); } };
    talk(cx - 2.2, cz + 1.4, .4); talk(cx + 2.2, cz - 1.25, -.5); talk(cx - .2, cz - 1.6, .2);
    const ring = (k: number, r = 1.15) => V(cx + Math.cos(k) * r * 1.25, cz + Math.sin(k) * r); for (let j = 0; j < 4; j++) { const a0 = j * 1.57 + rnd(0, 1), dir = j % 2 ? 1 : -1, r = 1.02 + j * .09, m: Move[] = []; for (let q = 0; q < 160; q++) { m.push({ to: ring(a0 + dir * q * .42, r) }); if (q % 9 === 6 + j % 3) { const k = a0 + dir * q * .42; m.push({ face: Math.atan2(-Math.cos(k) * 1.25, -Math.sin(k)) }, { stand: rnd(3, 8) }); } } C.spawn(ring(a0, r), m, { tag: 'plaza', speed: rnd(.24, .34) }); }
    for (let j = 0; j < 2; j++) { const a = C.spawn(V(cx + (j ? 1.6 : -1.6), cz + .9), [], { puppet: true, tag: 'plaza', tall: .7, mask: wear(j ? 'longHair' : 'shortHair', 'cap') }); if (a) this.kids.push({ a, t: 2 + j * 4, tx: a.pos.x, tz: a.pos.z }); }
    for (const [x, z, c, d] of [[p.x1 - .5, cz + .2, '#F7C552', '#FBF7EC'], [p.x0 + .55, p.z0 + 1.1, '#9DBF6E', '#FBF7EC']] as const) { this.group.add(cart(x, z, c, d)); C.solids.push([x, z, .2]); const a = C.spawn(V(x + .05, z - .26), [], { puppet: true, tag: 'plaza', stance: 'idle', mask: wear('shortHair', 'sunHat', 'vest') }); if (a) a.heading = .15; const b = C.spawn(V(x - .04, z + .3), [], { puppet: true, tag: 'plaza', stance: 'talk' }); if (b) b.heading = Math.PI; }
  }
}
/** A street cart with its parasol. */
function cart(x: number, z: number, a: string, b: string) {
  const g = new Geo(); g.roundBox(x - .2, .09, z - .11, .4, .19, .22, n(a), .02); g.box(x - .21, .275, z - .12, .42, .02, .24, n(b)); g.box(x - .2, .15, z + .112, .4, .05, .006, n('#3E5BA9')); for (const s of [-1, 1]) { g.wheel(x + s * .13, .07, z + .115, .07, .02, n('#131B3D')); g.wheel(x + s * .13, .07, z - .115, .07, .02, n('#131B3D')); }
  g.cyl(x, .28, z, .01, .46, n('#1B2A5E'), 6); for (let k = 0; k < 3; k++) g.blob(x - .11 + k * .11, .31, z + .03, .035, n(k % 2 ? '#F0A58C' : '#F4A93A'), 1, 8);
  const o = g.build(inkify(new THREE.MeshLambertMaterial({ vertexColors: true }), FLAG.live), inkify(new THREE.MeshBasicMaterial({ vertexColors: true }), FLAG.glow), 'carrito'); o.traverse(m => { m.userData.inkColor = true; });
  const top = new THREE.ConeGeometry(.34, .13, 8, 1, true).toNonIndexed(), p = top.getAttribute('position'), col = new Float32Array(p.count * 3), A = new THREE.Color(a), B = new THREE.Color(b); for (let i = 0; i < p.count; i += 3) { const c = Math.floor(i / 6) % 2 ? A : B; for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3); } top.setAttribute('color', new THREE.BufferAttribute(col, 3)); top.deleteAttribute('uv'); top.computeVertexNormals();
  const m = new THREE.Mesh(top, inkify(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), FLAG.live)); m.position.set(x, .78, z); m.castShadow = true; m.userData.inkColor = true; o.add(m); return o;
}
