import * as THREE from 'three';
import { Geo, rng } from '../engine/geo';
import { SLICE_X0, SLICE_X1, SPACING, stationX } from '../world/config';
import { bakeTextures, chunk } from '../ink/chunks';
import { FLAG, inkify } from '../ink/material';
import { Metro } from '../ink/metro';
import { People, type Move, type Person } from '../ink/people';
import { wear } from '../ink/rig';
import { NOMBRES } from './modelo';

const n = (s: string) => parseInt(s.slice(1), 16), INK = n('#131B3D'), PAPER = n('#FBF7EC'), YEL = n('#F7C552'), BLUE = n('#3E5BA9'), DEEP = n('#2B4BA0'), PALE = n('#CBD6EC'), MID = n('#7E97CC'), GREEN = n('#9DBF6E'), ORANGE = n('#F4A93A'), CORAL = n('#EE7F5B'), SAND = n('#E4DCCB'), CREAM = n('#F9D9A0'), WOOD = n('#8A5A34');
const V = (x: number, z: number, y = 0) => new THREE.Vector3(x, y, z), rnd = (a: number, b: number) => a + Math.random() * (b - a);
const lam = (keep = false) => inkify(new THREE.MeshLambertMaterial({ vertexColors: true }), FLAG.solid, undefined, keep), glo = () => inkify(new THREE.MeshBasicMaterial({ vertexColors: true }), FLAG.glow);
/** Height of the platforms, and where they start. */
const PLAT = .24, EDGE = 1.32, BACK = -3.0;
/** Where each facility is (x of its left end) and how wide. */
export const LUGAR = { taller: { x: stationX(0) - 1.6, w: 9.4 }, bodega: { x: stationX(5) - 1.2, w: 8.2 }, control: { x: stationX(12) - 1.4, w: 6.4 } } as const;

function letrero(texto: string, w: number, h: number, fondo: string, color: string, tam = .72) {
  const c = document.createElement('canvas'); c.width = 768; c.height = Math.round(768 * h / w); const x = c.getContext('2d')!, tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const pinta = () => { x.fillStyle = fondo; x.fillRect(0, 0, c.width, c.height); x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${Math.round(c.height * tam)}px "League Gothic", Impact, sans-serif`; x.fillText(texto.toUpperCase(), c.width / 2, c.height * .55, c.width * .92); tex.needsUpdate = true; };
  pinta(); document.fonts?.load('100px "League Gothic"').then(pinta, () => {}); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), inkify(new THREE.MeshLambertMaterial({ map: tex }), FLAG.live, undefined, true)); m.userData.inkColor = true; return m;
}
/** Fifteen murals: same wall, a different drawing in each station, so you know where you are. */
function mural(g: Geo, x: number, i: number) {
  const r = rng(90 + i), P = [[YEL, DEEP, PAPER], [CORAL, YEL, PAPER], [GREEN, YEL, DEEP], [ORANGE, PAPER, DEEP], [DEEP, CREAM, CORAL]][i % 5], z = BACK + .052, k = i % 6, X0 = x - .7, w = 2.9, y0 = .62;
  g.box(X0, y0, z - .01, w, .74, .02, P[2]); const cel = 10, cw = w / cel, q = (a: number) => X0 + a * cw;
  for (let a = 0; a < cel; a++) for (let b = 0; b < 2; b++) {
    const c = P[(a + b + (r.next() < .3 ? 1 : 0)) % 2], cx = q(a) + cw / 2, cy = y0 + .185 + b * .37;
    if (k === 0) { const s = new THREE.CircleGeometry(cw * .44, 18, 0, Math.PI); s.rotateZ((a + b) % 2 ? Math.PI : 0); s.translate(cx, cy, z + .012); g['solid'].push(tinta(s, c)); }
    if (k === 1) g.rbox(cx, cy, z, cw * .62, cw * .62, .03, 0, 0, Math.PI / 4, c);
    if (k === 2) { const s = new THREE.CircleGeometry(cw * .48, 3, (a % 2 ? 1 : -1) * Math.PI / 2); s.translate(cx, cy, z + .012); g['solid'].push(tinta(s, c)); }
    if (k === 3) { const s = new THREE.RingGeometry(cw * .2, cw * .46, 20); s.translate(cx, cy, z + .012); g['solid'].push(tinta(s, c)); }
    if (k === 4) g.box(cx - cw * .12 + (b ? cw * .2 : -cw * .2), cy - .17, z, cw * .26, .34, .022, c);
    if (k === 5) { const s = new THREE.CircleGeometry(cw * .9, 16, (b ? Math.PI : 0) + (a % 2 ? Math.PI / 2 : 0), Math.PI / 2); s.translate(q(a) + (a % 2 ? cw : 0), cy + (b ? .17 : -.17), z + .012); g['solid'].push(tinta(s, c)); }
  }
}
function tinta(s: THREE.BufferGeometry, c: number) { const g = s.index ? s.toNonIndexed() : s; if (g.getAttribute('uv')) g.deleteAttribute('uv'); const C = new THREE.Color(c), k = g.getAttribute('position').count, a = new Float32Array(k * 3); for (let i = 0; i < k; i++) a.set([C.r, C.g, C.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }

function estacion(g: Geo, i: number) {
  const x = stationX(i), L = 2.5;
  g.box(x - L, 0, BACK, L * 2, PLAT, -EDGE - BACK, PAPER); g.box(x - L, PLAT, -EDGE - .16, L * 2, .012, .1, YEL); g.box(x - L, PLAT, -EDGE - .05, L * 2, .016, .05, INK);
  g.box(x - L, 0, EDGE, L * 2, PLAT, 1.35, PAPER); g.box(x - L, PLAT, EDGE + .06, L * 2, .012, .1, YEL); g.box(x - L, PLAT, EDGE, L * 2, .016, .05, INK);
  // back wall with its band of colour
  g.box(x - L, 0, BACK - .1, L * 2, 1.75, .1, PAPER); g.box(x - L, 1.5, BACK, L * 2, .12, .03, [YEL, CORAL, GREEN, ORANGE, MID][i % 5]); mural(g, x, i);
  // stair up to the street, on the left
  for (let k = 0; k < 11; k++) g.box(x - 2.42 + (10 - k) * .115, PLAT, BACK + .02, .116, .125 * (k + 1), .62, k % 2 ? PALE : PAPER); g.beam(x - 1.12, PLAT + .42, x - 2.36, PLAT + 1.72, BACK + .66, .025, .035, INK); for (const k of [0, 5, 10]) g.box(x - 1.2 - k * .115, PLAT + .125 * k, BACK + .65, .022, .4, .022, INK);
  // columns, benches, bins, map
  for (const cx of [-.35, 1.05, 2.3]) { g.cyl(x + cx, PLAT, -2.05, .075, 1.42, DEEP, 14); g.cyl(x + cx, PLAT, -2.05, .1, .1, INK, 14); }
  g.box(x - .5, 1.62, -2.14, 3.0, .12, .18, BLUE);
  for (const bx of [-.05, 1.35]) { g.box(x + bx, PLAT + .13, -2.62, .7, .035, .2, WOOD); for (const s of [.08, .58]) g.box(x + bx + s, PLAT, -2.58, .04, .13, .12, INK); }
  g.cyl(x + 2.25, PLAT, -2.72, .075, .2, GREEN, 12); g.box(x - .82, PLAT, 2.42, .3, .2, .16, GREEN); g.box(x + 1.2, PLAT + .13, 2.35, .7, .035, .2, WOOD); for (const s of [.08, .58]) g.box(x + 1.2 + s, PLAT, 2.39, .04, .13, .12, INK);
}
/** The three rooms of the Metro nobody sees. */
function instalaciones(g: Geo) {
  const cuarto = (x: number, w: number, z0: number, z1: number, piso: number) => { g.box(x, 0, z0, w, .05, z1 - z0, piso); g.box(x, 0, z0 - .08, w, .95, .08, PAPER); g.box(x - .08, 0, z0 - .08, .08, .95, z1 - z0 + .08, PALE); g.box(x, .95, z0 - .1, w, .06, .12, BLUE); };
  { // workshop: two tracks, pits, a gantry crane
    const { x, w } = LUGAR.taller; cuarto(x, w, 3.6, 8.2, SAND);
    for (const z of [4.7, 6.6]) { g.box(x + .3, .05, z - .3, w - .6, .012, .6, MID); for (const d of [-.2, .2]) g.box(x + .2, .055, z + d - .02, w - .4, .05, .04, INK); }
    for (const px of [x + 2.6, x + 6.6]) { for (const z of [3.95, 7.5]) { g.box(px - .05, .05, z - .05, .1, 1.75, .1, YEL); g.box(px - .14, .05, z - .14, .28, .05, .28, INK); } g.box(px - .07, 1.78, 3.85, .14, .14, 3.8, YEL); } g.box(x + 2.5, 1.92, 5.5, 4.2, .1, .12, ORANGE); g.cyl(x + 4.4, 1.35, 5.56, .012, .56, INK, 6); g.box(x + 4.3, 1.28, 5.5, .2, .1, .12, INK);
    for (const [a, z, c] of [[.7, 7.75, CORAL], [1.5, 7.75, YEL], [6.0, 7.8, GREEN], [7.3, 7.75, CORAL]] as const) { g.roundBox(x + a, .05, z, .5, .34, .28, c, .02); for (const s of [.1, .2]) g.box(x + a + .04, .05 + s, z + .28, .42, .012, .01, INK); }
    for (let k = 0; k < 5; k++) { g.wheel(x + 8.0 + (k % 3) * .3, .17, 7.3 + Math.floor(k / 3) * .3, .13, .09, MID); g.wheel(x + 8.0 + (k % 3) * .3, .17, 7.3 + Math.floor(k / 3) * .3, .05, .1, INK); }
    for (let k = 0; k < 6; k++) { g.box(x + .8 + k * 1.45, .62, 3.605, .7, .16, .012, n('#7FA6E0'), true); }
  }
  { // warehouse shelves
    const { x, w } = LUGAR.bodega; cuarto(x, w, 3.6, 8.2, SAND); for (let f = 0; f < 3; f++) { const z = 4.1 + f * 1.32; for (let k = 0; k <= 4; k++) for (const d of [0, .44]) g.box(x + .5 + k * 1.72, .05, z + d, .045, 1.02, .045, DEEP); for (const y of [.12, .46, .80]) g.box(x + .5, y, z, 6.93, .03, .5, BLUE); }
    g.box(x + w - .9, .05, 7.55, .7, .04, .5, WOOD);
  }
  { // control room
    const { x, w } = LUGAR.control; cuarto(x, w, 3.6, 7.6, PALE); g.box(x + .4, .42, 3.61, w - .8, .46, .03, DEEP); for (let k = 0; k < 7; k++) g.box(x + .55 + k * .76, .5, 3.645, .62, .3, .01, k % 3 === 1 ? n('#FFE28A') : n('#7FA6E0'), true);
    for (const z of [4.9, 6.2]) for (let k = 0; k < 3; k++) { const dx = x + .8 + k * 1.75; g.roundBox(dx, .3, z, 1.2, .05, .42, PAPER, .02); for (const s of [.06, 1.1]) g.box(dx + s, .05, z + .06, .05, .26, .3, BLUE); g.box(dx + .2, .35, z + .05, .34, .24, .03, INK); g.box(dx + .225, .375, z + .082, .29, .19, .008, n('#7FA6E0'), true); g.box(dx + .64, .35, z + .05, .34, .24, .03, INK); g.box(dx + .665, .375, z + .082, .29, .19, .008, k === 1 ? n('#FFE28A') : n('#7FA6E0'), true); }
  }
}

const CAR = 1.72, BODY = (() => 0)(); void BODY;
function vagon() {
  const g = new Geo(); g.roundBox(-CAR / 2, .14, -.29, CAR, .62, .58, YEL, .09); g.box(-CAR / 2 + .04, .34, -.296, CAR - .08, .05, .592, PAPER); g.roundBox(-CAR / 2 + .12, .74, -.2, CAR - .24, .07, .4, PAPER, .03); g.box(-CAR / 2 + .06, .1, -.24, CAR - .12, .06, .48, INK);
  for (const s of [-1, 1]) { for (let k = 0; k < 4; k++) g.box(-.72 + k * .39, .45, s * .291 - .006, .24, .2, .012, DEEP); for (const k of [-.33, .33]) { g.box(k - .11, .16, s * .295 - .006, .22, .5, .012, PALE); g.box(k - .006, .16, s * .30 - .006, .012, .5, .012, INK); } }
  for (const s of [-1, 1]) { g.box(s * (CAR / 2) - .012, .42, -.2, .024, .26, .4, DEEP); for (const z of [-.2, .14]) g.box(s * (CAR / 2) - .014, .24, z, .028, .06, .06, n('#FFE28A'), true); } for (const a of [-.55, .55]) for (const z of [-.22, .22]) g.wheel(a, .09, z, .085, .05, INK); return g;
}
/** Trains under the street, on the same clock as the pills seen from above. Those that need repairs are still blue. */
export class Trenes {
  readonly group = new THREE.Group(); private solid: THREE.InstancedMesh; private glow: THREE.InstancedMesh; private sano: THREE.InstancedBufferAttribute; private M = new THREE.Matrix4(); private last = [-99, -99]; salud = .8; t = 200; pausa = 0;
  llega: (i: number, dir: 1 | -1) => void = () => {};
  constructor() {
    const clip = [new THREE.Plane(new THREE.Vector3(1, 0, 0), -SLICE_X0), new THREE.Plane(new THREE.Vector3(-1, 0, 0), SLICE_X1)];
    const hook = { key: 'vagon', pars: 'attribute float aSano; varying float vSano;', begin: 'vSano = aSano;', fpars: 'varying float vSano;', keep: 'vSano' }, m = inkify(new THREE.MeshLambertMaterial({ vertexColors: true, clippingPlanes: clip }), FLAG.live, hook), l = inkify(new THREE.MeshBasicMaterial({ vertexColors: true, clippingPlanes: clip }), FLAG.glow), g = vagon().build(m, l);
    const [a, b] = g.children as THREE.Mesh[]; this.sano = new THREE.InstancedBufferAttribute(new Float32Array(90), 1); a.geometry.setAttribute('aSano', this.sano);
    this.solid = new THREE.InstancedMesh(a.geometry, m, 90); this.glow = new THREE.InstancedMesh(b.geometry, l, 90); for (const o of [this.solid, this.glow]) { o.frustumCulled = false; o.userData.inkColor = true; this.group.add(o); } this.solid.castShadow = this.solid.receiveShadow = true;
  }
  /** Is there a train standing at station i? */
  parado(i: number, dir: 1 | -1) { const T = Metro.STOP + Metro.GO, t = this.t / T + (dir > 0 ? 0 : Metro.EVERY / 2), base = Math.floor(t), f = (t - base) * T; if (f > Metro.STOP * .8) return false; const at = dir > 0 ? i : 14 - i; return ((base - 1 - at) % Metro.EVERY + Metro.EVERY) % Metro.EVERY === 0; }
  update(dt: number, parked: { x: number; z: number; y: number; ok: boolean }[]) {
    if (this.pausa > 0) { this.pausa -= dt; dt *= .0; } this.t += dt; const T = Metro.STOP + Metro.GO, E = Metro.EVERY; let k = 0; const put = (x: number, y: number, z: number, ok: boolean) => { if (k >= 90) return; this.M.makeTranslation(x, y, z); this.solid.setMatrixAt(k, this.M); this.glow.setMatrixAt(k, this.M); this.sano.array[k++] = ok ? 1 : 0; };
    for (const [d, dir] of [[0, 1], [1, -1]] as const) {
      const t = this.t / T + (d ? E / 2 : 0), base = Math.floor(t), f = (t - base) * T, q = f < Metro.STOP ? 0 : (f - Metro.STOP) / Metro.GO, e = q < .5 ? 2 * q * q : 1 - (2 - 2 * q) ** 2 / 2;
      for (let j = Math.floor(base / E) * E; j >= base - 17; j -= E) { const i = base - j - 1; if (i < -1 || i > 15) continue; const at = dir > 0 ? i : 14 - i, x = stationX(at) + dir * e * SPACING, id = Math.abs((j / E * 7 + d * 3) % 18), ok = (id * 11 % 18 + .5) / 18 < this.salud; if (base !== this.last[d] && i >= 0 && i <= 14) this.llega(at, dir); for (let c = -1; c <= 1; c++) put(x + c * (CAR + .04), 0, dir > 0 ? -.62 : .62, ok); }
      this.last[d] = base;
    }
    for (const p of parked) put(p.x, p.y, p.z, p.ok);
    this.solid.count = this.glow.count = k; this.solid.instanceMatrix.needsUpdate = this.glow.instanceMatrix.needsUpdate = this.sano.needsUpdate = true;
  }
}

/** The line cut open: platforms, trains, the workshop, the warehouse and the control room. */
export class Abajo {
  readonly group = new THREE.Group(); readonly gente = new People(190); readonly trenes = new Trenes(); private cajas: THREE.InstancedMesh; private next = 0; private equipo: { a: Person; x: number; z: number; f: number; t: number }[] = []; private izado: { x: number; z: number; y: number; ok: boolean }[]; private T = 0;
  foco = 0; lleno = .5; mant: 'r' | 'n' | 'f' = 'n'; readonly toca: THREE.Mesh[] = [];
  constructor() {
    const g = new Geo(), X0 = SLICE_X0, W = SLICE_X1 - SLICE_X0, r = rng(12);
    // the ground that was dug: floor, back wall between stations and the cut edge
    g.plane(X0, 0, -EDGE, W, EDGE * 2, MID); g.plane(X0, -.004, BACK, W, 11.4, n('#CBD6EC')); g.box(X0, 0, BACK - .14, W, 1.75, .06, BLUE); g.box(X0, 1.75, BACK - 4.4, W, .08, 4.4, SAND); g.box(X0, 1.83, BACK - 4.4, W, .02, 4.38, n('#EFE6D2'));
    for (let x = X0 + .15; x < X0 + W; x += .36) for (const z of [-.62, .62]) g.box(x, .0, z - .33, .12, .035, .66, DEEP); for (const z of [-.62, .62]) for (const d of [-.21, .21]) g.box(X0, .035, z + d - .016, W, .04, .032, INK);
    for (let i = 0; i <= 15; i++) { const x = stationX(0) + (i - .5) * SPACING; for (const s of [-.28, .28]) g.box(x + s - .03, 0, BACK - .08, .06, 1.75, .1, DEEP); g.box(x - .12, 1.0, BACK - .02, .24, .1, .06, n('#FFE28A'), true); }
    for (let k = 0; k < 26; k++) g.box(X0 + r.next() * W, 1.85, BACK - .4 - r.next() * 3.6, .2 + r.next() * .5, .05 + r.next() * .1, .14 + r.next() * .3, [SAND, CREAM, PALE][k % 3]);
    for (const [y, h, c] of [[-.35, .35, SAND], [-.8, .45, n('#EFE6D2')], [-1.4, .6, SAND], [-2.2, .8, PALE]] as const) g.box(X0, y, 8.38, W, h, .05, c); for (let k = 0; k < 34; k++) g.roundBox(X0 + r.next() * W, -.42 - r.next() * 1.4, 8.41, .22 + r.next() * .24, .1 + r.next() * .08, .05, [MID, PAPER, PALE][k % 3], .03);
    for (let i = 0; i < 15; i++) estacion(g, i); instalaciones(g);
    const o = g.build(lam(), glo(), 'abajo'); o.traverse(m => { m.userData.inkColor = true; m.castShadow = m.receiveShadow = true; }); bakeTextures(o, { plaza: { x0: 0, x1: 0, z0: 0, z1: 0 }, stone: [] }); chunk(o, SPACING * 2, SLICE_X0); this.group.add(o);
    for (let i = 0; i < 15; i++) { const s = letrero(NOMBRES[i], 1.9, .27, '#131B3D', '#FBF7EC'); s.position.set(stationX(i) + .75, 1.3 + .12, BACK + .034); this.group.add(s); const h = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.8, 5.8), TOCA); h.position.set(stationX(i), .9, 0); h.userData.lugar = 'st' + i; this.toca.push(h); }
    for (const [k, t] of [['taller', 'Taller'], ['bodega', 'Bodega'], ['control', 'Control de trenes']] as const) { const L = LUGAR[k], s = letrero(t, k === 'control' ? 1.9 : 1.2, .3, '#F7C552', '#131B3D', .78); s.position.set(L.x + (k === 'control' ? 1.25 : .9), 1.2, 3.6); this.group.add(s); const h = new THREE.Mesh(new THREE.BoxGeometry(L.w, 1.5, 4.6), TOCA); h.position.set(L.x + L.w / 2, .75, 5.8); h.userData.lugar = k; this.toca.push(h); }
    this.group.add(...this.toca);
    // boxes of the warehouse, as many as spare parts are left
    const caja = new Geo(); caja.roundBox(-.15, 0, -.17, .3, .24, .34, YEL, .02); caja.box(-.03, .02, -.172, .06, .225, .344, WOOD); const cg = (caja.build(lam(true), glo()).children[0] as THREE.Mesh).geometry; this.cajas = new THREE.InstancedMesh(cg, inkify(new THREE.MeshLambertMaterial({ vertexColors: true }), FLAG.live, undefined, true), 180); this.cajas.castShadow = this.cajas.receiveShadow = true; this.cajas.frustumCulled = false; this.cajas.userData.inkColor = true; this.group.add(this.cajas); this.repuestos(44);
    const T = LUGAR.taller.x; this.izado = [{ x: T + 4.4, z: 5.62 - .92, y: .5, ok: false }, { x: T + 1.6, z: 6.6, y: .05, ok: true }, { x: T + 3.4, z: 6.6, y: .05, ok: true }, { x: T + 7.6, z: 4.7, y: .05, ok: true }];
    this.personal(); this.group.add(this.gente.group, this.trenes.group); this.trenes.llega = (i, d) => this.bajan(i, d);
  }
  repuestos(v: number) { const M = new THREE.Matrix4(), total = Math.round(Math.max(0, Math.min(100, v)) / 100 * 180), r = rng(3); let k = 0; for (let y = 0; y < 3 && k < total; y++) for (let f = 0; f < 3 && k < total; f++) for (let c = 0; c < 20 && k < total; c++) { M.makeTranslation(LUGAR.bodega.x + .72 + c * .343 + (r.next() - .5) * .03, [.15, .49, .83][y], 4.35 + f * 1.32); this.cajas.setMatrixAt(k++, M); } this.cajas.count = k; this.cajas.instanceMatrix.needsUpdate = true; }
  /** People who work here: they are always at it. */
  private personal() {
    const T = LUGAR.taller.x, B = LUGAR.bodega.x, C = LUGAR.control.x, casco = ['', '', '#F4A93A', '#2B3A78'];
    const pone = (x: number, z: number, f: number, stance: 'work' | 'look' | 'phone' | 'idle' | 'talk', mask: number, tint: string[]) => { const a = this.gente.spawn(V(x, z, .05), [], { puppet: true, tag: 'equipo', keep: true, stance, mask, tint }); if (a) { a.heading = f; this.equipo.push({ a, x, z, f, t: rnd(4, 12) }); } };
    for (const [x, z, f] of [[3.8, 5.35, Math.PI], [4.6, 5.38, Math.PI], [5.2, 5.33, Math.PI], [4.2, 4.0, 0], [7.2, 5.36, Math.PI]]) pone(T + x, z, f, 'work', wear('shortHair', 'helmet', 'vest', 'hammer'), casco);
    pone(T + 6.1, 5.7, -.9, 'look', wear('longHair', 'helmet', 'vest'), ['#C88A68', '#3A2230', '#F4A93A', '#2B4BA0', '#FBF7EC']);
    for (const [x, z, f] of [[1.6, 5.05, 0], [4.4, 6.35, .3], [6.6, 7.4, -.6]]) pone(B + x, z, f, x > 6 ? 'phone' : 'look', wear('shortHair', 'vest', 'cap'), casco);
    for (const [x, z] of [[1.4, 5.5], [3.15, 5.5], [4.9, 5.5], [1.4, 6.8], [4.9, 6.8]]) pone(C + x, z, Math.PI, 'idle', wear(x > 3 && x < 4 ? 'shortHair' : 'longHair', 'glasses'), ['', '', '#FBF7EC', '#2B4BA0']);
  }
  private cerca(i: number) { return Math.abs(stationX(i) - this.foco) < SPACING * 3.1; }
  private espera(i: number, dir: 1 | -1, ya = false) {
    const x = stationX(i), z = dir > 0 ? -1.62 - rnd(0, .55) : 1.62 + rnd(0, .55); let sx = x + rnd(-1.0, 2.3); for (const c of [-.35, 1.05, 2.3]) if (dir > 0 && Math.abs(sx - x - c) < .18) sx += .3; const s = V(sx, z, PLAT), puerta = V(x + (Math.round((sx - x) / .66)) * .66, dir > 0 ? -1.42 : 1.42, PLAT);
    const subir: Move[] = [{ wait: () => this.trenes.parado(i, dir) }, { to: puerta }, { to: V(puerta.x, dir > 0 ? -.95 : .95, PLAT) }, { vanish: true }], entra: Move[] = dir > 0 ? [{ to: V(x - 1.05, BACK + .36, PLAT) }, { to: V(x - .85, -2.3, PLAT) }] : [{ to: V(x - 1.6, 2.1, PLAT) }];
    const a = this.gente.spawn(ya ? s : dir > 0 ? V(x - 2.34, BACK + .36, 1.6) : V(x - 2.45, 2.2, PLAT), ya ? subir : [...entra, { to: s }, { face: dir > 0 ? 0 : Math.PI }, ...subir], { tag: `e${i}${dir}` }); if (a && ya) { a.look = dir > 0 ? rnd(-.4, .4) : Math.PI + rnd(-.4, .4); a.heading = a.look; }
  }
  private bajan(i: number, dir: 1 | -1) { if (!this.group.visible || !this.cerca(i)) return; const x = stationX(i), c = 1 + Math.floor(Math.random() * (1.5 + this.lleno * 3)); for (let k = 0; k < c; k++) { const dx = x + rnd(-1, 2), z = dir > 0 ? -1.2 : 1.2; this.gente.spawn(V(dx, z, PLAT), [{ to: V(dx, dir > 0 ? -1.75 : 1.8, PLAT) }, ...(dir > 0 ? [{ to: V(x - .9, -2.5, PLAT) }, { to: V(x - 1.05, BACK + .34, PLAT) }, { to: V(x - 2.34, BACK + .34, 1.6) }] : [{ to: V(x - 1.7, 2.25, PLAT) }, { to: V(x - 2.5, 2.25, PLAT) }]), { vanish: true }], { tag: 'sale' }); } }
  /** Fills the platforms at once, for the first look. */
  private lleno0 = 1e9;
  puebla() { this.lleno0 = this.foco; for (let i = 0; i < 15; i++) if (this.cerca(i)) for (const d of [1, -1] as const) { const hay = this.gente.agents.filter(a => a.alive && a.tag === `e${i}${d}`).length; for (let k = hay; k < 1 + this.lleno * 7; k++) this.espera(i, d, true); } }
  /** The train lifted on the jacks changes, the crew goes on. */
  update(dt: number, view: { x0: number; x1: number; z0: number; z1: number }) {
    this.T += dt; if (Math.abs(this.foco - this.lleno0) > SPACING * 1.4) this.puebla(); this.trenes.update(dt, this.izado); if (this.T > this.next) { this.next = this.T + .45; for (let i = 0; i < 15; i++) if (this.cerca(i)) for (const d of [1, -1] as const) { const hay = this.gente.agents.filter(a => a.alive && a.tag === `e${i}${d}`).length; if (hay < 1 + this.lleno * 7 && Math.random() < .3) this.espera(i, d); } }
    for (const q of this.equipo) { q.t -= dt; if (q.t < 0) { q.t = rnd(5, 14); if (q.a.stance === 'work') this.gente.gesture(q.a, 'look', rnd(1.5, 3)); } }
    this.gente.update(dt, view);
  }
}
const TOCA = new THREE.MeshBasicMaterial({ visible: false });
