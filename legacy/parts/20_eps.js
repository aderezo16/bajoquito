// ===================== EPISODES =====================
const EPS_FULL=[
 {id:1,name:'Primer día',months:3,blurb:'Tres meses con Rosa en el taller. Alguien recortó el mantenimiento antes que tú.',lessons:['mant','compra'],bld:['taller','bodega'],newB:[],acts:['compra','emerg'],init:{rep:44,caja:6,salud:88,tags:['tec'],mantHist:['n','r','r'],forced:{1:{g:false,st:4}}},need:0,script:{2:'ahorro',3:'salarios'},
  letter:'Recibe un Metro que funciona. También recibe lo que dejó el gerente anterior: dos meses de mantenimiento recortado y ninguna compra de repuestos. Los trenes todavía no lo sienten, pero en el taller ya saben que viene. Busque a Rosa Andrade, la jefa de mantenimiento, y hágale caso. Tiene tres meses.',
  goals:[{t:'Iniciar la compra de repuestos en enero o febrero',st:s=>s.compraFirst!=null&&s.compraFirst<=2?'ok':s.mes>2?'bad':'pend',end:s=>s.compraFirst!=null&&s.compraFirst<=2,prog:s=>s.compraFirst!=null&&s.compraFirst<=2?1:0},
         {t:'Ninguna falla grave',st:s=>s.graves?'bad':'live',end:s=>s.graves===0,sub:s=>s.graves+' fallas graves',prog:s=>s.graves?0:1},
         {t:'Estado técnico de 82 o más al cerrar',st:s=>'live',end:s=>s.salud>=82,sub:s=>'Ahora: '+Math.round(s.salud),prog:s=>cl(s.salud/82,0,1)}]},
 {id:2,name:'Las cuentas',months:12,blurb:'Cada viaje cuesta más de lo que paga el pasajero. Averigua quién pone el resto.',lessons:['tarifa','deuda','pol'],bld:['taller','bodega','municipio','concejo','medios','st'],newB:['municipio','concejo','medios','st'],acts:['compra','emerg','t50','t60','transf','loc','campana','reunion','rendicion'],init:{caja:3,rep:50,tags:['tec','pol'],stOn:true,fxAdd:{ene:.25,sal:.15},recorteAt:6},need:1,script:{2:'estud'},
  letter:'Este año subieron la luz y los sueldos, y en la caja del Metro queda muy poco. Le pedimos cerrar diciembre sin números rojos y sin pelearse con el Concejo. Desde hoy le abren la puerta en el Municipio, el Concejo, los medios y cada estación.',
  goals:[{t:'Terminar el año con caja positiva',st:s=>'live',end:s=>s.caja>=0,sub:s=>'Ahora: '+money(s.caja),prog:s=>cl(1+s.caja/5,0,1)},
         {t:'Capital político de 35 o más al cerrar',st:s=>'live',end:s=>s.cap>=35,sub:s=>'Ahora: '+Math.round(s.cap),prog:s=>cl(s.cap/35,0,1)},
         {t:'Estado técnico de 75 o más al cerrar',st:s=>'live',end:s=>s.salud>=75,sub:s=>'Ahora: '+Math.round(s.salud),prog:s=>cl(s.salud/75,0,1)}]},
 {id:3,name:'Ciudad conectada',months:12,blurb:'Mucha gente vive lejos de una estación. Los buses pueden acercarla, si llegas a un acuerdo.',lessons:['buses','pol','tarifa'],bld:['taller','bodega','municipio','concejo','medios','terminal','st'],newB:['terminal'],acts:null,init:{caja:8,stOn:true},need:3,script:{2:'buses'},
  letter:'A las once de la mañana los trenes van medio vacíos. En los barrios altos, a esa misma hora, la gente espera un bus que la deje cerca. Queremos juntar las dos cosas antes de fin de año. Vaya a la terminal y siéntese con los operadores.',
  goals:[{t:'Llegar a 235 mil pasajeros diarios',st:s=>'live',end:s=>s.pax>=235,sub:s=>'Ahora: '+Math.round(s.pax)+' mil',prog:s=>cl((s.pax-200)/35,0,1)},
         {t:'Integración con buses de 60 o más',st:s=>'live',end:s=>s.integ>=60,sub:s=>'Ahora: '+Math.round(s.integ),prog:s=>cl((s.integ-30)/30,0,1)},
         {t:'Terminar con caja positiva',st:s=>'live',end:s=>s.caja>=0,sub:s=>'Ahora: '+money(s.caja),prog:s=>cl(1+s.caja/5,0,1)}]},
 {id:4,name:'Año preelectoral',months:24,blurb:'Los concejales están en campaña y nadie quiere firmar nada feo a tu lado.',lessons:['tarifa','deuda','mant','compra','buses','pol'],bld:['taller','bodega','municipio','concejo','medios','terminal','st'],newB:[],acts:null,init:{pre:true,stOn:true},need:5,script:{},
  letter:'Tiene dos años por delante y el segundo es de campaña. Si va a pedirle algo difícil al Concejo, hágalo pronto. Queremos más pasajeros, trenes sin fallas graves y una caja que no dé sustos.',
  goals:[{t:'Llegar a 265 mil pasajeros diarios',st:s=>'live',end:s=>s.pax>=265,sub:s=>'Ahora: '+Math.round(s.pax)+' mil',prog:s=>cl((s.pax-200)/65,0,1)},
         {t:'Máximo 2 fallas graves',st:s=>s.graves>2?'bad':'live',end:s=>s.graves<=2,sub:s=>s.graves+' fallas graves',prog:s=>cl(1-s.graves/3,0,1)},
         {t:'Terminar con caja positiva',st:s=>'live',end:s=>s.caja>=0,sub:s=>'Ahora: '+money(s.caja),prog:s=>cl(1+s.caja/5,0,1)}]}
];

const EPS_SIMPLE=[
 {id:1,name:'Primer día',months:2,blurb:'Dos meses para conocer el taller, la bodega y a Rosa.',lessons:['mant','compra'],bld:['taller','bodega'],newB:[],acts:['compra','emerg'],init:{rep:44,caja:6,salud:88,tags:['tec'],mantHist:['n','r','r'],forced:{1:{g:false,st:4}}},need:0,script:{2:'ahorro'},
  letter:'Bienvenido al Metro de Quito. Los trenes que recibe funcionan, aunque el gerente anterior recortó el mantenimiento y se fue sin comprar repuestos. Rosa Andrade, la jefa de mantenimiento, lo espera en el taller. Lleva meses avisando y ahora le toca a usted escucharla.',
  goals:[{t:'Pedir repuestos en enero o febrero',st:s=>s.compraFirst!=null&&s.compraFirst<=2?'ok':s.mes>2?'bad':'pend',end:s=>s.compraFirst!=null&&s.compraFirst<=2,prog:s=>s.compraFirst!=null&&s.compraFirst<=2?1:0},
         {t:'Ninguna falla grave',st:s=>s.graves?'bad':'live',end:s=>s.graves===0,sub:s=>s.graves+' fallas graves',prog:s=>s.graves?0:1},
         {t:'Trenes en 82 o más al cerrar',st:s=>'live',end:s=>s.salud>=82,sub:s=>'Ahora: '+Math.round(s.salud),prog:s=>cl(s.salud/82,0,1)}]},
 {id:2,name:'Las cuentas',months:4,blurb:'El pasaje no alcanza y la caja está casi vacía. Consigue el dinero que falta.',lessons:['tarifa','deuda','pol'],bld:['taller','bodega','municipio','concejo','medios','st'],newB:['municipio','concejo','medios','st'],acts:['compra','emerg','t50','t60','transf','loc','campana','reunion','rendicion'],init:{caja:1.2,rep:50,tags:['tec','pol'],stOn:true,fxAdd:{ene:.25,sal:.15},recorteAt:3},need:0,script:{2:'estud'},
  letter:'Subieron la luz y los sueldos, y en la caja del Metro queda para unas semanas. Tiene cuatro meses para cerrar sin números rojos y sin que la ciudad se enoje. Desde hoy lo reciben el Alcalde, el Concejo, los medios y cada estación.',
  goals:[{t:'Cerrar con caja positiva',st:s=>'live',end:s=>s.caja>=0,sub:s=>'Ahora: '+money(s.caja),prog:s=>cl(1+s.caja/5,0,1)},
         {t:'Conseguir un ingreso nuevo: publicidad, apoyo del Alcalde o pasaje',st:s=>newInc(s)?'ok':'pend',end:s=>newInc(s),prog:s=>newInc(s)?1:0},
         {t:'Trenes en 80 o más',st:s=>'live',end:s=>s.salud>=80,sub:s=>'Ahora: '+Math.round(s.salud),prog:s=>cl(s.salud/80,0,1)}]},
 {id:3,name:'Ciudad conectada',months:4,blurb:'Hay sitio en los trenes. Convence a los buses de traer a la gente.',lessons:['buses','pol','tarifa'],bld:['taller','bodega','municipio','concejo','medios','terminal','st'],newB:['terminal'],acts:null,init:{caja:6.5,stOn:true},need:2,script:{2:'buses'},
  letter:'A media mañana los trenes van medio vacíos, y en los barrios altos la gente espera un bus que la deje cerca. En cuatro meses queremos juntar las dos cosas. Vaya a la terminal y siéntese con los operadores.',
  goals:[{t:'Llegar a 218 mil pasajeros diarios',st:s=>'live',end:s=>s.pax>=218,sub:s=>'Ahora: '+Math.round(s.pax)+' mil',prog:s=>cl((s.pax-200)/18,0,1)},
         {t:'Buses conectados en 48 o más',st:s=>'live',end:s=>s.integ>=48,sub:s=>'Ahora: '+Math.round(s.integ),prog:s=>cl((s.integ-30)/18,0,1)},
         {t:'Cerrar con caja positiva',st:s=>'live',end:s=>s.caja>=0,sub:s=>'Ahora: '+money(s.caja),prog:s=>cl(1+s.caja/5,0,1)}]},
 {id:4,name:'Año de elecciones',months:4,blurb:'Los concejales están en campaña y nadie quiere firmar nada feo a tu lado.',lessons:['tarifa','mant','compra','buses','pol'],bld:['taller','bodega','municipio','concejo','medios','terminal','st'],newB:[],acts:null,init:{pre:true,preAll:true,stOn:true,caja:3,apr:44,sat:68,eq:[1,1,0,1,1,1,1,0,1,1,1,1,1,1,1],eqSince:[0,0,1,0,0,0,0,1,0,0,0,0,0,0,0]},need:4,script:{},
  letter:'Se vienen elecciones y en Solanda y San Francisco la gente sigue subiendo a pie. Los concejales ya están en campaña, así que no espere favores. En cuatro meses queremos las escaleras andando, trenes sin fallas graves y una caja que no dé sustos.',
  goals:[{t:'Felicidad de 62 o más',st:s=>'live',end:s=>fel(s)>=62,sub:s=>'Ahora: '+fel(s),prog:s=>cl(fel(s)/62,0,1)},
         {t:'Ninguna falla grave',st:s=>s.graves?'bad':'live',end:s=>s.graves===0,sub:s=>s.graves+' fallas graves',prog:s=>s.graves?0:1},
         {t:'Cerrar con caja positiva',st:s=>'live',end:s=>s.caja>=0,sub:s=>'Ahora: '+money(s.caja),prog:s=>cl(1+s.caja/5,0,1)}]}
];
const EPS=SIMPLE?EPS_SIMPLE:EPS_FULL;
function newInc(s){return s.loc.some(l=>l)||s.transf>P.transf+.01||s.tarifa>P.tar0||!!s.tarPend}
