import '@fontsource/league-gothic/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-sans/latin-700.css';
import './estilo.css';
import { SLICE_X0, SLICE_X1 } from '../world/config';
import { creaCiudad, type Calidad } from './ciudad';
import { CANTO_FALLA, CASOS, FALTA, VECINOS, aviso, casoDe, costoObra, di, titularFinal, type Quien } from './guion';
import { CUANDO, ABRE, abierto, accion, cuentas, meta, mueve, panel, sugerencias, usdm, type Accion, type Resultado, type Sugerencia } from './mesa';
import { MESES, NOMBRES, cierraMes, enColor, trimestre as trimDe, type Estado } from './modelo';
import { abre as abrePagina, cap, cierraPagina, final, hemeroteca, inicio, portada, trimestre, votacion } from './paginas';
import { archiva, cargada, guarda, nuevaPartida, olvida, type Partida } from './partida';
import { conSonido, ponSonido, suena } from './sonido';
import { Hud, calm, el, type Meter, type State } from './tablero';
import { GUIA, LUGARES, TX, nb } from './textos';
import { Caras, Tira, type Boton, type Quien2 } from './tira';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
$('ui').innerHTML = `<header id="hud"></header>
  <button id="aviso" hidden><span></span><svg viewBox="0 0 40 34" aria-hidden="true"><path d="M4 1l16 30L36 1" fill="#C92F1E" stroke="#131B3D" stroke-width="4" stroke-linejoin="round"/></svg></button><div id="pines"></div><div id="etiqueta" hidden><b></b><span></span></div><div id="globos"></div>
  <nav id="linea" aria-label="Las 15 estaciones"><p></p><ol></ol></nav>
  <div id="lados"><div class="botones"><button id="menuB" aria-expanded="false" aria-label="Menú" title="Menú"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18" stroke="currentColor" stroke-width="3"/></svg></button><button id="sonidoB"></button></div>
    <div id="vista" role="group" aria-label="Qué parte de la ciudad ves"><button id="vCalle" aria-pressed="true">${TX.calle}</button><button id="vAbajo" aria-pressed="false">${TX.abajo}</button></div><div class="botones" id="zoom"><button id="mas" aria-label="Acercar">+</button><button id="menos" aria-label="Alejar">−</button></div></div>
  <div id="menu" hidden><button id="mHeme">${TX.hemeroteca}</button><label>Calidad<select id="calidad"><option value="alta">Alta</option><option value="media">Media</option><option value="baja">Baja</option></select></label><button id="medir">Medir fluidez</button><p id="fluidez" hidden></p><button id="mNueva">${TX.deNuevo}</button></div>
  <section id="tira" aria-live="polite"></section><button id="llama" hidden><span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16l8-8 8 8" fill="none" stroke="currentColor" stroke-width="4"/></svg></button>
  <section id="mesa" aria-label="Lo que puedes hacer este mes"></section><button id="acelera" hidden>Apurar la obra</button>`;

const c = creaCiudad($('scene') as HTMLElement as HTMLCanvasElement), caras = new Caras(c.snap), tira = new Tira($('tira'), $<HTMLButtonElement>('llama'), caras);
let P: Partida = nuevaPartida(), S: Estado = P.s, ocupado = true, lugarFoco: string | null = null, panelDe: string | null = null, fotoMes: HTMLCanvasElement | null = null, turno = 0;
const CORTE = Symbol('otra partida');
/** Waits, and stops the story if another game started in the meantime. */
const y = async <T,>(p: Promise<T> | T): Promise<T> => { const t = turno, r = await p; if (t !== turno) throw CORTE; return r; };
const espera = (ms: number) => new Promise<void>(r => setTimeout(r, calm.matches ? Math.min(ms, 120) : ms));
const corre = (f: () => Promise<unknown>) => { void f().catch(e => { if (e !== CORTE) throw e; }); };

// ---------- the board ----------
const estadoTablero = (): State => ({ month: S.mes, cash: S.caja, people: S.gente, trains: S.trenes, log: P.log, last: P.motivos });
const hud = new Hud($('hud'), estadoTablero()); hud.onTurn = () => suena('tarjeta');
hud.onPick = k => { if (P.fase === 'mesa' && !ocupado) abrePanel(k === 'cash' ? 'finanzas' : k === 'trains' ? 'taller' : abierto(S, 'medios') ? 'medios' : 'st' + peorEstacion()); else hud.open ? hud.hide() : hud.peek(); };
hud.place = () => { const p = c.enPantalla(lugarFoco ?? 'st6'); return { x: Math.max(60, Math.min(innerWidth - 60, p.x)), y: Math.max(120, Math.min(innerHeight - 60, p.y)) }; };
const peorEstacion = () => S.est.reduce((b, e, i) => (e.falta && b < 0 ? i : b), -1) + 0 || 7;
const visto = () => ({ caja: S.caja, gente: S.gente, trenes: S.trenes });
/** Shows on the board what changed since «a», with its reason. */
async function cuenta(a: { caja: number; gente: number; trenes: number }, porque: string) {
  const l: [Meter, number, number][] = [['cash', a.caja, S.caja], ['people', a.gente, S.gente], ['trains', a.trenes, S.trenes]]; let k = 0;
  for (const [m, de, x] of l) { if (m === 'cash' ? Math.abs(de - x) < .04 : Math.round(de) === Math.round(x)) continue; P.motivos[m] = { by: x - de, why: porque }; hud.change(m, x, porque); suena(m === 'cash' ? 'moneda' : x > de ? 'bien' : 'mal'); k++; await espera(420); }
  return k;
}

// ---------- the line on the left ----------
const ol = $('linea').querySelector('ol')!; for (let i = 14; i >= 0; i--) { const li = el('<li><button><i></i><span></span></button></li>'); li.dataset.i = String(i); li.querySelector('button')!.onclick = () => { suena('boton'); if (P.fase === 'mesa' && !ocupado) abrePanel('st' + i); else if (!ocupado) void c.irA('st' + i); }; ol.append(li); }
let colorAntes = new Set<number>();
function linea() {
  const p = $('linea').querySelector('p')!; p.textContent = TX.color(enColor(S)); const ahora = new Set<number>();
  ol.querySelectorAll('li').forEach(li => { const i = +li.dataset.i!, e = S.est[i], n = !e.falta; if (n) ahora.add(i); li.className = `${n ? 'si' : ''} ${enRojo && lugarFoco === 'st' + i ? 'toca' : ''} ${n && colorAntes.size && !colorAntes.has(i) ? 'nuevo' : ''}`; const s = li.querySelector('span')!; s.innerHTML = '<b></b> <em></em>'; s.children[0].textContent = NOMBRES[i]; s.children[1].textContent = e.falta ? FALTA[e.falta].t : ''; li.querySelector('button')!.setAttribute('aria-label', `${NOMBRES[i]}: ${e.falta ? FALTA[e.falta].t : 'funciona'}`); }); colorAntes = ahora;
}

// ---------- marks over the city ----------
const tag = $('aviso'); tag.onclick = () => { if (!tira.abierta && !$('llama').hidden) tira.dobla(false); if (lugarFoco) void c.irA(lugarFoco, 700); };
/** Red is only for what is waiting for you: a place is marked while you have to decide, and stops when you sign. */
let enRojo = false;
function foco(id: string | null, rojo = false, letrero = false) { lugarFoco = id; enRojo = !!id && rojo; c.marca(enRojo ? id : null); tag.hidden = !(id && letrero); if (id && letrero) tag.querySelector('span')!.textContent = TX.toca(nombreDe(id)); linea(); }
const nombreDe = (id: string) => (id.startsWith('st') ? NOMBRES[+id.slice(2)] : LUGARES[id]);
let pines: { e: HTMLElement; id: string }[] = [];
function ponPines(l: Sugerencia[]) { pines.forEach(p => p.e.remove()); pines = l.filter(q => q.lugar !== 'finanzas').map(q => { const e = el('<button class="pin"><i></i></button>'); e.prepend(caras.mini({ quien: q.quien, u: q.u, animo: animoDe(q.lugar) }, 120)); e.querySelector('i')!.textContent = q.t; e.setAttribute('aria-label', q.t); e.onclick = () => { suena('boton'); abrePanel(q.lugar, q.id); }; $('pines').append(e); return { e, id: q.lugar }; }); }
const animoDe = (l: string) => panel(S, l).animo;
/** A comic balloon over a place: people talk in the street. */
let globos: { e: HTMLElement; id: string }[] = [];
function globo(id: string, t: string, ms = 4600) { if (document.hidden) return; globos.filter(g => g.id === id).forEach(g => g.e.remove()); const e = el('<div class="globo-calle"></div>'); e.textContent = t; $('globos').append(e); const g = { e, id }; globos = [...globos.filter(q => q.e.isConnected), g]; setTimeout(() => { e.remove(); globos = globos.filter(q => q !== g); }, ms); }
let charla = 0; const dichos = new Set<string>();
const callan = () => { globos.forEach(g => g.e.remove()); globos = []; };
function platica(now: number) {
  if (P.fase !== 'mesa' || ocupado || panelDe || now < charla || document.querySelector('.pagina')) return; charla = now + 11000 + Math.random() * 6000;
  const l = NOMBRES.map((_, i) => i).filter(i => { const p = c.enPantalla('st' + i); return p.visible && c.vista === 'arriba' && p.y > innerHeight * .3 && p.y < innerHeight * .72 && p.x > innerWidth * .2 && p.x < innerWidth * .8 && !pines.some(q => q.id === 'st' + i); }); if (!l.length) return;
  const linea = (i: number) => (S.est[i].falta ? VECINOS[i].a : VECINOS[i].d), nuevas = l.filter(i => !dichos.has(linea(i))); if (!nuevas.length) return;      // nobody repeats the same thing in one game
  const i = nuevas[Math.floor(Math.random() * nuevas.length)]; dichos.add(linea(i)); globo('st' + i, linea(i), 6200);
}
/** A hint next to the thing it talks about. It goes away when you do the thing. */
let guiaE: HTMLElement | null = null, guiaA: { k: string; q: string; lado: 'arriba' | 'abajo' | 'lado' } | null = null;
function guia(k: keyof typeof GUIA, q: string, lado: 'arriba' | 'abajo' | 'lado') { if (P.guia.includes(k)) return; P.guia.push(k); finGuia(); guiaE = el(`<div id="guia" class="${lado}" role="status"></div>`); guiaE.textContent = GUIA[k]; $('ui').append(guiaE); guiaA = { k, q, lado }; suena('aviso'); }
function finGuia() { guiaE?.remove(); guiaE = guiaA = null; }
function ponGuia() {
  if (!guiaE || !guiaA) return; const a = document.querySelector<HTMLElement>(guiaA.q); if (!a || !a.isConnected) return finGuia(); const r = a.getBoundingClientRect(), w = guiaE.offsetWidth, h = guiaE.offsetHeight, cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v)); let x: number, yy: number;
  if (guiaA.lado === 'lado') { x = r.right + 22; yy = cl(r.top + r.height / 2 - h / 2, 8, innerHeight - h - 8); } else { x = cl(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8); yy = guiaA.lado === 'arriba' ? r.top - h - 20 : r.bottom + 18; guiaE.style.setProperty('--px', `${r.left + r.width / 2 - x - 3}px`); }
  guiaE.style.left = x + 'px'; guiaE.style.top = Math.max(8, yy) + 'px';
}

// ---------- one month ----------
const LLUVIA = [2, 4, 10, 11];
async function mes() {
  const m = S.mes, t = trimDe(m); ocupado = true; P.fase = 'mes'; mesaVe(false); foco(null); c.lluvia(LLUVIA.includes(m)); hud.reset({ ...estadoTablero(), month: P.empezo ? Math.max(1, m - 1) : m }); await y(c.nochea(false, 900));
  if ((m - 1) % 3 === 0) { document.body.classList.add('sin-tablero'); if (t > 0) c.rig.flyTo(c.rig.target.x, .4, .8, 1200); await y(trimestre(t, caras)); document.body.classList.remove('sin-tablero'); }
  if (!P.empezo) { P.empezo = true; hud.enter(); } else hud.next(P.log[P.log.length - 1] === 1); suena('mes'); linea();
  if (P.premio !== undefined) { const i = P.premio; P.premio = undefined; await y(espera(1300)); hud.hide(); await y(obraEn(i)); globo('st' + i, VECINOS[i].d); await y(espera(1900)); }
  P.caso = casoDe(S, m); P.fase = 'caso'; guarda(P); await y(espera(1500)); await caso();
}
async function caso() {
  const k = CASOS[P.caso], antes = visto(); ocupado = true; P.lugar = k.lugar; fotoMes = null; if (k.lugar.startsWith('st') && c.vista === 'abajo') await y(c.ponVista('arriba')); await y(c.irA(k.lugar, 1500)); foco(k.lugar, true, true); if (k.id === 'carmenMal') c.protesta('st7'); suena('aviso');
  const q: Quien2 = { quien: k.quien, animo: 'mal' }, elegido = await y(new Promise<number>(ok => { const l: Boton[] = k.o.map((o, i) => ({ t: o.t, s: di(o.s, S), f: b => firma(b, () => ok(i)) })); tira.abre('op', q, TX.toca(nombreDe(k.lugar)), tira.dice(k.h, k.p), tira.opciones(l)); if (S.mes === 1) setTimeout(() => guia('caso', '#tira .opciones', 'arriba'), 900); }));
  const o = k.o[elegido], faltas = S.est.map(e => e.falta); finGuia(); tira.cierra(); foco(k.lugar); o.f(S); P.fase = 'mesa'; const t = di(o.tit, S), bien = di(o.bien ?? true, S), id = k.id + elegido; P.canto = o.g; guardaTitular(id, t, k.lugar); guarda(P);
  const obras = faltas.map((f, i) => (f && !S.est[i].falta ? i : -1)).filter(i => i >= 0); void cuenta(antes, o.t).then(n => { if (n && S.mes === 1) guia('tablero', '#hud .tablero', 'abajo'); });
  if (obras.length) { await y(espera(900)); for (const i of obras.slice(0, 2)) await y(obraEn(i, k.id === 'carmen' ? 1.45 : 1.9)); if (!obras.includes(+k.lugar.slice(2))) await y(c.irA(k.lugar, 1200)); }
  else if (o.ver === 'letrero') { const w = c.letrero(); await y(c.hasta(() => w.t > 5.6)); }
  else if (o.ver === 'fiesta') { c.fiesta('municipio', 4); suena('gente'); await y(espera(2600)); }
  else if (o.ver === 'camion') { c.sub.repuestos(S.repuestos); suena('martillo'); await y(espera(1600)); }
  else { if (k.lugar.startsWith('st') || c.vista === 'arriba') reacciona(k.lugar, bien); await y(espera(1500)); }
  c.refleja(S); linea(); fotoMes = c.foto(k.lugar); suena(bien ? 'gente' : 'mal');
  await y(new Promise<void>(ok => { const b = el<HTMLButtonElement>(`<button class="rojo grande">${TX.seguir}</button>`); b.onclick = () => { suena('boton'); ok(); }; const g = tira.dice(di(o.r, S), '', bien ? 'amarillo' : 'azul'); g.append(b); tira.abre('re', { quien: o.q ?? k.quien, animo: bien ? 'bien' : 'mal' }, TX.seguir, g); tira.botones = [b]; }));
  tira.cierra(); if (k.id === 'carmenMal') c.protesta(null); foco(null); finGuia(); hud.hide(); c.refleja(S); await y(espera(260)); mesa();
}
function reacciona(id: string, bien: boolean) { const p = c.enPantalla(id), g = c.rig.groundAt(p.x, p.y); c.crowd.react(g.x, g.z, 6, bien ? 'cheer' : 'angry', 1.8, .6); }
function guardaTitular(id: string, t: { h: string; p: string }, lugar: string) { P.mesPortada = { mes: S.mes, h: t.h, p: t.p, foto: '', id }; P.lugar = lugar; }
/** The crew works in front of you and the neighbourhood gets its colour. */
async function obraEn(i: number, ritmo = 1.9) {
  const esc = (i === 7 || i === 2 || i === 14); hud.hide(); foco('st' + i); const v = $('acelera'), w = c.obras.get(i), larga = !!w && w.mode !== 'done' && esc && !S.est[i].falta; v.hidden = !larga; v.onclick = () => { if (w) w.pace = 3.4; v.hidden = true; }; const m = setInterval(() => suena('martillo'), 420); setTimeout(() => clearInterval(m), larga ? 4200 : 3600);
  const o = c.arregla(i, { escalera: larga, ritmo }); void c.hasta(() => c.print[i].z > -.9).then(() => { v.hidden = true; suena('color'); linea(); }); await o; clearInterval(m);
}
function firma(b: HTMLButtonElement, luego: () => void) {
  if (b.disabled) return; b.classList.add('firmada'); b.append(el(`<strong class="sello golpe">${TX.firmado}</strong>`)); tira.caja.classList.add('firmando'); tira.botones.forEach(q => (q.disabled = true)); setTimeout(() => { c.shake(.55); suena('sello'); }, calm.matches ? 0 : 110); void espera(820).then(() => { tira.caja.classList.remove('firmando'); luego(); });
}

// ---------- the free part of the month ----------
const mesaE = $('mesa'), SELLO = (u: boolean) => `<svg class="${u ? 'usada' : ''}" viewBox="0 0 48 44" aria-hidden="true"><g stroke="#131B3D" stroke-width="3.500" stroke-linejoin="round"><path d="M18 20q2-4-1-9a7 8 0 1 1 14 0q-3 5-1 9l10 4q3 2 3 8H5q0-6 3-8z"/><path d="M5 36h38v5H5z" fill="#131B3D"/></g></svg>`;
function mesaVe(si: boolean) { mesaE.classList.toggle('ve', si); if (!si) ponPines([]); }
function mesa() {
  P.fase = 'mesa'; ocupado = false; panelDe = null; tira.cierra(); foco(null); guarda(P); const l = sugerencias(S), M = meta(S); mesaE.replaceChildren();
  const h = el('<header><b></b></header>'); h.querySelector('b')!.textContent = `Meta para ${M.mes}`; for (const p of M.partes) { const s = el(`<span class="${p.ok ? 'si' : ''}"></span>`); s.textContent = nb(p.t); h.append(s); } const d = el('<div></div>');
  for (const q of l) { const b = el<HTMLButtonElement>('<button class="pide"><span><b></b><i></i></span></button>'); b.prepend(caras.mini({ quien: q.quien, u: q.u, animo: animoDe(q.lugar) }, 168)); b.querySelector('b')!.textContent = nb(q.t); b.querySelector('i')!.textContent = nb(q.s); b.disabled = S.firmas === 0 && q.id !== 'mant' && q.id !== 'serv'; b.onclick = () => { suena('boton'); abrePanel(q.lugar, q.id); }; d.append(b); }
  if (!l.length) d.append(el(`<p class="nada">${TX.nada}</p>`)); const f = el(`<div class="firmas"><div>${[0, 1].map(k => SELLO(k >= S.firmas)).join('')}</div><span>${TX.firmas(S.firmas)}</span></div>`), z = el<HTMLButtonElement>(`<button id="cerrar" class="${S.firmas ? '' : 'rojo'}">${TX.cerrar(MESES[S.mes - 1])}</button>`); z.onclick = () => { suena('boton'); corre(cierra); }; d.append(f, z); mesaE.append(h, d); mesaVe(true); ponPines(S.firmas ? l : l.filter(q => q.id === 'mant')); linea();
  if (S.mes === 1) setTimeout(() => { if (!ocupado && !panelDe) guia(S.firmas ? 'mesa' : 'cerrar', S.firmas ? '#mesa .firmas' : '#cerrar', 'arriba'); }, 500);
}
function volver() { if (ocupado) return; suena('abre'); mesa(); }
function abrePanel(id: string, pedida = '') {
  if (ocupado || P.fase !== 'mesa') return; if (!abierto(S, id)) { globo(id, TX.cerrado(nombreDe(id), CUANDO[ABRE[id]]), 2600); return; } finGuia(); callan(); panelDe = id; mesaVe(false); hud.hide(); suena('abre'); foco(id === 'finanzas' ? null : id, true); if (id !== 'finanzas') corre(async () => { if (id.startsWith('st') && S.est[+id.slice(2)].falta && c.vista === 'abajo') void c.ponVista('arriba').then(() => c.irA(id, 700)); else await c.irA(id, 900); }); pintaPanel(id, pedida);
}
function pintaPanel(id: string, pedida = '') {
  const p = panel(S, id), sin = S.firmas === 0; const l: Boton[] = p.acciones.map(a => ({ t: a.t, s: a.s, no: a.no ?? (sin ? TX.sinFirmas : undefined), f: b => firma(b, () => corre(() => hace(id, a))) }));
  const dcha = el('<div class="opciones"></div>'), o = tira.opciones(l); if (l.length) dcha.append(...o.children); const g = tira.dice(p.h, p.p); if (p.cuentas) g.firstElementChild!.append(dibujaCuentas());
  if (p.palanca) { const w = p.palanca, e = el('<div class="palanca"><b></b><div></div><p></p></div>'), d = e.querySelector('div')!, t = e.querySelector('p')!, ahora = () => (w.id === 'mant' ? S.mant : w.id === 'frec' ? S.frec : S.serv); e.querySelector('b')!.textContent = w.t; const dice = (v: unknown) => { t.textContent = nb(w.op.find(q => q.v === v)!.s); }; for (const q of w.op) { const b = el<HTMLButtonElement>('<button></button>'); b.textContent = q.t; b.setAttribute('aria-pressed', String(ahora() === q.v)); b.onmouseenter = b.onfocus = () => dice(q.v); b.onmouseleave = b.onblur = () => dice(ahora()); b.onclick = () => { if (ahora() === q.v) return; mueve(S, w.id, q.v); suena('sello'); c.refleja(S); guarda(P); pintaPanel(id); }; d.append(b); } dice(ahora()); dcha.append(e); }
  dcha.classList.add('libre'); dcha.classList.toggle('dos', dcha.children.length === 1 && !p.palanca);
  tira.abre(p.cuentas ? 'fin' : dcha.children.length ? 'op' : 're', { quien: p.quien, u: p.u, animo: p.animo, nombre: p.nombre }, p.nombre, g, ...(dcha.children.length ? [dcha] : [])); void pedida;
  const v = el<HTMLButtonElement>(`<button class="volver"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4l-8 8 8 8" fill="none" stroke="currentColor" stroke-width="4"/></svg>${TX.volver}</button>`); v.onclick = volver; tira.caja.querySelector('.esconder')!.replaceWith(v);
}
function dibujaCuentas() {
  const k = cuentas(S), T = Math.max(k.entra.reduce((a, q) => a + q.v, 0), k.sale.reduce((a, q) => a + q.v, 0)), CE = ['#F7C552', '#F4A93A', '#EE7F5B'], CS = ['#131B3D', '#3E5BA9', '#7E97CC', '#CBD6EC'], e = el('<div class="cuentas"></div>');
  for (const [n, l, C] of [['Entran', k.entra, CE], ['Salen', k.sale, CS]] as const) { const t = l.reduce((a, q) => a + q.v, 0), d = el(`<div><b></b><div class="tubo" style="width:${(t / T * 100).toFixed(1)}%"></div><small></small></div>`); d.querySelector('b')!.textContent = `${n} ${t.toFixed(1).replace('.', ',')} M`; l.forEach((q, i) => { d.querySelector('.tubo')!.append(el(`<i style="flex:${q.v} 0 0;background:${C[i]}"></i>`)); const s = el(`<span><i style="background:${C[i]}"></i></span>`); s.append(`${q.t} ${q.v.toFixed(q.v < 1 ? 2 : 1).replace('.', ',')}`); d.querySelector('small')!.append(s); }); e.append(d); } return e;
}
/** You signed something in a place: it happens, someone tells you how it went, and you go back to the table. */
async function hace(id: string, a: Accion) {
  const viva = accion(S, id, a.id); if (!viva) return mesa(); ocupado = true; const antes = visto(), r = viva.f(S); if (!r) { ocupado = false; return mesa(); } guarda(P);
  if (r.k === 'obra') { tira.cierra(); foco('st' + r.st); void cuenta(antes, r.porque); await y(espera(700)); await y(obraEn(r.st!)); c.refleja(S); globo('st' + r.st, r.dice, 4200); await y(espera(1500)); ocupado = false; mesa(); if (S.mes === 1) guia('linea', '#linea', 'lado'); return; }
  const p = panel(S, id), g = tira.dice(r.votos ? (r.k === 'alza' ? 'Están votando.' : 'Están conversando.') : r.dice, '', r.votos ? '' : r.ok ? 'amarillo' : 'azul'), b = el<HTMLButtonElement>(`<button class="rojo grande">${TX.seguir}</button>`), listo = new Promise<void>(ok => { b.onclick = () => { suena('boton'); ok(); }; });
  tira.abre('re', { quien: p.quien, u: p.u, animo: r.votos ? 'serio' : r.ok ? 'bien' : 'mal', nombre: p.nombre }, p.nombre, g); tira.botones = [b];
  if (r.votos) await y(vota(g, r)); else suena(r.ok ? 'bien' : 'mal'); g.append(b); void cuenta(antes, r.porque); if (r.k === 'campana') reacciona('medios', true); await y(listo); tira.cierra(); ocupado = false; mesa();
}
async function vota(g: HTMLElement, r: Resultado) {
  const s = el(`<div class="sillas ${r.votos!.length === 3 ? 'tres' : ''}">${r.votos!.map(() => '<i></i>').join('')}</div>`); g.firstElementChild!.append(s); await y(espera(600)); for (let i = 0; i < r.votos!.length; i++) { s.children[i].className = r.votos![i] ? 'si' : 'no'; suena(r.votos![i] ? 'moneda' : 'boton'); await y(espera(r.votos!.length === 3 ? 900 : i > 14 ? 260 : 130)); }
  await y(espera(350)); g.querySelector('h2')!.textContent = nb(r.dice); suena(r.ok ? 'bien' : 'mal');
}

// ---------- the month ends ----------
const aCuadro = (k: HTMLCanvasElement) => { const m = document.createElement('canvas'); m.width = 360; m.height = 212; m.getContext('2d')!.drawImage(k, 0, 0, 360, 212); return m.toDataURL('image/jpeg', .72); };
async function cierra() {
  if (ocupado) return; ocupado = true; finGuia(); mesaVe(false); hud.hide(); const ini = P.s.cierres.length ? P.s.cierres[P.s.cierres.length - 1] : { caja: 7.2, gente: 46, trenes: 80 }, cr = cierraMes(S), grave = cr.avisos.find(a => a.k === 'grave'); if (c.vista === 'abajo') await y(c.ponVista('arriba'));
  let t = P.mesPortada!; if (grave) { lugarFoco = 'st' + grave.st; await y(c.irA(lugarFoco, 1300)); c.sub.trenes.pausa = 4; c.refleja(S); suena('mal'); await y(c.dana(grave.st!)); reacciona(lugarFoco, false); await y(espera(900)); const h = aviso(grave, S).h!; t = { ...t, h: h.h, p: h.p, id: 'grave' }; P.canto = CANTO_FALLA; fotoMes = c.foto(lugarFoco); }
  const foto = fotoMes ?? c.foto(P.lugar), bien = !grave && cr.gente >= ini.gente - .5; archiva(t.id, t.h); P.portadas.push({ ...t, foto: aCuadro(foto) }); P.log.push(+bien);
  const R = { caja: S.caja - ini.caja, gente: S.gente - ini.gente, trenes: S.trenes - ini.trenes }, nom = MESES[cr.mes - 1]; P.motivos = { cash: { by: R.caja, why: 'en ' + nom }, people: { by: R.gente, why: 'en ' + nom }, trains: { by: R.trenes, why: 'en ' + nom } }; P.premio = cr.avisos.find(a => a.k === 'premio')?.st; P.fase = 'mes'; if (!S.fin) guarda(P);
  c.rig.flyTo(c.rig.target.x, -.4, .95, 1500); suena('tren'); await y(c.nochea(true)); const sig = S.fin ? '' : CASOS[casoPista()].pista;
  await y(portada(cr, S, t, foto, ini, P.canto, sig, S.fin ? (S.fin === 'mandato' ? TX.votar : 'Ver cómo termina') : TX.empezarMes(MESES[S.mes - 1]))); fotoMes = null; if (S.fin) return acaba(); if (P.premio === undefined) c.refleja(S); await mes();
}
/** The hint of what comes: looks at the calendar without spending the luck of the game. */
function casoPista() { const copia = JSON.parse(JSON.stringify(S)) as Estado; return casoDe(copia, S.mes); }
async function acaba() {
  ocupado = true; olvida(); const s = S; document.body.classList.add('sin-tablero'); await y(c.nochea(false, 900));
  if (s.fin === 'mandato') { c.rig.flyTo(SLICE_X0 + 13, 1, .85, 1200); await y(espera(1200)); await y(votacion(s.voto!, i => { c.rig.flyTo(SLICE_X0 + 13 + (SLICE_X1 - SLICE_X0 - 26) * i / 14, 1, .85, 900); const li = ol.querySelector(`[data-i="${i}"]`); li?.classList.add('nuevo'); })); if (s.voto! > 50) { c.fiesta('municipio', 6); await y(c.irA('municipio', 1300)); suena('gente'); await y(espera(1200)); } }
  const T = titularFinal(s), f = c.foto(s.fin === 'mandato' ? 'municipio' : 'st7'), id = s.fin === 'caja' ? 'finCaja' : s.fin === 'gente' ? 'finGente' : 'fin' + (s.voto! >= 62 ? 62 : s.voto! > 50 ? 50 : s.voto! > 42 ? 42 : 0); archiva(id, T.h); await y(c.nochea(true, 900)); final(P, f, { otra: () => empieza(null) });
}

// ---------- starting ----------
function empieza(guardada: Partida | null) {
  turno++; cierraPagina(); finGuia(); tira.cierra(); mesaVe(false); callan(); dichos.clear(); $('acelera').hidden = true; document.body.classList.remove('sin-tablero'); $('menu').hidden = true; panelDe = null; colorAntes = new Set(); fotoMes = null;
  if (!guardada) { olvida(); const g = P.guia.length >= 5 ? P.guia : []; P = nuevaPartida(undefined, [...g]); } else P = guardada; S = P.s; ocupado = true; c.protesta(null); c.refleja(S, true); hud.reset(estadoTablero()); hud.hide(); linea(); if (S.memoria.carmen === -1 && S.est[7].falta) c.letrero();
  corre(async () => { if (P.fase === 'mesa') { await y(c.nochea(false, 700)); hud.peek(); suena('mes'); c.lluvia(LLUVIA.includes(S.mes)); await y(c.irA(P.lugar.startsWith('st') ? P.lugar : 'st6', 1200)); mesa(); } else if (P.fase === 'caso') { await y(c.nochea(false, 700)); hud.peek(); suena('mes'); c.lluvia(LLUVIA.includes(S.mes)); await y(espera(900)); await caso(); } else await mes(); });
}
function titulo() { document.body.classList.add('sin-tablero'); const g = cargada(); if (g) { c.refleja(g.s, true); } inicio(g, { nueva: () => { document.body.classList.remove('sin-tablero'); empieza(null); }, sigue: () => empieza(g) }); }

// ---------- touching the city ----------
const canvas = c.renderer.domElement, etq = $('etiqueta');
canvas.addEventListener('click', e => { if (!c.rig.lastWasClick) return; const id = c.lugarEn(e.clientX, e.clientY); if (id && P.fase === 'mesa' && !ocupado) { suena('boton'); return abrePanel(id); } const q = c.toca(e.clientX, e.clientY); if (q) suena(q === 'obra' ? 'martillo' : 'boton'); });
canvas.addEventListener('pointermove', e => {
  if (e.buttons || P.fase !== 'mesa' || ocupado) { etq.hidden = true; c.resalta(null); canvas.classList.remove('mano'); return; } const id = c.lugarEn(e.clientX, e.clientY); c.resalta(id); canvas.classList.toggle('mano', !!id); etq.hidden = !id; if (!id) return;
  const i = id.startsWith('st') ? +id.slice(2) : -1, f = i >= 0 ? S.est[i].falta : null; etq.querySelector('b')!.textContent = nombreDe(id); etq.querySelector('span')!.textContent = f ? `${FALTA[f].t}, ${usdm(costoObra(S, i))}` : i >= 0 ? 'Funciona como debe' : abierto(S, id) ? panel(S, id).nombre : `Se abre ${CUANDO[ABRE[id]]}`; etq.style.transform = `translate(${Math.min(e.clientX + 16, innerWidth - etq.offsetWidth - 8)}px, ${Math.min(e.clientY + 18, innerHeight - etq.offsetHeight - 8)}px)`;
});
canvas.addEventListener('pointerleave', () => { etq.hidden = true; c.resalta(null); });
addEventListener('keydown', e => { if (e.repeat || e.metaKey || e.ctrlKey) return; const n = +e.key; if (n >= 1 && n <= 3 && tira.abierta && tira.botones[n - 1] && !tira.botones[n - 1].disabled) tira.botones[n - 1].click(); if (e.key === 'Escape') { if ($('heme')) $('heme').remove(); else if (!$('menu').hidden) menu(false); else if (panelDe) volver(); } if (e.key === 'm') sonido(!conSonido()); });

// ---------- buttons on the right ----------
const ON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l6-5v16l-6-5H3z" fill="currentColor"/><path d="M16 8q3 4 0 8M19 5q5 7 0 14" fill="none" stroke="currentColor" stroke-width="2.500"/></svg>', OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l6-5v16l-6-5H3z" fill="currentColor"/><path d="M16 9l6 6M22 9l-6 6" stroke="currentColor" stroke-width="2.500"/></svg>';
function sonido(v: boolean, ya = false) { if (!ya) ponSonido(v); const b = $('sonidoB'); b.innerHTML = v ? ON : OFF; b.title = v ? 'Quitar el sonido' : 'Poner el sonido'; b.setAttribute('aria-label', b.title); } sonido(conSonido(), true); $('sonidoB').onclick = () => sonido(!conSonido());
function menu(v: boolean) { $('menu').hidden = !v; $('menuB').setAttribute('aria-expanded', String(v)); if (!v) { const b = $('mNueva'); b.textContent = TX.deNuevo; b.className = ''; } } $('menuB').onclick = () => { suena('boton'); menu(!!$('menu').hidden); };
$('mHeme').onclick = () => { menu(false); hemeroteca(); }; $('mNueva').onclick = () => { const b = $('mNueva'); if (!b.className) { b.className = 'rojo'; b.textContent = 'Sí, borrar esta partida'; return; } menu(false); empieza(null); };
$('vCalle').onclick = () => { suena('boton'); void c.ponVista('arriba'); }; $('vAbajo').onclick = () => { suena('tren'); void c.ponVista('abajo'); }; c.onVista = v => { $('vCalle').setAttribute('aria-pressed', String(v === 'arriba')); $('vAbajo').setAttribute('aria-pressed', String(v === 'abajo')); };
$('mas').onclick = () => c.rig.flyTo(c.rig.target.x, c.rig.target.z, c.rig.zoom * 1.35, 300); $('menos').onclick = () => c.rig.flyTo(c.rig.target.x, c.rig.target.z, c.rig.zoom / 1.35, 300);
const guardaCalidad = (q: string) => { try { localStorage.setItem('metro-calidad', q); } catch { /* only for today */ } }; let elegida = false; $('calidad').onchange = () => { elegida = true; const q = $<HTMLSelectElement>('calidad').value as Calidad; c.ponCalidad(q); guardaCalidad(q); };
let banco: { t0: number; d: number[] } | null = null; $('medir').onclick = () => { if (banco) return; document.body.classList.add('midiendo'); banco = { t0: performance.now(), d: [] }; $('fluidez').hidden = false; };
function mide(now: number, dt: number) {
  const b = banco!, k = (now - b.t0) / 10000; if (k > .03) b.d.push(dt); c.rig.target.set(SLICE_X0 + 8 + (SLICE_X1 - SLICE_X0 - 16) * Math.min(1, k), 0, .4); c.rig.zoom = 1 + Math.sin(k * Math.PI * 4) * .42; c.rig.apply(); $('fluidez').textContent = `Midiendo. Faltan ${Math.max(0, Math.ceil(10 - k * 10))} s`; if (k < 1) return; banco = null; document.body.classList.remove('midiendo'); const s = [...b.d].sort((p, q) => p - q), m = 1000 / (s.reduce((p, q) => p + q, 0) / s.length), l = 1000 / s[Math.floor(s.length * .95)];
  const g = c.renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'), t = `Promedio ${m.toFixed(0)} cuadros por segundo, en los peores momentos ${l.toFixed(0)}. Calidad ${c.calidad}. ${innerWidth}×${innerHeight} a ${c.ratio}x. ${x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''}`; $('fluidez').textContent = t; void navigator.clipboard?.writeText(t).then(() => { $('fluidez').textContent = t + ' (Copiado)'; }, () => {});
}

// ---------- every frame ----------
let ult = performance.now(), cuadros = 0, fpsT = ult, lento = 0, quieto = new URLSearchParams(location.search).has('quieto');
let techo = 0;
const ponEn = (e: HTMLElement, id: string, dy = 0) => { const p = c.enPantalla(id), alto = techo + e.offsetHeight + 12; e.style.transform = `translate(${p.x.toFixed(1)}px, ${Math.max(p.y - dy, p.y > 0 ? alto : 0).toFixed(1)}px) translate(-50%, -100%)`; e.style.visibility = p.visible ? '' : 'hidden'; };
function cuadro(now: number, dt: number) {
  const h = tira.abierta ? tira.caja.offsetHeight : mesaE.classList.contains('ve') ? mesaE.offsetHeight : 0, pag = !!document.querySelector('.pagina'); c.ponInset(pag ? 0 : (h - $('hud').offsetHeight * .7) / 2 / innerHeight); c.cuadro(now, dt); caras.pinta(now); platica(now); ponGuia();
  techo = Math.max(0, $('hud').lastElementChild!.getBoundingClientRect().bottom); if (!tag.hidden && lugarFoco) ponEn(tag, lugarFoco); for (const p of pines) ponEn(p.e, p.id, 14); for (const g of globos) ponEn(g.e, g.id, 18);
}
function bucle(now: number) {
  const raw = now - ult, dt = Math.min(.05, raw / 1000); ult = now; if (banco) mide(now, raw); cuadro(now, dt); cuadros++;
  if (now - fpsT > 1000) { const f = cuadros * 1000 / (now - fpsT); cuadros = 0; fpsT = now; lento = f < 42 && !document.hidden ? lento + 1 : 0; if (lento >= 3 && !elegida && c.calidad !== 'baja') { const q = c.calidad === 'alta' ? 'media' : 'baja'; c.ponCalidad(q); $<HTMLSelectElement>('calidad').value = q; lento = 0; } }
  if (!quieto) requestAnimationFrame(bucle);
}
try { const q = localStorage.getItem('metro-calidad') as Calidad | null; if (q && ['alta', 'media', 'baja'].includes(q)) { c.ponCalidad(q); $<HTMLSelectElement>('calidad').value = q; elegida = true; } } catch { /* default quality */ }
c.refleja(S, true); linea(); c.calienta(900); if (!quieto) requestAnimationFrame(bucle);
Object.assign(window as unknown as Record<string, unknown>, { __ti: { c, frame: cuadro, ink: c.ink, rig: c.rig, hud, tira, get P() { return P; }, get S() { return S; }, get ocupado() { return ocupado; }, empieza, abrePanel, mesa, cierra, abrePagina, cap, prueba: { nuevaPartida, cierraMes, casoDe, CASOS, sugerencias, accion, mueve, titularFinal, portada, final, votacion, caras, globo }, refleja: () => c.refleja(S, true), play() { quieto = false; ult = performance.now(); requestAnimationFrame(bucle); } } });
setTimeout(() => { $('carga').classList.add('fuera'); setTimeout(() => $('carga')?.remove(), 700); titulo(); }, 300);
export type { Quien };
