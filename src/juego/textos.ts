import type { Quien } from './guion';

/** Keeps «USD 0,25 M» and «50 %» in one piece at the end of a line. */
export const nb = (t: string) => t.replace(/USD (?=[\d−])/g, 'USD\u00a0').replace(/(\d) (?=M\b|%)/g, '$1\u00a0');
/** The words of the game itself. It gives orders, prices and facts; the jokes belong to the people of the city. */
export const TX = {
  titulo: 'Metro de la Capital',
  lema: 'Te encargan el Metro por doce meses. La ciudad perdió el color, queda poco dinero y en diciembre votan si sigues.',
  empezar: 'Empezar', continuar: (m: string) => `Continuar en ${m}`, deNuevo: 'Empezar de nuevo', hemeroteca: 'Hemeroteca',
  toca: (l: string) => `Te toca: ${l}`, firmar: 'Firmar', firmado: 'Firmado', seguir: 'Seguir', volver: 'Volver', esconder: 'Esconder para ver la ciudad',
  firmas: (n: number) => (n === 0 ? 'Sin firmas' : n === 1 ? 'Te queda 1 firma' : `Te quedan ${n} firmas`), sinFirmas: 'Ya usaste las firmas de este mes.', cerrar: (m: string) => `Cerrar ${m}`,
  nada: 'Nadie te pide nada más este mes. Puedes tocar cualquier lugar de la ciudad.', color: (n: number) => `${n} de 15`, calle: 'Calle', abajo: 'Bajo tierra',
  cifras: (m: string) => `${m} en cifras`, empezarMes: (m: string) => `Empezar ${m}`, votar: 'Ir a la votación', proximo: 'El mes que viene', metaSi: 'Meta cumplida', metaNo: 'Meta sin cumplir', gallito: 'En Gallito',
  cerrado: (l: string, c: string) => `${l}. Se abre ${c}.`,
} as const;
export const TRIM: { n: string; t: string; d: string; metas: string[]; nuevos: { q: Quien; t: string; d: string }[]; extra?: string }[] = [
  { n: 'De enero a marzo', t: 'La herencia', d: 'Recibes 12 estaciones con problemas, trenes cansados y una bodega que se vacía.', metas: ['Pedir repuestos', 'Llegar a abril con los trenes en 74 o más'], nuevos: [{ q: 'rosa', t: 'Rosa', d: 'Taller y bodega' }, { q: 'fabian', t: 'Fabián', d: 'Control de trenes' }, { q: 'gaby', t: 'Gabriela', d: 'Las cuentas' }] },
  { n: 'De abril a junio', t: 'Las cuentas', d: 'El pasaje no paga el viaje. Falta dinero, y si llega o no lo deciden otros.', metas: ['Conseguir un ingreso nuevo', 'Cerrar junio con USD 1 M o más en la caja'], nuevos: [{ q: 'marcelo', t: 'Marcelo', d: 'Municipio' }, { q: 'ines', t: 'Inés', d: 'Concejo' }, { q: 'paula', t: 'Paula', d: 'El Andén' }], extra: 'Desde ahora puedes alquilar paredes para publicidad en las estaciones que funcionan.' },
  { n: 'De julio a septiembre', t: 'La ciudad', d: 'El Metro solo lleva a quien logra llegar a la estación. Ahora puedes sumar los buses.', metas: ['Llegar a octubre con 12 estaciones en color'], nuevos: [{ q: 'lorena', t: 'Lorena', d: 'Terminal de buses' }] },
  { n: 'De octubre a diciembre', t: 'La elección', d: 'El 13 de diciembre la ciudad vota si sigues en el cargo. Cuenta lo que hiciste y lo que se ve en la calle.', metas: ['Que más de la mitad vote para que sigas'], nuevos: [] },
];
/** Five hints, each one while you do the thing for the first time. */
export const GUIA = {
  caso: 'Cada mes alguien te busca. Elige una respuesta y fírmala.',
  tablero: 'Esto es lo que cuidas: la caja, la confianza de la gente y el estado de los trenes.',
  mesa: 'Tienes 2 firmas al mes. Úsalas en lo que te piden o toca un lugar de la ciudad.',
  linea: 'Cada estación que arreglas recupera su color y lo contagia a su barrio.',
  cerrar: 'Ya usaste tus firmas. Cierra el mes y lee el periódico.',
} as const;
export const LUGARES: Record<string, string> = { municipio: 'Municipio', concejo: 'Concejo', medios: 'El Andén', terminal: 'Terminal de buses', taller: 'Taller', bodega: 'Bodega', control: 'Control de trenes', finanzas: 'Las cuentas' };
