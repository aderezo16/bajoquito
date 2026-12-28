/**
 * The rules of the game, with no drawing in them: a mandate of twelve months in charge of the Metro.
 *
 * What it has to teach by playing:
 *  1. the fare does not pay for the trip;  2. the debt was signed before you arrived;
 *  3. what you cut from maintenance comes back as failures;  4. a public purchase takes months;
 *  5. managing well is not enough: others also have to want it.
 *
 * Everything random goes through the seed kept in the state, so a saved game continues exactly as it was.
 */
export type Nivel = 'r' | 'n' | 'f';
export type Frec = 4 | 5 | 6;
export type Falta = 'escalera' | 'luz' | 'banos' | 'gotera' | 'agua' | 'camaras' | 'torniquetes' | 'ascensor' | 'falla';
export interface Estacion { falta: Falta | null; desde: number; anuncio: number }
export interface Efecto { caja?: number; gente?: number; trenes?: number; repuestos?: number; pasajeros?: number; concejo?: number; alcalde?: number; buses?: number }
export interface Aviso { k: string; tono: 'bien' | 'mal' | 'mixto'; st?: number; n?: number }
export interface Cierre {
  mes: number; caja: number; gente: number; trenes: number; pasajeros: number; repuestos: number; color: number;
  antes: { caja: number; gente: number; trenes: number; pasajeros: number };
  pasajes: number; subsidio: number; otros: number; fijos: number; mantenimiento: number; deuda: number; buses: number; extra: number; viajes: number;
  avisos: Aviso[]; meta: boolean | null;
}
export interface Estado {
  v: 3; rng: number; mes: number; firmas: number;
  caja: number; gente: number; trenes: number; repuestos: number; pasajeros: number;
  mant: Nivel; mantAntes: Nivel; frec: Frec; serv: Nivel;
  subsidio: number; pasaje: number; cobro: number; otros: number; fijos: number; integracion: number; integraPend: number; costoBuses: number;
  concejo: number; alcalde: number; riesgo: number; pedidos: number;
  est: Estacion[];
  compra: { desde: number; paga: number; llega: number; valor: number; urgente?: boolean } | null;
  pasajePend: { valor: number; mes: number } | null; contraloria: number | null; falloGrave: number;
  /** What people remember about you. */
  memoria: Record<string, number>;
  hechos: { mes: number; k: string; arg?: number; ok?: boolean }[];
  metas: boolean[]; graves: number; cierres: Cierre[]; fin: null | 'caja' | 'gente' | 'mandato'; voto: number | null;
}

export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const NOMBRES = ['Quitumbe', 'Morán Valverde', 'Solanda', 'El Calzado', 'El Recreo', 'La Magdalena', 'San Francisco', 'La Alameda', 'El Ejido', 'Universidad Central', 'La Pradera', 'La Carolina', 'Iñaquito', 'Jipijapa', 'El Labrador'];
/** Weight of each station in the trips of the line. */
export const PESO = [25, 9, 11, 8, 14, 9, 16, 8, 10, 12, 7, 12, 17.5, 6, 22];
const PT = PESO.reduce((a, b) => a + b, 0);
/** What each work costs (USD M). */
export const COSTO: Record<Falta, number> = { escalera: .4, luz: .25, banos: .2, gotera: .3, agua: .3, camaras: .25, torniquetes: .25, ascensor: .35, falla: .3 };
/** Going back to a station that was already fixed is a smaller job. */
export const costoDe = (e: Estacion) => (e.falta ? (e.desde && e.falta !== 'falla' ? Math.round(COSTO[e.falta] * 12) / 20 : COSTO[e.falta]) : 0);
const FALTAS: (Falta | null)[] = ['banos', 'luz', 'escalera', null, 'gotera', 'agua', null, 'escalera', 'camaras', 'torniquetes', 'luz', 'ascensor', null, 'ascensor', 'escalera'];

export const R = {
  dias: 27, base: 213, deuda: 5.5, fijos: 4.6, subsidio: 9, pasaje: .45,
  mant: { r: .6, n: 1.2, f: 1.6 }, efecto: { r: -1.2, n: 2.8, f: 5.2 }, desgaste: 3.3, ritmo: { 4: 1.25, 5: 1, 6: .85 },
  frecPas: { 4: 1.06, 5: 1, 6: .94 }, frecCosto: { 4: .5, 5: 0, 6: -.4 }, frecGente: { 4: 4, 5: 0, 6: -6 },
  servCosto: { r: -.35, n: 0, f: .3 }, servGente: { r: -7, n: 0, f: 4 },
  gastoRepuestos: 7, compra: 2.5, urgente: 3.5, campana: .3, rendir: .1, buses: [.12, .32], cajaMin: -3, genteMin: 22,
};
export const TRIMESTRES = [
  { n: 'La herencia', meta: 'Pide repuestos y llega a abril con trenes en 74 o más' },
  { n: 'Las cuentas', meta: 'Consigue un ingreso nuevo y cierra junio con USD 1 M o más' },
  { n: 'La ciudad', meta: 'Llega a octubre con 12 estaciones en color' },
  { n: 'La elección', meta: 'Que la ciudad vote para que sigas' },
];
const cl = (v: number, a = 0, b = 100) => Math.max(a, Math.min(b, v));

/** Mulberry32: small, repeatable and good enough for a game. */
export function azar(s: Estado): number { let t = (s.rng = (s.rng + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

export function nuevo(semilla = Math.floor(Math.random() * 2 ** 31)): Estado {
  return {
    v: 3, rng: semilla | 0, mes: 1, firmas: 2, caja: 7.2, gente: 46, trenes: 80, repuestos: 44, pasajeros: 205,
    mant: 'n', mantAntes: 'r', frec: 5, serv: 'n', subsidio: R.subsidio, pasaje: R.pasaje, cobro: .85, otros: .15, fijos: R.fijos, integracion: 40, integraPend: 0, costoBuses: 0,
    concejo: 48, alcalde: 50, riesgo: 0, pedidos: 0, est: FALTAS.map(f => ({ falta: f, desde: 0, anuncio: 0 })),
    compra: null, pasajePend: null, contraloria: null, falloGrave: -9, memoria: {}, hechos: [], metas: [], graves: 0, cierres: [], fin: null, voto: null,
  };
}

// ---------- readings ----------
export const trimestre = (mes: number) => Math.min(3, Math.floor((mes - 1) / 3));
export const enColor = (s: Estado) => s.est.filter(e => !e.falta).length;
/** Share of the trips that start in a station that works. */
export const parteColor = (s: Estado) => s.est.reduce((a, e, i) => a + (e.falta ? 0 : PESO[i]), 0) / PT;
export const costoMes = (s: Estado) => s.fijos + R.mant[s.mant] + R.frecCosto[s.frec] + R.servCosto[s.serv] + R.deuda + s.costoBuses;
export const ingresoPasajes = (s: Estado, pas = s.pasajeros) => pas * 1000 * R.dias * s.pasaje * s.cobro / 1e6;
export const saldoMes = (s: Estado) => ingresoPasajes(s) + s.subsidio + s.otros - costoMes(s);
/** Chance of a failure next month. */
export const riesgoFalla = (s: Estado) => Math.min(.8, .02 + Math.max(0, 77 - s.trenes) * .015 + s.riesgo);
export const valorAnuncio = (i: number) => .03 + PESO[i] / PT * .55;
/** Where people's mood is heading if nothing else happens. */
export function rumboGente(s: Estado) {
  return 13 + .34 * s.trenes - Math.max(0, 66 - s.trenes) * .45 + 25 * parteColor(s) + R.frecGente[s.frec] + R.servGente[s.serv] - (s.pasaje - .45) * 45 + (s.integracion - 40) * .14 - (s.subsidio - R.subsidio) * 1.5;
}
/** Votes in the Council, 21 seats. */
export function votosConcejo(s: Estado, valor: number) { const p = cl(.33 + (s.concejo - 50) / 90 + (s.gente - 50) / 150 - (valor > .5 ? .13 : 0) - (s.mes >= 10 ? .2 : 0), .03, .95); return { p, votos: Math.round(21 * p) }; }
export const probAlcalde = (s: Estado) => cl(.42 + (s.alcalde - 50) / 90 + (s.gente - 50) / 130 + (s.caja + saldoMes(s) * 3 < 2 ? .1 : -.08) - s.pedidos * .34, .02, .95);
export const probBuses = (s: Estado, buena: boolean) => cl((buena ? .74 : .42) + (s.memoria.buses ?? 0) * .12 + (s.gente - 50) / 200, .05, .95);

// ---------- things you sign ----------
export function aplica(s: Estado, e: Efecto) {
  if (e.caja) s.caja += e.caja; if (e.gente) s.gente = cl(s.gente + e.gente); if (e.trenes) s.trenes = cl(s.trenes + e.trenes); if (e.repuestos) s.repuestos = cl(s.repuestos + e.repuestos);
  if (e.pasajeros) s.pasajeros += e.pasajeros; if (e.concejo) s.concejo = cl(s.concejo + e.concejo); if (e.alcalde) s.alcalde = cl(s.alcalde + e.alcalde); if (e.buses) s.integracion = cl(s.integracion + e.buses);
}
const anota = (s: Estado, k: string, arg?: number, ok?: boolean) => { s.hechos.push({ mes: s.mes, k, arg, ok }); };
const firma = (s: Estado) => { if (s.firmas <= 0) return false; s.firmas--; return true; };

export function arregla(s: Estado, i: number, gratis = false, sinFirma = gratis) {
  const e = s.est[i]; if (!e.falta || (!sinFirma && !firma(s))) return false;
  if (!gratis) s.caja -= costoDe(e); s.gente = cl(s.gente + .75 + PESO[i] / 14); s.pasajeros += PESO[i] * .055; e.falta = null; e.desde = s.mes; anota(s, 'obra', i); return true;
}
export function pideRepuestos(s: Estado) { if (s.compra || !firma(s)) return false; const d = 4 + Math.floor(azar(s) * 3); s.compra = { desde: s.mes, paga: s.mes + 2, llega: s.mes + d, valor: R.compra }; anota(s, 'compra'); return true; }
export function compraUrgente(s: Estado) { if (s.mes - s.falloGrave > 2 || s.compra?.urgente || !firma(s)) return false; s.caja -= R.urgente; s.compra = { desde: s.mes, paga: 0, llega: s.mes + 1 + Math.floor(azar(s) * 2), valor: 0, urgente: true }; if (azar(s) < .5) s.contraloria = s.mes + 3; anota(s, 'urgente'); return true; }
export function pideAlcalde(s: Estado) { const p = probAlcalde(s); if (!firma(s)) return null; const ok = azar(s) < p; if (ok) { s.subsidio += .6; s.pedidos++; s.gente = cl(s.gente - 2); s.alcalde = cl(s.alcalde - 6); } else s.alcalde = cl(s.alcalde - 3); anota(s, 'alcalde', undefined, ok); return ok; }
export function pideAlza(s: Estado, valor: number) {
  if (s.pasajePend || s.pasaje >= valor) return null; const { p } = votosConcejo(s, valor); if (!firma(s)) return null;
  const votos: boolean[] = []; for (let k = 0; k < 21; k++) votos.push(azar(s) < p); const si = votos.filter(Boolean).length, ok = si >= 11;
  if (ok) { s.pasajePend = { valor, mes: s.mes + 2 }; s.gente = cl(s.gente - 4); s.concejo = cl(s.concejo - 6); } else s.concejo = cl(s.concejo - 3); anota(s, 'alza', valor, ok); return { ok, si, votos };
}
export function rindeCuentas(s: Estado) { if (!firma(s)) return false; s.caja -= R.rendir; s.concejo = cl(s.concejo + 14); s.gente = cl(s.gente + 2); anota(s, 'cuentas'); return true; }
export function campana(s: Estado) { if (!firma(s)) return false; const n = s.hechos.filter(h => h.k === 'campana').length; s.caja -= R.campana; s.gente = cl(s.gente + Math.max(1.5, 5 - n * 1.5)); s.memoria.campana = s.mes; anota(s, 'campana'); return true; }
export function ofreceBuses(s: Estado, buena: boolean) {
  const p = probBuses(s, buena); if (!firma(s)) return null; const sis = [0, 1, 2].map(() => azar(s) < p), n = sis.filter(Boolean).length; s.memoria.buses = (s.memoria.buses ?? 0) + (n >= 2 ? 1 : -1) * .5;
  s.integraPend += n * 6; s.costoBuses += R.buses[buena ? 1 : 0] * n / 3; if (n) s.gente = cl(s.gente + n * .8); anota(s, 'buses', n, n > 0); return { n, sis };
}
export function vendeAnuncio(s: Estado, i: number) { if (s.est[i].anuncio || s.est[i].falta || !firma(s)) return false; s.est[i].anuncio = s.mes + 2; anota(s, 'anuncio', i); return true; }

// ---------- the month goes by ----------
export function cierraMes(s: Estado): Cierre {
  const m = s.mes, av: Aviso[] = [], antes = { caja: s.caja, gente: s.gente, trenes: s.trenes, pasajeros: s.pasajeros };
  const cajaIni = s.cierres.length ? s.cierres[s.cierres.length - 1].caja : 7.2;
  if (s.pasajePend?.mes === m) { s.pasaje = s.pasajePend.valor; s.pasajePend = null; s.gente = cl(s.gente - 3); av.push({ k: 'alza', tono: 'mixto', n: s.pasaje }); }
  if (s.integraPend > 0) { const k = Math.min(3, s.integraPend); s.integracion += k; s.integraPend -= k; }
  if (s.compra) { if (s.compra.paga === m) { s.caja -= s.compra.valor; av.push({ k: 'paga', tono: 'mixto' }); } if (s.compra.llega === m) { s.repuestos = cl(s.repuestos + 46); av.push({ k: 'llega', tono: 'bien', n: m - s.compra.desde }); s.compra = null; } }
  if (s.contraloria === m) { s.contraloria = null; s.caja -= .4; s.gente = cl(s.gente - 4); s.concejo = cl(s.concejo - 10); av.push({ k: 'contraloria', tono: 'mal' }); }
  s.est.forEach((e, i) => { if (e.anuncio === m) { s.otros += valorAnuncio(i); e.anuncio = 99; av.push({ k: 'anuncio', tono: 'bien', st: i, n: valorAnuncio(i) }); } });
  if (m === 4) { s.fijos += .25; av.push({ k: 'luz', tono: 'mal', n: .25 }); }                      // the bill goes up in April, as every year
  // trains: this month you see what was done in the workshop last month
  const piezas = s.repuestos < 12 ? .1 : s.repuestos < 32 ? .7 : 1;
  s.trenes = cl(s.trenes + R.efecto[s.mantAntes] * piezas - R.desgaste * R.ritmo[s.frec]); s.mantAntes = s.mant; s.repuestos = cl(s.repuestos - R.gastoRepuestos);
  const dado = azar(s), lugar = Math.floor(azar(s) * 15), peso = azar(s), rf = riesgoFalla(s); s.riesgo = 0; let mult = 1;
  if (m > 1 && dado < rf) {
    if (peso < (s.trenes < 62 ? .62 : s.trenes < 72 ? .3 : .1)) { mult = .88; s.gente = cl(s.gente - 9); s.trenes = cl(s.trenes - 3); s.concejo = cl(s.concejo - 7); s.graves++; s.falloGrave = m; if (!s.est[lugar].falta) { s.est[lugar].falta = 'falla'; s.est[lugar].desde = m; } av.push({ k: 'grave', tono: 'mal', st: lugar }); }
    else { s.gente = cl(s.gente - 3); av.push({ k: 'menor', tono: 'mal', st: lugar }); }
  }
  // neighbourhoods that wait too long go to the press
  const espera = s.est.findIndex((e, i) => e.falta && m - e.desde >= 5 && !s.memoria['viral' + i]); if (espera >= 0 && azar(s) < .4) { s.memoria['viral' + espera] = m; s.gente = cl(s.gente - 3); av.push({ k: 'viral', tono: 'mal', st: espera }); }
  // what was fixed also wears out: from May on, now and then a station goes back to its old trouble
  if (m >= 5 && m < 11 && enColor(s) >= 11 && azar(s) < (s.serv === 'f' ? .16 : .34)) { const l = s.est.map((_, i) => i).filter(i => !s.est[i].falta && FALTAS[i] && FALTAS[i] !== 'escalera' && m - s.est[i].desde >= 3); if (l.length) { const i = l[Math.floor(azar(s) * l.length)]; s.est[i].falta = FALTAS[i]; s.est[i].desde = m; av.push({ k: 'otra', tono: 'mal', st: i }); } }
  if (s.serv === 'r' && azar(s) < .45) { s.gente = cl(s.gente - 3); av.push({ k: 'robo', tono: 'mal', st: [6, 7, 12, 0][Math.floor(azar(s) * 4)] }); }
  if (azar(s) < .5) av.push({ k: 'vida', tono: s.gente >= 55 ? 'bien' : 'mixto', st: Math.floor(azar(s) * 15) });
  const temp = m === 2 ? .97 : m === 7 || m === 8 ? .95 : m === 9 ? 1.04 : 1;
  const demanda = R.base * Math.pow(s.pasaje / .45, -.3) * R.frecPas[s.frec] * (1 + .75 * (s.integracion - 40) / 100) * (.72 + .28 * s.trenes / 80) * (.93 + .16 * parteColor(s)) * temp;
  s.pasajeros += .35 * (demanda - s.pasajeros);
  const pas = s.pasajeros * mult, pasajes = ingresoPasajes(s, pas), extra = s.caja - cajaIni, fijos = s.fijos + R.frecCosto[s.frec] + R.servCosto[s.serv];
  s.caja += pasajes + s.subsidio + s.otros - costoMes(s);
  s.gente = cl(s.gente + .3 * (rumboGente(s) - s.gente)); s.concejo = cl(s.concejo + .08 * (48 + (s.gente - 50) * .5 - s.concejo)); s.alcalde = cl(s.alcalde + .1 * (50 + (s.gente - 50) * .5 - s.alcalde));
  let meta: boolean | null = null;
  if (m === 3) meta = s.trenes >= 74 && s.hechos.some(h => h.k === 'compra'); if (m === 6) meta = s.caja >= 1 && ingresoNuevo(s); if (m === 9) meta = enColor(s) >= 12;
  if (s.gente < R.genteMin) s.fin = 'gente'; else if (s.caja < R.cajaMin) s.fin = 'caja'; else if (m >= 12) { s.fin = 'mandato'; s.voto = votacion(s); meta = s.voto > 50; }
  if (meta !== null) s.metas.push(meta);
  if (meta && m < 12) { const i = s.est.reduce((b, e, j) => (e.falta && (b < 0 || PESO[j] > PESO[b]) ? j : b), -1); if (i >= 0) { arregla(s, i, true); av.push({ k: 'premio', tono: 'bien', st: i }); } else { s.caja += .5; av.push({ k: 'premioCaja', tono: 'bien' }); } }     // a goal reached: the city pays for one more station
  const c: Cierre = { mes: m, caja: s.caja, gente: s.gente, trenes: s.trenes, pasajeros: pas, repuestos: s.repuestos, color: enColor(s), antes, pasajes, subsidio: s.subsidio, otros: s.otros, fijos, mantenimiento: R.mant[s.mant], deuda: R.deuda, buses: s.costoBuses, extra, viajes: pas * 1000 * R.dias, avisos: av, meta };
  s.cierres.push(c); if (!s.fin) { s.mes++; s.firmas = 2; } return c;
}
export const ingresoNuevo = (s: Estado) => s.subsidio > R.subsidio + .01 || s.pasaje > R.pasaje || !!s.pasajePend || s.est.some(e => e.anuncio > 0);
/** The city votes on whether you stay. */
export function votacion(s: Estado) {
  const v = 50 + (s.gente - 56.8) * 1.1 + (parteColor(s) - .72) * 20 + (s.caja < 0 ? -11 : 0) - s.graves * 3.5 + (s.trenes - 70) * .2 + (s.memoria.voto ?? 0) + (azar(s) - .5) * 2;
  return Math.round(cl(v, 9, 91) * 10) / 10;
}
/** What kind of manager you were, from what you did most. */
export type Estilo = 'taller' | 'cuentas' | 'calle' | 'acuerdos' | 'bomberos';
export function estilo(s: Estado): Estilo {
  const n = (...k: string[]) => s.hechos.filter(h => k.includes(h.k)).length, cuida = s.cierres.filter(c => c.mantenimiento > 1.5).length;
  if (s.graves >= 2) return 'bomberos';
  const p: [Estilo, number][] = [['taller', cuida * .9 + n('compra') * 1.5 + Math.max(0, s.trenes - 74) * .25], ['cuentas', n('anuncio') * 1.2 + n('alza', 'alcalde') * 1.1 + Math.max(0, s.caja - 2) * .5], ['calle', n('obra') * .62 + n('campana') * .8], ['acuerdos', n('buses', 'cuentas') * 1.7 + (s.concejo - 50) * .06]];
  return p.sort((a, b) => b[1] - a[1])[0][0];
}
