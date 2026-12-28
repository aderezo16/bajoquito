/**
 * Everything that is said in the game, and what each answer does.
 * One case a month. Some months have more than one possible case, so two games do not tell the same year.
 * Voices: neighbours complain with details of their day, Rosa tells what she sees in the workshop, Gabriela brings figures,
 * the newspaper reports, and the game only gives orders and prices.
 */
import { costoDe, Estado, NOMBRES, PESO, aplica, arregla, azar, costoMes, enColor, parteColor, type Falta } from './modelo';

export type Quien = 'carmen' | 'rosa' | 'gaby' | 'marcelo' | 'ines' | 'ramiro' | 'paula' | 'lorena' | 'luis' | 'fabian' | 'andrea' | 'mayra' | 'tecnico' | 'vecino' | 'vecina';
export const GENTE: Record<Quien, { n: string; r: string }> = {
  carmen: { n: 'Doña Carmen', r: 'Vecina de La Alameda' }, rosa: { n: 'Rosa Andrade', r: 'Jefa de mantenimiento' }, gaby: { n: 'Gabriela Ríos', r: 'Finanzas del Metro' },
  marcelo: { n: 'Marcelo Vinueza', r: 'Despacho del Alcalde' }, ines: { n: 'Inés Mera', r: 'Concejala' }, ramiro: { n: 'Ramiro Salazar', r: 'Proveedor' }, paula: { n: 'Paula Ortiz', r: 'Periodista de El Andén' },
  lorena: { n: 'Lorena Guamán', r: 'Secretaría de Movilidad' }, luis: { n: 'Sargento Luis Morales', r: 'Seguridad del Metro' }, fabian: { n: 'Fabián Chávez', r: 'Operación de trenes' },
  andrea: { n: 'Andrea Lema', r: 'Trabaja cerca de La Carolina' }, mayra: { n: 'Mayra Cevallos', r: 'Vecina de Solanda' }, tecnico: { n: 'La cuadrilla', r: 'Obras del Metro' }, vecino: { n: '', r: '' }, vecina: { n: '', r: '' },
};
export interface Titular { h: string; p: string }
export interface Canto { n: string; u: string; t: string }
type T<X> = X | ((s: Estado) => X);
export const di = <X,>(x: T<X>, s: Estado): X => (typeof x === 'function' ? (x as (s: Estado) => X)(s) : x);
export interface Opcion {
  t: string; s: T<string>; f: (s: Estado) => void;
  /** Who answers, and what they say afterwards. */
  q?: Quien; r: T<string>; tit: T<Titular>; g?: Canto;
  /** What is seen in the city. */
  ver?: 'grua' | 'letrero' | 'cuadrilla' | 'protesta' | 'fiesta' | 'camion'; bien?: T<boolean>;
}
export interface Caso { id: string; quien: Quien; lugar: string; pista: string; si?: (s: Estado) => boolean; h: string; p: string; o: [Opcion, Opcion] }

const usd = (v: number, d = 1) => 'USD ' + v.toFixed(d).replace('.', ',') + (d === 1 ? ' M' : '');
const peor = (s: Estado) => s.est.reduce((b, e, i) => (e.falta && (b < 0 || PESO[i] > PESO[b]) ? i : b), -1);
const vieja = (s: Estado) => s.est.reduce((b, e, i) => (e.falta && (b < 0 || e.desde < s.est[b].desde) ? i : b), -1);

export const CASOS: Record<string, Caso> = {
  carmen: { id: 'carmen', quien: 'carmen', lugar: 'st7', pista: '', h: 'Son 84 gradas. Las bajo de una en una, y subirlas ya es otra historia.', p: 'Doña Carmen, 71 años. La escalera eléctrica de La Alameda se dañó hace un mes.', o: [
    { t: 'Arreglar la escalera', s: 'USD 0,4 M. Queda lista este mes.', ver: 'grua', bien: true, f: s => { arregla(s, 7, false, true); s.memoria.carmen = 1; }, r: 'Hoy bajé y subí dos veces. La segunda fue por gusto.',
      tit: { h: 'La Alameda ya no baja a pie', p: 'La escalera eléctrica volvió a funcionar después de un mes. Carmen, una vecina de 71 años, fue la primera en usarla.' }, g: { n: 'Patricia Yánez', u: 'patyyanez', t: 'Mi suegra subió en la escalera de La Alameda y se quedó arriba saludando.' } },
    { t: 'Poner un letrero', s: 'Gratis. Lo ponen hoy mismo.', ver: 'letrero', bien: false, f: s => { aplica(s, { gente: -3 }); s.memoria.carmen = -1; }, r: '¿Un letrero? ¿Y yo bajo en el letrero?',
      tit: { h: 'Ochenta y cuatro gradas y un letrero', p: 'El Metro puso un aviso junto a la escalera dañada. Amaneció en el suelo y en el barrio nadie vio nada.' }, g: { n: 'Diego Pilataxi', u: 'diegopila', t: 'El letrero dice «use las gradas». Menos mal avisan, yo pensaba volar.' } }] },

  ahorro: { id: 'ahorro', quien: 'gaby', lugar: 'taller', pista: 'El Municipio va a pedir que ahorres.', h: 'El Municipio pide ahorrar. La única cuenta que da es bajar el mantenimiento a la mitad.', p: 'Gabriela Ríos, finanzas. Este mes no lo nota nadie. Del que sigue no promete nada.', o: [
    { t: 'Recortar el mantenimiento', s: 'Ahorras USD 0,6 M al mes. En marzo los trenes lo sienten.', bien: false, f: s => { s.mant = 'r'; s.alcalde += 8; s.memoria.recorte = s.mes; }, r: 'Firmado. Rosa ya me dejó de saludar.',
      tit: { h: 'El taller trabaja con la mitad', p: 'El Metro ahorra USD 0,6 millones al mes en mantenimiento. Los técnicos dicen que la cuenta llega después.' }, g: { n: 'Luis Tasiguano', u: 'luchotasi', t: 'El Metro ahorra en el taller. Yo también ahorraba en aceite y ahora ando a pie.' } },
    { t: 'Mantener el gasto', s: 'Los trenes siguen en forma. Al Alcalde no le gusta.', bien: true, q: 'rosa', f: s => { s.alcalde -= 8; s.memoria.rosa = 1; aplica(s, { gente: 1 }); }, r: 'Gabriela me contó. Gracias. Ese dinero va a los frenos.',
      tit: { h: 'En los frenos no se ahorra', p: 'El Municipio pidió recortar gastos y la gerencia del Metro respondió que en el taller no.' }, g: { n: 'Jorge Quishpe', u: 'jquishpe', t: 'Que ahorren en café, en los frenos no. Firma: un señor que viaja en el primer vagón.' } }] },

  ruido: { id: 'ruido', quien: 'rosa', lugar: 'taller', pista: 'Rosa oye un ruido que no le gusta.', h: 'El tren 07 chilla al frenar y no me gusta cómo suena. Déjemelo una semana y lo abro.', p: 'Rosa Andrade, jefa de mantenimiento. Esa semana la gente va a esperar más en el andén.', o: [
    { t: 'Retirarlo y revisarlo', s: 'Trenes +4. Una semana con más espera.', bien: true, f: s => aplica(s, { trenes: 4, gente: -1.5, pasajeros: -3 }), r: 'Tenía un disco rajado. Una semana más y lo contaba la prensa.',
      tit: { h: 'El tren 07 vuelve sin chillar', p: 'Pasó una semana en el taller por un disco de freno rajado. Los pasajeros esperaron más y llegaron bien.' }, g: { n: 'Sofía Mena', u: 'sofimena', t: 'Extraño el chillido del 07. Era mi despertador.' } },
    { t: 'Dejarlo en la vía', s: 'Nadie espera más. Sube el riesgo de falla.', bien: false, f: s => { aplica(s, { trenes: -1 }); s.riesgo += .2; }, r: 'Como diga. Le puse una cruz en el calendario, por si acaso.',
      tit: { h: 'El tren que todos oyen venir', p: 'El 07 frena con un chillido que se oye desde la calle. El taller pidió revisarlo y sigue en servicio.' }, g: { n: 'Kevin Chiluisa', u: 'kevchi', t: 'Mi perro ladra antes de que llegue el tren 07. Mi perro sabe.' } }] },

  salarios: { id: 'salarios', quien: 'rosa', lugar: 'taller', pista: 'En el taller hablan de sueldos.', h: 'Se me fueron dos técnicos a una fábrica que paga más. Los que quedan piden un aumento.', p: 'Rosa Andrade, jefa de mantenimiento. Son los que se saben los trenes de memoria.', o: [
    { t: 'Aprobar el aumento', s: 'USD 0,1 M más cada mes. El equipo se queda.', bien: true, f: s => { s.fijos += .1; aplica(s, { trenes: 3 }); s.memoria.tecnicos = 1; }, r: 'Les conté en el almuerzo. Hoy nadie se fue a las cinco.',
      tit: { h: 'El taller se queda con los suyos', p: 'Los técnicos del Metro consiguieron un aumento. Dos compañeros ya se habían ido a una fábrica.' }, g: { n: 'Andrea Lema', u: 'andrealema_tienda', t: 'Uno de los técnicos me compra pan cada mañana. Hoy compró para todos.' } },
    { t: 'Negarlo', s: 'Sin gasto. Trenes −4: se van los mejores.', bien: false, f: s => { aplica(s, { trenes: -4 }); s.memoria.tecnicos = -1; }, r: 'Se fueron tres. Uno me dejó las llaves sobre el escritorio.',
      tit: { h: 'Renuncian tres técnicos del Metro', p: 'Pidieron un aumento y no lo hubo. El taller busca reemplazos que conozcan estos trenes.' }, g: { n: 'Wilson Cuichán', u: 'wcuichan', t: 'Mi vecino arreglaba trenes. Desde el lunes arregla lavadoras.' } }] },

  recorte: { id: 'recorte', quien: 'marcelo', lugar: 'municipio', pista: 'Te llaman del despacho del Alcalde.', h: 'A la ciudad le entró menos dinero. El Alcalde quiere quitarle al Metro USD 0,3 M al mes.', p: 'Marcelo Vinueza, jefe de despacho. Todavía no firma. Se puede conversar.', o: [
    { t: 'Ir a defenderlo', s: s => `${Math.round(defensa(s) * 100)} % de que retire el recorte.`, bien: s => s.memoria.defensa === 1, f: s => { const p = defensa(s); if (azar(s) < p) { s.memoria.defensa = 1; aplica(s, { alcalde: 2 }); } else { s.memoria.defensa = -1; s.subsidio -= .3; } },
      r: s => (s.memoria.defensa === 1 ? 'Lo convenció. Me pidió decirle que no se acostumbre.' : 'No hubo caso. Le gustó la explicación y firmó igual.'),
      tit: s => (s.memoria.defensa === 1 ? { h: 'El Metro conserva su dinero', p: 'La gerencia fue al Municipio con las cuentas bajo el brazo. El Alcalde guardó el recorte en un cajón.' } : { h: 'Menos dinero para el Metro', p: 'El Municipio le quitará USD 0,3 millones al mes. La gerencia fue a explicar y volvió con las mismas cuentas.' }), g: { n: 'Segundo Chicaiza', u: 'donsegundo', t: 'En mi calle hay un hueco que ya cumplió dos años. A ese tampoco le dan presupuesto.' } },
    { t: 'Aceptar a cambio de obras', s: 'USD 0,3 M menos al mes. El Municipio arregla dos estaciones.', ver: 'cuadrilla', bien: true, f: s => { s.subsidio -= .3; s.alcalde += 10; const a = peor(s); if (a >= 0) arregla(s, a, true); const b = peor(s); if (b >= 0) arregla(s, b, true); s.memoria.obraA = a; s.memoria.obraB = b; }, r: 'Así da gusto. La cuadrilla municipal terminó antes de lo que dijo. Anótelo, que no pasa siempre.',
      tit: s => ({ h: 'El Municipio paga con obras', p: `El Metro recibirá menos dinero cada mes. A cambio, una cuadrilla municipal arregló ${NOMBRES[s.memoria.obraA] ?? 'una estación'}${s.memoria.obraB >= 0 ? ' y ' + NOMBRES[s.memoria.obraB] : ''}.` }), g: { n: 'Mateo Rivas', u: 'mateorivas', t: 'Vi a los del Municipio trabajando en el Metro. Tomé foto porque nadie me iba a creer.' } }] },

  estudiantes: { id: 'estudiantes', quien: 'ines', lugar: 'concejo', pista: 'Una concejala prepara una propuesta.', h: 'El jueves llevo al Concejo el pasaje gratis para estudiantes. ¿Digo que usted me acompaña?', p: 'Inés Mera, concejala. Hay chicos que caminan una hora por no pagar.', o: [
    { t: 'Acompañarla', s: 'La gente lo celebra. Entran unos USD 0,2 M menos al mes.', bien: true, f: s => { s.cobro -= .07; aplica(s, { gente: 5, concejo: 10, pasajeros: 4 }); s.memoria.ines = 1; }, r: 'Catorce votos. Y uno lloró, no le digo quién.',
      tit: { h: 'Los estudiantes viajan gratis', p: 'El Concejo lo aprobó con el apoyo del Metro, que dejará de cobrar uno de cada doce viajes.' }, g: { n: 'Daniela Herrera', u: 'danih', t: 'Son veinte dólares al mes que ya no le pido a mi papá. Él tampoco lo puede creer.' } },
    { t: 'Decirle que no alcanza', s: 'Cuidas los pasajes. Pierdes apoyo en el Concejo.', bien: false, f: s => { aplica(s, { concejo: -10, gente: -2 }); s.memoria.ines = -1; }, r: 'Lo entiendo. Cuando el Metro me pida un voto, yo también voy a hacer cuentas.',
      tit: { h: 'Los estudiantes tendrán que esperar', p: 'La gerencia mostró sus cuentas y dijo que no alcanza. La concejala Mera retiró la propuesta.' }, g: { n: 'Kevin Chiluisa', u: 'kevchi', t: 'Camino una hora al colegio. Dicen que es bueno para el corazón.' } }] },

  ascensor: { id: 'ascensor', quien: 'andrea', lugar: 'st11', pista: 'Alguien espera arriba de unas gradas.', si: s => s.est[11].falta === 'ascensor', h: 'Llego hasta la puerta del Metro y ahí me quedo. El ascensor lleva siete semanas parado.', p: 'Andrea Lema usa silla de ruedas y trabaja cerca de La Carolina.', o: [
    { t: 'Arreglarlo ya', s: 'USD 0,35 M. Queda listo este mes.', ver: 'cuadrilla', bien: true, f: s => { arregla(s, 11, false, true); aplica(s, { gente: 1 }); }, r: 'Hoy bajé sola al andén. Le escribí a mi mamá desde abajo.',
      tit: { h: 'Andrea volvió a bajar sola', p: 'El ascensor de La Carolina funciona después de siete semanas. Lo estrenó una vecina que usa silla de ruedas.' }, g: { n: 'Valeria Proaño', u: 'valeproano', t: 'El ascensor de La Carolina ya sube. También bajó mi excusa para no ir en Metro.' } },
    { t: 'Que espere su turno', s: 'Sin gasto hoy. La ciudad se entera.', bien: false, f: s => aplica(s, { gente: -4 }), r: 'Espero, claro. Desde aquí arriba se oyen bien los trenes.',
      tit: { h: 'Siete semanas esperando un ascensor', p: 'El Metro le pidió paciencia a una vecina que usa silla de ruedas. Ella va al trabajo en dos buses.' }, g: { n: 'Sofía Mena', u: 'sofimena', t: 'Paciencia piden los que bajan por las gradas.' } }] },

  cifras: { id: 'cifras', quien: 'paula', lugar: 'medios', pista: 'Una periodista pide tus cuentas.', h: 'Voy a publicar cuánto cuesta cada viaje del Metro. Prefiero hacerlo con sus cifras.', p: 'Paula Ortiz, de El Andén. La nota sale el domingo, con usted o sin usted.', o: [
    { t: 'Entregar todo', s: 'La gente entiende las cuentas. Al Alcalde le incomodan.', bien: true, f: s => { aplica(s, { gente: 4, alcalde: -7, concejo: 6 }); s.memoria.voto = (s.memoria.voto ?? 0) + 1.5; s.memoria.cifras = 1; }, r: 'Gracias. No es una nota cómoda, pero es una nota justa.',
      tit: s => ({ h: `Cada viaje cuesta ${usd(costoMes(s) * 1e6 / (s.pasajeros * 27000), 2)}`, p: `El pasajero paga ${usd(s.pasaje, 2)}. El resto lo pone el Municipio, y casi la mitad del gasto es la deuda de la obra.` }), g: { n: 'Diego Pilataxi', u: 'diegopila', t: 'Yo juraba que con mi pasaje ganaban plata. Resulta que me están invitando.' } },
    { t: 'No dar cifras', s: 'El Alcalde lo agradece. La nota sale igual.', bien: false, f: s => aplica(s, { gente: -5, alcalde: 7 }), r: 'Entonces pongo que no quiso. Buen domingo.',
      tit: { h: 'El Metro no dice cuánto cuesta', p: 'Este diario pidió las cuentas durante dos semanas. La gerencia respondió con un saludo.' }, g: { n: 'Mateo Rivas', u: 'mateorivas', t: 'Si no quieren decir cuánto cuesta, barato no es.' } }] },

  valle: { id: 'valle', quien: 'fabian', lugar: 'taller', pista: 'Hay trenes que salen casi vacíos.', h: 'Entre las diez y las doce los trenes salen casi vacíos. Quitemos algunos y ahorramos.', p: 'Fabián Chávez, operación de trenes. A esa hora viajan sobre todo personas mayores.', o: [
    { t: 'Quitar trenes a esa hora', s: 'Ahorras USD 0,2 M al mes. Más espera a media mañana.', bien: false, f: s => { s.fijos -= .2; aplica(s, { gente: -4, pasajeros: -3 }); }, r: 'Hecho. A las once va a sobrar asiento y va a faltar tren.',
      tit: { h: 'A las once, paciencia', p: 'El Metro sacará menos trenes a media mañana. En los andenes ya se armaron tertulias.' }, g: { n: 'Segundo Chicaiza', u: 'donsegundo', t: 'Esperé tanto el tren de las once que me hice amigo de dos señores y un guardia.' } },
    { t: 'Dejarlos como están', s: 'Sin ahorro. Nadie espera más.', bien: true, f: s => aplica(s, { gente: 2 }), r: 'Muy bien. Yo los saco y usted los paga.',
      tit: { h: 'Trenes a toda hora', p: 'La operadora propuso quitar viajes a media mañana. La gerencia los dejó, aunque salgan casi vacíos.' }, g: { n: 'Patricia Yánez', u: 'patyyanez', t: 'A las once voy sola en un vagón entero. Puse la cartera en su propio asiento.' } }] },

  paro: { id: 'paro', quien: 'lorena', lugar: 'terminal', pista: 'Los dueños de los buses hacen cuentas.', h: 'Los dueños de los buses no salen el lunes si no se les paga lo atrasado.', p: 'Lorena Guamán, Movilidad. Si paran, la gente de los valles no llega al Metro.', o: [
    { t: 'Adelantar el pago', s: 'USD 0,5 M. El lunes hay buses.', bien: true, f: s => { aplica(s, { caja: -.5, buses: 6 }); s.memoria.buses = (s.memoria.buses ?? 0) + 1; }, r: 'Salieron todos. Uno hasta me dio las gracias, imagínese.',
      tit: { h: 'El lunes hay buses', p: 'El Metro adelantó el pago a los operadores. Los valles amanecieron con parada llena y bus a la hora.' }, g: { n: 'Jorge Quishpe', u: 'jquishpe', t: 'Bajé del valle en bus y seguí en Metro. Un solo pasaje. Guardé el ticket.' } },
    { t: 'Que esperen', s: 'Sin gasto. Una semana de paro.', bien: false, f: s => { aplica(s, { buses: -6, gente: -3, pasajeros: -6 }); s.memoria.buses = (s.memoria.buses ?? 0) - 1; }, r: 'Pararon. En la terminal hay trescientas personas y ningún bus.',
      tit: { h: 'Trescientas personas y ningún bus', p: 'Los operadores cumplieron la amenaza y no salieron. El paro duró una semana.' }, g: { n: 'Wilson Cuichán', u: 'wcuichan', t: 'Hoy caminé hasta Quitumbe. Conocí tres barrios y perdí una suela.' } }] },

  directa: { id: 'directa', quien: 'ramiro', lugar: 'bodega', pista: 'Un proveedor quiere verte a solas.', si: s => s.repuestos < 30 && !(s.compra && s.compra.llega <= s.mes), h: 'Tengo los repuestos en mi bodega. USD 1,5 M y el lunes los descargo. Nos saltamos el papeleo.', p: 'Ramiro Salazar, proveedor. La ley pide un concurso. Sin él, la Contraloría puede revisar la compra.', o: [
    { t: 'Firmar con él', s: 'USD 1,5 M. Repuestos el lunes y riesgo de sanción.', ver: 'camion', bien: false, f: s => { aplica(s, { caja: -1.5, repuestos: 32 }); if (azar(s) < .65) s.contraloria = s.mes + 2; s.memoria.ramiro = 1; }, r: 'Un gusto hacer negocios. De esto no hace falta tanto detalle en el informe.',
      tit: { h: 'Llegaron repuestos sin concurso', p: 'Un camión descargó piezas en la bodega del Metro el lunes. Nadie más pudo ofrecer un precio.' }, g: { n: 'Mateo Rivas', u: 'mateorivas', t: 'A mí para vender un sánduche en el Metro me pidieron doce papeles.' } },
    { t: 'Seguir la ley', s: 'Sin riesgo. Los repuestos llegan cuando lleguen.', bien: true, f: s => { aplica(s, { concejo: 6, gente: 1 }); s.memoria.voto = (s.memoria.voto ?? 0) + 1; }, r: 'Allá usted. El lunes los vendo en otra ciudad.',
      tit: { h: 'El Metro rechaza un atajo', p: 'Un proveedor ofreció repuestos sin concurso y la gerencia dijo que no. La bodega sigue esperando.' }, g: { n: 'Daniela Herrera', u: 'danih', t: 'Le dijeron que no a uno con camión y todo. Avisen si es cámara escondida.' } }] },

  noche: { id: 'noche', quien: 'mayra', lugar: 'st2', pista: 'Alguien sale tarde de clases.', h: 'Mi hija sale de clases a las diez de la noche y a esa hora el Metro ya cerró.', p: 'Mayra Cevallos, vecina de Solanda. Como ella hay miles que estudian o trabajan de noche.', o: [
    { t: 'Abrir hasta las once', s: 'USD 0,12 M más cada mes. Más pasajeros.', bien: true, f: s => { s.fijos += .12; aplica(s, { gente: 4, pasajeros: 4 }); }, r: 'Anoche llegó antes de que se enfriara la merienda.',
      tit: { h: 'El Metro cierra a las once', p: 'El servicio se extiende una hora. La primera noche viajaron enfermeras, meseros y una clase entera.' }, g: { n: 'Kevin Chiluisa', u: 'kevchi', t: 'Metro hasta las once. Se me acabaron las excusas para no quedarme en la fiesta.' } },
    { t: 'Mantener el horario', s: 'Sin gasto. Ella seguirá caminando.', bien: false, f: s => aplica(s, { gente: -3 }), r: 'Entonces la sigo esperando en la parada, con la linterna.',
      tit: { h: 'A las diez se acaba el Metro', p: 'Vecinos del sur pidieron una hora más de servicio. La gerencia respondió que no hay presupuesto.' }, g: { n: 'Valeria Proaño', u: 'valeproano', t: 'Perdí el último tren por un minuto. Lo vi irse, muy puntual.' } }] },

  robos: { id: 'robos', quien: 'luis', lugar: 'st6', pista: 'Faltan celulares en San Francisco.', h: 'Once celulares robados esta semana en San Francisco, todos entre las cinco y las siete.', p: 'Sargento Luis Morales, seguridad. Puede traer guardias el lunes, o pedir policías y esperar.', o: [
    { t: 'Contratar guardias', s: 'USD 0,15 M más cada mes. Efecto inmediato.', bien: true, f: s => { s.fijos += .15; aplica(s, { gente: 4 }); }, r: 'Esta semana, cero celulares. Y encontramos un paraguas.',
      tit: { h: 'Una semana sin robos', p: 'San Francisco tiene guardias en la hora pico. El único reporte de la semana fue un paraguas perdido.' }, g: { n: 'Sofía Mena', u: 'sofimena', t: 'Saqué el celular en el andén por primera vez en meses. Lo guardé rápido, por costumbre.' } },
    { t: 'Pedir policías', s: 'Gratis. No depende de ti.', bien: s => s.memoria.policia === 1, f: s => { s.memoria.policia = azar(s) < .5 ? 1 : -1; aplica(s, { gente: s.memoria.policia === 1 ? 3 : -4 }); }, r: s => (s.memoria.policia === 1 ? 'Mandaron seis. Hoy el andén está tranquilo.' : 'Dicen que el mes que viene. Ya van diecisiete celulares.'),
      tit: s => (s.memoria.policia === 1 ? { h: 'Seis policías bajan al andén', p: 'El Gobierno respondió al pedido del Metro. En San Francisco se volvió a ver gente con el celular en la mano.' } : { h: 'Diecisiete celulares', p: 'El Metro pidió policías para San Francisco y le ofrecieron el mes que viene. Los robos no esperan.' }), g: { n: 'Luis Tasiguano', u: 'luchotasi', t: 'Ahora uso la mochila adelante. Parezco canguro, pero canguro con celular.' } }] },

  clases: { id: 'clases', quien: 'fabian', lugar: 'st9', pista: 'Vuelven las clases.', h: 'El lunes vuelven las clases. Con estos trenes, muchos van a ver pasar el suyo desde el andén.', p: 'Fabián Chávez, operación de trenes. Se puede reforzar septiembre, pero los trenes se cansan.', o: [
    { t: 'Sacar todos los trenes', s: 'USD 0,4 M y trenes −3. Nadie se queda abajo.', bien: true, f: s => aplica(s, { caja: -.4, gente: 5, pasajeros: 6, trenes: -3 }), r: 'Salieron los dieciocho. A las siete y cuarto no quedaba nadie esperando.',
      tit: { h: 'Todos llegaron a la primera hora', p: 'El Metro sacó sus dieciocho trenes para el regreso a clases. Los profesores no encontraron a quién poner falta.' }, g: { n: 'Daniela Herrera', u: 'danih', t: 'Llegué temprano a clases. El profesor me preguntó si estaba bien.' } },
    { t: 'Seguir igual', s: 'Sin gasto. Andenes llenos unas semanas.', bien: false, f: s => aplica(s, { gente: -5, pasajeros: -2 }), r: 'A las siete había gente hasta en las gradas.',
      tit: { h: 'Cuatro trenes para subirse a uno', p: 'El primer día de clases dejó andenes llenos. Muchos estudiantes entraron a la segunda hora.' }, g: { n: 'Mateo Rivas', u: 'mateorivas', t: 'Dejé pasar tres trenes. En el cuarto entré de lado y salí en otra estación.' } }] },

  lluvia: { id: 'lluvia', quien: 'rosa', lugar: 'st4', pista: 'El pronóstico anuncia lluvia.', si: s => s.est[4].falta === 'gotera', h: 'En El Recreo gotea el túnel, y cada noche gotea más. Si el agua llega a los cables, paramos.', p: 'Rosa Andrade, jefa de mantenimiento. Va a llover hasta noviembre.', o: [
    { t: 'Sellarlo esta noche', s: 'USD 0,45 M, porque es urgente.', ver: 'cuadrilla', bien: true, f: s => { arregla(s, 4, true); aplica(s, { caja: -.45 }); }, r: 'Quedó seco a las cuatro de la mañana. Le debo un café a todo el turno.',
      tit: { h: 'Una noche contra el agua', p: 'Doce técnicos sellaron el túnel de El Recreo mientras la ciudad dormía. El primer tren salió a la hora.' }, g: { n: 'Jorge Quishpe', u: 'jquishpe', t: 'En El Recreo ya no gotea. Cerré el paraguas y me sentí raro.' } },
    { t: 'Esperar a que escampe', s: 'Sin gasto. Trenes −8 si entra el agua.', bien: false, f: s => { aplica(s, { trenes: -8, gente: -3 }); s.riesgo += .25; }, r: 'Entró. Tengo tres equipos secándose con ventiladores.',
      tit: { h: 'Llueve dentro del Metro', p: 'El agua llegó a los equipos del túnel en El Recreo. Los trenes pasan despacio y los pasajeros, con paraguas.' }, g: { n: 'Patricia Yánez', u: 'patyyanez', t: 'Viajé con paraguas abierto. Adentro.' } }] },

  seco: { id: 'seco', quien: 'rosa', lugar: 'st4', pista: 'El pronóstico anuncia lluvia.', h: 'Llueve desde el martes y en El Recreo no cae una gota. ¿Se acuerda de esa obra?', p: 'Rosa Andrade tiene libre a la cuadrilla de las lluvias y pregunta a dónde la manda.', o: [
    { t: 'A los trenes', s: 'Trenes +6.', bien: true, f: s => aplica(s, { trenes: 6 }), r: 'Van a quedar como nuevos. Bueno, como seminuevos.',
      tit: { h: 'Afuera llueve, adentro no', p: 'El túnel de El Recreo pasó seco su primera temporada de lluvias. La cuadrilla libre se fue a revisar trenes.' }, g: { n: 'Jorge Quishpe', u: 'jquishpe', t: 'Aguacero afuera y El Recreo seco. Me quedé un rato más, por gusto.' } },
    { t: 'A una estación', s: s => (vieja(s) >= 0 ? `Arreglan gratis ${NOMBRES[vieja(s)]}.` : 'La gente lo agradece.'), ver: 'cuadrilla', bien: true, f: s => { const i = vieja(s); s.memoria.obraA = i; if (i >= 0) arregla(s, i, true); else aplica(s, { gente: 3 }); }, r: 'Allá van, con las botas puestas.',
      tit: s => ({ h: 'La cuadrilla de la lluvia', p: s.memoria.obraA >= 0 ? `Como el túnel no goteó, los técnicos arreglaron ${NOMBRES[s.memoria.obraA]}. Llegaron con botas de caucho.` : 'Como el túnel no goteó, los técnicos repasaron toda la línea con botas de caucho.' }), g: { n: 'Segundo Chicaiza', u: 'donsegundo', t: 'Llegaron unos técnicos con botas de caucho a una estación seca. Por si acaso, dijeron.' } }] },

  carmenBien: { id: 'carmenBien', quien: 'carmen', lugar: 'st7', pista: 'Doña Carmen quiere contarte algo.', si: s => s.memoria.carmen === 1, h: 'Una periodista me preguntó si vale la pena el Metro. ¿Le cuento lo de la escalera?', p: 'Doña Carmen ya cumplió 72. Falta un mes para la votación.', o: [
    { t: 'Que cuente todo', s: 'Lo bueno y lo que falta.', bien: true, f: s => { aplica(s, { gente: 3 }); s.memoria.voto = (s.memoria.voto ?? 0) + (enColor(s) >= 10 ? 3 : 1); }, r: 'Le conté también lo que falta. No se enoje, es la verdad.',
      tit: s => ({ h: 'Carmen baja y sube', p: `Tiene 72 años y usa el Metro a diario. «La escalera sirve», dice. De las quince estaciones, ${enColor(s)} están como deben.` }), g: { n: 'Mayra Cevallos', u: 'mayrace', t: 'La señora del diario es mi tía Carmen. En la casa ya nadie le discute nada.' } },
    { t: 'Mejor no antes de votar', s: 'Nadie podrá decir que la usaste.', bien: true, f: s => { aplica(s, { concejo: 6 }); s.memoria.voto = (s.memoria.voto ?? 0) + 1; }, r: 'Como quiera. A las vecinas igual ya les conté.',
      tit: { h: 'Un mes para votar', p: 'La ciudad decidirá en diciembre si la gerencia del Metro continúa. En los andenes ya se discute.' }, g: { n: 'Wilson Cuichán', u: 'wcuichan', t: 'En el vagón se armó un debate sobre el Metro. Me bajé dos estaciones después para oír el final.' } }] },

  carmenMal: { id: 'carmenMal', quien: 'carmen', lugar: 'st7', pista: 'En La Alameda juntan cartones y pintura.', si: s => s.memoria.carmen === -1 && !!s.est[7].falta, h: 'Somos cuarenta vecinos en la puerta y le trajimos las gradas pintadas en cartón. Las 84.', p: 'Doña Carmen. Diez meses después la escalera sigue dañada, y falta un mes para votar.', o: [
    { t: 'Salir y arreglarla hoy', s: 'USD 0,6 M por la urgencia.', ver: 'grua', bien: true, f: s => { arregla(s, 7, false, true); aplica(s, { caja: -.2, gente: 3 }); s.memoria.carmen = 1; s.memoria.voto = (s.memoria.voto ?? 0) + 1; }, r: 'Diez meses. Pero salió a dar la cara, eso sí.',
      tit: { h: 'Diez meses y una tarde', p: 'Cuarenta vecinos protestaron en La Alameda. Esa misma tarde empezó la obra de la escalera.' }, g: { n: 'Diego Pilataxi', u: 'diegopila', t: 'Diez meses para decidirse y una tarde para arreglarla. Como yo con la lavadora.' } },
    { t: 'No salir', s: 'Sin gasto. La foto sale mañana.', ver: 'protesta', bien: false, f: s => { aplica(s, { gente: -6 }); s.memoria.voto = (s.memoria.voto ?? 0) - 4; }, r: 'Nos fuimos a las seis. Los cartones se los dejamos en la puerta.',
      tit: { h: 'Ochenta y cuatro cartones', p: 'Los vecinos de La Alameda dejaron en la puerta del Metro una grada de cartón por cada una que suben.' }, g: { n: 'Patricia Yánez', u: 'patyyanez', t: 'Pinté la grada 41. Me quedó mejor que la original.' } }] },

  extension: { id: 'extension', quien: 'marcelo', lugar: 'municipio', pista: 'Preparan una tarima en el Municipio.', h: 'El Alcalde va a anunciar que el Metro llega más al norte. Lo quiere a su lado en la tarima.', p: 'Marcelo Vinueza, jefe de despacho. Los estudios los haría su equipo, desde mañana.', o: [
    { t: 'Subir a la tarima', s: 'El Alcalde queda contento. Trenes −4: el equipo se reparte.', bien: false, f: s => { aplica(s, { alcalde: 10, gente: 2, trenes: -4 }); s.memoria.voto = (s.memoria.voto ?? 0) + 1.5; }, r: 'Salió bien en la foto. El casco le queda grande.',
      tit: { h: 'Más al norte, dicen', p: 'El Alcalde anunció una extensión del Metro. Todavía no hay estudios, fecha ni presupuesto. Hubo banda.' }, g: { n: 'Valeria Proaño', u: 'valeproano', t: 'Anunciaron Metro hasta mi barrio. Mi abuela ya puso en venta la casa y después la quitó.' } },
    { t: 'Pedir estudios primero', s: 'El taller sigue en lo suyo. Al Alcalde no le gusta.', bien: true, f: s => { aplica(s, { alcalde: -8, concejo: 6, gente: 1 }); s.memoria.voto = (s.memoria.voto ?? 0) + .5; }, r: 'Le voy a decir que está con gripe.',
      tit: { h: 'Primero los estudios', p: 'La gerencia del Metro no subió a la tarima de la extensión. Pidió saber antes cuánto cuesta.' }, g: { n: 'Luis Tasiguano', u: 'luchotasi', t: 'Alguien preguntó cuánto cuesta antes de anunciar. Apunten la fecha.' } }] },

  fiestas: { id: 'fiestas', quien: 'marcelo', lugar: 'municipio', pista: 'Llegan las fiestas y la votación.', h: 'El Alcalde quiere Metro gratis por las fiestas. Ya tiene la foto pensada. Falta su firma.', p: 'Marcelo Vinueza, jefe de despacho. Es el seis de diciembre, una semana antes de votar.', o: [
    { t: 'Metro gratis ese día', s: 'USD 0,4 M. La ciudad lo celebra.', ver: 'fiesta', bien: true, f: s => aplica(s, { caja: -.4, gente: 4 }), r: 'Cuatrocientas mil personas. Un señor le dio tres vueltas a la línea.',
      tit: { h: 'Un día sin torniquetes', p: 'El Metro abrió gratis por las fiestas y rompió su récord.' }, g: { n: 'Mayra Cevallos', u: 'mayrace', t: 'Metro gratis y mi abuela ya va por la tercera vuelta. Pregunta si hay cuarta.' } },
    { t: 'Cobrar como siempre', s: 'Cuidas la caja en plena fiesta.', bien: true, f: s => { aplica(s, { gente: -2, alcalde: -6 }); s.memoria.voto = (s.memoria.voto ?? 0) + .5; }, r: 'Se lo digo hoy y mañana le cuento cómo me fue.',
      tit: { h: 'Fiesta con pasaje', p: 'El Metro cobró en fiestas como cualquier día.' }, g: { n: 'Kevin Chiluisa', u: 'kevchi', t: 'Pagué mi pasaje y bailé en el vagón. Nadie dijo que no se podía.' } }] },
};
const defensa = (s: Estado) => Math.max(.15, Math.min(.85, .42 + (s.alcalde - 50) / 70 + (s.gente - 48) / 90));

const CALENDARIO: string[][] = [['carmen'], ['ahorro'], ['ruido', 'salarios'], ['recorte'], ['estudiantes', 'ascensor'], ['cifras', 'valle'], ['paro'], ['directa', 'noche', 'robos'], ['clases'], ['lluvia', 'seco'], ['carmenMal', 'carmenBien', 'extension'], ['fiestas']];
/** The case of a month. What you did before decides which ones can happen. */
export function casoDe(s: Estado, mes: number): string {
  const l = CALENDARIO[mes - 1].filter(id => !CASOS[id].si || CASOS[id].si!(s)); if (!l.length) return 'extension';
  if (mes === 8 && l.includes('directa')) return 'directa'; if (mes === 10) return l[0]; if (mes === 11 && l.includes('carmenMal')) return 'carmenMal';
  return l[Math.floor(azar(s) * l.length)];
}

// ---------- the stations ----------
export const FALTA: Record<Falta, { t: string; obra: string }> = {
  escalera: { t: 'Escalera dañada', obra: 'Arreglar la escalera' }, luz: { t: 'Andén a oscuras', obra: 'Poner luces nuevas' }, banos: { t: 'Baños cerrados', obra: 'Abrir los baños' }, gotera: { t: 'Goteras en el túnel', obra: 'Sellar las goteras' },
  agua: { t: 'La entrada se inunda', obra: 'Hacer un desagüe' }, camaras: { t: 'Cámaras apagadas', obra: 'Encender las cámaras' }, torniquetes: { t: 'Torniquetes trabados', obra: 'Cambiar los torniquetes' }, ascensor: { t: 'Ascensor parado', obra: 'Arreglar el ascensor' }, falla: { t: 'Dañada por la falla', obra: 'Reparar la estación' },
};
/** One neighbour per station: what they say before and after the work. */
export const VECINOS: { n: string; u: string; q: 'vecino' | 'vecina'; a: string; d: string }[] = [
  { n: 'Segundo Chicaiza', u: 'donsegundo', q: 'vecino', a: 'Vendo empanadas en la puerta. Todo el mundo me pregunta a mí por el baño.', d: 'Ahora me preguntan por las empanadas.' },
  { n: 'Kevin Chiluisa', u: 'kevchi', q: 'vecino', a: 'Espero el tren con la linterna del celular encendida.', d: 'Ya veo quién está a mi lado en el andén.' },
  { n: 'Patricia Yánez', u: 'patyyanez', q: 'vecina', a: 'Suba usted con dos fundas del mercado y un niño dormido, y después me cuenta.', d: 'El niño llegó dormido hasta la casa.' },
  { n: 'Wilson Cuichán', u: 'wcuichan', q: 'vecino', a: 'Aquí funcionaba todo hasta la falla.', d: 'Volvió a ser la de antes.' },
  { n: 'Jorge Quishpe', u: 'jquishpe', q: 'vecino', a: 'En El Recreo también llueve adentro. Ya sé en qué puesto no pararme.', d: 'Cerré el paraguas.' },
  { n: 'Sofía Mena', u: 'sofimena', q: 'vecina', a: 'Cuando llueve bajo con los zapatos en la mano.', d: 'Hoy bajé con los zapatos puestos.' },
  { n: 'Mateo Rivas', u: 'mateorivas', q: 'vecino', a: 'Desde la falla, por aquí se entra por un lado y se sale por la vereda.', d: 'Ya se entra por la puerta, como la gente.' },
  { n: 'Doña Carmen', u: 'carmen', q: 'vecina', a: 'Son 84 gradas. Las bajo de una en una, y subirlas ya es otra historia.', d: 'Hoy bajé y subí dos veces. La segunda fue por gusto.' },
  { n: 'Mateo Rivas', u: 'mateorivas', q: 'vecino', a: 'Me sacaron el celular y no quedó ni el video.', d: 'Hay cámaras. Por si acaso, me peiné.' },
  { n: 'Daniela Herrera', u: 'danih', q: 'vecina', a: 'Llego tarde a clases por un torniquete que no abre. El profesor ya no me cree.', d: 'Pasé a la primera. Casi me caigo.' },
  { n: 'Valeria Proaño', u: 'valeproano', q: 'vecina', a: 'De noche camino tres cuadras más para no entrar por aquí.', d: 'Anoche volví por La Pradera.' },
  { n: 'Andrea Lema', u: 'andrealema_tienda', q: 'vecina', a: 'Llego hasta la puerta en mi silla y ahí me quedo.', d: 'Hoy bajé sola al andén.' },
  { n: 'Diego Pilataxi', u: 'diegopila', q: 'vecino', a: 'Desde la falla hay más cinta amarilla que gente.', d: 'Quitaron la cinta. Mi hijo quería guardarla.' },
  { n: 'Luis Tasiguano', u: 'luchotasi', q: 'vecino', a: 'El coche del bebé pesa más que el bebé, y lo subo por las gradas.', d: 'Subimos los tres, con coche y todo.' },
  { n: 'Wilson Cuichán', u: 'wcuichan', q: 'vecino', a: 'Última estación y última fuerza: aquí se sube a pie.', d: 'Llegué arriba sin parar a respirar.' },
];
export const costoObra = (s: Estado, i: number) => costoDe(s.est[i]);

// ---------- news of the month ----------
export function aviso(a: { k: string; st?: number; n?: number }, s: Estado): { t: string; h?: Titular } {
  const S = a.st != null ? NOMBRES[a.st] : '';
  switch (a.k) {
    case 'grave': return { t: `Falla grave cerca de ${S}. La estación quedó dañada.`, h: { h: 'Una hora dentro del túnel', p: `Un tren se quedó parado cerca de ${S} y la gente salió caminando. ${s.repuestos < 14 ? 'En la bodega no había con qué arreglarlo.' : s.memoria.recorte ? 'El taller llevaba meses con menos dinero.' : 'Los técnicos lo sacaron esa misma noche.'}` } };
    case 'menor': return { t: `Veinte minutos de retraso cerca de ${S}.` };
    case 'llega': return { t: `Llegaron los repuestos, ${a.n} ${a.n === 1 ? 'mes' : 'meses'} después de pedirlos.` };
    case 'paga': return { t: 'Se pagaron los repuestos: USD 2,5 M. Ahora los fabrican.' };
    case 'alza': return { t: `Desde hoy el pasaje cuesta ${usd(a.n!, 2)}.` };
    case 'contraloria': return { t: 'La Contraloría sancionó una compra sin concurso: USD 0,4 M.' };
    case 'anuncio': return { t: `La publicidad de ${S} ya paga.` };
    case 'luz': return { t: `Subieron la luz y los sueldos: ${usd(a.n!)} más cada mes.` };
    case 'viral': return { t: `La queja de ${S} llegó a la prensa. Lleva meses esperando.` };
    case 'robo': return { t: `Robos en ${S}. Hay menos guardias.` };
    case 'otra': return { t: `${S} volvió a fallar: ${FALTA[s.est[a.st!].falta ?? 'falla'].t.toLowerCase()}.` };
    case 'premio': return { t: `La ciudad pagó la obra de ${S}. La vas a ver apenas empiece el mes.` };
    case 'premioCaja': return { t: 'El Municipio entregó USD 0,5 M para lo que sigue.' };
    case 'vida': return { t: a.st! % 3 === 0 ? `Un coro cantó villancicos fuera de temporada en ${S}.` : a.st! % 3 === 1 ? `Se casaron dos personas que se conocieron en ${S}.` : `Un perro viajó solo hasta ${S} y volvió.` };
  }
  return { t: '' };
}

/** What is said the day a train stops inside the tunnel. */
export const CANTO_FALLA: Canto = { n: 'Valeria Proaño', u: 'valeproano', t: 'Conocí el túnel del Metro caminando. Es largo, y nadie venía a cobrarme.' };

// ---------- the end ----------
export const ESTILO = {
  taller: { n: 'Mano de taller', d: 'Pusiste primero los trenes. Los técnicos te guardan una silla en el almuerzo.' },
  cuentas: { n: 'Ojo en las cuentas', d: 'Buscaste dinero donde no lo había. Gabriela enmarcó una hoja de cálculo.' },
  calle: { n: 'Oído en la calle', d: 'Fuiste a donde se quejaban. En los barrios te saludan por el nombre.' },
  acuerdos: { n: 'Mesa larga', d: 'Sentaste a todos a conversar. A veces funcionó y a veces hubo café.' },
  bomberos: { n: 'Apagaincendios', d: 'Corriste de una falla a otra. Nadie puede decir que te aburriste.' },
} as const;
export function titularFinal(s: Estado): Titular {
  if (s.fin === 'caja') return { h: 'El Metro se quedó sin caja', p: 'El Municipio intervino la empresa y pidió la renuncia de la gerencia. Los trenes siguen, por ahora.' };
  if (s.fin === 'gente') return { h: 'La ciudad perdió la paciencia', p: 'Después de meses de quejas, el Alcalde pidió la renuncia de la gerencia del Metro.' };
  const v = s.voto!, n = enColor(s), t = v.toFixed(1).replace('.', ',') + ' %';
  if (v >= 62) return { h: 'La capital dice que siga', p: `El ${t} votó para que la gerencia del Metro continúe. ${n === 15 ? 'Las 15' : `${n} de las 15`} estaciones funcionan como deben.` };
  if (v > 50) return { h: 'Se queda, por poco', p: `El ${t} votó por continuar. Hubo que contar dos veces en el sur.` };
  if (v > 42) return { h: 'Se va, por poco', p: `Solo el ${t} votó por continuar. ${parteColor(s) > .6 ? 'Las estaciones mejoraron, pero no alcanzó.' : 'Demasiadas estaciones siguen esperando.'}` };
  return { h: 'La capital pide un cambio', p: `Apenas el ${t} votó por continuar. ${15 - n} estaciones quedaron con problemas.` };
}
/** What happened, told with your own figures. */
export function lecciones(s: Estado): { t: string; d: string }[] {
  const T = s.cierres.reduce((a, c) => ({ v: a.v + c.viajes, i: a.i + c.pasajes, g: a.g + c.fijos + c.mantenimiento + c.deuda + c.buses, d: a.d + c.deuda }), { v: 0, i: 0, g: 0, d: 0 }), rec = s.cierres.filter(c => c.mantenimiento < 1).length, ped = s.hechos.filter(h => h.ok !== undefined), si = ped.filter(h => h.ok).length, llego = s.cierres.flatMap(c => c.avisos).find(a => a.k === 'llega'), fallas = s.graves === 0 ? 'no tuviste fallas graves' : s.graves === 1 ? 'tuviste una falla grave' : `tuviste ${s.graves} fallas graves`;
  return [
    { t: 'El pasaje paga una parte', d: `Cada pasajero puso ${usd(T.i * 1e6 / T.v, 2)} y su viaje costó ${usd(T.g * 1e6 / T.v, 2)}.` },
    { t: 'La deuda ya estaba', d: `Pagaste ${usd(T.d, 1)} por la construcción del Metro. Eso se firmó antes de que llegaras.` },
    { t: 'El taller cobra después', d: rec ? `Recortaste el mantenimiento ${rec} ${rec === 1 ? 'mes' : 'meses'} y ${fallas}.` : `Nunca recortaste el mantenimiento y ${fallas}.` },
    { t: 'Comprar toma meses', d: llego ? `Tus repuestos tardaron ${llego.n} meses en llegar.` : s.hechos.some(h => h.k === 'compra') ? 'Pediste repuestos y el año se acabó antes de que llegaran.' : 'No pediste repuestos en todo el año.' },
    { t: 'No todo depende de ti', d: ped.length ? `Pediste ${ped.length} ${ped.length === 1 ? 'cosa' : 'cosas'} a otras personas y te dijeron que sí en ${si}.` : 'No le pediste nada a nadie.' },
  ];
}
