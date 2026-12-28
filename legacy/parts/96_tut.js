// ===================== TUTORIAL =====================
const TUTS={
 1:[{sel:'#objCard',t:'Tus objetivos',d:'Cada objetivo cumplido vale una estrella. La etiqueta te dice cómo terminarías si sigues igual: en camino o en riesgo.',next:1},
    {sel:'#mission',t:'Qué conviene hacer',d:'Las prioridades del mes, en orden. El color de cada punto es el mismo que ves sobre el edificio.',next:1},
    {sel:'.vsw',t:'Dos vistas de Quito',d:'Con este botón pasas de la ciudad al Metro bajo tierra. El taller y la bodega están abajo.',next:1},
    {sel:'[data-hs=taller]',t:'Empieza por el taller',d:'Toca el taller y cocheras.',wait:'open-taller'},
    {sel:'#prevMant',inL:1,t:'¿Cuánto mantenimiento?',d:'Debajo de cada opción está lo que ganas y lo que pierdes. Por ahora, déjalo en normal.',next:1,close:1},
    {sel:'[data-hs=bodega]',t:'Ahora la bodega',d:'La luz roja quiere decir que algo no puede esperar. Toca la bodega.',wait:'open-bodega'},
    {sel:'#layer [data-act=compra]',inL:1,t:'Inicia la compra',d:'Cuesta 1 de tus 2 fichas y arranca hoy mismo.',wait:'act-compra',close:1},
    {sel:'#fichas',t:'Tus fichas de acción',d:'Tienes 2 por mes para las decisiones grandes. Ajustar el taller, mover la frecuencia o reparar no gasta ninguna.',next:1},
    {sel:'#pApr',t:'La felicidad de la ciudad',d:'Sube cuando pasan trenes seguidos, sin fallas, y las estaciones están cuidadas. Si baja de 20, pierdes el cargo.',next:1},
    {sel:'[data-win=correo]',t:'Tu bandeja',d:'Aquí te escribe tu equipo. Lo urgente te salta en pantalla y el número dice cuántos mensajes esperan respuesta.',next:1},
    {sel:'#pSal',t:'El estado técnico, siempre a la vista',d:'Así están tus trenes. Por debajo de 80 empiezan las fallas. Tócalo y te lleva al taller.',next:1},
    {sel:'#closeBtn',t:'Cierra el mes',d:'Cuando termines, cierra el mes. El informe te cuenta qué pasó y por qué.',wait:'close-month'},
    {m:2,sel:'#pCaja',t:'¿De dónde viene el dinero?',d:'Toca la caja para ver qué entra y qué sale cada mes. Ciérralo cuando termines.',wait:'open-fin'},
    {m:2,sel:'#closeBtn',t:'Ahora sigues tú',d:'Ya conoces el oficio. Atiende las luces, usa tus fichas y cierra el mes. Son 3 objetivos y 3 estrellas.',next:1}],
 2:[{sel:'#pCaja',t:'Las cuentas, primero',d:'En este episodio el problema es la caja. Toca aquí para ver qué entra y qué sale. Ciérralo cuando termines.',wait:'open-fin'},
    {sel:'[data-hs=municipio]',t:'El Municipio',d:'Aquí le pides dinero al Alcalde. Con la ciudad contenta te escucha mejor.',next:1},
    {sel:'[data-hs=concejo]',t:'El Concejo',d:'Aquí se pide subir la tarifa. 21 concejales votan; necesitas 11.',next:1},
    {sel:'.ist',t:'Las estaciones',d:'Cada estación puede vender publicidad. También tiene escaleras eléctricas, y las escaleras se dañan.',next:1},
    {sel:'[data-win=gallito]',t:'Gallito: lo que canta Quito',d:'La red social de la ciudad. Aquí comentan lo que decides. Una queja sin respuesta termina en la prensa.',next:1}],
 3:[{sel:'[data-hs=terminal]',t:'La terminal de buses',d:'Aquí negocias con los operadores privados. Con cada acuerdo verás más buses en la avenida, y más gente en los andenes.',next:1}]
};
function tut(){const c=$('coach');if(!G||!(G.mini||G.tut)){c.classList.remove('on');return}const T=G.mini||G.tut,st=T.list[T.i];
 if(!st){if(T===G.mini){PROG.tut[T.key]=1;G.mini=null;save();setTimeout(tut,60);c.classList.remove('on');return}G.tut=null;PROG.tut[G.ep.id]=1;save();c.classList.remove('on');return}
 if(st.m&&G.s.mes<st.m){c.classList.remove('on');return}
 if(LAYER().innerHTML&&!st.inL){c.classList.remove('on');return}
 {const m_=st.sel.match(/data-hs=(\w+)/);if(m_&&viewOf(m_[1])&&viewOf(m_[1])!==VIEW){setView(viewOf(m_[1]),1);setTimeout(tut,60);return}if(m_&&window.BQ3D&&BQ3D.focus(m_[1],tut)){c.classList.remove('on');return}if(st.sel==='.ist'&&!document.querySelector('.ist')){}}
 const el=document.querySelector(st.sel);if(!el){c.classList.remove('on');return}
 const r=el.getBoundingClientRect(),sr=stage.getBoundingClientRect(),x=(r.left-sr.left)/K,y=(r.top-sr.top)/K,w=r.width/K,h=r.height/K,pd=6;
 c.classList.add('on');Object.assign($('spot').style,{left:x-pd+'px',top:y-pd+'px',width:w+pd*2+'px',height:h+pd*2+'px'});
 const b=$('cbubble');b.innerHTML=`<div class="stepn">Paso ${T.i+1} de ${T.list.length}</div><b>${st.t}</b>${st.d}<div class="row"><button class="skip" data-tskip>Saltar tutorial</button>${st.next?'<button class="btn" data-tnext style="min-height:38px;font-size:14px;padding:0 16px">Entendido</button>':''}</div>`;
 const bx=Math.max(16,Math.min(1440-366,x+(w>700?w/2-175:0))),below=y+h+210<900;Object.assign(b.style,{left:bx+'px',top:(below?y+h+16:Math.max(16,y-200))+'px'})}
function tutAdvance(){const T=G.mini||G.tut;if(!T)return;const st=T.list[T.i];T.i++;if(st&&st.close&&LAYER().innerHTML&&!LAYER().querySelector('.closing'))closeLayer();setTimeout(tut,320)}
function tutDone(k){if(G&&(G.mini||G.tut)){const T=G.mini||G.tut,st=T.list[T.i];if(st&&st.wait===k)tutAdvance()}}

const DILTUT=[{sel:'#layer .cards',inL:1,t:'Una decisión difícil',d:'Cada carta dice lo que ganas (verde) y lo que pierdes (rojo). Toca la que prefieras.',wait:'dil-pick'},
 {sel:'#layer [data-confirm]',inL:1,t:'Confirma tu decisión',d:'Cuando estés seguro, confírmala. No hay vuelta atrás.',wait:'dil-confirm'}];
function dilTut(){if(G&&!PROG.tut.dil&&!G.mini){G.mini={key:'dil',i:0,list:DILTUT};setTimeout(tut,700)}}
