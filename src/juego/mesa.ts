/**
 * What you can do between the case of the month and its closing: one panel per place, with the person who runs it,
 * and up to three things people are asking for. No drawing in here, so whole games can be played by the tests.
 */
import {
  costoDe, MESES, NOMBRES, PESO, R, arregla, campana, compraUrgente, costoMes, enColor, ingresoNuevo, ingresoPasajes, ofreceBuses, pideAlcalde, pideAlza, pideRepuestos, probAlcalde, probBuses, rindeCuentas,
  saldoMes, trimestre, valorAnuncio, vendeAnuncio, votosConcejo, type Estado, type Frec, type Nivel,
} from './modelo';
import { FALTA, VECINOS, type Quien } from './guion';

export const usd = (v: number, d = 1) => `USD ${v < 0 ? '−' : ''}${Math.abs(v).toFixed(d).replace('.', ',')}${d === 1 ? ' M' : ''}`;
/** Small amounts need two decimals to say something. */
export const usdm = (v: number) => (Math.abs(v * 10 - Math.round(v * 10)) < .01 ? usd(v) : `USD ${v < 0 ? '−' : ''}${Math.abs(v).toFixed(2).replace('.', ',')} M`);
const pct = (p: number) => `${Math.round(p * 100)} %`;
export type Lugar = string;
/** What happened, for the drawing side to tell it. */
export interface Resultado { k: string; ok: boolean; dice: string; st?: number; si?: number; votos?: boolean[]; porque: string }
export interface Accion { id: string; t: string; s: string; no?: string; firma: boolean; f: (s: Estado) => Resultado | null }
export interface Palanca { id: 'mant' | 'frec' | 'serv'; t: string; op: { v: Nivel | Frec; t: string; s: string }[] }
export interface Panel { lugar: Lugar; quien: Quien; u?: string; nombre: string; papel: string; h: string; p: string; acciones: Accion[]; palanca?: Palanca; cuentas?: boolean; animo: 'bien' | 'mal' | 'serio' }

/** Places open little by little, so each quarter brings something new to do. */
export const ABRE: Record<string, number> = { taller: 0, bodega: 0, control: 0, finanzas: 0, municipio: 1, concejo: 1, medios: 1, terminal: 2 };
export const abierto = (s: Estado, lugar: Lugar) => (ABRE[lugar] ?? 0) <= trimestre(s.mes);
export const CUANDO = ['', 'en abril', 'en julio'];
const mes = (m: number) => MESES[Math.min(11, m - 1)];

const obra = (i: number): Accion['f'] => s => { const c = costoDe(s.est[i]); return arregla(s, i) ? { k: 'obra', ok: true, st: i, dice: VECINOS[i].d, porque: `Obra en ${NOMBRES[i]}: ${usdm(c)}` } : null; };

export const ACCION: Record<string, (s: Estado, arg?: number) => Accion> = {
  repuestos: s => ({ id: 'repuestos', firma: true, t: 'Pedir repuestos por concurso', s: `${usd(R.compra)}, que se pagan en ${mes(s.mes + 2)}. Llegan en 4, 5 o 6 meses.`, no: s.compra ? (s.compra.urgente ? 'Ya viene una compra de urgencia.' : `Pedidos en ${mes(s.compra.desde)}. Están en camino.`) : undefined,
    f: s => (pideRepuestos(s) ? { k: 'compra', ok: true, dice: 'El concurso sale el lunes. Ahora a esperar, que en eso somos expertos.', porque: 'Pedido de repuestos' } : null) }),
  urgente: s => ({ id: 'urgente', firma: true, t: 'Comprar de urgencia', s: `${usd(R.urgente)} hoy. Llegan en 1 o 2 meses y pueden investigarte.`, no: s.compra?.urgente ? 'Ya viene una compra de urgencia.' : undefined,
    f: s => (compraUrgente(s) ? { k: 'urgente', ok: true, dice: 'Llamé a todos. Uno los tiene y nos cobra como si lo supiera.', porque: 'Compra de urgencia' } : null) }),
  alcalde: s => ({ id: 'alcalde', firma: true, t: 'Pedir más dinero al Municipio', s: `USD 0,6 M más cada mes. ${pct(probAlcalde(s))} de que acepte.`,
    f: s => { const ok = pideAlcalde(s); return ok === null ? null : { k: 'alcalde', ok, dice: ok ? 'Aceptó. Me pidió que no lo cuente muy fuerte, porque van a venir los demás.' : 'Dijo que este mes no. Lo dijo sonriendo, pero dijo que no.', porque: ok ? 'El Municipio dará más' : 'El Alcalde dijo que no' }; } }),
  alza: (s, v = .5) => { const q = votosConcejo(s, v), max = votosConcejo(s, v).votos; return { id: 'alza' + v, firma: true, t: `Pasaje a ${usd(v, 2)}`, s: `Cuento ${max} votos de 21. Hacen falta 11.`, no: s.pasajePend ? `Aprobado. Empieza en ${mes(s.pasajePend.mes)}.` : s.pasaje >= v ? 'Ya se cobra eso.' : undefined,
    f: s => { const x = pideAlza(s, v); void q; return x && { k: 'alza', ok: x.ok, si: x.si, votos: x.votos, dice: x.ok ? `${x.si} a favor. Desde ${mes(s.pasajePend!.mes)} se cobra. Yo que usted, ese día no subo al Metro.` : `${x.si} votos. No alcanzó. Dos se fueron al baño y no volvieron.`, porque: x.ok ? 'El Concejo aprobó el alza' : 'El Concejo negó el alza' }; } }; },
  cuentas: () => ({ id: 'cuentas', firma: true, t: 'Rendir cuentas en el Concejo', s: 'USD 0,1 M. Los concejales te votan mejor la próxima vez.', f: s => (rindeCuentas(s) ? { k: 'cuentas', ok: true, dice: 'Tres horas de preguntas. Salió con más amigos de los que entró.', porque: 'Rendición de cuentas' } : null) }),
  campana: s => { const n = s.hechos.filter(h => h.k === 'campana').length; return { id: 'campana', firma: true, t: 'Pagar una campaña', s: `USD 0,3 M. ${n === 0 ? 'La gente se entera de lo que hiciste.' : n === 1 ? 'La segunda convence menos.' : 'A esta altura casi nadie la mira.'}`, no: s.memoria.campana === s.mes ? 'Ya salió este mes.' : undefined, f: s => (campana(s) ? { k: 'campana', ok: true, dice: 'Sale mañana. En letra chica dice «espacio pagado», porque lo es.', porque: 'Campaña del Metro' } : null) }; },
  busesBuena: s => ({ id: 'busesBuena', firma: true, t: 'Ofrecer un buen trato', s: `Hasta USD 0,32 M al mes. ${pct(probBuses(s, true))} de que acepte cada uno.`, f: s => buses(s, true) }),
  busesJusta: s => ({ id: 'busesJusta', firma: true, t: 'Ofrecer lo justo', s: `Hasta USD 0,12 M al mes. ${pct(probBuses(s, false))} de que acepte cada uno.`, f: s => buses(s, false) }),
  obra: (s, i = 0) => ({ id: 'obra' + i, firma: true, t: FALTA[s.est[i].falta!].obra, s: `${usdm(costoDe(s.est[i]))}. Queda lista este mes.`, f: obra(i) }),
  anuncio: (s, i = 0) => { const a = s.est[i].anuncio; return { id: 'anuncio' + i, firma: true, t: 'Alquilar paredes para publicidad', s: `${usdm(valorAnuncio(i))} más cada mes, desde ${mes(s.mes + 2)}.`, no: a === 99 ? `La publicidad deja ${usdm(valorAnuncio(i))} al mes.` : a ? `La publicidad empieza en ${mes(a)}.` : undefined, f: s => (vendeAnuncio(s, i) ? { k: 'anuncio', ok: true, st: i, dice: 'Con tal de que no tapen el mapa.', porque: `Publicidad en ${NOMBRES[i]}` } : null) }; },
};
function buses(s: Estado, b: boolean): Resultado | null { const x = ofreceBuses(s, b); return x && { k: 'buses', ok: x.n > 0, si: x.n, votos: x.sis, dice: ['Los tres dijeron que no. El tercero ni se sentó.', 'Aceptó uno. Los otros dos quieren ver cómo le va.', 'Aceptaron dos. El tercero pidió la noche para pensarlo.', 'Aceptaron los tres. Voy a guardar la foto.'][x.n], porque: `${x.n} de 3 operadores se unen` }; }

const PALANCA = {
  mant: (): Palanca => ({ id: 'mant', t: 'Mantenimiento', op: [{ v: 'r', t: 'A la mitad', s: `${usd(R.mant.r)} al mes. Los trenes empeoran.` }, { v: 'n', t: 'Normal', s: `${usd(R.mant.n)} al mes. Apenas se sostienen.` }, { v: 'f', t: 'A fondo', s: `${usd(R.mant.f)} al mes. Los trenes mejoran.` }] }),
  frec: (): Palanca => ({ id: 'frec', t: 'Pasa un tren cada', op: [{ v: 4, t: '4 minutos', s: 'USD 0,5 M más al mes. Menos espera, más desgaste.' }, { v: 5, t: '5 minutos', s: 'Como hasta ahora.' }, { v: 6, t: '6 minutos', s: 'Ahorras USD 0,4 M al mes. La gente se queja.' }] }),
  serv: (): Palanca => ({ id: 'serv', t: 'Guardias y limpieza', op: [{ v: 'r', t: 'Lo mínimo', s: 'Ahorras USD 0,35 M al mes. Hay más robos.' }, { v: 'n', t: 'Normal', s: 'Como hasta ahora.' }, { v: 'f', t: 'Reforzado', s: 'USD 0,3 M más al mes. La gente viaja tranquila.' }] }),
};

/** Months until the cash box is empty if nothing changes. */
export function hastaCuando(s: Estado): number { const d = saldoMes(s) - (s.compra && s.compra.paga >= s.mes ? s.compra.valor / 6 : 0); return d >= 0 ? 99 : Math.max(0, Math.floor(s.caja / -d)); }
const paraDonde = (i: number, s: Estado): Quien => (i === 7 ? 'carmen' : i === 11 ? 'andrea' : (void s, VECINOS[i].q));

export function panel(s: Estado, lugar: Lugar): Panel {
  const A = ACCION;
  switch (lugar) {
    case 'bodega': case 'taller': return { lugar, quien: 'rosa', nombre: 'Rosa Andrade', papel: 'Jefa de mantenimiento', animo: s.trenes >= 74 ? 'bien' : s.trenes < 66 ? 'mal' : 'serio',
      h: s.repuestos < 14 ? 'La bodega está casi vacía. Si algo se rompe, lo saco de otro tren.' : s.trenes < 66 ? 'Están saliendo trenes que yo no sacaría.' : s.mant === 'r' ? 'Con la mitad del dinero alcanza para la mitad de los trenes.' : s.compra ? 'Los repuestos vienen en camino. Mientras tanto estiro lo que hay.' : s.repuestos < 50 ? 'Quedan repuestos para unos meses, y pedir más toma medio año.' : 'Los trenes están bien. No me los descuide justo ahora.',
      p: `Trenes en ${Math.round(s.trenes)}. Quedan repuestos para ${Math.max(0, Math.floor(s.repuestos / R.gastoRepuestos))} meses.`, acciones: [A.repuestos(s), ...(s.mes - s.falloGrave <= 2 ? [A.urgente(s)] : [])], palanca: PALANCA.mant() };
    case 'control': return { lugar, quien: 'fabian', nombre: 'Fabián Chávez', papel: 'Operación de trenes', animo: 'serio', h: s.frec === 4 ? 'Salen seguido y salen llenos. Rosa ya vino a reclamarme.' : s.frec === 6 ? 'Seis minutos parecen poco hasta que uno los espera.' : 'Más trenes es menos espera, y también más desgaste. Usted dice cada cuánto salen.', p: 'Se puede cambiar cada mes y no gasta firma.', acciones: [], palanca: PALANCA.frec() };
    case 'finanzas': { const d = saldoMes(s), k = hastaCuando(s); return { lugar, quien: 'gaby', nombre: 'Gabriela Ríos', papel: 'Finanzas del Metro', animo: d >= 0 ? 'bien' : k < 4 ? 'mal' : 'serio', h: d >= 0 ? `Cada mes sobran ${usdm(d)}. No se lo cuente a nadie.` : k >= 99 ? 'Vamos justos.' : `Cada mes salen ${usdm(-d)} más de los que entran.${s.mes + k <= 12 ? ` Así, la caja llega hasta ${mes(s.mes + k)}.` : ' Así llegamos a diciembre, raspando.'}`, p: '', acciones: [], palanca: PALANCA.serv(), cuentas: true }; }
    case 'municipio': return { lugar, quien: 'marcelo', nombre: 'Marcelo Vinueza', papel: 'Despacho del Alcalde', animo: s.alcalde >= 55 ? 'bien' : s.alcalde < 40 ? 'mal' : 'serio', h: s.alcalde >= 58 ? 'El Alcalde amaneció de buen humor. Yo aprovecharía.' : s.alcalde < 40 ? 'Hoy no es buen día. Si insiste, lo anuncio.' : s.pedidos ? 'Ya se le dio una vez. Pedir de nuevo es más difícil.' : 'Él lo escucha. Que acepte es otra cosa.', p: `El Municipio pone ${usdm(s.subsidio)} cada mes. Es la mayor parte de lo que entra.`, acciones: [A.alcalde(s)] };
    case 'concejo': return { lugar, quien: 'ines', nombre: 'Inés Mera', papel: 'Concejala', animo: s.concejo >= 55 ? 'bien' : s.concejo < 40 ? 'mal' : 'serio', h: s.pasajePend ? 'Lo del pasaje ya se votó. Ahora toca explicarlo en la calle.' : s.concejo < 42 ? 'Aquí varios sienten que solo viene cuando necesita algo.' : 'Subir el pasaje se vota. Y quien vota también toma el Metro, al menos dos de ellos.', p: `Hoy el pasaje cuesta ${usd(s.pasaje, 2)} y cada viaje le cuesta al Metro ${usd(costoMes(s) * 1e6 / (s.pasajeros * 1000 * R.dias), 2)}.`, acciones: [A.alza(s, .5), ...(s.pasaje >= .5 || !s.pasajePend ? [A.alza(s, .6)] : []), A.cuentas(s)] };
    case 'medios': return { lugar, quien: 'paula', nombre: 'Paula Ortiz', papel: 'Periodista de El Andén', animo: 'serio', h: s.gente < 45 ? 'Me llegan treinta cartas por semana y ninguna es de amor.' : 'Si hay algo que contar, lo cuento gratis. Si es propaganda, la página se paga.', p: `Confía en el Metro el ${Math.round(s.gente)} % de la gente.`, acciones: [A.campana(s)] };
    case 'terminal': return { lugar, quien: 'lorena', nombre: 'Lorena Guamán', papel: 'Secretaría de Movilidad', animo: 'serio', h: s.integracion >= 55 ? 'Los buses ya llegan a la hora del tren. Todavía me sorprendo.' : 'Si los buses se juntan con el Metro, la gente paga un solo pasaje. Falta convencer a los dueños.', p: 'Son tres operadores y cada uno decide por su cuenta. Más buses traen más pasajeros.', acciones: [A.busesBuena(s), A.busesJusta(s)] };
  }
  const i = +lugar.slice(2), e = s.est[i], v = VECINOS[i];
  return { lugar, quien: paraDonde(i, s), u: v.u, nombre: v.n, papel: NOMBRES[i], animo: e.falta ? 'mal' : 'bien', h: e.falta ? v.a : v.d, p: e.falta ? `${FALTA[e.falta].t}${e.desde ? ` desde ${mes(e.desde)}` : ''}. ${PESO[i] > 15 ? 'Es una de las estaciones con más gente.' : PESO[i] < 9 ? 'Es de las estaciones con menos gente.' : 'Por aquí pasa bastante gente.'}` : `${NOMBRES[i]} funciona como debe.`, acciones: e.falta ? [A.obra(s, i)] : trimestre(s.mes) >= 1 ? [A.anuncio(s, i)] : [] };
}

export interface Sugerencia { lugar: Lugar; quien: Quien; u?: string; t: string; s: string; id: string; urgencia: number }
/** Up to three things worth doing now, each asked by somebody. */
export function sugerencias(s: Estado, max = 3): Sugerencia[] {
  const l: Sugerencia[] = [], T = trimestre(s.mes), saldo = saldoMes(s), faltan = 12 - s.mes, prev = s.caja + saldo * Math.min(6, faltan + 1) - (s.compra && s.compra.paga >= s.mes ? s.compra.valor : 0);
  const pon = (lugar: Lugar, id: string, t: string, cost: string, urgencia: number) => { const p = panel(s, lugar); l.push({ lugar, quien: p.quien, u: p.u, id, t, s: cost, urgencia }); };
  if (s.mes - s.falloGrave <= 2 && s.repuestos < 16 && !s.compra?.urgente && s.caja > 5) pon('taller', 'urgente', 'Comprar repuestos de urgencia', usd(R.urgente), 96);
  if (!s.compra && s.repuestos < R.gastoRepuestos * (13 - s.mes) - 10 && s.mes <= 7 && (s.mes < 4 || s.caja > R.compra * .8)) pon('bodega', 'repuestos', 'Pedir repuestos', `${usd(R.compra)} en ${mes(s.mes + 2)}`, 92);
  if (s.mant === 'r') pon('taller', 'mant', 'Devolverle el dinero al taller', 'No gasta firma', 90); else if (s.trenes < 75 && s.mant !== 'f') pon('taller', 'mant', 'Cuidar más los trenes', 'No gasta firma', 84);
  if (T >= 1) {
    const apuro = prev < 1.5 ? 24 : prev < 3 ? 12 : 0, falta = !ingresoNuevo(s) ? 10 : 0;
    if (probAlcalde(s) > .33 && s.pedidos < 2 && saldo < .3) pon('municipio', 'alcalde', 'Pedir más dinero al Municipio', `${pct(probAlcalde(s))} de que acepte`, 56 + apuro + falta);
    const v = votosConcejo(s, .5); if (!s.pasajePend && s.pasaje < .5 && saldo < .3) { if (v.votos >= 11) pon('concejo', 'alza0.5', 'Subir el pasaje a USD 0,50', `Hay unos ${v.votos} votos de 21`, 54 + apuro + falta); else if (v.votos >= 7 && s.mes < 9) pon('concejo', 'cuentas', 'Ganarse al Concejo', 'USD 0,1 M', 40 + apuro); }
    const libres = s.est.map((e, i) => ({ e, i })).filter(q => !q.e.falta && !q.e.anuncio).sort((a, b) => PESO[b.i] - PESO[a.i]); if (libres[0] && valorAnuncio(libres[0].i) > .06 && faltan >= 4) pon('st' + libres[0].i, 'anuncio' + libres[0].i, `Publicidad en ${NOMBRES[libres[0].i]}`, `${usdm(valorAnuncio(libres[0].i))} más al mes`, 50 + apuro + falta);
    if (s.gente < 48 && s.hechos.filter(h => h.k === 'campana').length < 2 && s.memoria.campana !== s.mes) pon('medios', 'campana', 'Contar lo que se hizo', 'USD 0,3 M', 52 + (48 - s.gente));
  }
  if (prev < 0 && s.serv !== 'r' && s.gente > 58 && s.mes > 3) pon('finanzas', 'serv', 'Gastar menos en guardias', 'Ahorras USD 0,35 M al mes', 58);
  if (T >= 2 && s.integraPend === 0 && s.integracion < 58 && faltan >= 4 && prev > 1) pon('terminal', 'busesBuena', 'Sumar los buses al Metro', 'Hasta USD 0,32 M al mes', 57);
  const pend = s.est.map((e, i) => ({ e, i })).filter(q => q.e.falta).sort((a, b) => valor(s, b.i) - valor(s, a.i)); let n = 0;
  for (const { e, i } of pend) { if (n >= 2 || prev - costoDe(e) < (faltan < 5 ? .75 : 0)) break; pon('st' + i, 'obra' + i, FALTA[e.falta!].obra, `${NOMBRES[i]}, ${usdm(costoDe(e))}`, 60 + valor(s, i) * .5 + (T === 2 && enColor(s) < 12 ? 14 : 0) - n * 6); n++; }
  l.sort((a, b) => b.urgencia - a.urgencia); const out: Sugerencia[] = []; for (const q of l) if (out.length < max && !out.some(o => o.lugar === q.lugar)) out.push(q); return out;
}
const valor = (s: Estado, i: number) => PESO[i] + Math.min(9, s.mes - s.est[i].desde);

/** The goal of the quarter, in parts that get ticked. */
export function meta(s: Estado): { t: string; partes: { t: string; ok: boolean }[]; mes: string } {
  const c = enColor(s);
  return [
    { t: 'La herencia', mes: 'marzo', partes: [{ t: 'Pedir repuestos', ok: s.hechos.some(h => h.k === 'compra') }, { t: `Trenes en 74 o más (van en ${Math.round(s.trenes)})`, ok: s.trenes >= 74 }] },
    { t: 'Las cuentas', mes: 'junio', partes: [{ t: 'Conseguir un ingreso nuevo', ok: ingresoNuevo(s) }, { t: `Caja en ${usd(1)} o más`, ok: s.caja >= 1 }] },
    { t: 'La ciudad', mes: 'septiembre', partes: [{ t: `12 estaciones en color (van ${c})`, ok: c >= 12 }] },
    { t: 'La elección', mes: 'diciembre', partes: [{ t: 'Que la ciudad vote para que sigas', ok: s.gente >= 60 }] },
  ][trimestre(s.mes)];
}
export function mueve(s: Estado, id: Palanca['id'], v: Nivel | Frec) { if (id === 'mant') s.mant = v as Nivel; if (id === 'frec') s.frec = v as Frec; if (id === 'serv') s.serv = v as Nivel; }
/** Finds one action of a panel by its id. */
export const accion = (s: Estado, lugar: Lugar, id: string) => panel(s, lugar).acciones.find(a => a.id === id && !a.no);
/** What comes in and what goes out in a month, for the drawing of the accounts. */
export function cuentas(s: Estado) {
  return {
    entra: [{ t: 'Municipio', v: s.subsidio }, { t: 'Pasajes', v: ingresoPasajes(s) }, { t: 'Publicidad', v: s.otros }],
    sale: [{ t: 'Deuda de la obra', v: R.deuda }, { t: 'Operación', v: s.fijos + R.frecCosto[s.frec] + R.servCosto[s.serv] }, { t: 'Taller', v: R.mant[s.mant] }, ...(s.costoBuses > .005 ? [{ t: 'Buses', v: s.costoBuses }] : [])],
  };
}
