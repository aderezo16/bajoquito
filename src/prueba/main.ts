import '@fontsource/league-gothic/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-sans/latin-700.css';
import './style.css';
import * as THREE from 'three';
import { CameraRig } from '../engine/camera';
import { Geo } from '../engine/geo';
import { updateSignals } from '../engine/traffic';
import { R1, SLICE_X0, SLICE_X1, SPACING, stationX, streetX } from '../world/config';
import { KEEP_CLEAR, MAT, buildSurface } from '../world/surface';
import { recolor, useInks } from '../ink/palette';
import { FLAG, HOLE_DEPTH, PEN, PRINT, inkify, inkifyTree } from '../ink/material';
import { INK_DEFAULT, InkPipeline } from '../ink/pipeline';
import { bakeTextures, chunk } from '../ink/chunks';
import { buildHills } from '../ink/hills';
import { buildFront } from '../ink/front';
import { tileRoof } from '../ink/roof';
import { People } from '../ink/people';
import { Fleet } from '../ink/fleet';
import { Bits, Cloth, Fountain, Pigeons, Volley } from '../ink/toys';
import { Works } from '../ink/works';
import { Citizens, buildStairs } from '../ink/citizens';
import { Metro } from '../ink/metro';
import { Dogs } from '../ink/dogs';
import { Look, Who, buildPortrait } from '../ink/portrait';
import { Hud, type State } from '../juego/tablero';
import { TEXT } from './text';

/** «Tinta viva» moving: the real city, people and buses drawn in ink, with one decision from start to front page. */
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const ALAMEDA = 7, X7 = stationX(ALAMEDA);

// ---------- the city ----------
useInks();
Geo.lowDetail = Geo.crisp = true;
KEEP_CLEAR.push([X7 - 1.9, 3.4, X7 + 2.4, 6.0], [streetX(8) + .55, 3.7, streetX(8) + 2.75, 7.3]);
const renderer = new THREE.WebGLRenderer({ canvas: $<HTMLCanvasElement>('scene'), antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.localClippingEnabled = true; renderer.autoClear = false;
renderer.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene(), clock = { t: 0 };
const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.camera.near = 1; sun.shadow.camera.far = 90;
scene.add(sun, sun.target);
for (const k of ['red', 'green', 'off'] as const) { MAT[k].color.set(k === 'off' ? '#CBD6EC' : k === 'red' ? '#131B3D' : '#F7C552'); inkify(MAT[k], FLAG.glow); }
const sup = buildSurface(), hills = buildHills();
recolor(sup.root);
const focusMats = new Map<string, THREE.MeshLambertMaterial>();
for (const p of sup.places) { const m = inkifyTree(p.group, FLAG.solid, true); if (m) focusMats.set(p.id, m); }
inkifyTree(sup.root);
const plaza = { x0: streetX(6) + .3, x1: streetX(7) - .3, z0: R1.z0, z1: R1.z1 }, PX = (plaza.x0 + plaza.x1) / 2, PZ = (R1.z0 + R1.z1) / 2; PEN.uPlaza.value.set(PX, PZ);
const lot = (i: number) => new THREE.Box3(new THREE.Vector3(streetX(i), 0, R1.z0), new THREE.Vector3(streetX(i + 1), 9, R1.z1));
bakeTextures(sup.root, { plaza, stone: [lot(5), lot(7)] }); bakeTextures(hills, { plaza, stone: [] });
chunk(sup.decor, SPACING * 2, SLICE_X0);
const front = buildFront(), stairs = buildStairs(); PEN.uLine.value.set(SLICE_X0, SLICE_X1); for (const o of [sup.root, front]) { o.scale.y = 1.2; o.updateMatrixWorld(true); }     // doors taller than the people who use them
const municipio = sup.places.find(p => p.id === 'municipio')!, roof = tileRoof(municipio);
scene.add(sup.root, hills, front, roof, stairs);
sup.root.traverse(o => { if ((o as THREE.Mesh).isMesh && o.castShadow) (o as THREE.Mesh).customDepthMaterial = HOLE_DEPTH; });

// ---------- everything that moves ----------
Geo.crisp = false;
const bits = new Bits(), crowd = new People(360), taken = new Set<number>();
crowd.solids.push([PX, PZ, .74]); for (const s of [[.9, .9], [-.9, .9], [.9, -.9], [-.9, -.9]]) crowd.solids.push([s[0] > 0 ? plaza.x0 + .12 + s[0] : plaza.x1 - .12 + s[0], s[1] > 0 ? R1.z0 + s[1] : R1.z1 + s[1], .1]);
for (let i = 0; i <= 15; i++) crowd.solids.push([streetX(i) - .42, -1.45, .05], [streetX(i) + .42, 1.45, .05]);
for (let i = 0; i <= 14; i++) { const a = streetX(i) + .42, b = streetX(i + 1) - .42; crowd.solids.push([a + .3, 2.95, .05], [b - .3, -1.55, .05], [stationX(i) + 1.04, 2.57, .14]); if (i !== 6) crowd.solids.push([a + .6, -2.15, .07], [b - .6, -2.15, .07]); for (const x of [-.64, .6]) for (const z of [1.72, 2.6]) crowd.solids.push([stationX(i) + x, z, .05]); }
const fleet = new Fleet(sup.crossings, x => taken.has(Math.round(x * 10)));
const city = new Citizens(crowd, sup.crossings, sup.root.userData.doors, clock, x => fleet.clear(x)), metro = new Metro(); metro.onArrive = i => city.train(i);
const flagBox = new THREE.Box3().setFromObject(roof), flag = new Cloth((flagBox.min.x + flagBox.max.x) / 2, flagBox.max.y + 1.15, (flagBox.min.z + flagBox.max.z) / 2);
const birds = new Pigeons(plaza, PX, PZ, 32), fountain = new Fountain(PX, PZ), volley = new Volley(crowd, streetX(8) + 1.62, 5.5);
city.square(plaza, PX, PZ, birds);
const dogs = new Dogs([[plaza.x0 + .3, plaza.x1 - .3, R1.z1 - .4, R1.z1 + .2], [stationX(5) - 2, stationX(5) + 2, -2.2, -1.8], [X7 - 2.2, X7 + 1.8, 5.2, 6.1], [streetX(9) - 2, streetX(9) - .6, 3.8, 6], [stationX(5) - 2, stationX(6) + 2, 6.4, 6.9], [stationX(9) - 2, stationX(9) + 2, 2.7, 3.2], [stationX(3) - 2, stationX(3) + 2, 2.7, 3.2]], birds);
let shakeK = 0; const shake = (k: number) => { if (!calm.matches) shakeK = Math.min(1.4, shakeK + k); };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const works = new Works(X7, { people: crowd, fleet, bits, shake });
scene.add(crowd.group, fleet.group, bits.group, flag.group, birds.mesh, fountain.mesh, volley.group, works.group, city.group, metro.mesh, dogs.mesh);

// printed neighbourhoods: what you inherit has colour, the rest is one blue ink
PRINT.uGrid.value.set(stationX(0), SPACING);
const print = PRINT.uPr.value;
print.forEach((v, i) => v.set(stationX(i), -2.6, -3));
const INHERIT: [number, number, number, number][] = [[6, 0, -4.6, 4.3], [3, 0, -3.4, 3.8], [12, 0, -3.4, 4.4]];
function resetPrint() { print.forEach(v => (v.z = -3)); for (const [i, dx, z, r] of INHERIT) print[i].set(stationX(i) + dx, z, r); }
resetPrint();

// ---------- camera, sheet and quality ----------
const rig = new CameraRig(renderer.domElement, { x0: SLICE_X0 + 3, x1: SLICE_X1 - 3, z0: -6, z1: 9 }, 29);
rig.zmin = .6; rig.frustum = 16;
const ink = new InkPipeline(renderer), snap = new InkPipeline(renderer);
type Quality = 'alta' | 'media' | 'baja';
const QUALITY: Record<Quality, { ratio: number; shadow: number; people: number; occl: boolean; detail: number }> = { alta: { ratio: 2, shadow: 3072, people: 170, occl: true, detail: 1 }, media: { ratio: 1.5, shadow: 2048, people: 140, occl: true, detail: 1 }, baja: { ratio: 1, shadow: 1024, people: 85, occl: false, detail: 0 } };
let quality: Quality = 'alta', ratio = 1;
function setQuality(q: Quality) {
  quality = q; const c = QUALITY[q]; ratio = q === 'baja' ? 1 : devicePixelRatio < 1.5 ? 1.5 : Math.min(devicePixelRatio, c.ratio);
  sun.shadow.mapSize.set(c.shadow, c.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; city.people = c.people; ink.occlusion = c.occl; ink.detail = c.detail; $<HTMLSelectElement>('calidad').value = q; resize();
}
function resize() { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); ink.setSize(innerWidth, innerHeight, ratio); rig.resize(innerWidth, innerHeight); }
addEventListener('resize', resize);
rig.target.set(stationX(6) + 1.7, 0, .4); rig.zoom = 1; setQuality('alta');

/** Ground covered by a camera, with room for what sticks out of the frame. */
const corner = new THREE.Vector3(), dir = new THREE.Vector3();
function groundView(cam: THREE.OrthographicCamera, pad: number) {
  const v = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }; cam.updateMatrixWorld(); cam.getWorldDirection(dir);
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const h of [0, 3]) { corner.set(x, y, 0).unproject(cam); corner.addScaledVector(dir, (h - corner.y) / dir.y); v.x0 = Math.min(v.x0, corner.x); v.x1 = Math.max(v.x1, corner.x); v.z0 = Math.min(v.z0, corner.z); v.z1 = Math.max(v.z1, corner.z); }
  v.x0 -= pad; v.x1 += pad; v.z0 -= pad; v.z1 += pad; return v;
}
/** The shadow map only covers what is on screen, and moves in whole texels so edges stay still. */
const SUN = new THREE.Vector3(-19.8, 28.6, 17.6).normalize(), SX = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), SUN).normalize(), SY = new THREE.Vector3().crossVectors(SUN, SX);
function aimSun(cam: THREE.OrthographicCamera) {
  let a = 1e9, b = -1e9, c = 1e9, d = -1e9; cam.updateMatrixWorld(); cam.getWorldDirection(dir);
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const h of [0, 2.5]) { corner.set(x, y, 0).unproject(cam); corner.addScaledVector(dir, (h - corner.y) / dir.y); const p = corner.dot(SX), q = corner.dot(SY); a = Math.min(a, p); b = Math.max(b, p); c = Math.min(c, q); d = Math.max(d, q); }
  const w = Math.ceil((b - a) / 3 + .3) * 3, h = Math.ceil((d - c) / 3 + .3) * 3, k = sun.shadow.camera, tx = w / sun.shadow.mapSize.x, ty = h / sun.shadow.mapSize.y;
  if (k.right !== w / 2 || k.top !== h / 2) { k.left = -w / 2; k.right = w / 2; k.top = h / 2; k.bottom = -h / 2; k.updateProjectionMatrix(); }
  sun.target.position.set(0, 0, 0).addScaledVector(SX, Math.round((a + b) / 2 / tx) * tx).addScaledVector(SY, Math.round((c + d) / 2 / ty) * ty); sun.position.copy(sun.target.position).addScaledVector(SUN, 45); sun.target.updateMatrixWorld();
}

// ---------- people of the strip: a few stills of each, so they blink and talk ----------
const stills = new Map<string, HTMLCanvasElement>();
function face(who: Who, l: Look) {
  const k = who + +l.smile + +!!l.blink + +!!l.talk; let c = stills.get(k);
  if (!c) { const p = buildPortrait(who, l), d = PEN.uDetail.value; snap.night = 0; snap.rain = 0; Object.assign(snap.settings, { line: .9, dot: 1, shade: 1 }); c = snap.still(p.scene, p.cam, 640, 640, true); PEN.uDetail.value = d; stills.set(k, c); p.scene.traverse(o => (o as THREE.Mesh).geometry?.dispose()); }
  return c;
}
let actor: { who: Who; smile: boolean; until: number; x: CanvasRenderingContext2D; next: number } | null = null;
function show(who: Who, smile: boolean, talk = 1600) {
  const c = document.createElement('canvas'); c.width = c.height = 640;
  actor = { who, smile, until: performance.now() + talk, x: c.getContext('2d')!, next: 0 }; return c;
}
function act(now: number) {
  if (!actor || now < actor.next) return;
  const talking = now < actor.until, blink = !talking && Math.random() < .2;
  actor.next = now + (talking ? 110 : blink ? 120 : 420);
  actor.x.drawImage(face(actor.who, { smile: actor.smile, blink, talk: talking && Math.random() < .55 }), 0, 0);
}

// ---------- the decision, from the red mark to the front page ----------
type Choice = 'reparar' | 'letrero';
let choice: Choice | null = null, busy = false;
const strip = $('tira'), tag = $('aviso');
const el = (html: string) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild as HTMLElement; };
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
let insetTo = 0;
/** The strip at the bottom. It can be put away to look at the city: a tab with who is waiting stays in its place. */
const call = $('llama'); let calling = '';
function fold(on: boolean) { strip.classList.toggle('ve', !on); insetTo = on ? 0 : 1; call.hidden = !on; if (on) call.querySelector('span')!.textContent = calling; }
call.onclick = () => fold(false);
function panels(cls: 'op' | 're' | 'obra', wait: string, cara: HTMLCanvasElement, ...rest: HTMLElement[]) {
  const f = el('<div class="vi cara"></div>'), h = el(`<button class="esconder" aria-label="${TEXT.fold}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8l8 8 8-8" fill="none" stroke="currentColor" stroke-width="4"/></svg></button>`); cara.setAttribute('role', 'img'); f.append(cara); h.onclick = () => fold(true); calling = wait;
  strip.className = cls; rest[0].append(h); strip.replaceChildren(f, ...rest); call.hidden = true; requestAnimationFrame(() => requestAnimationFrame(() => strip.classList.add('ve'))); insetTo = 1;
}
const hide = async () => { strip.classList.remove('ve'); call.hidden = true; insetTo = 0; await wait(380); };
function tween(ms: number, f: (k: number) => void) { return new Promise<void>(done => { const t0 = performance.now(); const s = () => { const k = Math.min(1, (performance.now() - t0) / (calm.matches ? 1 : ms)); f(k); if (k < 1) requestAnimationFrame(s); else done(); }; s(); }); }
const ease = (k: number) => (k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
// ---------- the station board ----------
const START: State = { month: 3, cash: 14.2, people: 62, trains: 71, log: [1, 0], last: TEXT.last }, bar = new Hud($('hud'), START);
bar.place = () => { tip.set(X7, .6, 2.2).project(rig.camera); return { x: (tip.x + 1) / 2 * innerWidth, y: (1 - tip.y) / 2 * innerHeight }; };
const mark = (on: boolean) => { const m = focusMats.get('st' + ALAMEDA)!; m.userData.ink.value = on ? FLAG.focus : FLAG.solid; ink.hasFocus = on; tag.hidden = !on; };
const say = (o: { h: string; p?: string }, cls = '') => el(`<div class="vi globo ${cls}"><div class="dice"><h2>${o.h}</h2>${o.p ? `<p>${o.p}</p>` : ''}</div></div>`);

function ask() {
  choice = null; mark(true); rig.flyTo(stationX(6) + 2.3, .6, 1.34, 2200);      // from the whole centre to the place that needs you
  const a = show('carmen', false, 2600); a.setAttribute('aria-label', TEXT.alt.worried);
  const o = el('<div class="opciones"></div>');
  for (const c of ['reparar', 'letrero'] as const) { const b = el(`<button class="opcion"><span><b>${TEXT.options[c].h}</b><i>${TEXT.options[c].p}</i></span><em>${TEXT.sign}</em></button>`) as HTMLButtonElement; b.onclick = () => decide(c, b); o.append(b); }
  panels('op', TEXT.wait.ask, a, say(TEXT.ask), o);
}
async function decide(c: Choice, card: HTMLElement) {
  if (busy) return; busy = true; choice = c;
  card.classList.add('firmada'); card.append(el(`<strong class="sello golpe">${TEXT.signed}</strong>`)); strip.querySelectorAll('button').forEach(b => (b.disabled = true));
  setTimeout(() => shake(.55), 90); await wait(850); await hide();
  mark(false);
  if (c === 'reparar') {
    bar.change('cash', 13.8, TEXT.why.cash); works.fix(); rig.flyTo(X7 + .35, 2.7, 1.75, 1300);
    const a = show('tecnico', true, 2600); a.setAttribute('aria-label', TEXT.alt.crew);
    const w = say(TEXT.crew); w.firstElementChild!.append(el('<div class="barra"><i></i></div>')); panels('obra', TEXT.wait.crew, a, w);
    const load = w.querySelector('.barra i') as HTMLElement; let m = 3;
    await until(() => { const t = works.t; load.style.width = Math.min(1, t / Works.LONG) * 100 + '%'; const q = t < 5.6 ? 3 : t < 9 ? 4 : 5; if (q > m) { m = q; bar.next(true); } return t >= Works.LONG; });
    works.pace = 1; await hide();
    print[ALAMEDA].set(X7 + .2, .6, -1); rig.flyTo(X7, 1.6, 1.25, 2400);
    await wave(X7 + .2, .6, 6.4);
    city.happy = .8; bar.change('people', 66, TEXT.why.fixed); await wait(1500);
    const b = show('carmen', true, 2000); b.setAttribute('aria-label', TEXT.alt.happy);
    panels('re', TEXT.wait.end, b, after(say(TEXT.fixed, 'amarillo')));
  } else {
    works.post(); rig.flyTo(X7, 2.9, 1.85, 1200);
    await wait(2600); for (let i = 0; i < 2; i++) { bar.next(false); await wait(1900); }
    await until(() => works.t > 5.8);
    bar.change('people', 58, TEXT.why.posted); city.happy = .4; await wait(1200);
    const b = show('carmen', false, 2000); b.setAttribute('aria-label', TEXT.alt.angry);
    panels('re', TEXT.wait.end, b, after(say(TEXT.posted, 'azul')));
  }
  busy = false;
}
/** The neighbourhood gets its colour: a wave of ink that makes the houses hop, throws paper in the air and wakes everybody up. */
async function wave(x: number, z: number, r: number) {
  const W = PEN.uWave.value, done = new Set<unknown>(), t0 = clock.t; let last = 0; works.stage.shake(.8);
  await tween(3000, k => {
    const R = -1 + ease(k) * r; print[ALAMEDA].z = R; W.set(x, z, Math.max(0, R + .3), calm.matches ? 0 : 1);
    if (R > .4 && clock.t - last > .03) { last = clock.t; for (let j = 0; j < 5; j++) { const a = Math.random() * 6.283; bits.spray(x + Math.cos(a) * R, z + Math.sin(a) * R / .62); } }
    for (const a of crowd.agents) { if (!a.alive || done.has(a)) continue; const d = Math.hypot(a.pos.x - x, (a.pos.z - z) * .62); if (d < R + .2) { done.add(a); if (Math.random() < .45 && a.tag !== 'cancha' && Math.abs(a.pos.z) > 1.45 && a.pos.y > -.02) crowd.gesture(a, 'cheer', 1.1 + Math.random()); } }
    if (Math.abs(Math.hypot(PX - x, (PZ - z) * .62) - R) < .4) birds.scare(PX, PZ, 3);
  });
  void t0; tween(2200, k => { W.z = r - .7 + k * 5; W.w = calm.matches ? 0 : 1 - k; });
}
const until = (f: () => boolean) => new Promise<void>(done => { const s = () => (f() ? done() : void setTimeout(s, 40)); s(); });
function after(n: HTMLElement) {
  const b = el(`<button class="rojo grande">${TEXT.close}</button>`); b.onclick = () => close(); n.append(b); return n;
}
/** The photo on the front page is taken in the city as you left it. */
function photo() {
  const cam = new THREE.OrthographicCamera(-2.9, 2.9, 1.71, -1.71, 1, 160), e = 24 * Math.PI / 180, y = 21 * Math.PI / 180, t = new THREE.Vector3(X7 - .15, .5, 2.7);
  cam.position.set(Math.sin(y) * Math.cos(e), Math.sin(e), Math.cos(y) * Math.cos(e)).multiplyScalar(80).add(t); cam.lookAt(t); cam.updateMatrixWorld();
  crowd.update(0, groundView(cam, .5)); aimSun(cam); snap.night = 0; snap.rain = ink.rain; snap.time = ink.time; Object.assign(snap.settings, ink.settings, { line: .8 });
  const c = snap.still(scene, cam, 1100, 649); c.setAttribute('role', 'img'); c.setAttribute('aria-label', TEXT.alt.photo); return c;
}
async function close() {
  if (busy) return; busy = true;
  const pic = photo(), T = TEXT.paper[choice!]; bar.hide();
  await hide(); mark(false);
  rig.flyTo(stationX(6) + 1, -.6, .95, 1500);
  await night(true);
  const p = $('portada');
  const h = el(`<article class="hoja"><header><b class="titular">El Andén</b><span>${TEXT.paper.date}</span></header><h1 class="titular">${T.h}</h1></article>`);
  h.append(pic, el(`<p>${T.p}</p>`));
  const c = el(`<div class="cierre"><h2 class="titular">${TEXT.paper.count}</h2><p>${T.note}</p><button class="rojo">${TEXT.again}</button></div>`);
  c.querySelector('button')!.onclick = restart;
  p.replaceChildren(h, c); p.hidden = false; document.body.classList.add('cierra'); busy = false;
}
async function restart() {
  $('portada').hidden = true; document.body.classList.remove('cierra'); resetPrint(); city.happy = .62; works.reset();
  bar.reset(START);
  await night(false); ask();
}
let nightOn = false, rainOn = false;
async function night(on: boolean) { if (nightOn === on) return; nightOn = on; $('noche').setAttribute('aria-pressed', String(on)); const a = ink.night; await tween(1400, k => { ink.night = a + ((on ? 1 : 0) - a) * ease(k); }); }
async function rainy(on: boolean) { rainOn = on; $('lluvia').setAttribute('aria-pressed', String(on)); const a = ink.rain; await tween(1800, k => { ink.rain = a + ((on ? 1 : 0) - a) * k; }); }
tag.onclick = () => { if (!busy) fold(false); if (!busy) rig.flyTo(X7, 2.2, 1.6, 800); };

// ---------- the city answers when you touch it ----------
const ray = new THREE.Raycaster(), at = new THREE.Vector3();
function touch(cx: number, cy: number) {
  if (works.mode === 'fix' && works.t < Works.LONG) { works.pace = 2.6; return 'obra'; }
  let who = null, bd = 26; for (const a of crowd.agents) { if (!a.alive || a.pos.y < -.2) continue; at.set(a.pos.x, a.pos.y + .3, a.pos.z).project(rig.camera); const d = Math.hypot((at.x + 1) / 2 * innerWidth - cx, (1 - at.y) / 2 * innerHeight - cy); if (d < bd) { bd = d; who = a; } }
  if (who && who.tag !== 'obra') { crowd.gesture(who, 'wave', 1.6); if (!who.walking) who.heading = .4; return 'persona'; }
  const g = rig.groundAt(cx, cy); if (birds.scare(g.x, g.z, 1.1)) return 'palomas';
  ray.setFromCamera(new THREE.Vector2(cx / innerWidth * 2 - 1, 1 - cy / innerHeight * 2), rig.camera); const h = ray.intersectObjects([sup.decor, front], true)[0], tx = h && (h.object as THREE.Mesh).geometry.getAttribute('aTex');
  if (h?.face && tx?.getX(h.face.a) === 7) { bits.leaves(h.point.x, h.point.y, h.point.z, 14); return 'árbol'; }
  return null;
}
renderer.domElement.addEventListener('click', e => { if (rig.lastWasClick) touch(e.clientX, e.clientY); });

// ---------- panel: measure and adjust ----------
let bench: { t0: number; dts: number[] } | null = null;
const gpu = (() => { const g = renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return x ? String(g.getParameter(x.UNMASKED_RENDERER_WEBGL)) : 'sin dato'; })();
let report = '';
$('medir').onclick = () => { if (busy || bench) return; document.body.classList.add('midiendo'); ($('medir') as HTMLButtonElement).disabled = true; bench = { t0: performance.now(), dts: [] }; };
function measure(now: number, dt: number) {
  const b = bench!, k = (now - b.t0) / 10000;
  if (k > .03) b.dts.push(dt);
  rig.target.set(SLICE_X0 + 6 + (SLICE_X1 - SLICE_X0 - 12) * ease(Math.min(1, k)), 0, .4); rig.zoom = 1 + Math.sin(k * Math.PI * 4) * .42; rig.apply();
  $('ver').textContent = `Midiendo. Faltan ${Math.max(0, Math.ceil(10 - k * 10))} s`;
  if (k < 1) return;
  bench = null; document.body.classList.remove('midiendo'); ($('medir') as HTMLButtonElement).disabled = false;
  const s = [...b.dts].sort((p, q) => p - q), avg = 1000 / (s.reduce((p, q) => p + q, 0) / s.length), low = 1000 / s[Math.floor(s.length * .95)];
  report = `Promedio ${avg.toFixed(0)} cuadros por segundo, en los peores momentos ${low.toFixed(0)}. Calidad ${quality}. ${innerWidth}×${innerHeight} a ${ratio}x. ${gpu}`;
  $('ver').textContent = TEXT.verdict(avg, low);
  rig.flyTo(stationX(6) + 2.3, .6, 1.34, 700);
}
const slider = (id: string, k: 'line' | 'dot' | 'shade') => { const i = $<HTMLInputElement>(id); i.value = String(INK_DEFAULT[k]); i.oninput = () => { ink.settings[k] = +i.value; }; };
slider('sLinea', 'line'); slider('sPunto', 'dot'); slider('sSombra', 'shade');
let chosen = false; $('calidad').onchange = () => { chosen = true; setQuality($<HTMLSelectElement>('calidad').value as Quality); };
$('noche').onclick = () => { if (!busy && $('portada').hidden) night(!nightOn); };
$('lluvia').onclick = () => rainy(!rainOn);
$('copiar').onclick = async () => {
  const f = (n: number) => n.toFixed(2).replace('.', ','), t = `Tinta viva: línea ${f(ink.settings.line)}, punto ${f(ink.settings.dot)}, sombra ${f(ink.settings.shade)}. ${report || 'Sin medir fluidez.'}`;
  try { await navigator.clipboard.writeText(t); $('copiar').textContent = 'Copiado'; } catch { $('ver').textContent = t; }
  setTimeout(() => ($('copiar').textContent = 'Copiar datos'), 1600);
};
$('abrir').onclick = () => { const c = $('cuerpo'); c.hidden = !c.hidden; $('abrir').setAttribute('aria-expanded', String(!c.hidden)); };
$('mas').onclick = () => rig.flyTo(rig.target.x, rig.target.z, rig.zoom * 1.35, 300);
$('menos').onclick = () => rig.flyTo(rig.target.x, rig.target.z, rig.zoom / 1.35, 300);

// ---------- loop ----------
const tip = new THREE.Vector3(), NOWHERE = { x0: 1, x1: 0, z0: 1, z1: 0 }, hud = $('hud'); let last = performance.now(), frames = 0, fpsT = last, slow = 0;
function simulate(dt: number, view?: { x0: number; x1: number; z0: number; z1: number }) {
  clock.t += dt; updateSignals(sup.crossings, clock.t);
  taken.clear(); for (const a of crowd.agents) if (a.alive && Math.abs(a.pos.z) < 1.25) for (const c of sup.crossings) if (Math.abs(a.pos.x - c.x) < .5) taken.add(Math.round(c.x * 10));
  fleet.update(dt, clock.t); city.update(dt); metro.update(dt); dogs.update(dt, crowd); works.update(dt); volley.update(dt); crowd.rain = ink.rain; crowd.small = rig.zoom * innerHeight * ratio < 2300; crowd.update(dt, view); birds.update(dt, crowd);
}
function frame(now: number, dt: number) {
  rig.tick(now, dt); city.focusX = rig.target.x;
  const top = hud.offsetTop + hud.offsetHeight, cover = (insetTo ? strip.offsetHeight : 0) - top * .7, k = 1 - Math.exp(-dt * 5); rig.inset += (cover / 2 / innerHeight - rig.inset) * k; if (Math.abs(cover / 2 / innerHeight - rig.inset) > 1e-4) rig.apply();
  simulate(dt, groundView(rig.camera, 1.2)); ink.time = calm.matches ? 0 : clock.t; PEN.uWind.value = 1 + ink.rain * .9;
  flag.update(dt); fountain.update(dt); bits.update(dt); act(now);
  if (shakeK > .004) { const p = clock.t * 47, a = shakeK * shakeK * .07 / rig.zoom; rig.camera.position.x += Math.sin(p) * a; rig.camera.position.y += Math.sin(p * 1.31 + 1) * a; shakeK *= Math.exp(-dt * 6.5); if (shakeK <= .004) rig.apply(); }
  aimSun(rig.camera); ink.render(scene, rig.camera); if (shakeK > .004) rig.apply();
  if (!tag.hidden) { tip.set(X7, 1.75, 2.15).project(rig.camera); tag.style.transform = `translate(${((tip.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - tip.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%, -100%)`; }
}
function loop(now: number) {
  const raw = now - last, dt = Math.min(.05, raw / 1000); last = now;
  if (bench) measure(now, raw);
  frame(now, dt);
  frames++;
  if (now - fpsT > 1000) {
    const f = frames * 1000 / (now - fpsT); frames = 0; fpsT = now; $('fps').textContent = `${f.toFixed(0)} cuadros/s`;
    slow = f < 42 && !document.hidden ? slow + 1 : 0; if (slow >= 3 && !chosen && quality !== 'baja') { setQuality(quality === 'alta' ? 'media' : 'baja'); slow = 0; }
  }
  if (!hold) requestAnimationFrame(loop);
}
let hold = new URLSearchParams(location.search).has('quieto');
city.focusX = rig.target.x; for (let k = 0; k < 1100; k++) simulate(.05, NOWHERE);   // start with the street already moving
if (!hold) requestAnimationFrame(loop);
Object.assign(window as unknown as Record<string, unknown>, { __ti: { frame, rig, ink, snap, print, ask, decide, close, night, rainy, face, photo, crowd, fleet, works, birds, bits, touch, scene, renderer, sun, setQuality, bar, fold, play() { hold = false; last = performance.now(); requestAnimationFrame(loop); } } });
setTimeout(() => { $('carga').classList.add('fuera'); if (!hold) { bar.enter(); setTimeout(ask, 1500); } }, 350);
