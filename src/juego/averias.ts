import * as THREE from 'three';
import { Geo, rng } from '../engine/geo';
import { stationX } from '../world/config';
import { FLAG, inkify } from '../ink/material';
import type { People, Person } from '../ink/people';
import type { Bits } from '../ink/toys';
import { wear } from '../ink/rig';
import type { Falta } from './modelo';

const n = (s: string) => parseInt(s.slice(1), 16), INK = n('#131B3D'), PAPER = n('#FBF7EC'), YEL = n('#F7C552'), BLUE = n('#3E5BA9'), DEEP = n('#2B4BA0'), PALE = n('#CBD6EC'), GREEN = n('#9DBF6E'), ORANGE = n('#F4A93A'), CORAL = n('#EE7F5B'), WOOD = n('#8A5A34');
const solid = () => inkify(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), FLAG.live), glow = () => inkify(new THREE.MeshBasicMaterial({ vertexColors: true }), FLAG.glow);
const SOL = solid(), GLO = glow(), KEEP = inkify(new THREE.MeshLambertMaterial({ vertexColors: true }), FLAG.live, undefined, true);
const arma = (f: (g: Geo) => void, m: THREE.Material = SOL) => { const g = new Geo(); f(g); const o = g.build(m, GLO); o.traverse(c => { c.userData.inkColor = true; }); return o; };

function valla(g: Geo, x: number, z: number) { for (const s of [-1, 1]) g.box(x + s * .2 - .015, 0, z - .07, .03, .3, .14, INK); g.roundBox(x - .27, .18, z - .025, .54, .13, .05, PAPER, .01); for (let k = 0; k < 4; k++) g.beam(x - .22 + k * .13, .19, x - .17 + k * .13, .30, z, .054, .035, INK); }
function cono(g: Geo, x: number, z: number) { g.box(x - .07, 0, z - .07, .14, .02, .14, INK); g.cone(x, .02, z, .055, .21, ORANGE, 12); g.cyl(x, .09, z, .042, .035, PAPER, 12); }

/** What is wrong with a station, seen from the street, and what is there once it works. Local x starts at the station. */
const PIEZA: Record<Falta, (g: Geo, mal: boolean) => void> = {
  escalera: (g, mal) => { if (mal) valla(g, 1.4, 2.25); else maceta(g, 1.35, 2.2, 1); },
  ascensor: (g, mal) => {
    const c = mal ? BLUE : YEL; for (const x of [1.18, 1.62]) for (const z of [1.94, 2.36]) g.box(x - .02, 0, z - .02, .04, .86, .04, c); g.roundBox(1.12, .84, 1.88, .56, .07, .54, c, .02); g.box(1.12, 0, 1.88, .56, .03, .54, PALE);
    if (mal) { g.box(1.2, .06, 1.93, .4, .74, .02, PALE); g.beam(1.2, .12, 1.62, .72, 2.4, .03, .05, INK); g.beam(1.2, .72, 1.62, .12, 2.4, .03, .05, INK); valla(g, 1.4, 2.68); } else { g.box(1.2, .1, 1.93, .4, .7, .02, n('#7FA6E0'), true); g.box(1.2, .06, 1.98, .4, .05, .34, DEEP); g.box(1.28, .92, 2.42, .24, .14, .02, DEEP); g.box(1.38, .95, 2.445, .04, .08, .01, PAPER); }
  },
  banos: (g, mal) => { g.roundBox(1.08, 0, 1.9, .66, .62, .46, mal ? PALE : PAPER, .03); g.roundBox(1.02, .62, 1.84, .78, .07, .58, mal ? BLUE : ORANGE, .02); g.box(1.28, .02, 2.36, .22, .48, .02, mal ? BLUE : DEEP); g.box(1.55, .3, 2.36, .13, .16, .02, DEEP); g.box(1.6, .32, 2.375, .03, .11, .01, PAPER); if (mal) { g.beam(1.26, .14, 1.52, .4, 2.4, .03, .035, INK); g.beam(1.26, .4, 1.52, .14, 2.4, .03, .035, INK); } },
  camaras: (g, mal) => { g.cyl(1.4, 0, 2.15, .03, 1.15, n('#1B2A5E'), 10); g.box(1.3, 0, 2.05, .2, .05, .2, INK); for (const s of [-1, 1]) { if (mal && s > 0) { g.beam(1.4, 1.02, 1.56, .82, 2.15, .02, .02, INK); g.rbox(1.6, .72, 2.15, .24, .1, .1, 0, 0, -1.1, PALE); } else { g.box(1.4 + (s < 0 ? -.2 : 0), 1.02, 2.14, .2, .02, .02, INK); g.roundBox(1.4 + s * .28 - .13, .95, 2.09, .26, .11, .12, mal ? PALE : PAPER, .02); g.box(1.4 + s * .42 - .01, .98, 2.12, .02, .05, .05, mal ? INK : YEL, !mal); } } },
  luz: (g, mal) => { g.box(1.3, 0, 2.05, .2, .06, .2, INK); if (mal) { g.beam(1.4, 0, 1.62, 1.0, 2.15, .045, .045, BLUE); g.beam(1.6, .98, 1.9, .82, 2.15, .04, .04, BLUE); g.blob(1.93, .78, 2.15, .07, PALE, .8, 10); valla(g, 1.4, 2.62); } else { g.cyl(1.4, 0, 2.15, .028, 1.15, n('#1B2A5E'), 10); for (const s of [-1, 1]) { g.box(1.4 + (s < 0 ? -.26 : 0), 1.12, 2.135, .26, .03, .03, n('#1B2A5E')); g.blob(1.4 + s * .26, 1.05, 2.15, .085, n('#FFE28A'), .85, 14, true); } } },
  torniquetes: (g, mal) => { for (let k = 0; k < 3; k++) { const x = 1.08 + k * .3; g.roundBox(x, 0, 1.92, .1, .36, .42, mal ? PALE : YEL, .02); g.box(x + .02, .36, 2.0, .06, .02, .2, INK); if (k < 2) { if (mal) { g.beam(x + .1, .3, x + .26, .06, 2.12, .03, .025, INK); g.beam(x + .1, .28, x + .3, .3, 2.2, .03, .025, INK); } else for (const y of [.2, .28]) g.box(x + .1, y, 2.1, .15, .022, .022, INK); } } if (mal) cono(g, 1.26, 2.5); },
  agua: (g, mal) => { if (mal) { g.cyl(1.2, .004, 2.62, .42, .012, n('#7FA6E0'), 22); g.cyl(.86, .004, 2.8, .24, .012, n('#7FA6E0'), 18); g.cyl(1.55, .004, 2.42, .2, .012, n('#7FA6E0'), 16); for (let k = 0; k < 4; k++) g.capsule(1.12 + k * .19, .06 + (k % 2) * .09, 2.12, .065, .1, PALE); g.cyl(1.72, 0, 2.72, .08, .14, BLUE, 12); } else { g.box(.9, .004, 2.68, .7, .015, .13, INK); for (let k = 0; k < 9; k++) g.box(.93 + k * .075, .018, 2.69, .035, .008, .11, PALE); maceta(g, 1.4, 2.15, 2); } },
  gotera: (g, mal) => { if (mal) { for (const [x, z, r] of [[1.1, 2.1, .085], [1.42, 2.3, .075], [1.66, 2.02, .09]]) { g.cyl(x, 0, z, r, .16, DEEP, 14); g.cyl(x, .15, z, r * .85, .015, n('#7FA6E0'), 14); } g.cyl(1.36, .004, 2.56, .28, .012, n('#7FA6E0'), 18); valla(g, 1.4, 2.74); } else maceta(g, 1.38, 2.18, 3); },
  falla: (g, mal) => { if (mal) { for (const [x, z] of [[1.0, 2.55], [1.35, 2.7], [1.7, 2.5]]) cono(g, x, z); g.roundBox(1.1, 0, 1.95, .34, .26, .3, BLUE, .02); g.rbox(1.62, .1, 2.14, .3, .2, .26, 0, .4, .1, PALE); } else maceta(g, 1.38, 2.2, 1); },
};
/** Flowers: the sign that somebody looks after the place. */
function maceta(g: Geo, x: number, z: number, seed: number) { const r = rng(seed * 17 + 3); g.roundBox(x - .24, 0, z - .1, .48, .15, .2, ORANGE, .025); g.box(x - .21, .14, z - .075, .42, .015, .15, WOOD); for (let k = 0; k < 7; k++) { const a = x - .18 + k * .06, h = .1 + r.next() * .09; g.blob(a, .16 + h * .4, z + (r.next() - .5) * .07, .05, GREEN, 1.1, 8); g.blob(a, .17 + h, z + (r.next() - .5) * .08, .032, [YEL, CORAL, PAPER][k % 3], 1, 8); } }
/** Pennants from the roof of the entrance to the street lamp: put up the day the station works again. */
function banderines(g: Geo) { const pts: [number, number][] = []; for (let k = 0; k <= 16; k++) { const t = k / 16; pts.push([-2.05 + t * 1.3, 1.12 - Math.sin(t * Math.PI) * .2 - t * .0]); } for (let k = 0; k < 16; k++) g.beam(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], 2.86, .012, .012, INK); const C = [YEL, CORAL, PAPER, GREEN, ORANGE, n('#7E97CC')]; for (let k = 0; k < 8; k++) { const [x, y] = pts[k * 2 + 1]; g.cone(x, y - .15, 2.86, .045, -.0001 + .15, C[k % 6], 3); } g.cyl(-2.08, 0, 2.86, .022, 1.14, n('#1B2A5E'), 8); }

export class Averias {
  readonly group = new THREE.Group(); private mal: THREE.Object3D[] = []; private bien: THREE.Object3D[] = []; private tipo: (Falta | null)[];
  constructor(inicial: (Falta | null)[]) {
    this.tipo = inicial.map(() => null); inicial.forEach((f, i) => this.pone(i, f, f ?? 'gotera'));
  }
  /** Shows a station broken (with its own trouble) or cared for. */
  pone(i: number, falta: Falta | null, pieza: Falta = this.tipo[i] ?? 'gotera') {
    const x = stationX(i); if (falta) pieza = falta;
    if (!this.mal[i] || pieza !== this.tipo[i]) {
      for (const o of [this.mal[i], this.bien[i]]) if (o) { this.group.remove(o); o.traverse(c => (c as THREE.Mesh).geometry?.dispose()); }
      this.tipo[i] = pieza; this.mal[i] = arma(g => PIEZA[pieza](g, true)); this.bien[i] = arma(g => { PIEZA[pieza](g, false); maceta(g, -1.78, 3.22, i + 2); maceta(g, 1.95, 3.24, i + 5); banderines(g); }); for (const o of [this.mal[i], this.bien[i]]) { o.position.x = x; this.group.add(o); }
    }
    this.mal[i].visible = !!falta; this.bien[i].visible = !falta;
  }
}

/** A crew that fixes anything that is not an escalator: they come, they hammer, they celebrate. */
export class Cuadrilla {
  readonly group = new THREE.Group(); t = -1; private X = 0; private gente: { a: Person; x: number; z: number; f: number }[] = []; private utiles = arma(g => { for (const [x, z] of [[-.95, 3.12], [2.0, 3.0], [.55, 3.16]]) cono(g, x, z); g.roundBox(.86, 0, 2.86, .3, .16, .18, CORAL, .02); g.box(.96, .16, 2.94, .1, .03, .02, INK); g.box(1.9, 0, 2.28, .26, .2, .22, WOOD); g.box(1.94, .2, 2.32, .2, .14, .16, YEL); }, KEEP);
  private hecho = new Set<string>(); private cambia: () => void = () => {};
  /** Seconds from the arrival of the crew to the moment it works. */
  static LARGO = 4.4;
  constructor(private people: People, private bits: Bits, private shake: (k: number) => void) { this.utiles.visible = false; this.group.add(this.utiles); }
  empieza(i: number, cambia: () => void) {
    this.recoge(); this.X = stationX(i); this.t = 0; this.cambia = cambia; this.hecho.clear(); this.utiles.position.x = this.X; const X = this.X;
    ([[.86, 2.62, .5], [1.2, 2.78, Math.PI], [1.62, 2.72, Math.PI - .4], [1.95, 2.05, -Math.PI / 2]] as const).forEach(([x, z, f], k) => { const a = this.people.spawn(new THREE.Vector3(X + 3.2 + k * .3, 0, 3.3 + (k % 2) * .25), [], { puppet: true, tag: 'obra', keep: true, stance: 'idle', mask: wear(k % 2 ? 'longHair' : 'shortHair', 'helmet', 'vest', 'hammer'), tint: ['', '', '#F4A93A', '#2B3A78'] }); if (a) this.gente.push({ a, x: X + x, z, f }); });
  }
  private una(k: string, si: boolean, f: () => void) { if (si && !this.hecho.has(k)) { this.hecho.add(k); f(); } }
  recoge() { this.gente.forEach(q => (q.a.alive = false)); this.gente = []; this.utiles.visible = false; this.t = -1; }
  update(dt: number) {
    if (this.t < 0) return; this.t += dt; const t = this.t, { people, bits, X } = this;
    this.una('utiles', t > .5, () => { this.utiles.visible = true; bits.dust(X + 1, .02, 2.9, 10, .5); });
    for (const q of this.gente) { const ya = people.drive(q.a, q.x, q.z, 1.9, dt, q.f); q.a.stance = ya && t < Cuadrilla.LARGO ? 'work' : 'idle'; if (ya && t < Cuadrilla.LARGO && Math.random() < dt * 3.2) bits.sparks(X + 1.4 + (Math.random() - .5) * .5, .35 + Math.random() * .4, 2.3); }
    this.una('polvo', t > 3.3, () => { bits.dust(X + 1.4, .1, 2.2, 22, .7); bits.dust(X + 1.4, .5, 2.2, 14, .5); });
    this.una('listo', t > Cuadrilla.LARGO, () => { this.cambia(); this.shake(.6); bits.dust(X + 1.4, .05, 2.2, 30, .9); bits.confetti(X + 1.2, .5, 2.4, 110); this.gente.forEach((q, i) => people.gesture(q.a, 'cheer', 2, i * .08)); people.react(X, 2.4, 3.8, 'cheer', 2.2, .8); });
    if (t > 7.4) { this.utiles.visible = false; this.gente.forEach((q, k) => { q.a.puppet = false; q.a.mask &= ~(2 ** 12); q.a.route = [{ to: new THREE.Vector3(X + 2.72 + k * .1, 0, 3.4) }, { to: new THREE.Vector3(X + 2.72 + k * .1, 0, 9.8) }, { vanish: true }]; q.a.i = 0; }); this.gente = []; this.t = -1; }
  }
}
