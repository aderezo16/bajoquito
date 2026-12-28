import * as THREE from 'three';
import type { Mood } from '../world/config';
import type { Agent, Step } from '../engine/crowd';
import { FLAG, Hook, inkDepth, inkify } from './material';
import { BONES, Clip, LEG, P, POSE, Pose, buildBody, newPose, pose, solve, wear } from './rig';

/** One thing a person does before going on: walk, wait, or whatever `run` says (a place to go, stand still, or done). */
export type Move = Step | { run: (a: Person, dt: number) => THREE.Vector3 | boolean } | { face: number };
export interface Person extends Omit<Agent, 'route'> {
  route: Move[]; side: number; brake: number; block: number; ghost: number; /** Where to look while standing. */ look: number | null;
  vx: number; vz: number; turn: number; lean: number; phase: number; seed: number;
  /** What this person does while standing still. */
  stance: Clip; clip: Clip; since: number; prev: Clip; mix: number;
  /** A gesture that wins over everything until `until`. */
  gesture: Clip | null; until: number;
  /** Moved by a script (escalator, crew): no steering. */
  puppet: boolean; mask: number; tall: number; /** 1 = keeps its colours in a blue neighbourhood. */ keep: number;
  tint: Float32Array;
}
const hex = (s: string) => new THREE.Color(s);
const SKIN = ['#E8B48E', '#D79B72', '#B97C56', '#C98B62', '#F0C6A4', '#9A6242'].map(hex), HAIR = ['#2A2436', '#1F2340', '#3A2A2C', '#2A2436', '#8E9AB5', '#5A3A2A'].map(hex);
const SHIRT = ['#F7C552', '#3E5BA9', '#FBF7EC', '#9DBF6E', '#F0A58C', '#7E97CC', '#F4A93A', '#CBD6EC', '#5F9EA0'].map(hex), PANTS = ['#2B3A78', '#3E5BA9', '#4A5270', '#CBB890', '#1F2A55', '#7E97CC'].map(hex), ACCENT = ['#F4A93A', '#2B4BA0', '#9DBF6E', '#F7C552', '#F0A58C', '#E98B3A'].map(hex);
const any = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
/** Everyday outfits. Each one is a mix of pieces plus how that person passes the time. */
const OUTFITS: { w: number; stance: Clip; tall?: number; speed?: number }[] = [
  { w: wear('shortHair'), stance: 'idle' }, { w: wear('longHair', 'bag'), stance: 'idle' }, { w: wear('shortHair', 'backpack', 'phone'), stance: 'phone' }, { w: wear('longHair', 'backpack', 'phone'), stance: 'phone' },
  { w: wear('longHair', 'skirt', 'bag'), stance: 'idle' }, { w: wear('shortHair', 'cap', 'backpack'), stance: 'look' }, { w: wear('shortHair', 'glasses', 'bag'), stance: 'idle' }, { w: wear('bun', 'shortHair', 'skirt', 'shawl', 'bag'), stance: 'talk', speed: .85 },
  { w: wear('shortHair', 'sunHat', 'cane'), stance: 'idle', speed: .72, tall: .95 }, { w: wear('shortHair', 'cap'), stance: 'talk' }, { w: wear('longHair', 'glasses'), stance: 'talk' }, { w: wear('shortHair', 'backpack'), stance: 'look', tall: .74, speed: .95 }, { w: wear('longHair', 'skirt', 'backpack'), stance: 'idle', tall: .72, speed: .95 },
];

const HOOK: Hook = {
  key: 'people',
  pars: `attribute vec3 aSkin; attribute vec2 aLook; attribute vec3 aWho; varying float vKeep; attribute vec3 c0, c1, c2, c3, c4; uniform sampler2D tBones; varying vec3 vCol;
    mat4 boneAt(float b){ int r = int(aWho.x+.5), c = int(b+.5)*3; return transpose(mat4(texelFetch(tBones,ivec2(c,r),0),texelFetch(tBones,ivec2(c+1,r),0),texelFetch(tBones,ivec2(c+2,r),0),vec4(0.,0.,0.,1.))); }
    bool worn(){ return mod(floor(aWho.y/exp2(aLook.y)+.001),2.) > .5; }
    mat4 skinM(){ return boneAt(aSkin.x)*(1.-aSkin.z)+boneAt(aSkin.y)*aSkin.z; }`,
  normal: 'mat4 SK = skinM(); objectNormal = mat3(SK)*objectNormal;',
  begin: `transformed = worn() ? (skinM()*vec4(transformed,1.)).xyz : vec3(0.,-50.,0.); vKeep = aWho.z;
    { int k = int(aLook.x+.5); vCol = k==0?c0:k==1?c1:k==2?c2:k==3?c3:k==4?c4:k==5?vec3(.0066,.0110,.0467):k==6?vec3(.964,.930,.838):k==7?vec3(.930,.558,.084):k==8?vec3(.024,.070,.352):vec3(.254,.102,.034); }`,
  fpars: 'varying vec3 vCol; varying float vKeep;', keep: 'vKeep', color: 'diffuseColor.rgb = vCol;',
};
const CELL = .45;

/** Everyone in the street: one skinned mesh drawn many times, steered so that nobody walks through anybody. */
export class People {
  readonly group = new THREE.Group();
  readonly agents: Person[] = [];
  /** Height in world units. */
  tall = .44; time = 0;
  /** Round things nobody walks through: x, z, radius. */
  readonly solids: [number, number, number][] = [];
  /** Umbrellas come out one by one when it rains. */
  rain = 0; shown = 0;
  readonly mesh: THREE.Mesh;
  private data: Float32Array; private tex: THREE.DataTexture; private who: THREE.InstancedBufferAttribute; private tints: THREE.InstancedBufferAttribute[];
  private hash = new Map<number, Person[]>(); private pa: Pose = newPose(); private pb: Pose = newPose(); private geo: THREE.InstancedBufferGeometry; private far: THREE.InstancedBufferGeometry;
  /** Set when the camera is far enough for the light body. */
  small = false;

  constructor(readonly cap = 360) {
    this.data = new Float32Array(BONES * 12 * cap); this.tex = new THREE.DataTexture(this.data, BONES * 3, cap, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true;
    const g = this.geo = buildBody(), f = this.far = buildBody(.6); this.who = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute; g.setAttribute('aWho', this.who); f.setAttribute('aWho', this.who);
    this.tints = [0, 1, 2, 3, 4].map(k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute; g.setAttribute('c' + k, a); f.setAttribute('c' + k, a); return a; });
    const hook = { ...HOOK, uniforms: { tBones: { value: this.tex } } };
    this.mesh = new THREE.Mesh(g, inkify(new THREE.MeshLambertMaterial(), FLAG.live, hook)); this.mesh.customDepthMaterial = inkDepth(hook); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.mesh.onBeforeShadow = () => { const q = this.mesh.geometry; q.setDrawRange(0, q.userData.shadow); }; this.mesh.onAfterShadow = () => this.mesh.geometry.setDrawRange(0, Infinity);
    this.group.add(this.mesh);
  }
  spawn(at: THREE.Vector3, route: Move[], o: { speed?: number; mood?: Mood; face?: boolean; tag?: string; color?: number; mask?: number; stance?: Clip; tall?: number; puppet?: boolean; tint?: string[]; keep?: boolean } = {}) {
    let slot = this.agents.findIndex(x => !x.alive); if (slot < 0) { if (this.agents.length >= this.cap) return null; slot = this.agents.length; }
    const f = any(OUTFITS), c = [any(SKIN), any(HAIR), o.color !== undefined ? new THREE.Color(o.color) : any(SHIRT), any(PANTS), any(ACCENT)], t = new Float32Array(15);
    c.forEach((q, k) => { const r = o.tint?.[k] ? hex(o.tint[k]) : q; t.set([r.r, r.g, r.b], k * 3); });
    const a: Person = {
      pos: at.clone(), heading: firstHeading(at, route), route, i: 0, t: 0, speed: (o.speed ?? .36 + Math.random() * .10) * (o.mask === undefined ? f.speed ?? 1 : 1), color: c[2], mood: o.mood ?? 'h', face: false, scale: 1, alive: true, walking: false, tag: o.tag,
      vx: 0, vz: 0, turn: 0, lean: 0, phase: Math.random() * 6.28, seed: Math.random(), stance: o.stance ?? (o.mask === undefined ? f.stance : 'idle'), clip: 'idle', since: this.time, prev: 'idle', mix: 1, gesture: null, until: 0,
      puppet: o.puppet ?? false, mask: o.mask ?? f.w, tall: o.tall ?? (o.mask === undefined ? f.tall ?? 1 : 1) * (.94 + Math.random() * .12), keep: o.keep ? 1 : 0, side: 0, brake: 1, block: 0, ghost: 0, look: null, tint: t,
    };
    this.agents[slot] = a; return a;
  }
  /** Everyone near a point reacts, the closest first. */
  react(x: number, z: number, r: number, clip: Clip, seconds: number, share = 1) {
    let n = 0; for (const a of this.agents) { if (!a.alive || a.puppet || Math.random() > share) continue; const d = Math.hypot(a.pos.x - x, a.pos.z - z); if (d > r || (Math.abs(a.pos.z) < 1.45) || a.pos.y < -.02) continue; this.gesture(a, clip, seconds + Math.random(), d * .25); a.heading = Math.atan2(x - a.pos.x, z - a.pos.z) + (Math.random() - .5) * .7; n++; } return n;
  }
  gesture(a: Person, clip: Clip, seconds: number, delay = 0) { if (delay > .02) { setTimeout(() => a.alive && this.gesture(a, clip, seconds), delay * 1000); return; } a.gesture = clip; a.until = this.time + seconds; }
  nearest(x: number, z: number, r: number) { let b: Person | null = null, bd = r; for (const a of this.agents) { if (!a.alive) continue; const d = Math.hypot(a.pos.x - x, a.pos.z - z); if (d < bd) { bd = d; b = a; } } return b; }

  private key(x: number, z: number) { return (Math.floor(x / CELL) + 4096) * 8192 + Math.floor(z / CELL) + 4096; }
  /** Moves everyone. `view` (x0, x1, z0, z1) is the part of the city on screen: only those get a skeleton. */
  update(dt: number, view?: { x0: number; x1: number; z0: number; z1: number }) {
    this.time += dt; this.hash.clear();
    for (const a of this.agents) { if (!a.alive || a.pos.y < -.12) continue; const k = this.key(a.pos.x, a.pos.z), l = this.hash.get(k); if (l) l.push(a); else this.hash.set(k, [a]); }
    for (const a of this.agents) if (a.alive) { if (a.gesture && this.time > a.until) a.gesture = null; if (a.gesture === 'cheer' || a.gesture === 'angry') a.walking = false; if (!a.puppet) this.walk(a, dt); }
    let n = 0;
    for (const a of this.agents) {
      if (!a.alive || n >= this.cap) continue;
      const want: Clip = a.gesture ?? (a.walking ? (Math.hypot(a.vx, a.vz) > .85 ? 'run' : a.stance === 'carry' ? 'carry' : 'walk') : a.stance);
      if (want !== a.clip) { a.prev = a.clip; a.clip = want; a.since = this.time; a.mix = 0; } a.mix = Math.min(1, a.mix + dt / .24);
      if (view && (a.pos.x < view.x0 || a.pos.x > view.x1 || a.pos.z < view.z0 || a.pos.z > view.z1)) continue;
      this.write(a, n++);
    }
    this.shown = this.geo.instanceCount = this.far.instanceCount = n; this.mesh.geometry = this.small ? this.far : this.geo; this.tex.needsUpdate = true; this.who.needsUpdate = true; this.tints.forEach(t => (t.needsUpdate = true));
  }
  private write(a: Person, n: number) {
    const S = this.tall * a.tall * Math.max(.001, a.scale), t = (c: Clip) => (c === 'walk' || c === 'run' || c === 'carry' ? a.phase : c === 'kick' || c === 'volley' || c === 'push' ? this.time - a.since : this.time), p = this.pa;
    pose(a.clip, t(a.clip), a.seed, p);
    if (a.mix < 1) { const q = this.pb, k = a.mix * a.mix * (3 - 2 * a.mix); pose(a.prev, t(a.prev), a.seed, q); for (let i = 0; i < POSE; i++) p[i] = q[i] + (p[i] - q[i]) * k; }
    p[P.roll] += a.turn * -.03; p[P.pitch] += a.lean;
    let mask = a.mask;
    if (this.rain > a.seed * .9 + .05 && !a.puppet && a.tall > .8 && !(mask & 2 ** 6) && !(mask & 2 ** 10)) { mask = (mask & ~(2 ** 15 | 2 ** 16 | 2 ** 11)) | 2 ** 9; if (a.clip !== 'cheer' && a.clip !== 'angry') { p[P.aR] = -.55; p[P.eR] = -1.35; p[P.aRo] = .1; p[P.prop] = 0; } }
    solve(p, a.pos.x, a.pos.y, a.pos.z, a.heading, S, this.data, n * BONES * 12);
    this.who.array[n * 3] = n; this.who.array[n * 3 + 1] = mask; this.who.array[n * 3 + 2] = a.keep;
    for (let k = 0; k < 5; k++) (this.tints[k].array as Float32Array).set(a.tint.subarray(k * 3, k * 3 + 3), n * 3);
  }
  /** Walks a scripted person towards a point. True when there. */
  drive(a: Person, x: number, z: number, speed: number, dt: number, face?: number) {
    const dx = x - a.pos.x, dz = z - a.pos.z, L = Math.hypot(dx, dz), v = Math.min(speed, L * 5), turnTo = (h: number) => { let d = h - a.heading; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > .04) a.heading += THREE.MathUtils.clamp(d * 6, -4.8, 4.8) * dt; };
    if (L < .03) { a.walking = false; a.vx = a.vz = 0; if (face !== undefined) turnTo(face); return true; }
    const o = Math.atan2(dx, dz) - a.heading, turn = Math.abs(Math.atan2(Math.sin(o), Math.cos(o))) > 1.2 ? .45 : 1, k = Math.min(1, dt * 8); a.vx += (dx / L * v * turn - a.vx) * k; a.vz += (dz / L * v * turn - a.vz) * k; a.pos.x += a.vx * dt; a.pos.z += a.vz * dt; a.walking = Math.hypot(a.vx, a.vz) > .09; if (a.walking) turnTo(Math.atan2(dx, dz));
    a.phase = (a.phase + Math.hypot(a.vx, a.vz) * dt / (4 * Math.sin(v > .85 ? .8 : .5) * LEG * this.tall * a.tall) * 6.2832) % 6.2832; return false;
  }
  private walk(a: Person, dt: number) {
    let s = a.route[a.i]; if (!s) { a.alive = false; return; }
    let to: THREE.Vector3 | null = null, sp = 0, dx = 0, dz = 0;
    if (a.gesture && a.gesture !== 'wave') { /* busy with the gesture */ }
    else {
      if ('run' in s) { const r = s.run(a, dt); if (r === true) { a.i++; s = a.route[a.i]; } else if (r !== false) to = r; }
      if (s && 'to' in s) to = s.to;
      if (s && 'face' in s) { a.look = s.face; a.i++; } else if (s && 'wait' in s) { if (s.wait()) a.i++; } else if (s && 'hold' in s) { if (!s.hold()) a.i++; }
      else if (s && 'stand' in s) { a.t += dt; if (a.t >= s.stand) { a.t = 0; a.look = null; a.i++; } } else if (s && 'appear' in s) { a.scale = Math.min(1, a.scale + dt * 4); if (a.scale >= 1) a.i++; } else if (s && 'vanish' in s) { a.scale -= dt * 5; if (a.scale <= 0) a.alive = false; }
      if (to) {
        const x = to.x - a.pos.x, z = to.z - a.pos.z, L = Math.hypot(x, z), next = a.route[a.i + 1], flow = !!s && 'to' in s && !!next && ('to' in next || 'run' in next || 'vanish' in next);
        if (L > 1e-4) { dx = x / L; dz = z / L; } sp = a.speed * (s && 'fast' in s && s.fast ? 1.4 : 1); if (!flow) sp = Math.min(sp, L * 3.2 + .03);
        if (s && 'to' in s && (L < (flow ? .1 : .025) || L < sp * dt)) { a.pos.y = to.y; a.i++; }
        else if (L > 1e-3) a.pos.y += (to.y - a.pos.y) * Math.min(1, sp * a.brake * dt / L);
        if (!(s && 'to' in s) && L < .02) sp = 0;
      }
    }
    // who is in the way: slow down behind someone, step to the right of whoever comes
    let push = 0, brk = 1; const rx = -dz, rz = dx; a.ghost = Math.max(0, a.ghost - dt);
    if (sp > .05 && a.pos.y > -.1 && a.ghost <= 0) {
      const v = Math.hypot(a.vx, a.vz), meet = (ox: number, oz: number, R: number, vb: number) => { const al = ox * dx + oz * dz, la = ox * rx + oz * rz; if (al < -.03 || al > .7 || Math.abs(la) > R) return; if (vb > sp * .8 && al > .16) return; push += (la > .025 ? -1 : 1) * (R - Math.abs(la)) / R * (1 - Math.max(0, al - .08) / .62); if (al < .19 && vb > -.05 && Math.abs(la) < R * .75) brk = Math.min(brk, Math.max(0, vb / Math.max(sp, .1))); };
      const cx = Math.floor(a.pos.x / CELL), cz = Math.floor(a.pos.z / CELL);
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const b of this.hash.get((cx + i + 4096) * 8192 + cz + j + 4096) ?? []) if (b !== a && b.ghost <= 0) meet(b.pos.x - a.pos.x, b.pos.z - a.pos.z, .135, b.vx * dx + b.vz * dz);
      for (const [x, z, r] of this.solids) { const ox = x - a.pos.x, oz = z - a.pos.z; if (ox * ox + oz * oz < (r + .8) ** 2) meet(ox - ox / Math.hypot(ox, oz) * r * .6, oz - oz / Math.hypot(ox, oz) * r * .6, r * .7 + .09, 0); }
      a.block = v < sp * .25 ? a.block + dt : Math.max(0, a.block - dt * 2); if (a.block > 1.4) { a.block = 0; a.ghost = 1.1; }
    }
    a.side += (THREE.MathUtils.clamp(push * .34, -.26, .26) - a.side) * Math.min(1, dt * 7); a.brake += (brk - a.brake) * Math.min(1, dt * 7);
    const want = to || a.walking ? Math.atan2(a.vx, a.vz) : a.look ?? a.heading; let wx = dx * sp * a.brake + rx * a.side * (sp > .05 ? 1 : 0), wz = dz * sp * a.brake + rz * a.side * (sp > .05 ? 1 : 0);
    if (sp > .05) { let t = Math.atan2(wx, wz) - a.heading; t = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))); const k = t > 1.1 ? .35 : 1; wx *= k; wz *= k; }     // to turn back, first turn, then walk
    const k = Math.min(1, dt * 7); a.vx += (wx - a.vx) * k; a.vz += (wz - a.vz) * k; if (!to) { a.vx *= .8; a.vz *= .8; }
    a.pos.x += a.vx * dt; a.pos.z += a.vz * dt;
    if (!to && a.pos.y > -.05) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const b of this.hash.get(this.key(a.pos.x + i * CELL, a.pos.z + j * CELL)) ?? []) if (b !== a && !b.walking) { const ox = a.pos.x - b.pos.x, oz = a.pos.z - b.pos.z, d = Math.hypot(ox, oz); if (d < .17 && d > 1e-4) { const m = (.17 - d) * Math.min(1, dt * 2.5) / d; a.pos.x += ox * m; a.pos.z += oz * m; } }
    const m = Math.hypot(a.vx, a.vz); a.walking = a.walking ? m > .06 : m > .13;
    let d = (a.walking ? Math.atan2(a.vx, a.vz) : a.look ?? want) - a.heading; d = Math.atan2(Math.sin(d), Math.cos(d)); if (!a.walking && a.look === null) d = 0; const w = THREE.MathUtils.clamp(d * 7, -4.6, 4.6); a.heading += w * dt; a.turn += ((a.walking ? w : 0) - a.turn) * Math.min(1, dt * 6);
    if (a.walking) { const A = m > .85 ? .8 : .47 + a.seed * .08; a.phase = (a.phase + m * dt / (4 * Math.sin(A) * LEG * this.tall * a.tall) * 6.2832) % 6.2832; }       // the feet decide the pace: no skating
    a.lean += ((a.walking ? (sp - m) * .1 : 0) - a.lean) * Math.min(1, dt * 5);
  }
}
/** New people already look where they are going. */
function firstHeading(at: THREE.Vector3, r: Move[]) { for (const s of r) if ('to' in s) { const x = s.to.x - at.x, z = s.to.z - at.z; if (x * x + z * z > 1e-4) return Math.atan2(x, z); } return Math.random() * 6.28; }
