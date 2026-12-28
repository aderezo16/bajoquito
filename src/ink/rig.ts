import * as THREE from 'three';

/**
 * One body with a real skeleton: 14 bones, skinned joints and a wardrobe. Everybody in the city is this mesh, drawn once
 * per instance; what each person wears is a bit mask and what each one does is a pose blended on the CPU.
 */
export const BONES = 14;
const B = { pelvis: 0, chest: 1, head: 2, armL: 3, foreL: 4, armR: 5, foreR: 6, legL: 7, shinL: 8, legR: 9, shinR: 10, footL: 11, footR: 12, prop: 13 };
const PARENT = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 0, 9, 8, 10, 6];
/** Where each joint sits in a body 1 unit tall (arms hanging). */
const REST = [[0, .41, 0], [0, .5, 0], [0, .705, 0], [.108, .655, 0], [.122, .52, 0], [-.108, .655, 0], [-.122, .52, 0], [.047, .4, 0], [.05, .22, .004], [-.047, .4, 0], [-.05, .22, .004], [.05, .045, 0], [-.05, .045, 0], [-.126, .385, .02]].flat();
const THIGH = .18, SHIN = .175;

/** Wardrobe: bit numbers of the mask. */
export const W = { shortHair: 1, longHair: 2, bun: 3, skirt: 4, sunHat: 5, helmet: 6, backpack: 7, shawl: 8, umbrella: 9, placard: 10, cane: 11, hammer: 12, glasses: 13, cap: 14, phone: 15, bag: 16, vest: 17, crate: 18 } as const;
export const wear = (...k: (keyof typeof W)[]) => k.reduce((m, q) => m + 2 ** W[q], 1);
/** Colour slots a vertex can point to. The first five change per person. */
const C = { skin: 0, hair: 1, shirt: 2, pants: 3, accent: 4, ink: 5, white: 6, yellow: 7, blue: 8, wood: 9 };

type Ring = { y: number; rx: number; rz?: number; x?: number; z?: number; b: number; b2?: number; w?: number };
class Body {
  /** 1 = full detail; less for people seen from afar. */
  constructor(private fine = 1) {}
  pos: number[] = []; skin: number[] = []; look: number[] = []; idx: number[] = [];
  /** A tube of rings stacked along y, each tied to one or two bones: this is what makes elbows and knees bend. */
  tube(rings: Ring[], color: number, part = 0, seg = 8, open = false) {
    seg = Math.max(4, Math.round(seg * this.fine));
    const base = this.pos.length / 3;
    const put = (x: number, y: number, z: number, r: Ring) => { this.pos.push(x, y, z); this.skin.push(r.b, r.b2 ?? r.b, r.w ?? 0); this.look.push(color, part); };
    for (const r of rings) for (let k = 0; k < seg; k++) { const a = k / seg * Math.PI * 2; put((r.x ?? 0) + Math.sin(a) * r.rx, r.y, (r.z ?? 0) + Math.cos(a) * (r.rz ?? r.rx), r); }
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < seg; k++) { const a = base + i * seg + k, b = base + i * seg + (k + 1) % seg; this.idx.push(a, b, a + seg, b, b + seg, a + seg); }
    if (!open) for (const [i, up] of [[0, false], [rings.length - 1, true]] as const) {
      const r = rings[i], c = this.pos.length / 3; put(r.x ?? 0, r.y, r.z ?? 0, r);
      for (let k = 0; k < seg; k++) { const a = base + i * seg + k, b = base + i * seg + (k + 1) % seg; if (up) this.idx.push(a, b, c); else this.idx.push(b, a, c); }
    }
  }
  /** Ball on one bone. */
  ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, b: number, color: number, part = 0, seg = 8, rows = 6) {
    rows = Math.max(3, Math.round(rows * this.fine)); const R: Ring[] = []; for (let i = 0; i <= rows; i++) { const a = -Math.PI / 2 + Math.PI * (i + (i === 0 ? .25 : i === rows ? -.25 : 0)) / rows; R.push({ y: y + Math.sin(a) * ry, rx: Math.cos(a) * rx, rz: Math.cos(a) * rz, x, z, b }); }
    this.tube(R, color, part, seg);
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, b: number, color: number, part: number) {
    const v = [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], [1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]].map(q => [x + q[0] * w / 2, y + q[1] * h / 2, z + q[2] * d / 2]);
    for (const f of [[0, 1, 2, 3], [4, 5, 6, 7], [1, 4, 7, 2], [5, 0, 3, 6], [3, 2, 7, 6], [5, 4, 1, 0]]) {
      const o = this.pos.length / 3; for (const i of f) { this.pos.push(...v[i]); this.skin.push(b, b, 0); this.look.push(color, part); } this.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
  }
  geometry() {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('aSkin', new THREE.Float32BufferAttribute(this.skin, 3)); g.setAttribute('aLook', new THREE.Float32BufferAttribute(this.look, 2));
    g.setIndex(this.idx); g.computeVertexNormals(); return g;
  }
}

export function buildBody(fine = 1) {
  const m = new Body(fine);
  for (const s of [1, -1]) {
    const leg = s > 0 ? B.legL : B.legR, shin = s > 0 ? B.shinL : B.shinR, foot = s > 0 ? B.footL : B.footR, arm = s > 0 ? B.armL : B.armR, fore = s > 0 ? B.foreL : B.foreR, x = .048 * s;
    m.tube([{ y: .425, rx: .05, b: leg, b2: 0, w: .5, x }, { y: .36, rx: .05, b: leg, x }, { y: .27, rx: .042, b: leg, x }, { y: .22, rx: .039, b: leg, b2: shin, w: .5, x }, { y: .17, rx: .036, b: shin, x }, { y: .06, rx: .033, b: shin, b2: foot, w: .3, x }], C.pants);
    m.tube([{ y: .004, rx: .036, rz: .058, x, z: .02, b: foot }, { y: .035, rx: .038, rz: .058, x, z: .018, b: foot }, { y: .07, rx: .03, rz: .036, x, z: .002, b: foot }], C.ink);
    const ax = .112 * s;
    m.tube([{ y: .69, rx: .02, x: .092 * s, b: arm, b2: B.chest, w: .5 }, { y: .665, rx: .036, x: ax, b: arm, b2: B.chest, w: .25 }, { y: .59, rx: .034, x: ax + .006 * s, b: arm }, { y: .54, rx: .033, x: ax + .009 * s, b: arm, b2: fore, w: .3 }], C.shirt);
    m.tube([{ y: .55, rx: .026, x: ax + .009 * s, b: arm, b2: fore, w: .4 }, { y: .5, rx: .025, x: ax + .011 * s, b: fore }, { y: .42, rx: .022, x: ax + .013 * s, b: fore }], C.skin);
    m.ball(ax + .014 * s, .395, .004, .028, .032, .026, fore, C.skin, 0, 7, 4);
  }
  m.tube([{ y: .385, rx: .062, rz: .052, b: 0 }, { y: .42, rx: .09, rz: .066, b: 0 }, { y: .47, rx: .088, rz: .062, b: 0, b2: B.chest, w: .35 }, { y: .53, rx: .088, rz: .062, b: B.chest, b2: 0, w: .25 }, { y: .61, rx: .099, rz: .066, b: B.chest }, { y: .665, rx: .092, rz: .06, b: B.chest }, { y: .7, rx: .045, rz: .042, b: B.chest }], C.shirt, 0, 10);
  m.tube([{ y: .68, rx: .032, b: B.chest }, { y: .74, rx: .034, b: B.head }], C.skin, 0, 7);
  m.ball(0, .845, .004, .122, .128, .116, B.head, C.skin, 0, 12, 8);
  for (const s of [1, -1]) { m.ball(.045 * s, .838, .113, .014, .02, .01, B.head, C.ink, 0, 6, 4); m.ball(.121 * s, .84, 0, .02, .03, .02, B.head, C.skin, 0, 6, 4); }
  m.ball(0, .812, .122, .014, .014, .015, B.head, C.skin, 0, 6, 4); m.ball(0, .782, .108, .024, .006, .008, B.head, C.ink, 0, 6, 3);
  // what still matters in a shadow goes first
  const px = -.126, pz = .02;
  m.tube([{ y: .36, rx: .006, x: px, z: pz, b: B.prop }, { y: .98, rx: .006, x: px, z: pz, b: B.prop }], C.ink, W.umbrella, 5);
  m.tube([{ y: .92, rx: .27, x: px, z: pz, b: B.prop }, { y: 1.0, rx: .215, x: px, z: pz, b: B.prop }, { y: 1.05, rx: .12, x: px, z: pz, b: B.prop }, { y: 1.075, rx: .015, x: px, z: pz, b: B.prop }], C.accent, W.umbrella, 8, true);
  { const o = m.pos.length / 3; m.tube([{ y: .2, rx: .12, rz: .105, b: 0 }, { y: .3, rx: .108, rz: .092, b: 0 }, { y: .4, rx: .094, rz: .072, b: 0 }, { y: .455, rx: .09, rz: .066, b: 0 }], C.pants, W.skirt, 12, true);
    for (let i = o; i < m.pos.length / 3; i++) { const x = m.pos[i * 3], y = m.pos[i * 3 + 1], k = Math.max(0, (.44 - y) / .24); m.skin[i * 3 + 1] = x > 0 ? B.legL : B.legR; m.skin[i * 3 + 2] = k * (.25 + .45 * Math.min(1, Math.abs(x) / .09)); } }
  m.tube([{ y: .9, rx: .225, z: -.005, b: B.head }, { y: .918, rx: .225, z: -.005, b: B.head }, { y: .922, rx: .13, z: -.008, b: B.head }, { y: 1.01, rx: .1, z: -.01, b: B.head }], C.accent, W.sunHat, 14);
  const shadow = m.idx.length;
  // hair and hats
  const cap = (y: number, r: number, h: number, c: number, part: number, z = -.014, back = 0) => m.tube([{ y, rx: r, rz: r, z: z - back, b: B.head }, { y: y + h * .45, rx: r * .98, rz: r * .98, z, b: B.head }, { y: y + h * .8, rx: r * .72, rz: r * .72, z, b: B.head }, { y: y + h, rx: r * .25, rz: r * .25, z, b: B.head }], c, part, 12);
  cap(.895, .131, .095, C.hair, W.shortHair, -.022); m.tube([{ y: .79, rx: .11, rz: .06, z: -.075, b: B.head }, { y: .9, rx: .126, rz: .075, z: -.062, b: B.head }], C.hair, W.shortHair, 10);
  cap(.892, .134, .101, C.hair, W.longHair, -.022); m.tube([{ y: .66, rx: .1, rz: .045, z: -.075, b: B.head, b2: B.chest, w: .4 }, { y: .75, rx: .125, rz: .062, z: -.07, b: B.head }, { y: .9, rx: .13, rz: .078, z: -.062, b: B.head }], C.hair, W.longHair, 10);
  m.ball(0, 1.0, -.06, .05, .05, .05, B.head, C.hair, W.bun, 8, 6);
  m.tube([{ y: .885, rx: .152, rz: .165, z: .012, b: B.head }, { y: .9, rx: .152, rz: .165, z: .012, b: B.head }, { y: .905, rx: .14, z: -.004, b: B.head }, { y: .96, rx: .122, z: -.006, b: B.head }, { y: 1.0, rx: .06, z: -.006, b: B.head }], C.yellow, W.helmet, 12);
  cap(.885, .133, .1, C.accent, W.cap); m.tube([{ y: .888, rx: .085, rz: .075, z: .12, b: B.head }, { y: .9, rx: .08, rz: .07, z: .118, b: B.head }], C.accent, W.cap, 10);
  for (const s of [1, -1]) m.tube([{ y: .816, rx: .034, rz: .006, x: .045 * s, z: .122, b: B.head }, { y: .858, rx: .034, rz: .006, x: .045 * s, z: .122, b: B.head }], C.blue, W.glasses, 8);
  // clothes
  m.tube([{ y: .47, rx: .17, rz: .125, b: B.chest }, { y: .56, rx: .15, rz: .105, b: B.chest }, { y: .67, rx: .115, rz: .078, b: B.chest }, { y: .71, rx: .05, rz: .048, b: B.chest }], C.accent, W.shawl, 12, true);
  m.tube([{ y: .48, rx: .066, rz: .034, z: -.095, b: B.chest }, { y: .52, rx: .074, rz: .042, z: -.1, b: B.chest }, { y: .64, rx: .07, rz: .042, z: -.098, b: B.chest }, { y: .67, rx: .05, rz: .03, z: -.09, b: B.chest }], C.accent, W.backpack, 9);
  for (const y of [.56, .5]) m.tube([{ y, rx: .1, rz: .071, b: B.chest }, { y: y + .022, rx: .1, rz: .071, b: B.chest }], C.white, W.vest, 10, true);
  // things held in the right hand (prop bone keeps upright)
  m.tube([{ y: .3, rx: .009, x: px, z: pz, b: B.prop }, { y: 1.0, rx: .009, x: px, z: pz, b: B.prop }], C.wood, W.placard, 5); m.box(px, 1.12, pz, .4, .26, .014, B.prop, C.white, W.placard); for (const [k, w] of [[1.16, .28], [1.12, .3], [1.08, .2]]) m.box(px, k, pz + .009, w, .018, .004, B.prop, C.ink, W.placard);
  m.tube([{ y: .0, rx: .009, x: px, z: pz + .02, b: B.prop }, { y: .4, rx: .009, x: px, z: pz + .02, b: B.prop }], C.wood, W.cane, 5); m.box(px, .405, pz + .035, .018, .018, .06, B.prop, C.wood, W.cane);
  m.tube([{ y: .3, rx: .008, x: px, z: pz, b: B.prop }, { y: .62, rx: .008, x: px, z: pz, b: B.prop }], C.wood, W.hammer, 5); m.box(px, .62, pz, .045, .05, .12, B.prop, C.ink, W.hammer);
  m.box(px, .4, pz + .01, .045, .078, .01, B.prop, C.ink, W.phone);
  m.tube([{ y: .24, rx: .05, rz: .028, x: px, z: pz - .01, b: B.prop }, { y: .34, rx: .048, rz: .024, x: px, z: pz - .01, b: B.prop }, { y: .39, rx: .012, x: px, z: pz - .01, b: B.prop }], C.white, W.bag, 7);
  m.box(0, .5, .19, .22, .16, .17, B.chest, C.wood, W.crate);
  const g = m.geometry(); g.userData.shadow = shadow; return g;
}

// ---------- poses: 24 numbers ----------
export const P = { y: 0, pitch: 1, roll: 2, yaw: 3, spine: 4, twist: 5, bend: 6, nod: 7, look: 8, tilt: 9, aL: 10, aLo: 11, eL: 12, aR: 13, aRo: 14, eR: 15, hL: 16, kL: 17, fL: 18, hR: 19, kR: 20, fR: 21, prop: 22, propR: 23 };
export const POSE = 24;
export type Pose = Float32Array;
export const newPose = () => new Float32Array(POSE);
export type Clip = 'walk' | 'run' | 'idle' | 'phone' | 'talk' | 'cheer' | 'angry' | 'placard' | 'work' | 'wave' | 'carry' | 'sit' | 'kick' | 'look' | 'volley' | 'push';

/** Lowers the body until the standing foot touches the ground, so nobody floats or slides. */
function plant(p: Pose) {
  const reach = (h: number, k: number) => THIGH * Math.cos(h) + SHIN * Math.cos(h + k);
  p[P.y] += Math.max(reach(p[P.hL], p[P.kL]), reach(p[P.hR], p[P.kR])) - (THIGH + SHIN);
}
/** `t` seconds, `s` seed 0..1. For walk and run `t` is the phase in radians, driven by distance walked. */
export function pose(clip: Clip, t: number, s: number, p: Pose) {
  p.fill(0); const S = Math.sin, K = Math.cos, w = S(t * 1.3 + s * 40);
  p[P.aLo] = .1; p[P.aRo] = -.1; p[P.eL] = -.18; p[P.eR] = -.18;
  switch (clip) {
    case 'walk': case 'run': {
      const run = clip === 'run', A = run ? .8 : .47 + s * .08, a = S(t), c = K(t);
      p[P.hL] = -A * a - (run ? .12 : 0); p[P.hR] = A * a - (run ? .12 : 0);
      p[P.kL] = .1 + (run ? 1.5 : .95) * Math.max(0, c) ** 1.4; p[P.kR] = .1 + (run ? 1.5 : .95) * Math.max(0, -c) ** 1.4;
      p[P.fL] = -(p[P.hL] + p[P.kL]) * .55 + Math.max(0, -a) * .35; p[P.fR] = -(p[P.hR] + p[P.kR]) * .55 + Math.max(0, a) * .35;
      const g = (run ? .95 : .5) * (.8 + s * .4); p[P.aL] = g * a; p[P.aR] = -g * a; p[P.eL] = -(run ? 1.5 : .3 + .22 * (1 - a)); p[P.eR] = -(run ? 1.5 : .3 + .22 * (1 + a));
      p[P.twist] = .16 * a; p[P.look] = -.1 * a; p[P.roll] = .035 * c; p[P.bend] = -.05 * c; p[P.pitch] = run ? .2 : .045; p[P.nod] = -.04 + .02 * K(t * 2);
      plant(p); if (run) p[P.y] += .045 * Math.abs(c); break;
    }
    case 'idle': { const q = S(t * .45 + s * 20); p[P.roll] = .035 * q; p[P.bend] = -.05 * q; p[P.hL] = -.04; p[P.kL] = .1 + .12 * Math.max(0, q); p[P.kR] = .1 + .12 * Math.max(0, -q); p[P.spine] = .02 + .014 * S(t * 1.9 + s * 9); p[P.look] = .7 * S(t * .31 + s * 30) * S(t * .17 + s * 7); p[P.aL] = .03 * w; p[P.aR] = -.03 * w; plant(p); break; }
    case 'phone': { pose('idle', t, s, p); p[P.aR] = -.72; p[P.eR] = -1.55; p[P.aRo] = .12; p[P.nod] = .42; p[P.look] = -.12 + .06 * w; p[P.prop] = -.5; break; }
    case 'talk': { pose('idle', t, s, p); const g = Math.max(0, S(t * 2.1 + s * 9)); p[P.aL] = -.55 - .5 * g; p[P.eL] = -1.2 + .5 * S(t * 5.3 + s); p[P.aLo] = .25 + .2 * g; p[P.aR] = -.3 - .35 * (1 - g); p[P.eR] = -.95 + .4 * S(t * 4.1); p[P.nod] = .06 * S(t * 4); p[P.tilt] = .1 * w; break; }
    case 'cheer': { const u = (t * 1.9 + s) % 1, j = u < .62 ? 4 * (u / .62) * (1 - u / .62) : 0, c = u >= .62 ? S((u - .62) / .38 * Math.PI) : 0; p[P.kL] = p[P.kR] = .12 + .75 * c; p[P.hL] = p[P.hR] = -.06 - .38 * c; plant(p); p[P.y] += .15 * j; p[P.aL] = -2.75 + .3 * S(t * 12); p[P.aR] = -2.75 - .3 * S(t * 12 + 1); p[P.aLo] = .4; p[P.aRo] = -.4; p[P.eL] = -.3; p[P.eR] = -.3; p[P.nod] = -.28; p[P.spine] = -.08; break; }
    case 'angry': { pose('idle', t, s, p); const f = S(t * 9 + s * 6); p[P.aR] = -2.35 + .4 * f; p[P.eR] = -.75 - .3 * f; p[P.aRo] = -.25; p[P.aL] = -.3; p[P.eL] = -1.1; p[P.aLo] = .35; p[P.pitch] = .1; p[P.nod] = -.1; p[P.look] = .22 * S(t * 4.5); p[P.prop] = .25 * f; break; }
    case 'placard': { pose('idle', t, s, p); const u = Math.abs(S(t * 2.6 + s * 6)); p[P.aR] = -1.95 - .45 * u; p[P.eR] = -.75; p[P.aRo] = .2; p[P.aL] = -.4; p[P.eL] = -1.2; p[P.nod] = -.12; p[P.y] += .015 * u; p[P.propR] = .12 * S(t * 2.6 + s * 6); break; }
    case 'work': { const u = (t * .95 + s) % 1, h = u < .6 ? u / .6 : 1 - ((u - .6) / .4) ** 3, e = h * h * (3 - 2 * h); p[P.hL] = -.4; p[P.kL] = .42; p[P.hR] = .16; p[P.kR] = .2; plant(p); p[P.spine] = .55 - .4 * e; p[P.aR] = -.75 - 1.75 * e; p[P.aL] = -.7 - 1.55 * e; p[P.eR] = -.5 - .5 * e; p[P.eL] = -.65 - .5 * e; p[P.aLo] = -.18; p[P.aRo] = .06; p[P.nod] = .2 - .2 * e; p[P.prop] = .95 - 1.6 * e; break; }
    case 'wave': { pose('idle', t, s, p); p[P.aL] = -.2; p[P.aLo] = 2.45 + .1 * w; p[P.eL] = -.35; p[P.tilt] = -.12; p[P.nod] = -.12; p[P.aLo] += .32 * S(t * 7.5); break; }
    case 'carry': { pose('walk', t, s, p); p[P.aL] = p[P.aR] = -.75; p[P.eL] = p[P.eR] = -.85; p[P.aLo] = 0; p[P.aRo] = 0; p[P.spine] = -.08; p[P.twist] = 0; break; }
    case 'sit': { p[P.y] = -.2; p[P.hL] = p[P.hR] = -1.45; p[P.kL] = 1.4; p[P.kR] = 1.3; p[P.spine] = .06 + .015 * w; p[P.aL] = p[P.aR] = -.55; p[P.eL] = p[P.eR] = -.55; p[P.look] = .5 * S(t * .4 + s * 30); break; }
    case 'kick': { const u = Math.min(1, t / .42), q = u < .4 ? -u / .4 : -1 + (u - .4) / .6 * 2.3; p[P.hR] = -q * .85; p[P.kR] = u < .5 ? 1.1 * S(u * Math.PI) : .15; p[P.kL] = .25; p[P.hL] = -.08; plant(p); p[P.aL] = -.9; p[P.aR] = .7; p[P.aLo] = .5; p[P.pitch] = -.1; break; }
    case 'volley': { const u = Math.min(1, t / .5), k = S(u * Math.PI), d = 1 - Math.min(1, u * 2.4); p[P.kL] = p[P.kR] = .15 + .7 * d; p[P.hL] = p[P.hR] = -.08 - .36 * d; plant(p); p[P.y] += .10 * k * (1 - d); p[P.aL] = p[P.aR] = -1.5 - 1.35 * k; p[P.eL] = p[P.eR] = -1.1 * (1 - k); p[P.aLo] = -.05; p[P.aRo] = .05; p[P.nod] = -.35 * k; break; }
    case 'push': { const u = Math.min(1, t / .55), k = S(u * Math.PI); p[P.hL] = -.5 * k; p[P.kL] = .4 * k; p[P.hR] = .3 * k; plant(p); p[P.aR] = -1.25 * k; p[P.eR] = -.7 * (1 - k); p[P.aL] = -.3; p[P.eL] = -.5; p[P.pitch] = .16 * k; p[P.nod] = .1; p[P.prop] = -1.35 * k; break; }
    case 'look': { pose('idle', t, s, p); p[P.aR] = -2.0; p[P.eR] = -1.75; p[P.aRo] = -.2; p[P.nod] = -.2; p[P.look] = .4 * S(t * .7 + s * 9); break; }
  }
}

// ---------- skeleton → matrices ----------
const R = new Float32Array(BONES * 9), O = new Float32Array(BONES * 3), L = new Float32Array(9);
function euler(x: number, y: number, z: number) {   // Rz · Ry · Rx
  const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z);
  L[0] = c * e; L[1] = b * d * e - a * f; L[2] = a * d * e + b * f; L[3] = c * f; L[4] = b * d * f + a * e; L[5] = a * d * f - b * e; L[6] = -d; L[7] = b * c; L[8] = a * c;
}
function child(i: number, x: number, y: number, z: number) {
  const q = PARENT[i] * 9, o = PARENT[i] * 3, n = i * 9, k = i * 3, p = PARENT[i] * 3; euler(x, y, z);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) R[n + r * 3 + c] = R[q + r * 3] * L[c] + R[q + r * 3 + 1] * L[3 + c] + R[q + r * 3 + 2] * L[6 + c];
  const dx = REST[k] - REST[p], dy = REST[k + 1] - REST[p + 1], dz = REST[k + 2] - REST[p + 2];
  for (let r = 0; r < 3; r++) O[k + r] = O[o + r] + R[q + r * 3] * dx + R[q + r * 3 + 1] * dy + R[q + r * 3 + 2] * dz;
}
/** Writes 14 skin matrices (3 texels each) for a body at (x,y,z), turned `h`, `s` tall. */
export function solve(p: Pose, x: number, y: number, z: number, h: number, s: number, out: Float32Array, at: number) {
  euler(p[P.pitch], h + p[P.yaw], p[P.roll]);
  // heading first, then lean: Ry(h) · Rz · Rx
  { const a = Math.cos(p[P.pitch]), b = Math.sin(p[P.pitch]), e = Math.cos(p[P.roll]), f = Math.sin(p[P.roll]), c = Math.cos(h + p[P.yaw]), d = Math.sin(h + p[P.yaw]); const m = [e, -f * a, f * b, f, e * a, -e * b, 0, b, a]; for (let k = 0; k < 3; k++) { R[k] = (c * m[k] + d * m[6 + k]) * s; R[3 + k] = m[3 + k] * s; R[6 + k] = (-d * m[k] + c * m[6 + k]) * s; } }
  O[0] = x; O[1] = y + (REST[1] + p[P.y]) * s; O[2] = z;
  child(1, p[P.spine], p[P.twist], p[P.bend]); child(2, p[P.nod], p[P.look], p[P.tilt]);
  child(3, p[P.aL], 0, p[P.aLo]); child(4, p[P.eL], 0, 0); child(5, p[P.aR], 0, p[P.aRo]); child(6, p[P.eR], 0, 0);
  child(7, p[P.hL], 0, 0); child(8, p[P.kL], 0, 0); child(9, p[P.hR], 0, 0); child(10, p[P.kR], 0, 0); child(11, p[P.fL], 0, 0); child(12, p[P.fR], 0, 0);
  child(13, 0, 0, 0);
  { const c = Math.cos(h), d = Math.sin(h), a = Math.cos(p[P.prop]), b = Math.sin(p[P.prop]), e = Math.cos(p[P.propR]), f = Math.sin(p[P.propR]), n = 13 * 9, m = [e, -f * a, f * b, f, e * a, -e * b, 0, b, a]; for (let k = 0; k < 3; k++) { R[n + k] = (c * m[k] + d * m[6 + k]) * s; R[n + 3 + k] = m[3 + k] * s; R[n + 6 + k] = (-d * m[k] + c * m[6 + k]) * s; } }
  for (let i = 0; i < BONES; i++) {
    const q = i * 9, k = i * 3, a = REST[k], b = REST[k + 1], c = REST[k + 2];
    for (let r = 0; r < 3; r++) { const m = q + r * 3; out[at++] = R[m]; out[at++] = R[m + 1]; out[at++] = R[m + 2]; out[at++] = O[k + r] - (R[m] * a + R[m + 1] * b + R[m + 2] * c); }
  }
}
export const LEG = THIGH + SHIN;
