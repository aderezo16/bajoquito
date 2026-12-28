import { CASOS, ESTILO, aviso, lecciones, titularFinal, type Canto } from './guion';
import { MESES, enColor, estilo, type Cierre, type Estado } from './modelo';
import { meta, usdm } from './mesa';
import { archivo, type Partida, type Portada } from './partida';
import { suena } from './sonido';
import { CARD, calm, el, flip } from './tablero';
import { TRIM, TX, nb } from './textos';
import type { Caras } from './tira';

export const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const txt = <T extends HTMLElement>(e: T, q: string, t: string) => { e.querySelector(q)!.textContent = nb(t); return e; };
const capa = document.createElement('section'); capa.id = 'capa';
/** Pages that cover the city: one at a time. */
export function abre(id: string, cls: string, ...hijos: Node[]) { cierraPagina(); const p = el(`<section class="pagina ${cls}" id="${id}"></section>`); p.append(...hijos); document.getElementById('ui')!.append(p); document.body.classList.add('pagina-abierta'); return p; }
export function cierraPagina() { document.querySelectorAll('.pagina').forEach(p => p.remove()); document.body.classList.remove('pagina-abierta'); }
/** Moves the keyboard to the main button, but only for those who are using the keyboard. */
let teclado = false; addEventListener('keydown', () => (teclado = true), true); addEventListener('pointerdown', () => (teclado = false), true); const enfoca = (b: HTMLElement) => { if (teclado) enfoca(b); };
const boton = (t: string, cls: string, f: () => void) => { const b = el<HTMLButtonElement>(`<button class="${cls}"></button>`); b.textContent = t; b.onclick = f; return b; };

export const TOTAL = Object.keys(CASOS).length * 2 + 1 + 6;

/** The first page: the sign of the station, hanging over a living city. */
export function inicio(guardada: Partida | null, on: { nueva: () => void; sigue: () => void }) {
  const h = el('<div class="letrero"><header><span>Línea 1</span><span>15 estaciones</span></header><h1 class="titular"></h1><div class="cuerpo"><p></p><div class="pie"></div></div></div>'); txt(h, 'h1', TX.titulo); txt(h, '.cuerpo p', TX.lema);
  const pie = h.querySelector('.pie')!, n = Object.keys(archivo()).length;
  if (guardada) pie.append(boton(TX.continuar(MESES[guardada.s.mes - 1]), 'rojo grande', on.sigue), boton(TX.deNuevo, 'grande', on.nueva)); else pie.append(boton(TX.empezar, 'rojo grande', on.nueva));
  if (n) pie.append(boton(`${TX.hemeroteca}: ${n} de ${TOTAL}`, 'grande', () => hemeroteca()));
  abre('inicio', '', h); enfoca(pie.firstElementChild as HTMLElement);
}
/** Every three months: what comes, the goal and who joins. */
export function trimestre(k: number, caras: Caras) {
  return new Promise<void>(ok => {
    const T = TRIM[k], h = el('<div class="letrero"><header><span></span><span></span></header><h1 class="titular"></h1><div class="cuerpo"><p></p><div class="dosc"></div><div class="pie"></div></div></div>'); const s = h.querySelectorAll('header span'); s[0].textContent = T.n; s[1].textContent = `Parte ${k + 1} de 4`; txt(h, 'h1', T.t); txt(h, '.cuerpo p', T.d);
    const d = h.querySelector('.dosc')!, m = el(`<div><h3>${T.metas.length > 1 ? 'Tus metas' : 'Tu meta'}</h3><ul></ul></div>`); for (const t of T.metas) { const li = el('<li></li>'); li.textContent = nb(t); m.querySelector('ul')!.append(li); } d.append(m);
    if (T.nuevos.length) { const n = el(`<div><h3>${k ? 'Se abre' : 'Tu equipo'}</h3><div class="nuevos"></div></div>`); for (const q of T.nuevos) { const e = el('<div><b></b><span></span></div>'); txt(txt(e, 'b', q.t), 'span', q.d); e.prepend(caras.mini({ quien: q.q, animo: 'bien' }, 232)); n.querySelector('.nuevos')!.append(e); } d.append(n); }
    if (T.extra) { const e = el('<p style="margin-top:.9em"></p>'); e.textContent = T.extra; d.after(e); }
    const b = boton(TX.empezarMes(MESES[k * 3]), 'rojo grande', () => { cierraPagina(); ok(); }); h.querySelector('.pie')!.append(b); abre('trimestre', '', h); enfoca(b);
  });
}
const GALLO = '<svg viewBox="0 0 60 60" aria-hidden="true"><g stroke="#131B3D" stroke-width="3.500" stroke-linejoin="round"><path d="M18 50q-8-14 2-24 1-14 13-14 11 0 11 12-1 6 4 12-2 14-14 16z" fill="#F7C552"/><path d="M24 13q-1-8 5-6 3-5 6 0 6-1 4 7z" fill="#EE7F5B"/><path d="M43 24l10 3-10 5z" fill="#F4A93A"/><path d="M42 33q6 1 4 7-6 0-6-5z" fill="#EE7F5B"/></g><circle cx="36" cy="23" r="2.600" fill="#131B3D"/></svg>';
export function gallito(c: Canto) { const e = el(`<div class="canto">${GALLO}<small><b></b> <span></span></small><p></p></div>`); txt(txt(txt(e, 'b', c.n), 'span', '@' + c.u), 'p', c.t); return e; }
function hoja(mes: number, t: { h: string; p: string }, foto: HTMLCanvasElement | string, fecha = `${cap(MESES[mes - 1])}, año 1`) {
  const h = el('<article class="hoja"><header><b class="titular">El Andén</b><span></span></header><h1 class="titular"></h1></article>'); txt(txt(h, 'header span', fecha), 'h1', t.h); if (t.h.length > 34) (h.querySelector('h1') as HTMLElement).style.fontSize = 'calc(var(--u) * 80)';
  if (typeof foto === 'string') { const i = new Image(); i.src = foto; i.alt = ''; h.append(i); } else h.append(foto); const p = el('<p></p>'); p.textContent = nb(t.p); h.append(p); return h;
}
const signo = (v: number, d = 0) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d).replace('.', ',')}`;
/** Why each figure ended where it did, in one line each. */
export function razones(c: Cierre, s: Estado, ini: { caja: number; gente: number; trenes: number }) {
  const entra = c.pasajes + c.subsidio + c.otros, sale = c.fijos + c.mantenimiento + c.deuda + c.buses, extra = c.extra, mal = c.avisos.find(a => a.k === 'grave');
  const arregladas = s.hechos.filter(h => h.k === 'obra' && h.mes === c.mes).length, faltan = 15 - c.color, dg = c.gente - ini.gente, dt = c.trenes - ini.trenes;
  return {
    cash: `${Math.abs(entra - sale) < .05 ? 'La línea quedó a la par' : entra > sale ? `La línea dejó ${usdm(entra - sale)}` : `La línea perdió ${usdm(sale - entra)}`}${extra < -.04 ? ` y firmaste gastos por ${usdm(-extra)}` : extra > .04 ? ` y entraron ${usdm(extra)}` : ''}.`,
    people: mal ? 'La falla la vio toda la ciudad.' : dg >= .5 ? (arregladas ? `Se nota lo que arreglaste: ${arregladas === 1 ? 'una estación' : arregladas + ' estaciones'}.` : 'El servicio cumplió y eso se nota.') : dg <= -.5 ? (faltan > 5 ? `Todavía hay ${faltan} estaciones con problemas.` : s.serv === 'r' ? 'Hay menos guardias y la gente lo siente.' : 'Este mes hubo más quejas que saludos.') : 'Todo sigue más o menos igual.',
    trains: mal ? 'La falla dejó un tren en el taller.' : c.repuestos < 12 ? 'Sin repuestos, el taller hace lo que puede.' : c.repuestos < 32 && dt < 0 ? 'Quedan pocos repuestos y el taller los estira.' : dt >= .5 ? 'El taller está ganando la carrera.' : c.mantenimiento < 1 ? 'El taller trabaja con la mitad del dinero.' : dt <= -.5 ? 'Se desgastan un poco más de lo que se arregla.' : 'El taller los sostiene.',
  };
}
/** The end of the month: the newspaper on one side and the figures on the other. */
export function portada(c: Cierre, s: Estado, t: { h: string; p: string }, foto: HTMLCanvasElement, ini: { caja: number; gente: number; trenes: number }, canto: Canto | undefined, pista: string, botonT: string) {
  return new Promise<void>(ok => {
    const R = razones(c, s, ini), k = el('<div class="cierre"><h2 class="titular"></h2><div></div></div>'); txt(k, 'h2', TX.cifras(cap(MESES[c.mes - 1]))); const filas = k.lastElementChild!;
    const f = (nombre: string, de: string, a: string, medio: string[], d: string, why: string) => { const e = el(`<div class="fila">${CARD}<b></b><span></span></div>`), t = e.querySelector<HTMLElement>('.tarjeta')!; txt(txt(e, 'b', `${nombre} ${d}`), 'span', why); flip(t, de, [], 0, true); setTimeout(() => flip(t, a, medio, 0, false, () => suena('tarjeta')), calm.matches ? 0 : 1500 + filas.children.length * 420); filas.append(e); };
    const m = (v: number) => `${v < -.05 ? '−' : ''}${Math.abs(v).toFixed(1).replace('.', ',')} M`, p = (v: number) => `${Math.round(v)} %`, entre = (a: number, b: number, g: (v: number) => string) => [g(a + (b - a) / 3), g(a + (b - a) * 2 / 3)], dif = (a: number, b: number) => Math.round(b) - Math.round(a), dc = Math.round(c.caja * 10) / 10 - Math.round(ini.caja * 10) / 10;
    f('Caja', m(ini.caja), m(c.caja), entre(ini.caja, c.caja, m), Math.abs(dc) < .05 ? 'igual' : signo(dc, 1) + ' M', R.cash); f('Gente', p(ini.gente), p(c.gente), entre(ini.gente, c.gente, p), dif(ini.gente, c.gente) ? signo(dif(ini.gente, c.gente)) : 'igual', R.people); f('Trenes', p(ini.trenes), p(c.trenes), entre(ini.trenes, c.trenes, p), dif(ini.trenes, c.trenes) ? signo(dif(ini.trenes, c.trenes)) : 'igual', R.trains);
    const orden = { mal: 0, mixto: 1, bien: 2 }, av = c.avisos.filter(a => a.k !== 'premio' && a.k !== 'premioCaja').sort((a, b) => +(a.k === 'vida') - +(b.k === 'vida') || orden[a.tono] - orden[b.tono]).slice(0, c.meta === null ? 3 : 2); if (av.length) { const u = el('<ul class="novedades"></ul>'); for (const a of av) { const li = el(`<li class="${a.tono}"></li>`); li.textContent = nb(aviso(a, s).t); u.append(li); } k.append(u); }
    if (c.meta !== null && c.mes < 12) { const pr = c.avisos.find(a => a.k === 'premio' || a.k === 'premioCaja'), e = el(`<p class="metaR ${c.meta ? '' : 'no'}"><b></b> <span></span></p>`); txt(txt(e, 'b', c.meta ? TX.metaSi + '.' : TX.metaNo + '.'), 'span', c.meta && pr ? aviso(pr, s).t : `«${TRIM[(c.mes / 3) - 1].t}» quedó a medias. Lo que sigue empieza igual.`); k.append(e); if (c.meta) setTimeout(() => suena('bien'), 2900); }
    if (canto) k.append(gallito(canto)); if (pista && c.mes < 12 && !s.fin) { const e = el('<p><b></b> <span></span></p>'); txt(txt(e, 'b', TX.proximo + '.'), 'span', pista); k.append(e); }
    const b = boton(botonT, 'rojo grande', () => { cierraPagina(); ok(); }); k.append(b); suena('papel'); abre('portada', '', hoja(c.mes, t, foto), k); enfoca(b);
  });
}
/** The vote is counted station by station, from south to north. */
export function votacion(voto: number, cadaEstacion: (i: number, si: boolean) => void) {
  return new Promise<void>(ok => {
    const h = el(`<div class="letrero urna"><header><span>13 de diciembre</span><span></span></header><h1 class="titular">¿Que siga?</h1><div class="cuerpo"><div class="gran">${CARD}</div><div class="tubo"><i></i></div><p></p><div class="pie" style="justify-content:center"></div></div></div>`), t = h.querySelector<HTMLElement>('.tarjeta')!, barra = h.querySelector<HTMLElement>('.tubo i')!, num = (v: number) => v.toFixed(1).replace('.', ',') + ' %';
    abre('votacion', '', h); flip(t, '0,0 %', [], 0, true); let i = 0; const r = Math.random, paso = () => {
      if (i < 15) { const k = i / 14, v = i === 14 ? voto : Math.max(3, Math.min(97, voto + (r() - .5) * 26 * (1 - k))); flip(t, num(v), [], 0, false, () => suena('tarjeta')); barra.style.width = v + '%'; txt(h, 'header span:last-child', `${i + 1} de 15 estaciones contadas`); cadaEstacion(i, v > 50); i++; setTimeout(paso, calm.matches ? 60 : i > 11 ? 980 : 560); return; }
      setTimeout(() => { txt(h, 'h1', voto > 50 ? 'Te quedas' : 'Te vas'); suena(voto > 50 ? 'final' : 'mal'); const b = boton('Ver la edición especial', 'rojo grande', () => { cierraPagina(); ok(); }); h.querySelector('.pie')!.append(b); enfoca(b); }, calm.matches ? 0 : 900);
    }; setTimeout(paso, 900);
  });
}
const mini = (p: Portada) => { const li = el('<li class="mini"><small></small><b class="titular"></b></li>'); txt(txt(li, 'small', cap(MESES[p.mes - 1])), 'b', p.h); const i = new Image(); i.src = p.foto; i.alt = ''; li.append(i); return li; };
/** The special edition: how it ended, what kind of manager you were and the whole year on the wall. */
export function final(p: Partida, foto: HTMLCanvasElement, on: { otra: () => void }) {
  const s = p.s, E = ESTILO[estilo(s)], T = titularFinal(s), a = el('<div></div>'), k = el('<div class="cierre"><h2 class="titular"></h2><p></p><div class="lecciones"></div><div class="pie" style="display:flex;gap:.7em;flex-wrap:wrap"></div></div>'); txt(txt(k, 'h2', E.n), 'p', E.d);
  for (const l of lecciones(s)) { const e = el('<p class="leccion"><b></b><span></span></p>'); txt(txt(e, 'b', l.t), 'span', l.d); k.querySelector('.lecciones')!.append(e); }
  const n = Object.keys(archivo()).length; k.querySelector('.pie')!.append(boton('Jugar otra vez', 'rojo grande', on.otra), boton(`${TX.hemeroteca}: ${n} de ${TOTAL}`, 'grande', () => hemeroteca()));
  a.append(hoja(Math.min(12, s.mes), T, foto, 'Edición especial'), k); const u = el('<ol class="portadas"></ol>'); u.append(...p.portadas.map(mini)); suena('papel'); void enColor; abre('final', '', a, u);
}
/** All the headlines there are. The ones you have not printed stay blank. */
export function hemeroteca() {
  const a = archivo(), h = el('<section class="pagina" id="heme"><header><div><h1 class="titular">Hemeroteca</h1><p></p></div></header><ol class="portadas"></ol></section>'), n = Object.keys(a).length; txt(h, 'p', n >= TOTAL ? 'Imprimiste todos los titulares del juego.' : `Llevas ${n} de ${TOTAL} titulares. Los que faltan salen con otras decisiones, y algunos es mejor no verlos.`);
  const b = boton('Cerrar', '', () => h.remove()); h.querySelector('header')!.append(b); const u = h.querySelector('ol')!; for (const id of Object.keys(a)) { const li = el('<li class="mini"><b class="titular"></b><small></small></li>'); txt(txt(li, 'b', a[id].h), 'small', a[id].n === 1 ? '1 vez' : a[id].n + ' veces'); u.append(li); } for (let i = n; i < TOTAL; i++) u.append(el('<li class="mini vacia">Sin imprimir</li>'));
  document.getElementById('ui')!.append(h); enfoca(b);
}
export const metaDe = meta;
void capa;
