import * as THREE from 'three';
import { CameraRig } from '../engine/camera';
import { Geo } from '../engine/geo';
import { updateSignals } from '../engine/traffic';
import { R1, SLICE_X0, SLICE_X1, SPACING, stationX, streetX } from '../world/config';
import { FRONT, KEEP_CLEAR, MAT, buildSurface } from '../world/surface';
import { recolor, useInks } from '../ink/palette';
import { FLAG, HOLE_DEPTH, PEN, PRINT, inkify, inkifyTree } from '../ink/material';
import { InkPipeline } from '../ink/pipeline';
import { bakeTextures, chunk } from '../ink/chunks';
import { buildHills } from '../ink/hills';
import { buildFront } from '../ink/front';
import { tileRoof } from '../ink/roof';
import { People, type Person } from '../ink/people';
import { Fleet } from '../ink/fleet';
import { Bits, Cloth, Fountain, Pigeons, Volley } from '../ink/toys';
import { Works } from '../ink/works';
import { Citizens, buildStairs } from '../ink/citizens';
import { Metro } from '../ink/metro';
import { Dogs } from '../ink/dogs';
import { wear } from '../ink/rig';
import { Averias, Cuadrilla } from './averias';
import { Abajo, LUGAR } from './abajo';
import { parteColor, type Estado } from './modelo';

export type Vista = 'arriba' | 'abajo';
export type Calidad = 'alta' | 'media' | 'baja';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const espera = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const suave = (k: number) => (k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
/** Stations whose trouble is the escalator: each one has a pit, a crane and a crew. */
const ESCALERAS = [7, 2, 14];
const CALIDAD: Record<Calidad, { ratio: number; sombra: number; gente: number; ocl: boolean; detalle: number }> = { alta: { ratio: 2, sombra: 3072, gente: 170, ocl: true, detalle: 1 }, media: { ratio: 1.5, sombra: 2048, gente: 140, ocl: true, detalle: 1 }, baja: { ratio: 1, sombra: 1024, gente: 85, ocl: false, detalle: 0 } };

/** The whole city in ink, above and below the street, and everything the game asks of it. */
export function creaCiudad(canvas: HTMLCanvasElement) {
  useInks(); Geo.lowDetail = Geo.crisp = true; FRONT.clear = true;
  for (const i of ESCALERAS) KEEP_CLEAR.push([stationX(i) - 1.9, 3.4, stationX(i) + 2.4, 6]); KEEP_CLEAR.push([streetX(8) + .55, 3.7, streetX(8) + 2.75, 7.3]);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.localClippingEnabled = true; renderer.autoClear = false; renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(), clock = { t: 0 };
  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; sun.shadow.camera.near = 1; sun.shadow.camera.far = 90; scene.add(sun, sun.target);
  for (const k of ['red', 'green', 'off'] as const) { MAT[k].color.set(k === 'off' ? '#CBD6EC' : k === 'red' ? '#131B3D' : '#F7C552'); inkify(MAT[k], FLAG.glow); }

  // ---------- above ----------
  const sup = buildSurface(), hills = buildHills(); recolor(sup.root);
  const tinta = new Map<string, THREE.MeshLambertMaterial>(); for (const p of sup.places) { const m = inkifyTree(p.group, FLAG.solid, true); if (m) tinta.set(p.id, m); } inkifyTree(sup.root);
  const plaza = { x0: streetX(6) + .3, x1: streetX(7) - .3, z0: R1.z0, z1: R1.z1 }, PX = (plaza.x0 + plaza.x1) / 2, PZ = (R1.z0 + R1.z1) / 2; PEN.uPlaza.value.set(PX, PZ);
  const lote = (i: number) => new THREE.Box3(new THREE.Vector3(streetX(i), 0, R1.z0), new THREE.Vector3(streetX(i + 1), 9, R1.z1));
  bakeTextures(sup.root, { plaza, stone: [lote(5), lote(7)] }); bakeTextures(hills, { plaza, stone: [] }); chunk(sup.decor, SPACING * 2, SLICE_X0);
  const front = buildFront(), stairs = buildStairs(); PEN.uLine.value.set(SLICE_X0, SLICE_X1); for (const o of [sup.root, front]) { o.scale.y = 1.2; o.updateMatrixWorld(true); }
  const roof = tileRoof(sup.places.find(p => p.id === 'municipio')!);
  sup.root.traverse(o => { if ((o as THREE.Mesh).isMesh && o.castShadow) (o as THREE.Mesh).customDepthMaterial = HOLE_DEPTH; });
  Geo.crisp = false;
  const bits = new Bits(), crowd = new People(380), taken = new Set<number>();
  crowd.solids.push([PX, PZ, .74]); for (const s of [[.9, .9], [-.9, .9], [.9, -.9], [-.9, -.9]]) crowd.solids.push([s[0] > 0 ? plaza.x0 + .12 + s[0] : plaza.x1 - .12 + s[0], s[1] > 0 ? R1.z0 + s[1] : R1.z1 + s[1], .1]);
  for (let i = 0; i <= 15; i++) crowd.solids.push([streetX(i) - .42, -1.45, .05], [streetX(i) + .42, 1.45, .05]);
  for (let i = 0; i <= 14; i++) { const a = streetX(i) + .42, b = streetX(i + 1) - .42; crowd.solids.push([a + .3, 2.95, .05], [b - .3, -1.55, .05], [stationX(i) + 1.04, 2.57, .14], [stationX(i) + 1.4, 2.15, .3]); if (i !== 6) crowd.solids.push([a + .6, -2.15, .07], [b - .6, -2.15, .07]); for (const x of [-.64, .6]) for (const z of [1.72, 2.6]) crowd.solids.push([stationX(i) + x, z, .05]); }
  const fleet = new Fleet(sup.crossings, x => taken.has(Math.round(x * 10))), city = new Citizens(crowd, sup.crossings, sup.root.userData.doors, clock, x => fleet.clear(x)), metro = new Metro(); metro.onArrive = i => city.train(i);
  const fb = new THREE.Box3().setFromObject(roof), flag = new Cloth((fb.min.x + fb.max.x) / 2, fb.max.y + 1.15, (fb.min.z + fb.max.z) / 2);
  const birds = new Pigeons(plaza, PX, PZ, 32), fountain = new Fountain(PX, PZ), volley = new Volley(crowd, streetX(8) + 1.62, 5.5); city.square(plaza, PX, PZ, birds);
  const X7 = stationX(7), dogs = new Dogs([[plaza.x0 + .3, plaza.x1 - .3, R1.z1 - .4, R1.z1 + .2], [stationX(5) - 2, stationX(5) + 2, -2.2, -1.8], [X7 - 2.2, X7 + 1.8, 5.2, 6.1], [streetX(9) - 2, streetX(9) - .6, 3.8, 6], [stationX(5) - 2, stationX(6) + 2, 6.4, 6.9], [stationX(9) - 2, stationX(9) + 2, 2.7, 3.2], [stationX(3) - 2, stationX(3) + 2, 2.7, 3.2], [stationX(12) - 2, stationX(12) + 2, 2.7, 3.2], [stationX(0) - 2, stationX(0) + 2, 2.7, 3.2]], birds);
  let shakeK = 0; const shake = (k: number) => { if (!calm.matches) shakeK = Math.min(1.4, shakeK + k); };
  const obras = new Map<number, Works>(); ESCALERAS.forEach((i, k) => obras.set(i, new Works(stationX(i), { people: crowd, fleet, bits, shake }, k, i === 7)));
  const averias = new Averias(Array.from({ length: 15 }, () => null)), cuadrilla = new Cuadrilla(crowd, bits, shake);
  const arriba = new THREE.Group(); arriba.add(sup.root, hills, front, roof, stairs, crowd.group, fleet.group, flag.group, birds.mesh, fountain.mesh, volley.group, city.group, metro.mesh, dogs.mesh, averias.group, cuadrilla.group, ...[...obras.values()].map(w => w.group)); scene.add(arriba, bits.group);

  // ---------- below ----------
  const sub = new Abajo(); sub.group.visible = false; scene.add(sub.group);

  // ---------- printed neighbourhoods ----------
  PRINT.uGrid.value.set(stationX(0), SPACING); PEN.uSpread.value = .5; const print = PRINT.uPr.value; print.forEach((v, i) => v.set(stationX(i), .3, -3)); const meta = print.map(() => -3);
  /** Colour reaches further when the neighbours have it too. */
  const radio = (ok: boolean[], i: number) => (!ok[i] ? -3 : ok.every(Boolean) ? 16 : 3.7 + (i === 0 || ok[i - 1] ? 1.3 : 0) + (i === 14 || ok[i + 1] ? 1.3 : 0));

  // ---------- camera and sheet ----------
  const rig = new CameraRig(renderer.domElement, { x0: SLICE_X0 + 3, x1: SLICE_X1 - 3, z0: -6, z1: 9 }, 29); rig.zmin = .6; rig.frustum = 16;
  const ink = new InkPipeline(renderer), snap = new InkPipeline(renderer); let calidad: Calidad = 'alta', ratio = 1;
  const resize = () => { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); ink.setSize(innerWidth, innerHeight, ratio); rig.resize(innerWidth, innerHeight); }; addEventListener('resize', resize);
  function ponCalidad(q: Calidad) { calidad = q; const c = CALIDAD[q]; ratio = q === 'baja' ? 1 : devicePixelRatio < 1.5 ? 1.5 : Math.min(devicePixelRatio, c.ratio); sun.shadow.mapSize.set(c.sombra, c.sombra); sun.shadow.map?.dispose(); sun.shadow.map = null; city.people = c.gente; ink.occlusion = c.ocl; ink.detail = c.detalle; resize(); }
  rig.target.set(stationX(6) + 1.7, 0, .4); rig.zoom = 1; ponCalidad('alta');
  const esquina = new THREE.Vector3(), dir = new THREE.Vector3(), tip = new THREE.Vector3();
  function suelo(cam: THREE.OrthographicCamera, pad: number) {
    const v = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }; cam.updateMatrixWorld(); cam.getWorldDirection(dir);
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const h of [0, 3]) { esquina.set(x, y, 0).unproject(cam); esquina.addScaledVector(dir, (h - esquina.y) / dir.y); v.x0 = Math.min(v.x0, esquina.x); v.x1 = Math.max(v.x1, esquina.x); v.z0 = Math.min(v.z0, esquina.z); v.z1 = Math.max(v.z1, esquina.z); }
    v.x0 -= pad; v.x1 += pad; v.z0 -= pad; v.z1 += pad; return v;
  }
  /** The shadow map covers what is on screen and moves in whole texels, so edges stay still. */
  const SUN = new THREE.Vector3(-19.8, 28.6, 17.6).normalize(), SX = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), SUN).normalize(), SY = new THREE.Vector3().crossVectors(SUN, SX);
  function sol(cam: THREE.OrthographicCamera) {
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9; cam.updateMatrixWorld(); cam.getWorldDirection(dir);
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const h of [0, 2.5]) { esquina.set(x, y, 0).unproject(cam); esquina.addScaledVector(dir, (h - esquina.y) / dir.y); const p = esquina.dot(SX), q = esquina.dot(SY); a = Math.min(a, p); b = Math.max(b, p); c = Math.min(c, q); d = Math.max(d, q); }
    const w = Math.ceil((b - a) / 3 + .3) * 3, h = Math.ceil((d - c) / 3 + .3) * 3, k = sun.shadow.camera, tx = w / sun.shadow.mapSize.x, ty = h / sun.shadow.mapSize.y;
    if (k.right !== w / 2 || k.top !== h / 2) { k.left = -w / 2; k.right = w / 2; k.top = h / 2; k.bottom = -h / 2; k.updateProjectionMatrix(); }
    sun.target.position.set(0, 0, 0).addScaledVector(SX, Math.round((a + b) / 2 / tx) * tx).addScaledVector(SY, Math.round((c + d) / 2 / ty) * ty); sun.position.copy(sun.target.position).addScaledVector(SUN, 45); sun.target.updateMatrixWorld();
  }
  function tween(ms: number, f: (k: number) => void) { return new Promise<void>(done => { const t0 = performance.now(), s = () => { const k = Math.min(1, (performance.now() - t0) / (calm.matches ? 1 : ms)); f(k); if (k < 1) requestAnimationFrame(s); else done(); }; s(); }); }

  // ---------- places ----------
  const PUNTO: Record<string, { x: number; y: number; z: number; mira: [number, number, number] }> = {};
  for (const p of sup.places) { const st = p.id.startsWith('st'), a = p.anchor; PUNTO[p.id] = { x: a.x, y: st ? 1.75 : a.y * 1.2 + .2, z: a.z, mira: st ? [a.x + .1, 2.3, 1.5] : p.id === 'municipio' ? [a.x, -4.6, 1.15] : p.id === 'terminal' ? [a.x + 1.6, -2.2, 1.2] : [a.x, -2.4, 1.2] }; }
  for (const k of ['taller', 'bodega', 'control'] as const) PUNTO[k] = { x: LUGAR[k].x + LUGAR[k].w / 2, y: 1.7, z: 4.2, mira: [LUGAR[k].x + LUGAR[k].w / 2, 4.6, k === 'control' ? 1.5 : 1.28] };
  let vista: Vista = 'arriba', cambiando: Promise<void> | null = null; const deAbajo = (id: string) => id === 'taller' || id === 'bodega' || id === 'control';
  let nocheMeta = 0;
  /** The pits of the stairs are cut in the street, not in the floor of the station below. */
  const pozos = PEN.uHole.value.map(v => v.clone()), capa = (b: boolean) => { arriba.visible = !b; sub.group.visible = b; PEN.uHole.value.forEach((v, i) => (b ? v.set(1, 1, -1, -1) : v.copy(pozos[i]))); PEN.uLine.value.set(b ? 1 : SLICE_X0, b ? -1 : SLICE_X1); };
  const bordes = (b: boolean) => { rig.bounds.x0 = SLICE_X0 + (b ? 8 : 3); rig.bounds.x1 = SLICE_X1 - (b ? 8 : 3); rig.bounds.z0 = b ? -1.5 : -6; rig.bounds.z1 = b ? 5.5 : 9; };
  function ponVista(v: Vista) {
    if (v === vista) return cambiando ?? Promise.resolve();
    return (cambiando = (async () => {
      await tween(240, k => { ink.flash = k; }); vista = v; const b = v === 'abajo'; capa(b); bordes(b); rig.target.x = Math.max(rig.bounds.x0, Math.min(rig.bounds.x1, rig.target.x)); rig.target.z = Math.max(rig.bounds.z0, Math.min(rig.bounds.z1, rig.target.z)); rig.apply(); marcado = resaltado = null; sub.foco = rig.target.x; if (b) sub.puebla(); api.onVista(v);
      await tween(320, k => { ink.flash = 1 - k; }); ink.flash = 0; cambiando = null;
    })());
  }
  async function irA(id: string, ms = 1100, zoom?: number) { const p = PUNTO[id]; if (!p) return; const v: Vista = deAbajo(id) ? 'abajo' : id.startsWith('st') ? vista : 'arriba'; if (v !== vista) { const g = ponVista(v); await espera(calm.matches ? 0 : 240); rig.target.x = p.mira[0]; rig.apply(); void g; } rig.flyTo(p.mira[0], v === 'abajo' && id.startsWith('st') ? .6 : p.mira[1], zoom ?? p.mira[2], ms, 0); await espera(calm.matches ? 0 : ms); }
  const enPantalla = (id: string) => { const p = PUNTO[id]; tip.set(p.x, vista === 'abajo' && id.startsWith('st') ? 2.1 : p.y, p.z).project(rig.camera); return { x: (tip.x + 1) / 2 * innerWidth, y: (1 - tip.y) / 2 * innerHeight, visible: tip.x > -1.02 && tip.x < 1.02 && tip.y > -1 && tip.y < 1.02 && deAbajo(id) === (vista === 'abajo') || (id.startsWith('st') && tip.x > -1.02 && tip.x < 1.02) }; };
  let marcado: string | null = null, resaltado: string | null = null;
  const pinta = () => { tinta.forEach((m, id) => { m.userData.ink.value = id === marcado ? FLAG.focus : id === resaltado ? FLAG.hover : FLAG.solid; }); ink.hasFocus = !!marcado && vista === 'arriba'; };
  const ray = new THREE.Raycaster(), en = new THREE.Vector2(), hitsArriba = sup.places.flatMap(p => p.hit);
  function lugarEn(x: number, y: number): string | null { en.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(en, rig.camera); const h = ray.intersectObjects(vista === 'arriba' ? hitsArriba : sub.toca, false)[0]; return h ? (h.object.userData.place ?? h.object.userData.lugar) as string : null; }
  /** Things that answer when you touch them, just for fun. */
  function toca(cx: number, cy: number) {
    for (const w of obras.values()) if (w.mode === 'fix' && w.t < Works.LONG) { w.pace = 3; return 'obra'; }
    const P = vista === 'arriba' ? crowd : sub.gente; let quien: Person | null = null, bd = 24;
    for (const a of P.agents) { if (!a.alive || a.pos.y < -.2) continue; tip.set(a.pos.x, a.pos.y + .3, a.pos.z).project(rig.camera); const d = Math.hypot((tip.x + 1) / 2 * innerWidth - cx, (1 - tip.y) / 2 * innerHeight - cy); if (d < bd) { bd = d; quien = a; } }
    if (quien && quien.tag !== 'obra') { P.gesture(quien, 'wave', 1.6); if (!quien.walking) quien.heading = .4; return 'persona'; }
    if (vista === 'abajo') return null; const g = rig.groundAt(cx, cy); if (birds.scare(g.x, g.z, 1.1)) return 'palomas';
    ray.setFromCamera(new THREE.Vector2(cx / innerWidth * 2 - 1, 1 - cy / innerHeight * 2), rig.camera); const h = ray.intersectObjects([sup.decor, front], true)[0], tx = h && (h.object as THREE.Mesh).geometry.getAttribute('aTex'); if (h?.face && tx?.getX(h.face.a) === 7) { bits.leaves(h.point.x, h.point.y, h.point.z, 14); return 'árbol'; } return null;
  }

  // ---------- the city follows the accounts ----------
  let estado: Estado | null = null;
  function refleja(s: Estado, golpe = false) {
    estado = s; const ok = s.est.map(e => !e.falta); ok.forEach((_, i) => { meta[i] = radio(ok, i); if (golpe) print[i].z = meta[i]; });
    s.est.forEach((e, i) => { const w = obras.get(i); if (w && (e.falta === 'escalera' || !e.falta)) { if (golpe) { if (e.falta) { if (w.mode !== 'none') w.reset(); } else if (w.mode !== 'done') repara(w); } } if (golpe || !cuidando.has(i)) averias.pone(i, w ? (e.falta === 'falla' ? 'falla' : null) : e.falta, w ? 'falla' : undefined); });
    PRINT.uHill.value = Math.max(0, (parteColor(s) - .5) * 1.9); city.happy = Math.min(.95, s.gente / 90); city.people = Math.round(CALIDAD[calidad].gente * Math.max(.6, Math.min(1.15, s.pasajeros / 215))); Metro.EVERY = s.frec; sub.trenes.salud = s.trenes / 100; sub.repuestos(s.repuestos); sub.lleno = Math.max(.15, Math.min(1, (s.pasajeros - 150) / 90)); sub.mant = s.mant;
  }
  /** An escalator that was already fixed when the game was saved. */
  function repara(w: Works) { w.reset(); w.stairs.mend(); w.stairs.set(true); w.stairs.speed = .3; w.mode = 'done'; w.physics.things.forEach(t => (t.die = 0)); }
  const cuidando = new Set<number>();
  /** Colour reaches a neighbourhood: a wave that makes the houses hop, throws paper in the air and wakes everybody up. */
  async function ola(i: number, fuerza = 1) {
    if (!estado) return; const ok = estado.est.map(e => !e.falta), r = radio(ok, i) + 1.2, W = PEN.uWave.value, x = stationX(i), z = .3, done = new Set<unknown>(), sp = PEN.uSpread.value; let last = 0; shake(.7 * fuerza); ok.forEach((_, k) => { if (k !== i) meta[k] = radio(ok, k); });
    await tween(2300, k => {
      const R = -1 + suave(k) * r; print[i].z = R; W.set(x, z, Math.max(0, R + .3), calm.matches ? 0 : 1); if (R > .4 && clock.t - last > .03) { last = clock.t; for (let j = 0; j < 5; j++) { const a = Math.random() * 6.283; bits.spray(x + Math.cos(a) * R, z + Math.sin(a) * R / sp); } }
      for (const a of crowd.agents) { if (!a.alive || done.has(a)) continue; const d = Math.hypot(a.pos.x - x, (a.pos.z - z) * sp); if (d < R + .2) { done.add(a); if (Math.random() < .45 && a.tag !== 'cancha' && Math.abs(a.pos.z) > 1.45 && a.pos.y > -.02) crowd.gesture(a, 'cheer', 1.1 + Math.random()); } } if (Math.abs(Math.hypot(PX - x, (PZ - z) * sp) - R) < .4) birds.scare(PX, PZ, 3);
    });
    meta[i] = radio(ok, i); void tween(1800, k => { W.z = r - .7 + k * 5; W.w = calm.matches ? 0 : 1 - k; });
  }
  /** Repairs a station in front of the player. Resolves when the neighbourhood has its colour. */
  async function arregla(i: number, opts: { ritmo?: number; vuela?: boolean; escalera?: boolean } = {}) {
    if (vista !== 'arriba') await ponVista('arriba'); const w = obras.get(i), x = stationX(i); cuidando.add(i);
    if (w && opts.escalera) { rig.flyTo(x + .35, 2.7, 1.75, 1200, 0); if (w.mode === 'sign' || w.mode === 'done') w.reset(); w.fix(); w.pace = opts.ritmo ?? 1.7; await hasta(() => w.t >= Works.LONG); w.pace = 1; }
    else { rig.flyTo(x + .5, 2.2, 1.9, 1100, 0); await espera(calm.matches ? 0 : 500); let ya = false; cuadrilla.empieza(i, () => { ya = true; averias.pone(i, null); }); await hasta(() => ya); await espera(calm.matches ? 0 : 450); }
    rig.flyTo(x, 1.4, 1.25, 1700, 0); await ola(i); cuidando.delete(i); if (estado) refleja(estado);
  }
  const hasta = (f: () => boolean) => new Promise<void>(done => { const s = () => (f() ? done() : void setTimeout(s, 40)); s(); });
  /** A station breaks: its colour drains away. */
  async function dana(i: number) { if (!estado) return; refleja(estado); shake(1); bits.dust(stationX(i), .1, 2.2, 40, 1.2, '#CBD6EC'); await tween(1500, k => { print[i].z = Math.max(-3, 5 * (1 - k) - 3 * k); }); }
  let marcha: Person[] = [];
  function protesta(id: string | null) { marcha.forEach(a => { a.puppet = false; a.route = [{ vanish: true }]; a.i = 0; }); marcha = []; if (!id) return; const p = PUNTO[id], z = id.startsWith('st') ? 4.2 : p.z + 1.6; for (let k = 0; k < 16; k++) { const a = crowd.spawn(new THREE.Vector3(p.x - 1.6 + (k % 6) * .42 + Math.random() * .1, 0, z + Math.floor(k / 6) * .38), [], { puppet: true, tag: 'protesta', mask: wear(k % 2 ? 'longHair' : 'shortHair', 'placard', ...(k % 3 ? [] : ['cap'] as const)), stance: k % 4 ? 'placard' : 'angry' }); if (a) { a.heading = .2; marcha.push(a); } } }
  function fiesta(id = 'municipio', s = 4) { const p = PUNTO[id], t0 = performance.now(), f = () => { bits.confetti(p.x + (Math.random() - .5) * 5, 1.6, p.z + 3 + Math.random() * 3, 60); crowd.react(p.x, p.z + 4, 6, 'cheer', 2, .7); if (performance.now() - t0 < s * 1000) setTimeout(f, 650); }; f(); }

  // ---------- light and weather ----------
  async function noche(si: boolean, ms = 1200) { const a = ink.night, b = si ? 1 : 0; nocheMeta = b; if (a === b) return; await tween(ms, k => { ink.night = a + (b - a) * suave(k); }); }
  let lluviaMeta = 0; const lluvia = (si: boolean) => { lluviaMeta = si ? 1 : 0; };
  /** The photo on the front page is taken in the city as you left it. */
  function foto(id: string, w = 1100, h = 649) {
    const p = PUNTO[id] ?? PUNTO.st6, b = deAbajo(id), vb = sub.group.visible; capa(b); const st = id.startsWith('st'), alto = b ? 2.1 : st ? 1.71 : id === 'municipio' ? 2.7 : 2.4, ancho = alto * w / h;
    const cam = new THREE.OrthographicCamera(-ancho, ancho, alto, -alto, 1, 160), e = 24 * Math.PI / 180, y = 21 * Math.PI / 180, t = b ? new THREE.Vector3(p.x, .7, 4.9) : st ? new THREE.Vector3(p.x - .1, .55, 2.6) : new THREE.Vector3(p.x, p.y * .42, p.z + 1.4); cam.position.set(Math.sin(y) * Math.cos(e), Math.sin(e), Math.cos(y) * Math.cos(e)).multiplyScalar(80).add(t); cam.lookAt(t); cam.updateMatrixWorld();
    if (b) { const f = sub.foco; sub.foco = p.x; sub.puebla(); sub.update(0, suelo(cam, .5)); sub.foco = f; } else crowd.update(0, suelo(cam, .5)); sol(cam); snap.night = 0; snap.rain = b ? 0 : ink.rain; snap.time = ink.time; Object.assign(snap.settings, ink.settings, { line: .8 }); const foco = marcado; marcado = null; pinta(); snap.hasFocus = false; const c = snap.still(scene, cam, w, h); marcado = foco; pinta(); capa(vb); return c;
  }

  // ---------- every frame ----------
  const NADA = { x0: 1, x1: 0, z0: 1, z1: 0 }; let ritmo = 1;
  function simula(dt: number, v?: { x0: number; x1: number; z0: number; z1: number }) {
    clock.t += dt; updateSignals(sup.crossings, clock.t); taken.clear(); for (const a of crowd.agents) if (a.alive && Math.abs(a.pos.z) < 1.25) for (const c of sup.crossings) if (Math.abs(a.pos.x - c.x) < .5) taken.add(Math.round(c.x * 10));
    fleet.update(dt, clock.t); city.update(dt); metro.update(dt); dogs.update(dt, crowd); for (const w of obras.values()) w.update(dt); cuadrilla.update(dt); volley.update(dt); crowd.rain = ink.rain; crowd.small = rig.zoom * innerHeight * ratio < 2300; crowd.update(dt, v); birds.update(dt, crowd);
  }
  let inset = 0;
  function cuadro(now: number, real: number) {
    const dt = real * ritmo; rig.tick(now, real); city.focusX = sub.foco = rig.target.x; const k = 1 - Math.exp(-real * 5); rig.inset += (inset - rig.inset) * k; if (Math.abs(inset - rig.inset) > 1e-4) rig.apply();
    ink.rain += Math.max(-real * .5, Math.min(real * .5, lluviaMeta - ink.rain)); print.forEach((p, i) => { if (!cuidando.has(i)) p.z += Math.max(-real * 4, Math.min(real * 2.4, meta[i] - p.z)); });
    const v = suelo(rig.camera, 1.2); if (vista === 'arriba') { simula(dt, v); flag.update(dt); fountain.update(dt); } else { for (let q = 0, m = Math.min(3, Math.ceil(dt / .05)); q < m; q++) sub.update(dt / m, v); sub.gente.small = rig.zoom * innerHeight * ratio < 2300; }
    bits.update(dt); ink.time = calm.matches ? 0 : clock.t + (vista === 'abajo' ? now / 1000 % 1e3 : 0); PEN.uWind.value = 1 + ink.rain * .9; PEN.uCloud.value = vista === 'arriba' ? 1 : 0; const llueve = ink.rain; if (vista === 'abajo') ink.rain = 0; const no = ink.night; if (vista === 'abajo') ink.night = Math.max(no, api.nocheAbajo);
    if (shakeK > .004) { const p = now / 1000 * 47, a = shakeK * shakeK * .07 / rig.zoom; rig.camera.position.x += Math.sin(p) * a; rig.camera.position.y += Math.sin(p * 1.31 + 1) * a; shakeK *= Math.exp(-real * 6.5); if (shakeK <= .004) rig.apply(); }
    sol(rig.camera); ink.render(scene, rig.camera); ink.rain = llueve; ink.night = no; if (shakeK > .004) rig.apply();
  }
  const api = {
    renderer, scene, rig, ink, snap, crowd, sub, obras, bits, city, fleet, birds, print, LARGO_OBRA: Works.LONG, nocheAbajo: 0,
    get vista() { return vista; }, get calidad() { return calidad; }, get ratio() { return ratio; }, get noche() { return nocheMeta; }, onVista: (_: Vista) => {},
    ponVista, ponCalidad, irA, enPantalla, lugarEn, toca, refleja, arregla, dana, ola, protesta, fiesta, nochea: noche, lluvia, foto, cuadro, tween, shake, hasta,
    marca(id: string | null) { marcado = id; pinta(); }, resalta(id: string | null) { if (id !== resaltado) { resaltado = id; pinta(); } }, ponInset(v: number) { inset = v; }, ponRitmo(v: number) { ritmo = v; },
    letrero() { const w = obras.get(7)!; if (w.mode !== 'none') w.reset(); w.post(); return w; }, limpiaLetrero() { const w = obras.get(7)!; if (w.mode === 'sign') w.reset(); },
    calienta(n = 900) { for (let k = 0; k < n; k++) simula(.05, NADA); },
  };
  return api;
}
export type Ciudad = ReturnType<typeof creaCiudad>;
