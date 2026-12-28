import { describe, expect, it } from 'vitest';
import * as M from '../src/juego/modelo';
import { CASOS, casoDe, titularFinal } from '../src/juego/guion';

/** Plays whole mandates with simple habits. The numbers of the game are only right if these lessons hold. */
type S = M.Estado;
const obra = (s: S, min = .6) => { let b = -1; s.est.forEach((e, i) => { if (e.falta && (b < 0 || M.PESO[i] > M.PESO[b])) b = i; }); return b >= 0 && s.caja - M.COSTO[s.est[b].falta!] > min && M.arregla(s, b); };
const queda = (s: S) => s.caja + M.saldoMes(s) * (13 - s.mes);
function gana(caso: (s: S, id: string) => 0 | 1, mes: (s: S) => void, n = 400) {
  let w = 0, graves = 0; for (let k = 0; k < n; k++) { const s = M.nuevo(k * 7919 + 13); while (!s.fin) { const id = casoDe(s, s.mes); CASOS[id].o[caso(s, id)].f(s); mes(s); M.cierraMes(s); } if (s.fin === 'mandato' && s.voto! > 50) w++; graves += s.graves; }
  return { gana: w / n, graves: graves / n };
}
const recorta = () => gana((_s, id) => (id === 'ahorro' ? 0 : 1), s => { s.mant = 'r'; while (obra(s)); });
const cuida = () => gana((_s, id) => (id === 'ahorro' || id === 'directa' ? 1 : 0), s => {
  s.mant = s.caja > .5 ? 'f' : 'n'; if (!s.compra && s.repuestos < 60 && s.mes < 8) M.pideRepuestos(s);
  if (s.mes > 3 && queda(s) < 2 && s.firmas) { if (M.probAlcalde(s) > .35) M.pideAlcalde(s); else if (M.votosConcejo(s, .5).p > .42) M.pideAlza(s, .5); else M.rindeCuentas(s); } while (obra(s));
});
describe('the mandate teaches what it should', () => {
  it('cutting maintenance never wins, and brings failures', () => { const a = recorta(), b = cuida(); expect(a.gana).toBeLessThan(.05); expect(a.graves).toBeGreaterThan(b.graves * 5); });
  it('caring for the trains and looking for money usually wins, not always', () => { const r = cuida().gana; expect(r).toBeGreaterThan(.6); expect(r).toBeLessThan(.92); });
  it('doing nothing loses', () => expect(gana(() => 1, () => {}).gana).toBeLessThan(.05));
  it('spending everything on works without looking after the rest rarely wins', () => expect(gana((_s, id) => (id === 'ahorro' ? 1 : 0), s => { while (obra(s, 0)); }).gana).toBeLessThan(.4));
  it('the same seed gives the same year', () => { const run = () => { const s = M.nuevo(99); while (!s.fin) { CASOS[casoDe(s, s.mes)].o[0].f(s); while (obra(s)); M.cierraMes(s); } return JSON.stringify(s.cierres); }; expect(run()).toBe(run()); });
  it('every case can be told and every ending has a front page', () => {
    for (const c of Object.values(CASOS)) for (const o of c.o) { const s = M.nuevo(5); s.mes = 8; o.f(s); const t = typeof o.tit === 'function' ? o.tit(s) : o.tit, r = typeof o.r === 'function' ? o.r(s) : o.r; expect(t.h.length).toBeGreaterThan(5); expect(t.h.length).toBeLessThan(46); expect(t.p.length).toBeLessThan(190); expect(r.length).toBeLessThan(110); expect(t.p).not.toMatch(/undefined|NaN/); }
    for (const v of [12, 45, 52, 70]) { const s = M.nuevo(3); s.fin = 'mandato'; s.voto = v; expect(titularFinal(s).h).toBeTruthy(); }
  });
});
