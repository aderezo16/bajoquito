import * as THREE from 'three';
import { Body as Rigid, Box, ContactMaterial, Material, Plane, Vec3, World } from 'cannon-es';
import { Geo } from '../engine/geo';
import { FLAG, PEN, inkify } from './material';
import type { People, Person } from './people';
import type { Fleet } from './fleet';
import type { Bits } from './toys';
import { wear } from './rig';

const n = (s: string) => parseInt(s.slice(1), 16), smooth = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** Depth (z) of the escalator, in front of the stairs of the station. */
const Z0 = 3.47;
const live = () => inkify(new THREE.MeshLambertMaterial({ vertexColors: true }), FLAG.live, undefined, true), solid = () => inkify(new THREE.MeshLambertMaterial({ vertexColors: true }), FLAG.solid), glow = () => inkify(new THREE.MeshBasicMaterial({ vertexColors: true }), FLAG.glow);
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), A = new THREE.Vector3(), B = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0);
const INCL = Math.tan(Math.PI / 6), RUN = 1.72, WIDE = .44;

// ---------- escalator ----------
/** Local space: the top landing is at the origin and it goes down towards +x. */
function stairs(old: boolean) {
  const g = new Geo(), frame = n(old ? '#7E97CC' : '#F7C552'), side = n(old ? '#CBD6EC' : '#F9D9A0'), rail = n(old ? '#3E5BA9' : '#131B3D'), len = RUN, y1 = -(len - .1) * INCL;
  g.beam(.1, -.13, len, y1 - .13, 0, WIDE, .15, frame); g.box(-.3, -.055, -WIDE / 2, .42, .05, WIDE, frame); for (let k = 0; k < 5; k++) g.box(-.26 + k * .06, -.004, -WIDE / 2 + .04, .02, .008, WIDE - .08, n('#131B3D'));
  for (const s of [-1, 1]) { const z = s * (WIDE / 2 + .02); g.beam(.06, .08, len, y1 + .1, z, .03, .2, side); g.roundBox(-.3, -.02, z - .015, .4, .2, .03, side, .014); g.beam(.08, .2, len, y1 + .215, z, .05, .035, rail); g.roundBox(-.33, .18, z - .025, .44, .036, .05, rail, .017); g.blob(-.33, .1, z, .035, rail, 2.6, 10); }
  return g.build(live(), glow(), 'escalera');
}
export class Escalator {
  readonly group = new THREE.Group(); private oldG = stairs(true); private newG = stairs(false); private steps: THREE.InstancedMesh; private s = 0; speed = 0; private lost = new Set([3, 6]); fixed = false;
  constructor() { const g = new Geo(); g.box(-.056, -.05, -.19, .112, .06, .38, 0xcbd6ec); g.box(-.058, .008, -.19, .014, .006, .38, n('#131B3D')); for (let k = 0; k < 6; k++) g.box(-.04, .01, -.17 + k * .062, .09, .004, .012, 0x7e97cc); const geo = (g.build(live(), glow()).children[0] as THREE.Mesh).geometry; this.steps = new THREE.InstancedMesh(geo, live(), 15); this.steps.castShadow = this.steps.receiveShadow = true; this.steps.frustumCulled = false; this.group.add(this.oldG, this.newG, this.steps); this.set(false); }
  set(fixed: boolean) { this.fixed = fixed; this.oldG.visible = !fixed; this.newG.visible = fixed; if (!fixed) this.speed = 0; this.place(); }
  shed(k: number) { this.lost.add(k); this.place(); }
  mend() { this.lost.clear(); }
  crack() { this.lost = new Set([3, 6]); }
  private place() { let k = 0; const gap = .118; for (let i = 0; i < 14; i++) { if (!this.fixed && this.lost.has(i)) continue; const x = ((i * gap + this.s) % (14 * gap)) + .02, tilt = !this.fixed && i % 4 === 1 ? .22 : 0; M.compose(A.set(x, -Math.max(0, x - .1) * INCL + .005, 0), Q.setFromAxisAngle(UP, tilt * .5), S.set(1, 1, 1)); this.steps.setMatrixAt(k++, M); } this.steps.count = k; this.steps.instanceMatrix.needsUpdate = true; }
  update(dt: number) { if (this.speed) { this.s = (this.s + this.speed * dt) % (14 * .118); this.place(); } }
  /** Height of the step under a point x units from the top. */
  static y(x: number) { return -Math.max(0, x - .1) * INCL + .012; }
}

// ---------- rigid bodies ----------
interface Thing { b: Rigid; o: THREE.Object3D; die: number; kind: string; loud: number }
export class Physics {
  readonly world = new World({ gravity: new Vec3(0, -7, 0) }); readonly group = new THREE.Group(); readonly things: Thing[] = []; private mat = new Material('todo');
  /** Called when something hits hard: position and strength. */
  onHit: (x: number, z: number, v: number) => void = () => {};
  constructor() { this.world.allowSleep = true; this.world.addContactMaterial(new ContactMaterial(this.mat, this.mat, { friction: .45, restitution: .28 })); const p = new Rigid({ mass: 0, shape: new Plane(), material: this.mat }); p.quaternion.setFromEuler(-Math.PI / 2, 0, 0); p.position.y = .012; this.world.addBody(p); }
  add(o: THREE.Object3D, size: [number, number, number], at: [number, number, number], q: { yaw?: number; tilt?: number; mass?: number; kind?: string; cyl?: boolean; stand?: boolean } = {}) {
    const [w, h, d] = size, b = new Rigid({ mass: q.mass ?? 1, material: this.mat, linearDamping: .05, angularDamping: .18, allowSleep: true, sleepSpeedLimit: .06, sleepTimeLimit: .5 }); if (q.stand) { b.addShape(new Box(new Vec3(.4, .02, .17)), new Vec3(0, -.18, 0)); b.addShape(new Box(new Vec3(w / 2, h / 2, .03)), new Vec3(0, .25, 0)); } else b.addShape(new Box(new Vec3(w / 2, (q.cyl ? .06 : h) / 2, d / 2))); if (q.cyl) b.addShape(new Box(new Vec3(w * .2, h / 2, d * .2)), new Vec3(0, h / 2, 0));     // cones carry their weight at the foot
    b.position.set(...at); b.quaternion.setFromEuler(0, q.yaw ?? 0, q.tilt ?? 0, 'YXZ'); this.world.addBody(b); this.group.add(o); const t: Thing = { b, o, die: Infinity, kind: q.kind ?? '', loud: 0 }; this.things.push(t);
    b.addEventListener('collide', (e: { contact: { getImpactVelocityAlongNormal(): number } }) => { const v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (v > 1.1 && t.loud <= 0) { t.loud = .25; this.onHit(b.position.x, b.position.z, v); } }); return t;
  }
  remove(kind: string, delay = 0) { for (const t of this.things) if (t.kind === kind) t.die = Math.min(t.die, delay + .35); }
  update(dt: number) {
    if (!this.things.length) return; if (this.things.some(t => t.b.sleepState !== Rigid.SLEEPING)) this.world.step(1 / 120, dt, 8);
    for (let i = this.things.length - 1; i >= 0; i--) { const t = this.things[i]; t.loud -= dt; t.die -= dt; t.o.position.copy(t.b.position as unknown as THREE.Vector3); t.o.quaternion.copy(t.b.quaternion as unknown as THREE.Quaternion); t.o.scale.setScalar(Math.max(.001, Math.min(1, t.die / .35))); if (t.die <= 0) { this.world.removeBody(t.b); this.group.remove(t.o); this.things.splice(i, 1); } }
  }
}
function shape(f: (g: Geo) => void) { const g = new Geo(); f(g); const o = g.build(live(), glow()); o.traverse(c => { c.userData.inkColor = true; }); return o; }
const barrier = () => shape(g => { for (const s of [-1, 1]) g.box(s * .2 - .015, -.16, -.07, .03, .3, .14, n('#131B3D')); g.roundBox(-.27, .02, -.025, .54, .13, .05, n('#F7C552'), .01); for (let k = 0; k < 4; k++) g.beam(-.22 + k * .13, .03, -.17 + k * .13, .14, 0, .054, .035, n('#131B3D')); });
const cone = () => shape(g => { g.box(-.075, -.03, -.075, .15, .02, .15, n('#131B3D')); g.cone(0, -.01, 0, .06, .22, n('#F4A93A'), 12); g.cyl(0, .06, 0, .044, .035, n('#FBF7EC'), 12); });
const loose = () => shape(g => { g.box(-.056, -.03, -.19, .112, .06, .38, n('#7E97CC')); for (let k = 0; k < 6; k++) g.box(-.04, .03, -.17 + k * .062, .09, .004, .012, n('#3E5BA9')); });
function notice() {
  const o = shape(g => { for (const s of [-1, 1]) { g.box(s * .36 - .02, -.17, -.06, .04, .62, .035, n('#1B2A5E')); g.box(s * .36 - .025, -.2, -.17, .05, .04, .34, n('#1B2A5E')); } g.box(-.47, .0, -.025, .94, .5, .055, n('#FBF7EC')); });
  const c = document.createElement('canvas'); c.width = 768; c.height = 400; const x = c.getContext('2d')!, tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const draw = () => { x.fillStyle = '#F7C552'; x.fillRect(0, 0, 768, 400); x.fillStyle = '#131B3D'; x.fillRect(0, 0, 768, 22); x.fillRect(0, 378, 768, 22); x.textAlign = 'center'; x.font = '170px "League Gothic", Impact, sans-serif'; x.fillText('FUERA DE SERVICIO', 384, 215, 700); x.font = '88px "League Gothic", Impact, sans-serif'; x.fillText('USE LAS GRADAS', 384, 330, 620); tex.needsUpdate = true; };
  draw(); document.fonts?.load('100px "League Gothic"').then(draw, () => {}); const m = new THREE.Mesh(new THREE.PlaneGeometry(.9, .46), inkify(new THREE.MeshLambertMaterial({ map: tex }), FLAG.live, undefined, true)); m.position.set(0, .25, .033); m.userData.inkColor = true; o.add(m); return o;
}

// ---------- the crane truck ----------
function truckBody() {
  const g = new Geo(), Y = n('#F7C552'), I = n('#131B3D');
  g.box(-1.1, .13, -.2, 2.25, .07, .4, I); g.roundBox(-1.18, .16, -.26, .56, .5, .52, Y, .07); g.roundBox(-1.195, .4, -.21, .1, .19, .42, n('#2B4BA0'), .03, true); for (const z of [-.266, .236]) g.roundBox(-1.04, .4, z, .28, .17, .03, n('#2B4BA0'), .02, true);
  g.box(-1.2, .22, -.2, .02, .06, .1, n('#FFE28A'), true); g.box(-1.2, .22, .1, .02, .06, .1, n('#FFE28A'), true); g.roundBox(-.58, .2, -.27, 1.74, .07, .54, n('#3E5BA9'), .015); for (const z of [-.27, .245]) g.box(-.58, .27, z, 1.74, .06, .025, n('#7E97CC'));
  for (const x of [-.86, .3, .68, 1.02]) for (const z of [-.24, .24]) { g.wheel(x, .115, z, .115, .1, I); g.wheel(x, .115, z, .055, .12, n('#CBD6EC')); }
  g.cyl(0, .26, 0, .19, .12, I, 18); g.roundBox(-.02, .3, .16, .3, .3, .2, Y, .04); return g.build(live(), glow(), 'grúa');
}
export class Crane {
  readonly group = new THREE.Group(); private truck = truckBody(); private outer: THREE.Mesh; private inner: THREE.Mesh; private rods: THREE.InstancedMesh; private hook: THREE.Mesh;
  x = 0; private vx = 0; private tv = new THREE.Vector3(); readonly tip = new THREE.Vector3(); readonly aim = new THREE.Vector3(); cable = .5; want = .5;
  /** What hangs from the hook, as a pendulum. */
  readonly load = new THREE.Vector3(); private was = new THREE.Vector3(); readonly swing = new THREE.Vector3(0, 1, 0); hung = false; yaw = 0;
  constructor(private lane: number) {
    const bar = (s: number, c: string) => { const m = new THREE.Mesh(new THREE.BoxGeometry(s, s, 1).translate(0, 0, .5), inkify(new THREE.MeshLambertMaterial({ color: c }), FLAG.live, undefined, true)); m.castShadow = true; return m; };
    this.outer = bar(.17, '#F7C552'); this.inner = bar(.11, '#FBF7EC'); this.rods = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6).translate(0, .5, 0), inkify(new THREE.MeshLambertMaterial({ color: '#131B3D' }), FLAG.live, undefined, true), 8); this.rods.frustumCulled = false;
    this.hook = new THREE.Mesh(new THREE.TorusGeometry(.045, .016, 8, 16, 5), inkify(new THREE.MeshLambertMaterial({ color: '#F4A93A' }), FLAG.live, undefined, true)); this.group.add(this.truck, this.outer, this.inner, this.rods, this.hook); this.group.visible = false;
  }
  start(x: number) { this.x = x; this.vx = -4; this.tv.set(0, 0, 0); this.group.visible = true; this.rest(); this.tip.copy(this.aim); this.cable = this.want = .25; this.load.set(this.tip.x, this.tip.y - .25, this.tip.z); this.was.copy(this.load); this.hung = false; }
  /** The hook takes a piece that is standing still. */
  grab(x: number, y: number, z: number) { this.hung = true; this.load.set(x, y, z); this.was.copy(this.load); this.cable = this.want = this.tip.distanceTo(this.load); }
  /** Boom folded over the cab. */
  rest() { this.aim.set(this.x - 1.0, .98, this.lane); }
  drive(to: number, dt: number, room = Infinity) { const d = to - this.x, v = Math.sign(d) * Math.min(4.4, Math.sqrt(2 * 3.2 * Math.min(Math.abs(d), room))); this.vx += THREE.MathUtils.clamp(v - this.vx, -2.6 * dt, 4.6 * dt); this.x += this.vx * dt; if (Math.abs(d) < .01) { this.vx = 0; this.x = to; } }
  update(dt: number) {
    if (!this.group.visible) return; const om = 3.9; this.tv.addScaledVector(A.copy(this.aim).sub(this.tip), om * om * dt).multiplyScalar(1 / (1 + 2 * om * dt)); this.tip.addScaledVector(this.tv, dt); this.cable += THREE.MathUtils.clamp((this.want - this.cable) * 4, -1.45, 1.45) * dt;
    this.truck.position.set(this.x, 0, this.lane); this.truck.rotation.z = THREE.MathUtils.clamp(this.vx * .004, -.015, .015);
    // the load only knows gravity and the length of its cable
    let left = dt; while (left > 1e-5) { const h = Math.min(left, 1 / 120); left -= h; const f = this.hung ? .9925 : .98; A.copy(this.load).sub(this.was).multiplyScalar(f); this.was.copy(this.load); this.load.add(A); this.load.y -= 6.5 * h * h; B.copy(this.load).sub(this.tip); const L = B.length() || 1e-3; if (L > this.cable) { this.load.copy(this.tip).addScaledVector(B, this.cable / L); B.divideScalar(L); this.was.addScaledVector(B, S.copy(this.load).sub(this.was).dot(B)); } }     // a taut cable neither pushes nor bounces
    this.swing.copy(this.tip).sub(this.load).normalize();
    const base = A.set(this.x, .5, this.lane), len = base.distanceTo(this.tip); for (const [m, a, l] of [[this.outer, 0, Math.min(1.5, len * .62)], [this.inner, .5, len - .5]] as const) { m.position.copy(base).lerp(this.tip, a / len); m.lookAt(this.tip); m.scale.set(1, 1, l); }
    this.rod(0, this.tip, this.load, .008); this.hook.position.copy(this.load); this.hook.quaternion.setFromUnitVectors(UP, this.swing);
    for (let i = 0; i < 4; i++) { const sx = i < 2 ? -.45 : .95, sz = i % 2 ? 1 : -1, out = smooth(.4, .02, Math.abs(this.vx)); this.rod(1 + i, B.set(this.x + sx, .22, this.lane + sz * .2), new THREE.Vector3(this.x + sx, .22 - .21 * out, this.lane + sz * (.24 + .2 * out)), .02); }
    this.rods.count = 5; this.rods.instanceMatrix.needsUpdate = true;
  }
  rod(i: number, a: THREE.Vector3, b: THREE.Vector3, r: number) { S.copy(b).sub(a); const L = S.length() || 1e-4; Q.setFromUnitVectors(UP, S.divideScalar(L)); M.compose(a, Q, S.set(r, L, r)); this.rods.setMatrixAt(i, M); }
  /** Two slings from the hook to the piece. */
  slings(a: THREE.Vector3, b: THREE.Vector3) { this.rod(5, this.load, a, .006); this.rod(6, this.load, b, .006); this.rods.count = 7; this.rods.instanceMatrix.needsUpdate = true; }
}

// ---------- the whole job ----------
export interface Stage { people: People; fleet: Fleet; bits: Bits; shake: (k: number) => void }
/** The broken escalator of one station, and the two things that can happen to it. */
export class Works {
  readonly group = new THREE.Group(); readonly stairs = new Escalator(); readonly physics = new Physics(); readonly crane = new Crane(.62);
  readonly top: THREE.Vector3; private piece = new THREE.Group(); private crew: { a: Person; x: number; z: number; f: number }[] = []; private trest: THREE.Object3D; carmen: Person;
  t = -1; mode: 'none' | 'fix' | 'sign' | 'done' = 'none'; pace = 1; private at: 'pit' | 'hang' | 'rest' = 'pit'; private rider = 0; private riders: { a: Person; x: number }[] = []; private fired = new Set<string>(); private sign: Thing | null = null;
  /** Fixes the attach point of the piece, measured from the top landing. */
  private static HOOK = new THREE.Vector3(.72, .42, 0);
  constructor(private X: number, readonly stage: Stage, slot = 0, private lady = true) {
    this.top = new THREE.Vector3(X - 1.02, .036, Z0); PEN.uHole.value[slot].set(X - .98, Z0 - .27, X + .62, Z0 + .27);
    // the pit: four walls going down
    const g = new Geo(), W = n('#CBD6EC'), x0 = X - .98, x1 = X + .62; g.box(X - 1.5, 0, Z0 - .44, 2.75, .036, .9, n('#FBF7EC')); g.box(x0, -1.3, Z0 - .29, x1 - x0, 1.3, .02, W); g.box(x0 - .02, -1.3, Z0 - .29, .02, 1.3, .58, W); g.box(x1, -1.3, Z0 - .29, .02, 1.3, .58, W); g.box(x0, -1.32, Z0 - .29, x1 - x0, .02, .58, n('#2B4BA0'));
    for (const z of [Z0 - .33, Z0 + .27]) g.roundBox(x0 - .04, .02, z, x1 - x0 + .08, .06, .05, n('#7E97CC'), .012); g.roundBox(x1, .02, Z0 - .33, .05, .06, .65, n('#7E97CC'), .012);
    for (const [x, z] of [[x1 + .02, Z0 - .31], [x1 + .02, Z0 + .29], [X - .2, Z0 - .31], [X - .2, Z0 + .29]]) g.cyl(x, .05, z, .014, .24, n('#1B2A5E'), 8); for (const z of [Z0 - .31, Z0 + .29]) g.box(X - .2, .27, z - .012, x1 - X + .22, .022, .024, n('#1B2A5E')); g.box(x1 + .008, .27, Z0 - .31, .024, .022, .6, n('#1B2A5E'));
    this.group.add(g.build(solid(), glow(), 'foso'));
    const tg = new Geo(); for (const x of [-.5, .5]) { for (const s of [-1, 1]) { tg.beam(x - .1, 0, x, .3, s * .24, .03, .03, n('#8A5A34')); tg.beam(x + .1, 0, x, .3, s * .24, .03, .03, n('#8A5A34')); } tg.box(x - .03, .29, -.3, .06, .04, .6, n('#F9D9A0')); } this.trest = tg.build(live(), glow()); this.trest.position.set(X + .1, 0, Z0 + 1.37); this.trest.visible = false; this.group.add(this.trest);
    this.stairs.group.position.copy(Works.HOOK).multiplyScalar(-1); this.piece.add(this.stairs.group); this.group.add(this.piece, this.physics.group, this.crane.group); this.physics.onHit = (x, z, v) => { this.stage.bits.dust(x, .02, z, Math.min(6, 2 + Math.round(v)), .10 + v * .03); if (v > 2.6) this.stage.shake(.25); };
    this.carmen = this.newCarmen(); if (!lady) this.carmen.alive = false; this.reset();
  }
  private newCarmen() { return this.stage.people.spawn(new THREE.Vector3(this.X - 1.72, 0, Z0 + .45), [], { puppet: true, tag: 'carmen', keep: true, tall: .92, stance: 'idle', mask: wear('shortHair', 'bun', 'skirt', 'shawl', 'glasses', 'cane'), tint: ['#E8B48E', '#DDE3EE', '#3E5BA9', '#3E5BA9', '#F7C552'] })!; }
  reset() {
    this.mode = 'none'; this.t = -1; this.pace = 1; this.fired.clear(); this.at = 'pit'; this.crew.forEach(c => (c.a.alive = false)); this.crew = []; this.riders.forEach(r => (r.a.alive = false)); this.riders = []; this.crane.group.visible = false; this.trest.visible = false; this.stage.fleet.blocks.length = 0; this.stage.fleet.rush = null; this.physics.things.forEach(t => (t.die = Math.min(t.die, .3))); this.sign = null;
    this.stairs.crack(); this.stairs.set(false); this.seat(); if (!this.carmen.alive && this.lady) this.carmen = this.newCarmen(); this.carmen.pos.set(this.X - 1.72, 0, Z0 + .45); this.carmen.heading = .5; this.carmen.stance = 'idle'; this.carmen.gesture = null; this.carmen.scale = 1;
    this.physics.add(barrier(), [.54, .32, .16], [this.X - 1.3, .18, Z0], { yaw: Math.PI / 2 - .1, kind: 'valla' });
  }
  private seat() { this.piece.position.copy(this.top).add(Works.HOOK); this.piece.quaternion.identity(); }
  fix() {
    this.mode = 'fix'; this.t = 0; const X = this.X; this.crane.start(X + 10); this.stage.fleet.sweep(X + 10, 2.4, -1); this.stage.fleet.blocks.push({ x: X + 10, dir: -1, len: 2.6 });
    const spots: [number, number, number][] = [[-.55, Z0 + 1.87, Math.PI], [.1, Z0 + 1.92, Math.PI], [.75, Z0 + 1.87, Math.PI], [-.3, Z0 + .84, 0], [.55, Z0 + .84, 0], [1.25, Z0 + 1.37, -Math.PI / 2]];
    spots.forEach(([x, z, f], k) => { const a = this.stage.people.spawn(new THREE.Vector3(X + 3.4 + k * .35, 0, Z0 + .75 + (k % 3) * .3), [], { puppet: true, tag: 'obra', keep: true, stance: k === 5 ? 'wave' : 'idle', mask: k === 5 ? wear('shortHair', 'helmet', 'vest') : wear(k % 2 ? 'longHair' : 'shortHair', 'helmet', 'vest', 'hammer'), tint: ['', '', '#F4A93A', '#2B3A78'] }); if (a) this.crew.push({ a, x: X + x, z, f }); });
  }
  post() { this.mode = 'sign'; this.t = 0; }
  private once(k: string, when: boolean, f: () => void) { if (when && !this.fired.has(k)) { this.fired.add(k); f(); } }
  /** Seconds the repair takes, for the progress bar. */
  static LONG = 11.4;
  update(real: number) {
    const dt = Math.min(.05, real) * (this.mode === 'fix' ? this.pace : 1), { people, bits, shake } = this.stage, X = this.X, c = this.crane;
    if (this.mode !== 'none' && !(this.mode === 'fix' && this.t > 1.6 && this.t < 1.8 && c.x > X + .6)) this.t += dt; const t = this.t;     // nobody lifts anything until the truck is there
    if (this.mode === 'fix') {
      this.once('vallas', t > .35, () => { this.physics.remove('valla'); [[-1.35, Z0 - .08, 1.5], [-1.75, Z0 + 1.3, .8], [2.15, Z0 + 1.35, -1.1]].forEach(([x, z, y], i) => this.physics.add(barrier(), [.54, .32, .16], [X + x, .75 + i * .22, z], { yaw: y, tilt: .06, kind: 'obra' })); [[-1.2, Z0 + 2.1], [1.6, Z0 + 2.0], [1.55, Z0 + .3], [-1.45, Z0 + 1.7]].forEach(([x, z], i) => this.physics.add(cone(), [.15, .2, .15], [X + x, .4 + i * .12, z], { tilt: .05, kind: 'obra', cyl: true, mass: .4 })); });
      const f = this.stage.fleet; c.drive(t < 11.9 ? X + .2 : X - 18, dt, f.ahead(c.x - 1.2, -1)); if (f.blocks[0]) f.blocks[0].x = c.x; f.rush = t < 2.4 || t > 11.5 ? { x0: X - 9, x1: c.x, dir: -1 } : null; const slot = B.copy(this.top).add(Works.HOOK).clone(), rest = new THREE.Vector3(X - .02, .86, Z0 + 1.37);
      if (t < 1.7) c.rest();
      else if (t < 2.7) { c.aim.set(slot.x, 2.5, slot.z); c.want = t < 2.1 ? .4 : 2.5 - slot.y - .16; }
      else if (t < 3.9) { this.once('engancha', true, () => { this.at = 'hang'; c.grab(slot.x, slot.y + .16, slot.z); }); c.aim.set(slot.x, 2.5, slot.z); c.want = .85; }
      else if (t < 4.9) { c.aim.set(rest.x, 2.5, rest.z); c.want = .85; }
      else if (t < 5.6) { c.aim.set(rest.x, 2.5, rest.z); c.want = 2.5 - rest.y - .16; }
      else if (t < 8.2) { this.once('apoya', true, () => { this.at = 'rest'; c.hung = false; bits.dust(rest.x, .3, rest.z, 10, .5); shake(.35); }); c.want = 1.45; }
      else if (t < 9.0) { this.once('levanta', true, () => { this.at = 'hang'; c.grab(rest.x, rest.y + .16, rest.z); }); c.aim.set(rest.x, 2.5, rest.z); c.want = .85; }
      else if (t < 10.0) { c.aim.set(slot.x, 2.5, slot.z); c.want = .85; }
      else if (t < 11.0) { c.aim.set(slot.x, 2.5, slot.z); c.want = 2.5 - slot.y - .16; }
      else { this.once('encaja', true, () => { this.at = 'pit'; c.hung = false; this.seat(); this.stairs.speed = .3; bits.dust(this.top.x + .3, .02, this.top.z, 30, .8); shake(1); this.trest.visible = false; this.physics.remove('obra', .5); this.physics.remove('grada'); }); c.want = .4; if (t < 11.9) c.aim.set(slot.x, 2.6, 2); else c.rest(); }
      this.once('mesa', t > 3.6, () => { this.trest.visible = true; bits.dust(this.trest.position.x, .02, Z0 + 1.37, 10, .5); });
      for (const [k, w] of [[1, 3.0], [4, 3.25], [8, 3.45], [10, 4.2], [12, 4.45]] as const) this.once('g' + k, t > w, () => { this.stairs.shed(k); const p = this.piece.position; const b = this.physics.add(loose(), [.112, .06, .38], [p.x - .7 + k * .11, p.y - .4, p.z + .25], { yaw: k, tilt: .5, kind: 'grada', mass: .6 }); b.b.velocity.set((k % 3 - 1) * .7, .6, .9 + (k % 2) * .5); b.b.angularVelocity.set(3 + k * .5, 2, k - 6); });
      this.once('nueva', t > 7.55, () => { this.stairs.mend(); this.stairs.set(true); bits.dust(rest.x - .4, .5, rest.z, 16, .6); bits.dust(rest.x + .5, .3, rest.z, 14, .5); shake(.5); });
      // the crew: walk in, hammer while the piece is on the trestles, stand back when it flies
      this.crew.forEach((q, k) => { const busy = this.at === 'rest', away = this.at === 'hang' && t > 8, here = people.drive(q.a, t < 3.6 ? X + .8 + (k % 3) * .36 : q.x + (away ? (k - 2.5) * .25 : 0), t < 3.6 ? Z0 + .92 + Math.floor(k / 3) * .42 : q.z + (away && k !== 5 ? (q.z > Z0 + 1.37 ? .35 : -.1) : 0), 1.15, dt, busy || k === 5 ? q.f : Math.atan2(this.piece.position.x - q.a.pos.x, this.piece.position.z - q.a.pos.z)); q.a.gesture = null; q.a.stance = busy && here && k !== 5 ? 'work' : k === 5 && c.hung ? 'wave' : 'look'; if (busy && here && k !== 5 && Math.random() < dt * 2.4) bits.sparks(q.a.pos.x + (Math.random() - .5) * .2, .5, Z0 + 1.37 + (q.z > Z0 + 1.37 ? .2 : -.2)); });
      this.once('viva', t > 11.15, () => { this.crew.forEach((q, i) => people.gesture(q.a, 'cheer', 2.2, i * .07)); });
      this.once('fin', t > Works.LONG, () => { bits.confetti(X - .5, .5, Z0 + .1, 190); people.react(X, 3, 4.2, 'cheer', 2.6, .85); people.gesture(this.carmen, 'cheer', 2.4); });
      if (t > 13.4) { this.crew.forEach(q => { q.a.puppet = false; q.a.stance = 'idle'; q.a.mask = q.a.mask & ~(2 ** 12); q.a.route = [{ to: new THREE.Vector3(X + 2.72 + Math.random() * .3, 0, Z0 + .5) }, { to: new THREE.Vector3(X + 2.72 + Math.random() * .3, 0, 9.8) }, { vanish: true }]; q.a.i = 0; }); this.crew = []; }
      if (c.x < X - 13 || t > 26) { this.mode = 'done'; c.group.visible = false; f.blocks.length = 0; f.rush = null; }
    } else if (this.mode === 'sign') {
      this.once('cae', t > .5, () => { this.physics.remove('valla'); this.sign = this.physics.add(notice(), [.94, .5, .16], [X - .35, 2.2, Z0 + 1.2], { yaw: .22, tilt: .07, kind: 'letrero', mass: 2, stand: true }); });
      const p = this.carmen, near = t > 2.2 ? people.drive(p, X - .28, Z0 + 1.6, .7, dt, Math.PI + .2) : false; this.once('golpe', near && t > 4, () => people.gesture(p, 'push', .55)); if (this.fired.has('golpe') && !this.fired.has('tumba')) this.once('tumba', p.clip === 'push' && people.time - p.since > .22, () => { const b = this.sign?.b; if (b) { b.wakeUp(); b.velocity.set(-.1, .55, -.5); b.angularVelocity.set(-5.6, .3, 0); } shake(.3); });
      this.once('enojo', this.fired.has('tumba') && t > 5.6, () => { p.gesture = 'angry'; p.until = people.time + 60; });
      this.once('vecinos', t > 3.4, () => { for (let k = 0; k < 4; k++) { const a = people.spawn(new THREE.Vector3(X + 3.2 + k * .35, 0, Z0 + .75 + (k % 2) * .4), [], { puppet: true, tag: 'protesta', mask: wear(k % 2 ? 'longHair' : 'shortHair', 'placard', ...(k === 2 ? ['skirt'] as const : k === 3 ? ['cap'] as const : [])), stance: 'placard' }); if (a) this.crew.push({ a, x: X + .75 + k * .42, z: Z0 + 1.15 + (k % 2) * .5, f: .35 }); } });
      for (const q of this.crew) people.drive(q.a, q.x, q.z, .85, dt, q.f);
    }
    if ((this.mode === 'fix' && t > 12.6) || this.mode === 'done') this.ride(dt);
    // the piece follows the hook
    c.update(dt); if (this.at === 'hang') { const k = this.fired.has('levanta') ? smooth(1.05, .1, Math.abs(c.load.y - .16 - this.top.y - Works.HOOK.y) + (t < 10 ? 9 : 0)) : 0, s = B.copy(this.top).add(Works.HOOK); this.piece.position.set(c.load.x, c.load.y - .16, c.load.z).lerp(s, k * .92); Q.setFromUnitVectors(UP, A.copy(c.swing).lerp(UP, .35 + k * .6).normalize()); this.piece.quaternion.slerp(Q, 1 - Math.exp(-dt * 9)); const a = new THREE.Vector3(-.95, -.25, 0).applyQuaternion(this.piece.quaternion).add(this.piece.position), b = new THREE.Vector3(.55, -.95, 0).applyQuaternion(this.piece.quaternion).add(this.piece.position); c.slings(a, b); }
    else if (this.at === 'rest') { this.piece.position.lerp(A.set(X - .02, .86, Z0 + 1.37), 1 - Math.exp(-dt * 14)); this.piece.quaternion.slerp(Q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), .48), 1 - Math.exp(-dt * 10)); }
    this.stairs.update(dt); this.physics.update(dt); void DOWN;
  }
  /** Neighbours use it: they walk to the top, stand on a step and let it carry them down. */
  private ride(dt: number) {
    const { people } = this.stage; this.rider -= dt;
    if (this.rider <= 0) { this.rider = 1.5 + Math.random(); let a: Person | null = null; if (this.lady && !this.fired.has('carmen')) { this.fired.add('carmen'); a = this.carmen; } else { let bd = 3; for (const p of people.agents) if (p.alive && !p.puppet && p.tag === 'sup' && p.pos.z > 1.5 && p.pos.y > -.02) { const d = Math.hypot(p.pos.x - this.top.x + .4, p.pos.z - Z0); if (d < bd) { bd = d; a = p; } } } if (a) { a.puppet = true; a.gesture = null; this.riders.push({ a, x: -.35 }); } }
    for (let i = this.riders.length - 1; i >= 0; i--) {
      const r = this.riders[i], a = r.a, ahead = this.riders.slice(0, i).some(o => o.x < r.x + .3 && o.x > -.34);
      if (r.x <= -.35) { const wait = ahead ? -.3 : 0; if (people.drive(a, this.top.x - .35 + wait, Z0, .55, dt, Math.PI / 2) && !ahead) r.x = -.349; }
      else { r.x += (r.x < .05 ? .45 : .3 * Math.cos(Math.PI / 6)) * dt; a.pos.x = this.top.x + r.x; a.pos.z = Z0; a.heading += (Math.PI / 2 - a.heading) * Math.min(1, dt * 8); a.pos.y = r.x < .1 ? .03 : Escalator.y(r.x) + .034; a.walking = r.x < .05; a.vx = .45; a.phase += a.walking ? dt * 9 : 0; if (a === this.carmen && r.x > .06 && r.x < .2) people.gesture(a, 'wave', 3); if (r.x > 1.5) { a.alive = false; this.riders.splice(i, 1); } }
    }
  }
}
