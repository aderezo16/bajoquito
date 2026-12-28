import * as THREE from 'three';
import { PEN } from '../ink/material';
import type { InkPipeline } from '../ink/pipeline';
import { retrato, type Gesto } from './retratos';
import { el } from './tablero';
import { GENTE, type Quien } from './guion';
import { TX, nb } from './textos';

type Animo = Gesto['animo'];
export interface Quien2 { quien: Quien; u?: string; animo: Animo; nombre?: string }
/** Portraits: a few stills of each person, so they blink and talk. */
export class Caras {
  private fotos = new Map<string, HTMLCanvasElement>(); private actor: { q: Quien2; hasta: number; x: CanvasRenderingContext2D; sig: number } | null = null;
  constructor(private snap: InkPipeline) {}
  foto(q: Quien2, ojos = false, habla = false) {
    const k = [q.quien, q.u ?? '', q.animo, +ojos, +habla].join('/'); let c = this.fotos.get(k);
    if (!c) { const p = retrato(q.quien, { animo: q.animo, ojos, habla }, q.quien === 'vecino' || q.quien === 'vecina' ? q.u : ''), d = PEN.uDetail.value; this.snap.night = 0; this.snap.rain = 0; Object.assign(this.snap.settings, { line: .9, dot: 1, shade: 1 }); c = this.snap.still(p.scene, p.cam, 512, 512, true); PEN.uDetail.value = d; this.fotos.set(k, c); p.scene.traverse(o => (o as THREE.Mesh).geometry?.dispose()); }
    return c;
  }
  /** A canvas that is alive while it is the last one asked for. */
  viva(q: Quien2, ms = 1800) { const c = document.createElement('canvas'); c.width = c.height = 512; this.actor = { q, hasta: performance.now() + ms, x: c.getContext('2d')!, sig: 0 }; this.pinta(performance.now(), true); return c; }
  /** A small round face for buttons and pins. */
  mini(q: Quien2, px = 168) { const c = document.createElement('canvas'); c.width = c.height = px; const f = this.foto(q); c.getContext('2d')!.drawImage(f, 72, 34, 368, 368, 0, 0, px, px); c.setAttribute('aria-hidden', 'true'); return c; }
  pinta(now: number, ya = false) {
    const a = this.actor; if (!a || (now < a.sig && !ya)) return; const habla = now < a.hasta, ojos = !habla && Math.random() < .2;
    a.sig = now + (habla ? 110 : ojos ? 120 : 420); a.x.drawImage(this.foto(a.q, ojos, habla && Math.random() < .55), 0, 0);
  }
}

export interface Boton { t: string; s?: string; no?: string; em?: string; f: (b: HTMLButtonElement) => void }
/** The strip at the bottom. It always has the same shape, whoever speaks: a face, what they say and what you can answer. */
export class Tira {
  abierta = false; private llamado = ''; botones: HTMLButtonElement[] = [];
  constructor(readonly caja: HTMLElement, private llama: HTMLButtonElement, private caras: Caras) { llama.onclick = () => this.dobla(false); }
  dobla(si: boolean) { this.caja.classList.toggle('ve', !si); this.abierta = !si; this.llama.hidden = !si; if (si) this.llama.querySelector('span')!.textContent = this.llamado; }
  opciones(l: Boton[]) {
    const o = el(`<div class="opciones ${l.length <= 2 ? 'dos' : ''}"></div>`); this.botones = [];
    for (const q of l) { const b = el<HTMLButtonElement>(`<button class="opcion ${q.no ? 'no' : ''}" ${q.no ? 'disabled' : ''}><span><b></b><i></i></span><em>${q.em ?? TX.firmar}</em></button>`); b.querySelector('b')!.textContent = nb(q.t); b.querySelector('i')!.textContent = nb(q.no ?? q.s ?? ''); if (!q.no && !q.s) b.querySelector('i')!.remove(); b.onclick = () => q.f(b); if (!q.no) this.botones.push(b); o.append(b); }
    return o;
  }
  dice(h: string, p = '', color = '', ...mas: HTMLElement[]) { const g = el(`<div class="vi globo ${color}"><div class="dice"><h2></h2></div></div>`), d = g.firstElementChild!; d.querySelector('h2')!.textContent = nb(h); if (p) { const e = el('<p></p>'); e.textContent = nb(p); d.append(e); } d.append(...mas); return g; }
  abre(cls: 'op' | 're' | 'fin', q: Quien2, llamado: string, ...resto: HTMLElement[]) {
    const f = el('<div class="vi cara"></div>'), c = this.caras.viva(q), n = q.nombre ?? GENTE[q.quien].n, h = el(`<button class="esconder" aria-label="${TX.esconder}" title="${TX.esconder}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8l8 8 8-8" fill="none" stroke="currentColor" stroke-width="4"/></svg></button>`);
    c.setAttribute('role', 'img'); c.setAttribute('aria-label', n); f.append(c); if (n) { const b = el('<b></b>'); b.textContent = n; f.append(b); } h.onclick = () => this.dobla(true); this.llamado = llamado;
    this.caja.className = cls; resto[resto.length - 1].append(h); this.caja.replaceChildren(f, ...resto); this.llama.hidden = true; this.abierta = true; requestAnimationFrame(() => requestAnimationFrame(() => { if (this.abierta) this.caja.classList.add('ve'); }));
  }
  cierra() { this.caja.classList.remove('ve'); this.llama.hidden = true; this.abierta = false; this.botones = []; }
}
