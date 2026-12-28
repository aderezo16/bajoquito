import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FLAG, Hook, inkDepth, inkify } from './material';
import type { People, Person } from './people';
import { wear } from './rig';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3(), rnd = (a: number, b: number) => a + Math.random() * (b - a);
export const paint = (g: THREE.BufferGeometry, c: string) => { const n = g.getAttribute('position').count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
const liveMat = () => inkify(new THREE.MeshLambertMaterial({ vertexColors: true }), FLAG.live);

// ---------- little things that fly: paper, dust, sparks ----------
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; rx: number; ry: number; sx: number; sy: number; life: number; max: number; size: number; kind: 0 | 1 | 2; }
export class Bits {
  readonly group = new THREE.Group(); private paper: THREE.InstancedMesh; private puff: THREE.InstancedMesh; private list: Bit[] = []; private tint = new THREE.Color(); private colors = new Map<Bit, THREE.Color>();
  constructor(private cap = 420) {
    this.paper = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .06, .62), inkify(new THREE.MeshLambertMaterial(), FLAG.bit), cap); this.puff = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), inkify(new THREE.MeshLambertMaterial(), FLAG.live), 160);
    for (const m of [this.paper, this.puff]) { m.count = 0; m.frustumCulled = false; m.castShadow = true; m.setColorAt(0, this.tint.set('#fff')); this.group.add(m); }
  }
  private add(b: Bit, c: string) { if (this.list.length > this.cap) return; this.list.push(b); this.colors.set(b, new THREE.Color(c)); }
  confetti(x: number, y: number, z: number, n = 150) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), s = rnd(.2, 1.9); this.add({ x, y, z, vx: Math.cos(a) * s, vy: rnd(2.4, 5.4), vz: Math.sin(a) * s, rx: rnd(0, 6), ry: rnd(0, 6), sx: rnd(-9, 9), sy: rnd(-6, 6), life: 0, max: rnd(3.2, 5.6), size: rnd(.06, .10), kind: 0 }, ['#F7C552', '#F4A93A', '#3E5BA9', '#FBF7EC', '#9DBF6E', '#7E97CC'][i % 6]); } }
  dust(x: number, y: number, z: number, n = 14, r = .5, c = '#FBF7EC') { for (let i = 0; i < n; i++) { const a = i / n * 6.28 + rnd(-.2, .2), s = rnd(.7, 1.5) * r * 2; this.add({ x: x + Math.cos(a) * r * .4, y: y + .03, z: z + Math.sin(a) * r * .4, vx: Math.cos(a) * s, vy: rnd(.15, .7), vz: Math.sin(a) * s, rx: 0, ry: 0, sx: 0, sy: 0, life: 0, max: rnd(.5, .95), size: rnd(.03, .075), kind: 1 }, c); } }
  sparks(x: number, y: number, z: number, n = 7) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), s = rnd(.4, 1.6); this.add({ x, y, z, vx: Math.cos(a) * s, vy: rnd(.8, 2.3), vz: Math.sin(a) * s, rx: 0, ry: 0, sx: 0, sy: 0, life: 0, max: rnd(.35, .7), size: rnd(.014, .024), kind: 2 }, i % 3 ? '#F7C552' : '#FBF7EC'); } }
  leaves(x: number, y: number, z: number, n = 12) { for (let i = 0; i < n; i++) this.add({ x: x + rnd(-.25, .25), y: y + rnd(-.15, .2), z: z + rnd(-.25, .25), vx: rnd(-.5, .7), vy: rnd(.2, 1.1), vz: rnd(-.4, .5), rx: rnd(0, 6), ry: rnd(0, 6), sx: rnd(-6, 6), sy: rnd(-5, 5), life: 0, max: rnd(1.6, 3), size: rnd(.045, .07), kind: 0 }, i % 3 ? '#9DBF6E' : '#7FA65A'); }
  /** A scrap of coloured paper thrown up by the wave of colour. */
  spray(x: number, z: number) { const c = ['#F7C552', '#F4A93A', '#9DBF6E', '#FBF7EC', '#3E5BA9'][Math.floor(Math.random() * 5)]; this.add({ x, y: .1, z, vx: rnd(-.4, .4), vy: rnd(1.6, 3.4), vz: rnd(-.4, .4), rx: rnd(0, 6), ry: rnd(0, 6), sx: rnd(-9, 9), sy: rnd(-6, 6), life: 0, max: rnd(1.4, 2.6), size: rnd(.06, .11), kind: 0 }, c); }
  update(dt: number) {
    let a = 0, b = 0; for (let i = this.list.length - 1; i >= 0; i--) if ((this.list[i].life += dt) > this.list[i].max) { this.colors.delete(this.list[i]); this.list.splice(i, 1); }
    for (const p of this.list) {
      const drag = p.kind === 0 ? 2.1 : p.kind === 1 ? 3.6 : .4, g = p.kind === 0 ? 2.3 : p.kind === 1 ? -.12 : 5.5, e = Math.exp(-drag * dt); p.vx *= e; p.vy = p.vy * e - g * dt; p.vz *= e;
      if (p.kind === 0 && p.y > .02) { p.vx += Math.sin(p.life * 5 + p.rx) * 1.1 * dt + .12 * dt; p.vz += Math.cos(p.life * 4 + p.ry) * .9 * dt; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .02 && p.vy < 0) { p.y = .02; p.vy *= p.kind === 2 ? -.45 : 0; p.vx *= .5; p.vz *= .5; p.sx = p.sy = 0; if (p.kind === 0) p.rx = 0; }
      p.rx += p.sx * dt; p.ry += p.sy * dt; const k = p.life / p.max, s = p.size * (p.kind === 1 ? (k < .3 ? .4 + k * 2 : 1 - (k - .3) / .7) : k > .85 ? (1 - k) / .15 : 1); if (s < .002) continue;
      Q.setFromEuler(E.set(p.rx, p.ry, 0)); M.compose(V.set(p.x, p.y, p.z), Q, S.setScalar(s)); const m = p.kind === 0 ? this.paper : this.puff, n = p.kind === 0 ? a++ : b++; if (n >= (p.kind ? 160 : this.cap)) continue; m.setMatrixAt(n, M); m.setColorAt(n, this.colors.get(p)!);
    }
    this.paper.count = Math.min(a, this.cap); this.puff.count = Math.min(b, 160); for (const m of [this.paper, this.puff]) { m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true; m.visible = m.count > 0; }
  }
}

// ---------- the flag: a cloth of points and threads ----------
export class Cloth {
  readonly group = new THREE.Group(); private p: Float32Array; private o: Float32Array; private geo = new THREE.BufferGeometry(); private W = 13; private H = 8; private d: number; private acc = 0; private t = 0;
  constructor(readonly x: number, readonly y: number, readonly z: number, len = 1.05, private wind = 1) {
    const { W, H } = this; this.d = len / (W - 1); this.p = new Float32Array(W * H * 3); const idx: number[] = [], col: number[] = [], A = new THREE.Color('#F7C552'), B = new THREE.Color('#3E5BA9');
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { this.p.set([x + i * this.d, y - j * this.d, z], (j * W + i) * 3); const c = j < H / 2 ? A : B; col.push(c.r, c.g, c.b); if (i && j) { const a = j * W + i; idx.push(a - W - 1, a - 1, a, a - W - 1, a, a - W); } }
    this.o = this.p.slice(); this.geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); this.geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); this.geo.setIndex(idx); this.geo.computeVertexNormals();
    const m = liveMat(); m.side = THREE.DoubleSide; const mesh = new THREE.Mesh(this.geo, m); mesh.castShadow = true; mesh.frustumCulled = false;
    const pole = new THREE.Mesh(mergeGeometries([paint(new THREE.CylinderGeometry(.018, .024, 1.5, 8).translate(x - .02, y - .7, z), '#1B2A5E'), paint(new THREE.SphereGeometry(.045, 10, 8).translate(x - .02, y + .08, z), '#F7C552')])!, liveMat()); pole.castShadow = true; this.group.add(mesh, pole);
  }
  update(dt: number) { this.acc = Math.min(.05, this.acc + dt); while (this.acc >= 1 / 90) { this.acc -= 1 / 90; this.step(1 / 90); } this.geo.getAttribute('position').needsUpdate = true; this.geo.computeVertexNormals(); }
  private step(h: number) {
    const { p, o, W, H, d } = this; this.t += h; const t = this.t, gust = (1.15 + .65 * Math.sin(t * .7) + .35 * Math.sin(t * 1.9 + 1)) * this.wind;
    for (let j = 0; j < H; j++) for (let i = 1; i < W; i++) { const k = (j * W + i) * 3, wx = 6.6 * gust, wz = 3.4 * gust * Math.sin(t * 6.2 - i * .75 + j * .22) + 1.1 * Math.sin(t * 2.3 + j), f = .985; for (let c = 0; c < 3; c++) { const v = (p[k + c] - o[k + c]) * f; o[k + c] = p[k + c]; p[k + c] += v + (c === 0 ? wx : c === 1 ? -3.4 : wz) * h * h; } }
    const link = (a: number, b: number, L: number) => { const i = a * 3, j = b * 3, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], q = Math.hypot(dx, dy, dz) || 1e-6, e = (q - L) / q, fa = a % W === 0 ? 0 : b % W === 0 ? 1 : .5, fb = b % W === 0 ? 0 : a % W === 0 ? 1 : .5; p[i] += dx * e * fa; p[i + 1] += dy * e * fa; p[i + 2] += dz * e * fa; p[j] -= dx * e * fb; p[j + 1] -= dy * e * fb; p[j + 2] -= dz * e * fb; };
    for (let n = 0; n < 5; n++) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = j * W + i; if (i < W - 1) link(a, a + 1, d); if (j < H - 1 && i) link(a, a + W, d); if (i < W - 1 && j < H - 1 && i) link(a, a + W + 1, d * 1.4142); }
  }
}

// ---------- pigeons ----------
interface Bird { x: number; y: number; z: number; vx: number; vy: number; vz: number; h: number; fly: number; t: number; tx: number; tz: number; peck: number; ph: number; }
const FLAP: Hook = { key: 'bird', pars: 'attribute float aWing; attribute float aFlap;', normal: 'if (aWing != 0.) { float a = aFlap*sign(aWing); float c = cos(a), s = sin(a); objectNormal = vec3(objectNormal.x*c-objectNormal.y*s, objectNormal.x*s+objectNormal.y*c, objectNormal.z); }', begin: 'if (aWing != 0.) { float a = aFlap*sign(aWing), x = transformed.x, y = transformed.y-.05; float fold = smoothstep(1.35,1.5,abs(aFlap)); float c = cos(a), s = sin(a); transformed = fold > .5 ? vec3(sign(aWing)*.36, y+.05-abs(x)*.12, transformed.z*.9-abs(x)*.55+.05) : vec3(x*c-y*s, x*s+y*c+.05, transformed.z); }' };
export class Pigeons {
  readonly mesh: THREE.InstancedMesh; readonly list: Bird[] = []; private flap: THREE.InstancedBufferAttribute; private t = 0;
  constructor(private area: { x0: number; x1: number; z0: number; z1: number }, private cx: number, private cz: number, n = 30) {
    const wing = (s: number) => { const g = new THREE.BufferGeometry(), v = [[.12, .05, .34], [1.05, .05, .12], [.12, .05, -.34], [1.05, .05, .12], [.95, .05, -.22], [.12, .05, -.34]].map(q => [q[0] * s, q[1], q[2]]); if (s < 0) v.reverse(); g.setAttribute('position', new THREE.Float32BufferAttribute(v.flat(), 3)); g.computeVertexNormals(); return g; };
    const parts: [THREE.BufferGeometry, string, number][] = [[new THREE.SphereGeometry(.34, 10, 8).scale(.9, .8, 1.5), '#CBD6EC', 0], [new THREE.SphereGeometry(.2, 9, 7).translate(0, .32, .48), '#3E5BA9', 0], [new THREE.ConeGeometry(.06, .18, 6).rotateX(Math.PI / 2).translate(0, .3, .72), '#F4A93A', 0], [new THREE.BoxGeometry(.34, .05, .5).translate(0, .04, -.68), '#3E5BA9', 0], [new THREE.BoxGeometry(.05, .3, .05).translate(.1, -.38, 0), '#F4A93A', 0], [new THREE.BoxGeometry(.05, .3, .05).translate(-.1, -.38, 0), '#F4A93A', 0], [wing(1), '#7E97CC', 1], [wing(-1), '#7E97CC', -1]];
    const g = mergeGeometries(parts.map(([q, c, w]) => { const r = paint(q, c); r.setAttribute('aWing', new THREE.BufferAttribute(new Float32Array(r.getAttribute('position').count).fill(w), 1)); return r; }))!;
    this.flap = new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute; g.setAttribute('aFlap', this.flap);
    const m = inkify(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), FLAG.live, FLAP); this.mesh = new THREE.InstancedMesh(g, m, n); this.mesh.customDepthMaterial = inkDepth(FLAP); this.mesh.castShadow = true; this.mesh.frustumCulled = false;
    for (let i = 0; i < n; i++) { const s = this.spot(i); this.list.push({ x: s[0], y: 0, z: s[1], vx: 0, vy: 0, vz: 0, h: rnd(0, 6), fly: 0, t: rnd(0, 3), tx: s[0], tz: s[1], peck: 0, ph: rnd(0, 6) }); }
  }
  private spot(i: number): [number, number] { const a = this.area, c = i % 3, bx = [a.x0 + 1.0, a.x1 - 1.1, (a.x0 + a.x1) / 2][c], bz = [a.z1 - .75, a.z1 - .9, a.z0 + .5][c], q = rnd(0, 6.28), r = rnd(.05, .6); return [THREE.MathUtils.clamp(bx + Math.cos(q) * r, a.x0 + .2, a.x1 - .2), THREE.MathUtils.clamp(bz + Math.sin(q) * r * .6, a.z0 + .15, a.z1 - .1)]; }
  scare(x: number, z: number, r: number) { let n = 0; for (const b of this.list) { const d = Math.hypot(b.x - x, b.z - z); if (b.fly > 0 || d > r) continue; b.fly = rnd(6, 9); b.t = 0; const k = 1 / (d + .1); b.vx = (b.x - x) * k * .9 + rnd(-.3, .3); b.vz = (b.z - z) * k * .9 + rnd(-.3, .3); b.vy = rnd(1.1, 1.9); n++; } return n; }
  update(dt: number, people?: People) {
    this.t += dt; const L = this.list; let ax = 0, ay = 0, az = 0, n = 0; for (const b of L) if (b.fly > 0) { ax += b.vx; ay += b.vy; az += b.vz; n++; }
    L.forEach((b, i) => {
      let pitch = 0, bank = 0, flap = 1.6;
      if (b.fly > 0) {
        b.fly -= dt; b.t += dt; const land = b.fly < 1.6; if (land && b.fly + dt >= 1.6) { const s = this.spot(i); b.tx = s[0]; b.tz = s[1]; } if (land) b.fly = Math.max(b.fly, .5);
        const px = b.x - this.cx, pz = b.z - this.cz, r = Math.hypot(px, pz) || .1; let fx = 0, fy = 0, fz = 0;
        if (land) { fx = (b.tx - b.x) * 2.6 - b.vx * 2.2; fz = (b.tz - b.z) * 2.6 - b.vz * 2.2; fy = (.0 - b.y) * 2.2 - b.vy * 2.6; }
        else { const H = 1.9 + .35 * Math.sin(this.t * .8 + b.ph), R = 2.5; fx = -px / r * (r - R) * 2.4 + pz / r * 1.6; fz = -pz / r * (r - R) * 2.4 - px / r * 1.6; fy = (H - b.y) * 2.4 - b.vy * 1.5; if (n > 1) { fx += (ax / n - b.vx) * .9; fz += (az / n - b.vz) * .9; } for (const o of L) if (o !== b && o.fly > 0) { const dx = b.x - o.x, dy = b.y - o.y, dz = b.z - o.z, q = dx * dx + dy * dy + dz * dz; if (q < .09 && q > 1e-6) { const k = (.09 - q) * 26 / Math.sqrt(q); fx += dx * k; fy += dy * k; fz += dz * k; } } }
        b.vx += fx * dt; b.vy += fy * dt; b.vz += fz * dt; const v = Math.hypot(b.vx, b.vz); if (v > 2.3) { b.vx *= 2.3 / v; b.vz *= 2.3 / v; } b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        const h = Math.atan2(b.vx, b.vz); let d = h - b.h; d = Math.atan2(Math.sin(d), Math.cos(d)); b.h += d * Math.min(1, dt * 7); bank = THREE.MathUtils.clamp(-d * 1.4, -.8, .8); pitch = THREE.MathUtils.clamp(-b.vy * .35, -.7, .5) - (land ? .3 : 0); b.ph += dt * (land || b.vy > .2 ? 30 : 21); flap = Math.sin(b.ph) * (land || b.vy > .2 ? 1.0 : .65) + .15;
        if (land && b.y < .02 && Math.hypot(b.tx - b.x, b.tz - b.z) < .12) { b.fly = 0; b.y = 0; b.vx = b.vy = b.vz = 0; b.t = 0; } if (b.y < 0) b.y = 0;
      } else {
        b.t -= dt; if (b.t < 0) { b.t = rnd(.5, 2.4); b.peck = Math.random() < .55 ? 1 : 0; if (!b.peck) { b.tx = THREE.MathUtils.clamp(b.x + rnd(-.35, .35), this.area.x0 + .15, this.area.x1 - .15); b.tz = THREE.MathUtils.clamp(b.z + rnd(-.25, .25), this.area.z0 + .1, this.area.z1 - .06); if (Math.hypot(b.tx - this.cx, b.tz - this.cz) < .85) { b.tx = b.x; b.tz = b.z; } } }
        const dx = b.tx - b.x, dz = b.tz - b.z, d = Math.hypot(dx, dz); if (d > .02 && !b.peck) { b.x += dx / d * .16 * dt; b.z += dz / d * .16 * dt; let q = Math.atan2(dx, dz) - b.h; q = Math.atan2(Math.sin(q), Math.cos(q)); b.h += q * Math.min(1, dt * 8); pitch = Math.sin(this.t * 16 + b.ph) * .07; } else if (b.peck) pitch = .62 * Math.max(0, Math.sin(this.t * 7 + b.ph));
        if (people && (i + Math.floor(this.t * 60)) % 12 === 0) { const p = people.nearest(b.x, b.z, .24); if (p?.walking) this.scare(p.pos.x, p.pos.z, .75); }
      }
      this.flap.array[i] = flap; Q.setFromEuler(E.set(pitch, b.h, bank, 'YXZ')); M.compose(V.set(b.x, b.y + .055, b.z), Q, S.setScalar(.1)); this.mesh.setMatrixAt(i, M);
    });
    this.mesh.instanceMatrix.needsUpdate = true; this.flap.needsUpdate = true;
  }
}

// ---------- the fountain: every drop follows its own arc ----------
export class Fountain {
  readonly mesh: THREE.InstancedMesh; private jets = 10; private n = 13; private t = 0;
  constructor(private x: number, private z: number) { const m = inkify(new THREE.MeshLambertMaterial({ color: '#FFFDF6' }), FLAG.live); this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 6), m, this.jets * this.n); this.mesh.frustumCulled = false; this.mesh.castShadow = false; }
  update(dt: number) {
    this.t += dt; let k = 0; const G = 5.2, T = .74, vy = G * T / 2, vr = -.36 / T;
    for (let j = 0; j < this.jets; j++) { const a = j / this.jets * 6.2832, c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < this.n; i++) { const t = ((this.t + j * .031) / T + i / this.n) % 1 * T, r = .53 + vr * t, y = .09 + vy * t - G * t * t / 2, v = vy - G * t; D.set(c * vr, v, s * vr).normalize(); Q.setFromUnitVectors(UP, D); const w = .016 * (1 - t / T * .35); M.compose(V.set(this.x + c * r, y, this.z + s * r), Q, S.set(w, w * (1.6 + Math.abs(v) * .5), w)); this.mesh.setMatrixAt(k++, M); } }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------- ecuavóley: three against three, and a ball that obeys gravity ----------
export class Volley {
  readonly group = new THREE.Group(); private ball: THREE.Mesh; private p: { a: Person; hx: number; hz: number }[] = []; private from = V.clone(); private vel = new THREE.Vector3(); private T = 1; private t = 0; private to = 0; private touches = 0; private pos = new THREE.Vector3(); private land = new THREE.Vector3(); private hit = false; private G = 3.6;
  constructor(private people: People, private x: number, private z: number, w = 1.8, d = 2.9) {
    const line = (x0: number, z0: number, a: number, b: number) => paint(new THREE.PlaneGeometry(a, b).rotateX(-Math.PI / 2).translate(x0, .016, z0), '#FBF7EC'), H = .92, net: THREE.BufferGeometry[] = [], parts = [paint(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, .0145, z), '#F9D9A0'), line(x, z - d / 2, w, .035), line(x, z + d / 2, w, .035), line(x - w / 2, z, .035, d), line(x + w / 2, z, .035, d)];
    for (const s of [-1, 1]) parts.push(paint(new THREE.CylinderGeometry(.022, .026, H, 8).translate(x + s * (w / 2 + .08), H / 2, z), '#1B2A5E'));
    for (let i = 0; i <= 4; i++) net.push(paint(new THREE.BoxGeometry(w + .16, i % 4 ? .006 : .018, .008).translate(x, H - .03 - i * .055, z), i % 4 ? '#7E97CC' : '#FBF7EC')); for (let i = 0; i <= 22; i++) net.push(paint(new THREE.BoxGeometry(.006, .22, .006).translate(x - w / 2 - .06 + i * (w + .12) / 22, H - .14, z), '#7E97CC'));
    const court = new THREE.Mesh(mergeGeometries(parts)!, inkify(new THREE.MeshLambertMaterial({ vertexColors: true }), FLAG.solid)); court.castShadow = court.receiveShadow = true; this.group.add(court, new THREE.Mesh(mergeGeometries(net)!, court.material));
    this.ball = new THREE.Mesh(paint(new THREE.SphereGeometry(.055, 14, 10), '#FBF7EC'), liveMat()); this.ball.castShadow = true; this.group.add(this.ball);
    for (let k = 0; k < 6; k++) { const s = k < 3 ? -1 : 1, hx = x + [-.5, .5, 0][k % 3], hz = z + s * [.62, .62, 1.12][k % 3], a = people.spawn(new THREE.Vector3(hx, 0, hz), [], { puppet: true, tag: 'cancha', mask: wear(k % 2 ? 'shortHair' : 'longHair', ...(k === 1 ? ['cap'] as const : [])), tint: ['', '', s < 0 ? '#F7C552' : '#3E5BA9', s < 0 ? '#2B3A78' : '#FBF7EC'], stance: 'idle' })!; this.p.push({ a, hx, hz }); }
    this.pos.set(x, .5, z + .6); this.pass(3);
  }
  private pass(k: number) { const q = this.p[k]; this.to = k; this.from.copy(this.pos); this.land.set(q.hx + rnd(-.22, .22), this.people.tall * 1.02, q.hz + rnd(-.18, .18)); const over = Math.sign(this.from.z - this.z) !== Math.sign(this.land.z - this.z); this.T = over ? rnd(1.15, 1.4) : rnd(.85, 1.1); this.vel.set((this.land.x - this.from.x) / this.T, (this.land.y - this.from.y) / this.T + this.G * this.T / 2, (this.land.z - this.from.z) / this.T); this.t = 0; this.hit = false; }
  update(dt: number) {
    this.t += dt; const t = Math.min(this.t, this.T); this.pos.set(this.from.x + this.vel.x * t, this.from.y + this.vel.y * t - this.G * t * t / 2, this.from.z + this.vel.z * t);
    this.ball.position.copy(this.pos); this.ball.rotation.x += this.vel.z * dt * 6; this.ball.rotation.z -= this.vel.x * dt * 6;
    this.p.forEach((q, k) => { if (q.a.gesture === 'volley') { q.a.walking = false; return; } const mine = k === this.to, face = Math.atan2(this.pos.x - q.a.pos.x, this.pos.z - q.a.pos.z); this.people.drive(q.a, mine ? this.land.x : q.hx + (this.pos.x - this.x) * .18, mine ? this.land.z : q.hz + (this.pos.z - this.z) * .08, 1.1, dt, face); });
    if (!this.hit && this.T - this.t < .2) { this.hit = true; this.people.gesture(this.p[this.to].a, 'volley', .5); }
    if (this.t >= this.T) { const side = this.to < 3 ? 0 : 3; this.touches++; let k: number; if (this.touches >= 3 || Math.random() < .3) { this.touches = 0; k = (side ? 0 : 3) + Math.floor(Math.random() * 3); } else do k = side + Math.floor(Math.random() * 3); while (k === this.to); this.pass(k); }
  }
}
