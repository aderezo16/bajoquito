/**
 * Every sentence of the test in one place. Each voice sounds like someone:
 * Carmen talks the way she would at the door, the technician counts things, the paper reports, the game gives orders and prices.
 */
export const TEXT = {
  ask: { h: 'Son 84 gradas. Las bajo de una en una, y subirlas ya es otra historia.', p: 'Doña Carmen, 71 años. La escalera eléctrica de La Alameda se dañó hace un mes.' },
  options: {
    reparar: { h: 'Arreglar la escalera', p: 'USD 0,4 M. Queda lista en mayo.' },
    letrero: { h: 'Poner un letrero', p: 'Gratis. Lo ponen hoy mismo.' },
  },
  /** Why each figure moved the last time: the first ones are samples from earlier months. */
  last: { cash: { by: .9, why: 'Pasajes de febrero' }, people: { by: -3, why: 'Filas en febrero' }, trains: { by: -2, why: 'Un tren en el taller' } },
  why: { cash: 'Escalera de La Alameda', fixed: 'La escalera funciona', posted: 'Un letrero, sin arreglo' },
  /** What the tab says while the strip is put away. */
  wait: { ask: 'Doña Carmen espera tu respuesta', crew: 'Ver cómo va la obra', end: 'Ver qué dijo doña Carmen' }, fold: 'Esconder este panel',
  sign: 'Firmar', signed: 'Firmado',
  crew: { h: 'Pesa media tonelada y entra justa. Déjennos trabajar y en mayo la prendemos.', p: 'Haz clic en la ciudad para apurar la obra.' },
  fixed: { h: 'Hoy bajé y subí dos veces. La segunda fue por gusto.', p: 'La Alameda recuperó el color. Pagaste USD 0,4 M y la confianza de la gente subió 4 puntos.' },
  posted: { h: '¿Un letrero? ¿Y yo bajo en el letrero?', p: 'La Alameda sigue en azul. Te guardaste USD 0,4 M y la confianza de la gente bajó 4 puntos.' },
  close: 'Cerrar el mes', again: 'Probar la otra opción',
  paper: {
    date: 'Cierre de mayo', count: 'Portada 5 de 12',
    reparar: { h: 'La Alameda ya no baja a pie', p: 'La escalera eléctrica volvió a funcionar después de dos meses de obra. Carmen, una vecina de 71 años, fue la primera en usarla.', note: 'Esta foto salió de tu ciudad hace un momento. En diciembre tendrás doce portadas como esta.' },
    letrero: { h: 'Ochenta y cuatro gradas y un letrero', p: 'El Metro puso un aviso junto a la escalera dañada. Amaneció en el suelo y en el barrio nadie vio nada.', note: 'Los meses malos también salen en portada. Así dejaste La Alameda.' },
  },
  alt: { worried: 'Doña Carmen, preocupada', crew: 'El técnico de la obra, con casco', happy: 'Doña Carmen, contenta', angry: 'Doña Carmen, molesta', photo: 'La estación La Alameda como quedó' },
  verdict: (avg: number, low: number) => `${avg >= 50 && low >= 35 ? 'Va fluido.' : avg >= 30 ? 'Se puede jugar, aunque da tirones.' : 'Va lento. Baja la calidad y mide otra vez.'} Promedio de ${avg.toFixed(0)} cuadros por segundo y ${low.toFixed(0)} en los peores momentos.`,
};
