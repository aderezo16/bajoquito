/**
 * The top of the screen, in three versions that share one state.
 *  linea   — the bar is a metro line with twelve stops, one per month of the mandate, and a train that moves along it.
 *  tablero — a departures board hanging from the ceiling, whose flaps turn when something changes.
 *  objetos — no bar: a tear-off calendar and three objects that live over the city.
 * All follow the rule of the game: what works is printed in colour, what does not stays blue, and red is never used here because red is "your turn".
 */
import './hud.css';

export type Kind = 'linea' | 'tablero' | 'objetos';
export const KINDS: Kind[] = ['linea', 'tablero', 'objetos'];
export const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
/** log: how each finished month ended, 1 well and 0 badly. */
export interface State { month: number; cash: number; people: number; trains: number; log: number[] }
type Point = { x: number; y: number };
type Meter = 'cash' | 'people' | 'trains';
interface View { month(s: State, was: number, quiet: boolean): void; meter(k: Meter, v: number, was: number, quiet: boolean): void; enter(s: State): void }

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const el = <T extends Element = HTMLElement>(html: string) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild as T; };
const money = (v: number) => v.toFixed(1).replace('.', ',');
const ease = (k: number) => 1 - (1 - k) ** 3;
function tween(ms: number, f: (k: number) => void) { const t0 = performance.now(), s = () => { const k = calm.matches ? 1 : Math.min(1, (performance.now() - t0) / ms); f(ease(k)); if (k < 1) requestAnimationFrame(s); }; s(); }

// ---------- drawings: each one exists twice, in blue and in colour, and the level decides how much colour shows ----------
const INK = '#131B3D';
const COLOR = { a: '#2B4BA0', b: '#9DBF6E', f: '#F7C552', s1: '#8A5638', s2: '#E0A67E', s3: '#B97850', h1: '#7A4526', h2: '#F1EDE4', cap: '#EE7F5B', body: '#F7C552', shade: '#DDA02F', glass: '#2B4BA0', shine: '#7FA5E3', band: '#FFFDF6', lamp: '#FFFDF6' };
const BLUE: typeof COLOR = { a: '#6C87C9', b: '#93A9DB', f: '#B3C3E8', s1: '#A9BBE4', s2: '#D3DDF3', s3: '#C5D2EF', h1: '#4A67B3', h2: '#E6ECF8', cap: '#6C87C9', body: '#C5D2EF', shade: '#A3B6E1', glass: '#6C87C9', shine: '#A9BBE4', band: '#E6ECF8', lamp: '#E6ECF8' };
const MOUTH = ['M-5.500 3q5.500-6 11 0', 'M-5 1h10', 'M-7-2q7 10 14 0z'];
const mood = (v: number) => (v >= 65 ? 2 : v >= 60 ? 1 : 0);
const draw: Record<'people' | 'trains', (p: typeof COLOR) => string> = {
  // three neighbours side by side: the share of people who trust you is the share of the group that is in colour
  people: p => `<path d="M3 104q0-34 25-34t25 34z" fill="${p.a}"/><path d="M7 78V42a21 21 0 0 1 42 0v36z" fill="${p.h1}"/><circle cx="28" cy="48" r="16.500" fill="${p.s2}"/><path d="M11 46q1-17 17-17t17 17q-13-1-20-9-4 8-14 9z" fill="${p.h1}"/>
    <path d="M97 104q0-34 25-34t25 34z" fill="${p.b}"/><circle cx="122" cy="18" r="8.500" fill="${p.h2}"/><circle cx="122" cy="47" r="18" fill="${p.s1}"/><path d="M103 49q-1-24 19-24t19 24q-7-12-19-12t-19 12z" fill="${p.h2}"/>
    <path d="M47 108q0-36 28-36t28 36z" fill="${p.f}"/><circle cx="75" cy="47" r="20" fill="${p.s3}"/><path d="M54 41q1-23 21-23t21 23z" fill="${p.cap}"/><path d="M50 41h50" stroke-width="7" stroke-linecap="round"/>
    <g fill="${INK}" stroke="none">${[[28, 47, 5.5], [75, 50, 7], [122, 48, 6]].map(([x, y, d]) => `<circle cx="${x - d}" cy="${y}" r="2.600"/><circle cx="${x + d}" cy="${y}" r="2.600"/>`).join('')}</g>
    ${[[28, 57], [75, 60], [122, 58]].map(([x, y]) => `<path class="boca" transform="translate(${x} ${y})" d="" fill="${p.band}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}`,
  trains: p => `<path d="M12 88V36Q12 6 50 6t38 30v52z" fill="${p.body}"/><path d="M72 13q16 7 16 23v52H74z" fill="${p.shade}" stroke="none"/><path d="M12 88V36Q12 6 50 6t38 30v52z" fill="none"/>
    <path d="M22 26h56v26H22z" fill="${p.glass}"/><path d="M30 51l14-24h9L39 51z" fill="${p.shine}" stroke="none"/><path d="M13 60h74v9H13z" fill="${p.band}" stroke-width="3"/><path d="M40 13h20v7H40z" fill="${p.lamp}" stroke-width="3"/>
    <circle cx="26" cy="79" r="5.500" fill="${p.lamp}" stroke-width="3.500"/><circle cx="74" cy="79" r="5.500" fill="${p.lamp}" stroke-width="3.500"/><path d="M30 88h40v8H30z" fill="${INK}"/>`,
};
/** Level mask: solid on one side and a printed edge of shrinking dots on the other. The train fills upwards, the group of people fills from left to right. */
const edge = [4.4, 3.4, 2.4, 1.4].map((r, j) => Array.from({ length: 16 }, (_, i) => `<circle cx="${i * 7.6 - 2 + (j % 2) * 3.8}" cy="${3 - j * 6.2}" r="${r}"/>`).join('')).join('');
let ids = 0;
const icon = (k: Meter) => {
  if (k === 'cash') return `<svg class="icono" viewBox="0 0 100 100" aria-hidden="true"><g class="pila" stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"></g></svg>`;
  const id = 'n' + ++ids, g = (p: typeof COLOR) => `<g stroke="${INK}" stroke-width="4.500" stroke-linejoin="round">${draw[k](p)}</g>`;
  return `<svg class="icono ${k}" viewBox="0 0 ${k === 'people' ? 150 : 100} 104" aria-hidden="true"><mask id="${id}" maskUnits="userSpaceOnUse" x="-10" y="-30" width="170" height="160"><g class="nivel" fill="#fff"><rect x="-6" y="5" width="124" height="170"/>${edge}</g></mask>${g(BLUE)}<g mask="url(#${id})">${g(COLOR)}</g></svg>`;
};
/** One coin per million. */
function coins(g: Element, v: number) {
  let s = ''; const n = Math.max(0, Math.min(21, Math.floor(v)));
  for (const col of [0, 1, 2]) for (let k = col; k < n; k += 3) { const x = [21, 50, 79][col], y = 90 - Math.floor(k / 3) * 11 - (col === 1 ? 0 : 6); s += `<path d="M${x - 17} ${y - 9}v9a17 6.500 0 0 0 34 0v-9z" fill="#DDA02F"/><ellipse cx="${x}" cy="${y - 9}" rx="17" ry="6.500" fill="#F7C552"/>`; }
  g.innerHTML = s;
}
function paint(root: Element, k: Meter, v: number) {
  if (k === 'cash') { coins(root.querySelector('.pila')!, v); return; }
  root.querySelector('.nivel')!.setAttribute('transform', k === 'people' ? `translate(${(v * 1.5).toFixed(2)} -4) rotate(90)` : `translate(0 ${(100 - v * .94).toFixed(2)})`);
  if (k === 'people') root.querySelectorAll('.boca').forEach(b => { const m = mood(v); b.setAttribute('d', MOUTH[m]); (b as SVGElement).style.fill = m === 2 ? '' : 'none'; });
}
const TRAIN = `<svg class="tren" viewBox="0 0 150 64" aria-hidden="true"><g stroke="${INK}" stroke-width="5" stroke-linejoin="round"><path d="M4 52V14q0-8 8-8h92q34 0 42 34v12z" fill="#F7C552"/><path d="M6 40h138l3 12H4z" fill="#FFFDF6" stroke-width="3.500"/><path d="M112 16q18 4 24 21h-24z" fill="#2B4BA0"/><g fill="#2B4BA0"><path d="M16 16h20v16H16zM45 16h20v16H45zM74 16h24v16H74z"/></g></g><g fill="${INK}"><circle cx="28" cy="55" r="7"/><circle cx="50" cy="55" r="7"/><circle cx="104" cy="55" r="7"/><circle cx="126" cy="55" r="7"/></g></svg>`;

const LABEL: Record<Meter, string> = { cash: 'Caja, en USD', people: 'Gente', trains: 'Trenes' };
const text = (k: Meter, v: number) => (k === 'cash' ? money(v) + ' M' : Math.round(v) + ' %');
const METERS: Meter[] = ['cash', 'people', 'trains'];
const rows = () => METERS.map(k => `<li data-k="${k}">${icon(k)}<div><b class="titular"></b><span>${LABEL[k]}</span></div></li>`).join('');
/** Number and drawing move together. */
function plain(root: Element) {
  return (k: Meter, v: number, was: number, quiet: boolean) => {
    const li = root.querySelector(`[data-k=${k}]`)!, b = li.querySelector('b')!, set = (x: number) => { b.textContent = text(k, x); paint(li, k, x); };
    if (quiet) return set(v); tween(1100, q => set(was + (v - was) * q));
    li.classList.remove('late'); void (li as HTMLElement).offsetWidth; li.classList.add('late');
  };
}

// ---------- 1. the line of the mandate ----------
function linea(root: HTMLElement): View {
  const X = (i: number) => 3.8 + i * (91.2 / 11);
  root.append(el(`<div class="placa"><strong class="titular nombre">Metro de la Capital</strong><div class="mes"><b class="titular"></b><span></span></div><ul class="datos">${rows()}</ul></div>`),
    el(`<div class="via"><i class="riel"></i>${MONTHS.map((_, i) => `<i class="tramo" style="left:${i ? X(i - 1) : 0}%;width:${i ? X(i) - X(i - 1) : X(0)}%"><u></u></i>`).join('')}${MONTHS.map((m, i) => `<em class="parada" style="left:${X(i)}%">${m[0]}</em>`).join('')}<div class="cabina">${TRAIN}</div></div>`));
  const seg = [...root.querySelectorAll('.tramo')], stop = [...root.querySelectorAll<HTMLElement>('.parada')], cab = root.querySelector('.cabina') as HTMLElement, name = root.querySelector('.mes b')!, sub = root.querySelector('.mes span')!;
  const go = (s: State) => {
    cab.style.left = X(s.month - 1) + '%';
    // the stretch that leads to a month is painted with the result of the month before it
    seg.forEach((e, i) => { e.classList.toggle('va', i < s.month); e.classList.toggle('mal', i > 0 && s.log[i - 1] === 0); });
    stop.forEach((e, i) => { e.classList.toggle('va', i < s.month - 1); e.classList.toggle('mal', s.log[i] === 0); e.title = `${MONTHS[i]}: ${i < s.month - 1 ? (s.log[i] ? 'cerró bien' : 'cerró mal') : i === s.month - 1 ? 'vas aquí' : 'falta'}`; });
  };
  const label = (s: State) => { name.textContent = MONTHS[s.month - 1]; sub.innerHTML = `Mes ${s.month}<br>de 12`; };
  return {
    month(s, _w, quiet) { root.classList.toggle('parte', quiet); go(s); label(s); if (quiet) { void cab.offsetWidth; root.classList.remove('parte'); } else { const p = name.parentElement!; p.classList.remove('gira'); void p.offsetWidth; p.classList.add('gira'); } }, meter: plain(root),
    enter(s) { if (calm.matches) return; root.classList.add('parte'); cab.style.left = '-9%'; seg.forEach(e => e.classList.remove('va')); void cab.offsetWidth; requestAnimationFrame(() => { root.classList.remove('parte'); go(s); }); },
  };
}

// ---------- 2. the departures board ----------
const LETTERS = ' ABCDEFGHIJLMNOPRSTUVYZ', DIGITS = '0123456789';
function tile(cls = '') { return `<i class="teja ${cls}"><u></u><u></u><u></u><u></u></i>`; }
function flip(t: HTMLElement, to: string, delay: number, quiet: boolean) {
  const [up, low, a, b] = [...t.children] as HTMLElement[], put = (e: HTMLElement, c: string) => { e.dataset.c = c; };
  const from = t.dataset.c ?? ' ', settle = (c: string) => { for (const e of [up, low, a, b]) put(e, c); }; t.dataset.c = to; const turn = String(+(t.dataset.t ?? 0) + 1); t.dataset.t = turn;
  for (const e of [a, b]) e.getAnimations().forEach(x => x.cancel());                 // a change that arrives in the middle of another one takes over
  if (quiet || calm.matches || from === to) return settle(to); settle(from);
  const set = /[0-9]/.test(to) ? DIGITS : LETTERS, path = Array.from({ length: 3 + Math.floor(Math.random() * 4) }, () => set[Math.floor(Math.random() * set.length)]); path.push(to);
  let now = from; const step = () => {
    if (t.dataset.t !== turn) return; const c = path.shift(); if (c === undefined) return settle(to);
    put(up, c); put(low, now); put(a, now); put(b, c); now = c; const ms = path.length ? 48 : 90;
    const fall = a.animate([{ transform: 'rotateX(0)' }, { transform: 'rotateX(-90deg)' }], { duration: ms, easing: 'ease-in', fill: 'forwards' });
    fall.onfinish = () => { b.animate([{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0)' }], { duration: ms, easing: 'ease-out' }).onfinish = () => { settle(c); fall.cancel(); step(); }; };
  };
  setTimeout(step, delay);
}
function tablero(root: HTMLElement): View {
  root.append(el(`<div class="caja"><s></s><s></s><header><strong class="titular">Metro de la Capital</strong><div class="focos">${MONTHS.map(m => `<i title="${m}"></i>`).join('')}</div></header>
    <ul><li data-k="month"><div><span></span><p>${tile().repeat(10)}</p></div></li><li data-k="cash">${icon('cash')}<div><span>${LABEL.cash}</span><p>${tile() + tile() + tile('coma') + tile()}<b class="titular">M</b></p></div></li><li data-k="people">${icon('people')}<div><span>Gente</span><p>${tile() + tile()}<b class="titular">%</b></p></div></li><li data-k="trains">${icon('trains')}<div><span>Trenes</span><p>${tile() + tile()}<b class="titular">%</b></p></div></li></ul></div>`));
  const box = root.querySelector('.caja') as HTMLElement, tiles = (k: string) => [...root.querySelectorAll<HTMLElement>(`[data-k=${k}] .teja`)], write = (k: string, s: string, quiet: boolean) => tiles(k).forEach((t, i) => flip(t, s[i] ?? ' ', i * 42, quiet));
  const swing = () => { if (!calm.matches) box.animate([0, -.9, .6, -.35, .15, 0].map(r => ({ transform: `rotate(${r}deg)` })), { duration: 1300, easing: 'ease-out' }); };
  const str = (k: Meter, v: number) => (k === 'cash' ? money(v).padStart(4, ' ') : String(Math.round(v)).padStart(2, ' '));
  const m = (s: State, quiet: boolean) => { write('month', MONTHS[s.month - 1].toUpperCase(), quiet); root.querySelector('[data-k=month] span')!.textContent = `Mes ${s.month} de 12`; root.querySelectorAll('.focos i').forEach((f, i) => { f.className = i < s.month - 1 ? (s.log[i] ? 'bien' : 'mal') : i === s.month - 1 ? 'hoy' : ''; }); };
  return {
    month(s, _w, quiet) { m(s, quiet); if (!quiet) swing(); },
    meter(k, v, was, quiet) { write(k, str(k, v), quiet); const li = root.querySelector(`[data-k=${k}]`)!; if (quiet) paint(li, k, v); else { tween(900, q => paint(li, k, was + (v - was) * q)); swing(); } },
    enter(s) { if (calm.matches) return; root.querySelectorAll<HTMLElement>('.teja').forEach(t => flip(t, ' ', 0, true)); m(s, false); for (const k of METERS) write(k, str(k, s[k]), false); box.animate([{ transform: 'translateY(-130%)' }, { transform: 'translateY(4%)', offset: .7 }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.2,.8,.3,1)' }); },
  };
}

// ---------- 3. objects over the city ----------
function objetos(root: HTMLElement): View {
  const page = (n: number) => `<div class="hoja-mes"><b class="titular">${MONTHS[n - 1].slice(0, 3)}</b><span>${n} de 12</span></div>`;
  root.append(el(`<div class="izq"><div class="calendario"><div class="taco"></div><i></i></div><strong class="titular nombre">Metro de la Capital</strong></div>`), el(`<ul class="datos">${rows()}</ul>`));
  const pad = root.querySelector('.taco')!, put = (s: State) => pad.replaceChildren(el(page(s.month)));
  return {
    month(s, was, quiet) {
      if (!quiet && !calm.matches) { const old = el(page(was)); old.classList.add('vuela'); root.querySelector('.calendario')!.append(old); old.animate([{ transform: 'none' }, { transform: 'translate(6%, 10%) rotate(-9deg)', offset: .22 }, { transform: 'translate(120%, 190%) rotate(48deg)', opacity: 1, offset: .8 }, { transform: 'translate(150%, 260%) rotate(80deg)', opacity: 0 }], { duration: 1250, easing: 'cubic-bezier(.4,0,.7,1)' }).onfinish = () => old.remove(); }
      put(s);
    }, meter: plain(root),
    enter() { if (calm.matches) return; [root.querySelector('.calendario')!, root.querySelector('.izq .nombre')!, ...root.querySelectorAll('.datos li')].forEach((e, i) => e.animate([{ transform: 'translateY(-240%)' }, { transform: 'translateY(9%)', offset: .7 }, { transform: 'none' }], { duration: 560, delay: i * 75, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.3,1)' })); },
  };
}

const VIEWS: Record<Kind, (r: HTMLElement) => View> = { linea, tablero, objetos };

export class Hud {
  kind: Kind = 'linea'; state: State; private view!: View; private live = el('<p class="lector" aria-live="polite"></p>');
  /** Where on the screen the things of the city happen: money goes there and trust comes from there. */
  place: () => Point = () => ({ x: innerWidth / 2, y: innerHeight / 2 });
  constructor(readonly root: HTMLElement, start: State) { this.state = { ...start, log: [...start.log] }; }
  use(kind: Kind, show = true) {
    this.kind = kind; this.root.className = document.body.dataset.barra = kind; this.root.replaceChildren(this.live); this.view = VIEWS[kind](this.root);
    [...this.root.children].forEach(c => c !== this.live && c.setAttribute('aria-hidden', 'true')); this.all(); if (show) this.view.enter(this.state);
  }
  private all() { const s = this.state; this.view.month(s, s.month, true); for (const k of METERS) this.view.meter(k, s[k], s[k], true); this.read(); }
  private read() { const s = this.state; this.live.textContent = `${MONTHS[s.month - 1]}, mes ${s.month} de 12. Caja: USD ${money(s.cash)} millones. Gente: ${s.people} %. Trenes: ${s.trains} %.`; }
  /** Back to the start, with no show. */
  reset(s: State) { this.state = { ...s, log: [...s.log] }; this.all(); }
  /** The month ends well or badly, and the next one begins. */
  next(well: boolean) { const s = this.state, was = s.month; s.log[was - 1] = +well; s.month = Math.min(12, was + 1); this.view.month(s, was, false); this.read(); }
  /** A figure changes: something travels between the city and the bar, and then the figure moves. */
  change(k: Meter, v: number) {
    const was = this.state[k], up = v > was, li = this.root.querySelector(`[data-k=${k}]`)!, r = li.querySelector('.icono')!.getBoundingClientRect(), here = { x: r.left + r.width / 2, y: r.top + r.height / 2 }, there = this.place(); this.state[k] = v; this.read();
    const cls = k === 'cash' ? 'moneda' : up ? 'gota' : 'gota triste';
    if (up) { this.flow(there, here, cls, 16); setTimeout(() => this.land(li, k, v, was), calm.matches ? 0 : 760); } else { this.land(li, k, v, was); this.flow(here, there, cls, k === 'cash' ? 7 : 12); }
  }
  private land(li: Element, k: Meter, v: number, was: number) {
    if (!li.isConnected) return; this.view.meter(k, v, was, false);
    const d = v - was, r = li.getBoundingClientRect(), n = el(`<b class="cambio titular ${d > 0 ? 'mas' : 'menos'}" aria-hidden="true">${d > 0 ? '+' : '−'}${k === 'cash' ? money(Math.abs(d)) + ' M' : Math.abs(Math.round(d))}</b>`);
    n.style.left = r.left + r.width / 2 + 'px'; n.style.top = this.root.getBoundingClientRect().bottom + 'px'; document.body.append(n); setTimeout(() => n.remove(), 2600);
  }
  private flow(a: Point, b: Point, cls: string, n: number) {
    if (calm.matches) return;
    for (let i = 0; i < n; i++) {
      const d = el(`<i class="viaja ${cls}" aria-hidden="true"></i>`), s = .55 + Math.random() * .6, j = () => (Math.random() - .5) * innerHeight * .07, x0 = a.x + j(), y0 = a.y + j(), x1 = b.x + j() * .4, y1 = b.y + j() * .4, mx = (x0 + x1) / 2 + (Math.random() - .5) * innerHeight * .3, my = (y0 + y1) / 2 - innerHeight * .04;
      document.body.append(d); const at = (q: number) => { const u = 1 - q; return `translate(${(u * u * x0 + 2 * u * q * mx + q * q * x1).toFixed(1)}px, ${(u * u * y0 + 2 * u * q * my + q * q * y1).toFixed(1)}px)`; };
      d.animate([0, .15, .3, .45, .6, .75, .9, 1].map(q => ({ transform: `${at(q)} translate(-50%, -50%) scale(${(q === 0 ? .2 : q === 1 ? .5 : s).toFixed(2)})` })), { duration: 820 + Math.random() * 260, delay: i * 38, easing: 'cubic-bezier(.45,.05,.5,1)', fill: 'backwards' }).onfinish = () => d.remove();
    }
  }
}
