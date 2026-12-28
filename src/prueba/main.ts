import '@fontsource/league-gothic/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-sans/latin-700.css';
import './style.css';
import * as THREE from 'three';
import { CameraRig } from '../engine/camera';
import { Geo } from '../engine/geo';
import { Crowd } from '../engine/crowd';
import { Buses, updateSignals } from '../engine/traffic';
import { SLICE_X0, SLICE_X1, SPACING, stationX } from '../world/config';
import { MAT, buildSurface } from '../world/surface';
import { LIFE, SurfaceLife } from '../world/life';
import { recolor, useInks } from '../ink/palette';
import { FLAG, PRINT, inkify, inkifyTree } from '../ink/material';
import { InkPipeline } from '../ink/pipeline';
import { buildHills } from '../ink/hills';
import { tileRoof } from '../ink/roof';
import { Look, Who, buildPortrait } from '../ink/portrait';

/** «Tinta viva» moving: the real city, people and buses drawn in ink, with one decision from start to front page. */
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const ALAMEDA = 7;

// ---------- the city ----------
useInks();
Geo.lowDetail = true;
const renderer = new THREE.WebGLRenderer({ canvas: $<HTMLCanvasElement>('scene'), antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.localClippingEnabled = true; renderer.autoClear = false;
renderer.toneMapping = THREE.NoToneMapping;
/** On ordinary screens the sheet is drawn at 1.5x and reduced, so the lines come out smooth. Weak computers drop to 1x. */
let ratio = devicePixelRatio < 1.5 ? 1.5 : Math.min(devicePixelRatio, 2);
const scene = new THREE.Scene(), clock = { t: 0 };
const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 22, bottom: -22, near: 1, far: 90 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
for (const k of ['red', 'green', 'off'] as const) { MAT[k].color.set(k === 'off' ? '#CBD6EC' : k === 'red' ? '#131B3D' : '#F7C552'); inkify(MAT[k], FLAG.glow); }
const sup = buildSurface(), hills = buildHills();
recolor(sup.root);
const focusMats = new Map<string, THREE.MeshLambertMaterial>();
for (const p of sup.places) { const m = inkifyTree(p.group, FLAG.solid, true); if (m) focusMats.set(p.id, m); }
inkifyTree(sup.root);
scene.add(sup.root, hills);
const crowd = new Crowd(320); crowd.size = 1.22; inkifyTree(crowd.group, FLAG.live); sup.root.add(crowd.group);
const buses = new Buses(sup.crossings, x => crowd.agents.some(a => a.alive && Math.abs(a.pos.x - x) < 0.45 && Math.abs(a.pos.z) < 1.25)); sup.root.add(buses.group);
const life = new SurfaceLife(crowd, sup.crossings, clock);
LIFE.happy = 0.62; LIFE.people = 150;
scene.add(tileRoof(sup.places.find(p => p.id === 'municipio')!));

// printed neighbourhoods: what you inherit has colour, the rest is one blue ink
PRINT.uGrid.value.set(stationX(0), SPACING);
const print = PRINT.uPr.value;
print.forEach((v, i) => v.set(stationX(i), -2.6, -3));
const INHERIT: [number, number, number, number][] = [[6, 0, -4.6, 4.3], [3, 0, -3.4, 3.8], [12, 0, -3.4, 4.4]];
function resetPrint() { print.forEach(v => (v.z = -3)); for (const [i, dx, z, r] of INHERIT) print[i].set(stationX(i) + dx, z, r); }
resetPrint();

// ---------- camera and sheet ----------
const rig = new CameraRig(renderer.domElement, { x0: SLICE_X0 + 3, x1: SLICE_X1 - 3, z0: -6, z1: 7 }, 29);
rig.zmin = 0.5; rig.frustum = 16;
const ink = new InkPipeline(renderer), snap = new InkPipeline(renderer);
function resize() { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); ink.setSize(innerWidth, innerHeight, ratio); rig.resize(innerWidth, innerHeight); }
addEventListener('resize', resize);
rig.target.set(stationX(6) + 1.5, 0, 0.6); rig.zoom = 1; resize();

// ---------- people of the strip: a few stills of each, so they blink and talk ----------
const stills = new Map<string, HTMLCanvasElement>();
function face(who: Who, l: Look) {
  const k = who + +l.smile + +!!l.blink + +!!l.talk; let c = stills.get(k);
  if (!c) { const p = buildPortrait(who, l); snap.night = 0; snap.settings.dot = 1; c = snap.still(p.scene, p.cam, 560, 560, true); stills.set(k, c); p.scene.traverse(o => (o as THREE.Mesh).geometry?.dispose()); }
  return c;
}
let actor: { who: Who; smile: boolean; until: number; x: CanvasRenderingContext2D; next: number } | null = null;
function show(who: Who, smile: boolean, talk = 1600) {
  const c = document.createElement('canvas'); c.width = c.height = 560;
  actor = { who, smile, until: performance.now() + talk, x: c.getContext('2d')!, next: 0 }; return c;
}
function act(now: number) {
  if (!actor || now < actor.next) return;
  const talking = now < actor.until, blink = !talking && Math.random() < 0.2;
  actor.next = now + (talking ? 110 : blink ? 120 : 420);
  actor.x.drawImage(face(actor.who, { smile: actor.smile, blink, talk: talking && Math.random() < 0.55 }), 0, 0);
}

// ---------- the decision, from the red mark to the front page ----------
type Choice = 'reparar' | 'letrero';
let choice: Choice | null = null, busy = false;
const strip = $('tira'), tag = $('aviso');
const el = (html: string) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild as HTMLElement; };
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function panels(cls: 'op' | 're', cara: HTMLCanvasElement, ...rest: HTMLElement[]) {
  const f = el('<div class="vi cara"></div>'); cara.setAttribute('role', 'img'); f.append(cara);
  strip.className = cls; strip.replaceChildren(f, ...rest); requestAnimationFrame(() => requestAnimationFrame(() => strip.classList.add('ve')));
}
const hide = async () => { strip.classList.remove('ve'); await wait(380); };
function tween(ms: number, f: (k: number) => void) { return new Promise<void>(done => { const t0 = performance.now(); const s = () => { const k = Math.min(1, (performance.now() - t0) / (calm.matches ? 1 : ms)); f(k); if (k < 1) requestAnimationFrame(s); else done(); }; s(); }); }
const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
function month(name: string, n: number) { const m = $('mes'); m.innerHTML = `<b>${name}</b>, mes <i>${n}</i> de 12`; m.classList.remove('gira'); void m.offsetWidth; m.classList.add('gira'); }
const pulse = (n: HTMLElement, text: string) => { n.textContent = text; n.classList.remove('sube'); void n.offsetWidth; n.classList.add('sube'); };
const mark = (on: boolean) => { const m = focusMats.get('st' + ALAMEDA)!; m.userData.ink.value = on ? FLAG.focus : FLAG.solid; ink.hasFocus = on; tag.hidden = !on; };

function ask() {
  choice = null; mark(true);
  const a = show('carmen', false, 2600);
  a.setAttribute('aria-label', 'Doña Carmen, preocupada');
  const fix = el('<div class="vi"><div><h3>Repararla bien</h3><p>Cuesta USD 0,4 M y tarda hasta mayo.</p></div><button class="rojo">Firmar la reparación</button></div>');
  const sign = el('<div class="vi"><div><h3>Poner un letrero</h3><p>No cuesta y se pone hoy mismo.</p></div><button class="rojo">Firmar el letrero</button></div>');
  fix.querySelector('button')!.onclick = () => decide('reparar', fix); sign.querySelector('button')!.onclick = () => decide('letrero', sign);
  panels('op', a, el('<div class="vi globo"><h2>Son 84 gradas. Ya no puedo bajar sola.</h2><p>Doña Carmen, 71 años. La escalera eléctrica de La Alameda lleva un mes parada.</p></div>'), fix, sign);
}
async function decide(c: Choice, card: HTMLElement) {
  if (busy) return; busy = true; choice = c;
  card.append(el('<span class="sello golpe">Firmado</span>')); strip.querySelectorAll('button').forEach(b => (b.disabled = true));
  await wait(900); await hide();
  tag.hidden = true;
  rig.flyTo(stationX(ALAMEDA), 1.2, 1.35, 1100);
  if (c === 'reparar') {
    pulse($('caja'), 'USD 13,8 M');
    // the crew works around the station while the calendar moves
    const X = stationX(ALAMEDA), V = (x: number, z: number) => new THREE.Vector3(x, 0, z), crew = [];
    for (let k = 0; k < 7; k++) {
      const p = () => V(X - 1.9 + Math.random() * 3.8, 1.45 + Math.random() * 1.9), route = [];
      for (let j = 0; j < 40; j++) route.push({ to: p() }, { stand: 0.25 + Math.random() * 0.5 });
      crew.push(crowd.spawn(p(), route, { color: 0xf7c552, speed: 1.1, tag: 'obra' }));
    }
    const a = show('tecnico', true, 1400); a.setAttribute('aria-label', 'Técnico de la escalera, con casco');
    const w = el('<div class="vi globo"><h2>El repuesto ya está comprado. Dennos dos meses.</h2><div class="barra"><i></i></div></div>');
    panels('re', a, w, el('<div class="vi"><span class="sello">Firmado</span></div>'));
    const bar = w.querySelector('i') as HTMLElement; let m = 3;
    await tween(4200, k => { bar.style.width = k * 100 + '%'; const q = k < 0.34 ? 3 : k < 0.78 ? 4 : 5; if (q !== m) { m = q; month(q === 4 ? 'Abril' : 'Mayo', q); } });
    crew.forEach(q => { if (q) q.route = [{ vanish: true }], q.i = 0; });
    mark(false); await hide();
    // the neighbourhood gets its colour, dot by dot
    print[ALAMEDA].set(stationX(ALAMEDA) + 0.2, -0.8, -1);
    rig.flyTo(stationX(ALAMEDA), 0.6, 1.0, 2400);
    await tween(2600, k => { print[ALAMEDA].z = -1 + ease(k) * 5.7; });
    LIFE.happy = 0.8; pulse($('gente'), 'Gente 66 %'); $('boca').setAttribute('d', 'M14 26c3 6 13 6 16 0');
    const b = show('carmen', true, 1500); b.setAttribute('aria-label', 'Doña Carmen, contenta');
    panels('re', b, el('<div class="vi globo amarillo"><h2>¡Volvió la escalera!</h2><p>La Alameda ganó color. Pagaste USD 0,4 M y la gente te cree un poco más.</p></div>'), after());
  } else {
    await wait(700);
    for (const [n, i] of [['Abril', 4], ['Mayo', 5]] as const) { month(n, i); await wait(750); }
    pulse($('gente'), 'Gente 58 %'); $('boca').setAttribute('d', 'M14 30c3-6 13-6 16 0'); LIFE.happy = 0.4;
    const b = show('carmen', false, 1500); b.setAttribute('aria-label', 'Doña Carmen, molesta');
    panels('re', b, el('<div class="vi globo azul"><h2>El letrero no me sube.</h2><p>La Alameda sigue en azul. Guardaste el dinero y la gente confía un poco menos.</p></div>'), after());
  }
  busy = false;
}
function after() {
  const n = el('<div class="vi"><span class="sello">Firmado</span><button class="rojo">Cerrar el mes</button></div>');
  n.querySelector('button')!.onclick = () => close(); return n;
}
/** The photo on the front page is taken in the city as you left it. */
function photo() {
  const cam = new THREE.OrthographicCamera(-3.9, 3.9, 2.3, -2.3, 1, 160), e = 24 * Math.PI / 180, y = 21 * Math.PI / 180, t = new THREE.Vector3(stationX(ALAMEDA) - 0.1, 0.5, 0.7);
  cam.position.set(Math.sin(y) * Math.cos(e), Math.sin(e), Math.cos(y) * Math.cos(e)).multiplyScalar(80).add(t); cam.lookAt(t); cam.updateMatrixWorld();
  const was = focusMats.get('st' + ALAMEDA)!.userData.ink.value; focusMats.get('st' + ALAMEDA)!.userData.ink.value = FLAG.solid;
  snap.night = 0; Object.assign(snap.settings, ink.settings, { dot: ink.settings.dot * 1.1 });
  const c = snap.still(scene, cam, 1000, 590); focusMats.get('st' + ALAMEDA)!.userData.ink.value = was;
  c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'La estación La Alameda hoy'); return c;
}
async function close() {
  if (busy) return; busy = true;
  const pic = photo(), ok = choice === 'reparar';
  await hide(); mark(false);
  rig.flyTo(stationX(6) + 1, -0.6, 0.95, 1500);
  await night(true);
  const p = $('portada');
  const h = el(`<article class="hoja"><header><b class="titular">El Andén</b><span>Cierre de mayo</span></header><h1 class="titular">${ok ? 'La Alameda ya no sube a pie' : 'Ochenta y cuatro gradas y un letrero'}</h1></article>`);
  h.append(pic, el(`<p>${ok ? 'La escalera volvió a funcionar después de dos meses de obra. Los vecinos la estrenaron desde temprano.' : 'La estación tiene aviso nuevo y la misma escalera parada. Los vecinos preguntan cuándo la arreglan.'}</p>`));
  const c = el(`<div class="cierre"><h2 class="titular">${ok ? 'Portada 5 de 12' : 'También cuenta'}</h2><p>${ok ? 'La foto es de tu ciudad, tomada ahora. Cada mes guarda la suya.' : 'Un problema sin resolver también deja portada. La foto muestra el barrio como lo dejaste.'}</p><button class="rojo">Probar la otra opción</button></div>`);
  c.querySelector('button')!.onclick = restart;
  p.replaceChildren(h, c); p.hidden = false; document.body.classList.add('cierra'); busy = false;
}
async function restart() {
  $('portada').hidden = true; document.body.classList.remove('cierra'); resetPrint(); LIFE.happy = 0.62;
  $('caja').textContent = 'USD 14,2 M'; $('gente').textContent = 'Gente 62 %'; $('boca').setAttribute('d', 'M14 28h16'); month('Marzo', 3);
  await night(false); rig.flyTo(stationX(6) + 1.5, 0.6, 1, 900); ask();
}
let nightOn = false;
async function night(on: boolean) { if (nightOn === on) return; nightOn = on; $('noche').setAttribute('aria-pressed', String(on)); const a = ink.night; await tween(1400, k => { ink.night = a + ((on ? 1 : 0) - a) * ease(k); }); }
tag.onclick = () => { if (!busy) rig.flyTo(stationX(ALAMEDA), 1.4, 1.3, 800); };

// ---------- panel: measure and adjust ----------
let bench: { t0: number; dts: number[] } | null = null;
const gpu = (() => { const g = renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return x ? String(g.getParameter(x.UNMASKED_RENDERER_WEBGL)) : 'sin dato'; })();
let report = '';
$('medir').onclick = () => { if (busy || bench) return; document.body.classList.add('midiendo'); ($('medir') as HTMLButtonElement).disabled = true; bench = { t0: performance.now(), dts: [] }; };
function measure(now: number, dt: number) {
  const b = bench!, k = (now - b.t0) / 10000;
  if (k > 0.03) b.dts.push(dt);
  rig.target.set(SLICE_X0 + 6 + (SLICE_X1 - SLICE_X0 - 12) * ease(Math.min(1, k)), 0, 0.4); rig.zoom = 1 + Math.sin(k * Math.PI * 4) * 0.42; rig.apply();
  $('ver').textContent = `Midiendo: ${Math.max(0, Math.ceil(10 - k * 10))} s`;
  if (k < 1) return;
  bench = null; document.body.classList.remove('midiendo'); ($('medir') as HTMLButtonElement).disabled = false;
  const s = [...b.dts].sort((p, q) => p - q), avg = 1000 / (s.reduce((p, q) => p + q, 0) / s.length), low = 1000 / s[Math.floor(s.length * 0.95)];
  const v = avg >= 50 && low >= 35 ? 'Va fluido.' : avg >= 30 ? 'Se puede jugar, con algún tirón.' : 'Va lento. Hay que aligerarlo.';
  report = `Promedio ${avg.toFixed(0)} cuadros por segundo, en los peores momentos ${low.toFixed(0)}. ${innerWidth}×${innerHeight} a ${ratio}x. ${gpu}`;
  $('ver').textContent = `${v} Promedio ${avg.toFixed(0)} cuadros por segundo y ${low.toFixed(0)} en los peores momentos.`;
  rig.flyTo(stationX(6) + 1.5, 0.6, 1, 700);
}
const slider = (id: string, k: 'line' | 'dot' | 'shade') => { const i = $<HTMLInputElement>(id); i.oninput = () => { ink.settings[k] = +i.value; }; };
slider('sLinea', 'line'); slider('sPunto', 'dot'); slider('sSombra', 'shade');
$('noche').onclick = () => { if (!busy && $('portada').hidden) night(!nightOn); };
$('copiar').onclick = async () => {
  const f = (n: number) => n.toFixed(2).replace('.', ','), t = `Tinta viva: línea ${f(ink.settings.line)}, punto ${f(ink.settings.dot)}, sombra ${f(ink.settings.shade)}. ${report || 'Sin medir fluidez.'}`;
  try { await navigator.clipboard.writeText(t); $('copiar').textContent = 'Copiado'; } catch { $('ver').textContent = t; }
  setTimeout(() => ($('copiar').textContent = 'Copiar'), 1600);
};
$('abrir').onclick = () => { const c = $('cuerpo'); c.hidden = !c.hidden; $('abrir').setAttribute('aria-expanded', String(!c.hidden)); };
$('mas').onclick = () => rig.flyTo(rig.target.x, rig.target.z, rig.zoom * 1.35, 300);
$('menos').onclick = () => rig.flyTo(rig.target.x, rig.target.z, rig.zoom / 1.35, 300);

// ---------- loop ----------
const tip = new THREE.Vector3(); let last = performance.now(), frames = 0, fpsT = last, slow = 0, seen = 0;
function frame(now: number, dt: number) {
  clock.t += dt; ink.time = calm.matches ? 0 : clock.t;
  rig.tick(now, dt);
  LIFE.focusX = rig.target.x;
  sun.position.set(rig.target.x - 19.8, 28.6, 14.6); sun.target.position.set(rig.target.x, 0, -3); sun.target.updateMatrixWorld();
  updateSignals(sup.crossings, clock.t); buses.update(dt, clock.t);
  if (buses.group.children.length !== seen || buses.group.children.some(c => !c.userData.ink)) { seen = buses.group.children.length; for (const c of buses.group.children) if (!c.userData.ink) { recolor(c); inkifyTree(c, FLAG.live); c.userData.ink = true; } }
  life.update(); crowd.update(dt, rig.camera); act(now);
  ink.render(scene, rig.camera);
  if (!tag.hidden) { tip.set(stationX(ALAMEDA), 1.5, 2.15).project(rig.camera); tag.style.transform = `translate(${((tip.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - tip.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%, -100%)`; }
}
function loop(now: number) {
  const raw = now - last, dt = Math.min(0.05, raw / 1000); last = now;
  if (bench) measure(now, raw);
  frame(now, dt);
  frames++;
  if (now - fpsT > 1000) {
    const f = frames * 1000 / (now - fpsT); frames = 0; fpsT = now; $('fps').textContent = `${f.toFixed(0)} cuadros/s`;
    slow = f < 42 && !document.hidden ? slow + 1 : 0; if (slow >= 3 && ratio > 1) { ratio = ratio > 1.5 ? 1.5 : 1; resize(); slow = 0; }
  }
  if (!hold) requestAnimationFrame(loop);
}
let hold = new URLSearchParams(location.search).has('quieto');
buses.interval = 7;
for (let k = 0; k < 1300; k++) { clock.t += 0.05; buses.update(0.05, clock.t); life.update(); crowd.update(0.05, rig.camera); }   // start with the street already moving
if (!hold) requestAnimationFrame(loop);
Object.assign(window as unknown as Record<string, unknown>, { __ti: { frame, rig, ink, snap, print, ask, decide, close, night, face, photo, crowd, buses, scene, renderer, sun, play() { hold = false; last = performance.now(); requestAnimationFrame(loop); } } });
setTimeout(() => { $('carga').classList.add('fuera'); if (!hold) setTimeout(ask, 900); }, 350);
