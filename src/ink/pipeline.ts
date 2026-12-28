import * as THREE from 'three';
import { PEN } from './material';

/** What Andrés can adjust while looking at it. His own values are the starting point. */
export interface InkSettings { line: number; dot: number; shade: number }
export const INK_DEFAULT: InkSettings = { line: 0.55, dot: 0.85, shade: 1.1 };

const VERT = 'out vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy,0.,1.); }';
/** Where light has trouble getting in: corners, under eaves, around feet. Opposite samples cancel slopes, so there is no noise to blur. */
const OCCL = /* glsl */`
precision highp float;
in vec2 u; out vec4 o; uniform sampler2D tB, tD; uniform vec2 stp, sh; uniform float range, rad;
void main(){
  ivec2 N = textureSize(tD,0)-1, c = clamp(ivec2(floor((u-sh)*vec2(N+1))),ivec2(0),N); float z = texelFetch(tD,c,0).r; if (z > .99999) { o = vec4(0.); return; }
  float a = 0., n = 0.;
  for (int k=0;k<3;k++) { float q = k==0 ? .25 : k==1 ? .6 : 1.;
    for (int i=0;i<4;i++) { float t = (float(i)+float(k)*.33)*.7854; ivec2 d = ivec2(round(vec2(cos(t),sin(t))*stp*q)), a1 = c+d, a2 = c-d; n += 1.; if (d==ivec2(0) || any(lessThan(min(a1,a2),ivec2(0))) || any(greaterThan(max(a1,a2),N))) continue;     // whole pixels, so a slope cancels exactly
      float l = (2.*z-texelFetch(tD,a1,0).r-texelFetch(tD,a2,0).r)*range/(rad*q); if (l < .14) continue;
      if (floor(texelFetch(tB,a1,0).a*8.) == 1. || floor(texelFetch(tB,a2,0).a*8.) == 1.) continue;                 // whoever walks by does not dirty the wall behind
      a += clamp(l,0.,1.)*(1.-smoothstep(3.,7.,l)*.8); } }
  o = vec4(a/n);
}`;
const FRAG = /* glsl */`
precision highp float;
in vec2 u; out vec4 o;
uniform sampler2D tA, tB, tC, tD, tO;
uniform vec2 px, pan, sh; uniform float S, range, wpp, line, dotK, shadeK, port, night, hasFocus, time, rain, occl, flash;
const vec3 INK = vec3(.075,.105,.24), TINT = vec3(.80,.85,.93), PAPER = vec3(.984,.969,.925), SHADE = vec3(.60,.68,.90);
float hh(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13); }
/** Round dots on a tilted grid; s = share of ink. */
float dots(vec2 g, float an, float sz, float s){
  if (s < .02) return 0.; if (s > .985) return 1.;
  mat2 m = mat2(cos(an),-sin(an),sin(an),cos(an)); vec2 c = fract(m*g/sz)-.5; float r = sqrt(s)*.72, w = .75/(sz*S)+.03;
  return 1.-smoothstep(r-w, r+w, length(c));
}
float flagOf(float a){ return floor(a*8.); }
void main(){
  vec2 g = gl_FragCoord.xy/S + pan, p = u;                           // grid glued to the city: it moves with it
  vec4 A = texture(tA,p), B = texture(tB,p), C = texture(tC,p); float z = texture(tD,p).r, has = step(z,.99999);
  float fl = has > .5 ? flagOf(B.a) : -1.;
  float live = float(fl==1.), glow = float(fl==2.), focus = float(fl==3.), hover = float(fl==4.), hill = float(fl==5.), bit = float(fl==6.);
  vec3 bg = mix(vec3(.973,.953,.902), vec3(.937,.902,.824), u.y);
  if (port > .5){ float rr = distance(u,vec2(.5,.52)); bg = mix(TINT, PAPER, dots(g,.4,11.*port,1.15-rr*1.7)); }
  vec3 full = has > .5 ? A.rgb : bg; float lum = dot(full,vec3(.3,.59,.11));
  vec3 mono = mix(vec3(.53,.62,.80), mix(TINT,PAPER,smoothstep(.62,.93,lum)), smoothstep(.28,.55,lum)); if (has < .5) mono = bg;
  if (live > .5) mono = lum < .42 ? mix(vec3(.15,.23,.50), vec3(.50,.61,.86), smoothstep(.03,.42,lum)) : mix(vec3(.50,.61,.86), PAPER, smoothstep(.42,.84,lum));      // people of a blue neighbourhood are drawn in blue too
  float P = has > .5 ? max(max(B.b, port), focus) : 1.;
  float pk = live+bit > .5 ? smoothstep(.35,.65,P) : dots(g,.9,7.*dotK,P);
  vec3 col = mix(mono, full, pk);
  // light: clean flat tones. A dot means one thing only, colour arriving, so shadows have none.
  float dark = 1.-smoothstep(.08,.22,A.a), ao = occl > .5 ? smoothstep(.10,.55,texture(tO,p+sh).r)*(1.-live) : 0.;
  float flat_ = has*(1.-glow)*(1.-bit*.6)*(1.-hill*.45)*shadeK, dt = dark;
  if (port > .5) { float s8 = dots(g,.4,8.*dotK,has*dark*.52*shadeK); col = mix(col, col*vec3(.42,.52,.80), s8); }
  else {
    col = mix(col, col*SHADE, clamp(dark*flat_*mix(.78,.72,live),0.,.9));
    col = mix(col, col*vec3(.80,.85,.96), clamp(max(ao*.46,C.b)*flat_*(1.-dark*.5),0.,1.));
    col = mix(col, col*vec3(.90,.93,1.), rain*.55*has);
  }
  // the lit edge of round things: a soft paper highlight
  vec2 nn = B.xy*2.-1.; float rim = live*(1.-dark)*smoothstep(.55,.9,dot(nn,normalize(vec2(-.62,.78))))*smoothstep(.45,.8,length(nn));
  col = mix(col, min(col*1.10+.08,vec3(1.)), rim*.8);
  col = mix(col, PAPER, C.g*(1.-dark*.5)*mix(.55,1.,P));
  // night edition: the same city on blue paper, wiped in from the right
  float nx = mix(1.25,-.25,night), nk = dots(g,.9,11.,smoothstep(nx-.14,nx+.14,u.x));
  if (nk > 0.){
    vec3 nb = mix(vec3(.10,.16,.38),vec3(.067,.11,.27),u.y), who = mix(mono,full,pk);
    vec3 nc = mix(vec3(.085,.13,.33),vec3(.27,.36,.68),smoothstep(.2,1.,dot(full,vec3(.3,.59,.11))));
    nc = mix(nc,vec3(.47,.29,.42),clamp((full.r-full.b)*1.3,0.,1.)*.6*P); nc = mix(nc,nc*.62,dt*.85);
    nc = mix(nc, mix(vec3(.93,.70,.36),vec3(.99,.86,.58),lum), C.a*(1.-dark*.3)*.58);
    if (glow > .5) nc = full.b > full.r && lum < .5 ? vec3(.99,.80,.36) : full.b > full.r ? vec3(.50,.66,.92) : vec3(.99,.80,.36);
    if (live+bit > .5) { nc = mix(who*vec3(.72,.74,.86), who*vec3(.5,.54,.72), dt); nc = mix(nc, who*vec3(1.,.93,.78), C.a*.8); }
    if (hill > .5) nc = vec3(.10,.155,.37)+nc*.25;
    col = mix(col, has > .5 ? nc : nb, nk);
  }
  // lines: a crease (normal) or a step in depth. Opposite pairs cancel slopes, so flat ground never draws.
  float w = max(line*(port>.5?1.7:1.15)*mix(1.,.62,hill)*mix(1.,.9,live)*S,.62), en = 0., ed = 0., es = 0., ef = 0.; vec2 n0 = nn;
  float t0 = max(.10,wpp*5.), tl = live > .5 ? clamp(wpp*3.4,.028,.085) : t0, ws = w*(port>.5?2.:1.9);
  for (int i=0;i<4;i++){
    float a = float(i)*.7854+.2; vec2 d = vec2(cos(a),sin(a)), q = d*w*px, r = d*ws*px;
    vec2 n1 = texture(tB,p+q).xy*2.-1., n2 = texture(tB,p-q).xy*2.-1.;
    en += smoothstep(.28,.55,distance(n0,n1))+smoothstep(.28,.55,distance(n0,n2));
    ed += smoothstep(tl,tl*2.6,(texture(tD,p+q).r+texture(tD,p-q).r-2.*z)*range);
    es += smoothstep(t0*4.,t0*9.,(texture(tD,p+r).r+texture(tD,p-r).r-2.*z)*range);
    if (hasFocus > .5){ vec2 f = d*(2.6+.5*sin(time*4.))*S*px; float f1 = flagOf(texture(tB,p+f).a), f2 = flagOf(texture(tB,p-f).a); if (live < .5) ef += float((f1==3.)!=(focus>.5) && f1!=1.)+float((f2==3.)!=(focus>.5) && f2!=1.); }
  }
  float e = max(max(smoothstep(.04,.42,en/8.)*mix(1.,.6,hill)*mix(1.,port>.5?1.:.55*smoothstep(.013,.007,wpp),live), smoothstep(.06,.6,ed/4.)), smoothstep(.12,.7,es/4.)*(1.-hill*.5));
  vec3 lc = mix(INK, vec3(.45,.55,.77), hill); lc = mix(lc, vec3(.22,.32,.60), (1.-P)*(1.-hill)*.75);
  vec3 ln = mix(vec3(.63,.71,.95), vec3(.27,.37,.70), hill); lc = mix(lc, ln, nk);
  col = mix(col, lc, C.r*mix(.42,.30,nk));
  col = mix(col, lc, e*has*(1.-glow*.6)*mix(1.,.85,nk)*(1.-bit*.85));
  if (hover > .5) col = mix(col, vec3(.97,.77,.32), .16);
  if (hasFocus > .5) col = mix(col, vec3(.80,.19,.12), smoothstep(.05,.45,ef/8.));
  if (rain > .01) {                                                   // rain is drawn on the sheet, not in the city
    vec2 q = gl_FragCoord.xy/S; q.x += q.y*.16; float ry = 0.;
    for (int k=0;k<2;k++) { float sz = k==0?26.:41., v = k==0?950.:1300., cx = floor(q.x/sz), r0 = hh(vec2(cx,float(k)+3.)), y = q.y+time*v+r0*900., cy = floor(y/210.), r1 = hh(vec2(cx,cy+float(k)*31.)); float x = fract(q.x/sz)-.2-.6*r1, l = fract(y/210.)-.5; ry = max(ry, (1.-smoothstep(.45,1.2,abs(x)*sz))*step(abs(l),.10+.12*r1)*step(1.-rain*.75,hh(vec2(cy,cx+9.)))); }
    col = mix(col, mix(vec3(.33,.43,.70),vec3(.62,.70,.95),nk), ry*.55);
  }
  o = vec4(mix(col,PAPER,flash),1.);
}`;
/** Smooths the stairs that pixels leave on slanted edges, and nothing else. */
const SMOOTH = /* glsl */`
precision highp float;
in vec2 u; out vec4 o; uniform sampler2D tI; uniform vec2 px;
float L(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
void main(){
  vec3 m = texture(tI,u).rgb; float a = L(texture(tI,u+vec2(-1,-1)*px).rgb), b = L(texture(tI,u+vec2(1,-1)*px).rgb), c = L(texture(tI,u+vec2(-1,1)*px).rgb), d = L(texture(tI,u+vec2(1,1)*px).rgb), e = L(m);
  float lo = min(e,min(min(a,b),min(c,d))), hi = max(e,max(max(a,b),max(c,d))); if (hi-lo < max(.05,hi*.11)) { o = vec4(m,1.); return; }
  vec2 v = vec2(-((a+b)-(c+d)), (a+c)-(b+d)); float r = max((a+b+c+d)*.03125,.0078); v = clamp(v/(min(abs(v.x),abs(v.y))+r),-6.,6.)*px;
  vec3 A = .5*(texture(tI,u-v*.1667).rgb+texture(tI,u+v*.1667).rgb), B = A*.5+.25*(texture(tI,u-v*.5).rgb+texture(tI,u+v*.5).rgb); float l = L(B); o = vec4(l<lo||l>hi?A:B,1.);
}`;

/** Draws a scene in ink: one pass over the city, one over the corners, one over the sheet. */
export class InkPipeline {
  readonly settings: InkSettings = { ...INK_DEFAULT };
  night = 0; hasFocus = false; time = 0; rain = 0; flash = 0;
  /** Corner shading and pen texture can be turned off on slow computers. */
  occlusion = true; detail = 1;
  private g: THREE.WebGLRenderTarget; private ao: THREE.WebGLRenderTarget;
  private mat: THREE.ShaderMaterial; private occ: THREE.ShaderMaterial; private fin: THREE.ShaderMaterial; private sheet: THREE.WebGLRenderTarget; private quadF = new THREE.Scene();
  private quad = new THREE.Scene(); private quadO = new THREE.Scene();
  private qcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private pan = new THREE.Vector2(); private odd = new THREE.Vector2(); private prev: THREE.Vector3 | null = null;
  private w = 1; private h = 1; private s = 1;
  private r = new THREE.Vector3(); private up = new THREE.Vector3(); private f = new THREE.Vector3(); private keep = new THREE.Vector3();

  constructor(private renderer: THREE.WebGLRenderer) {
    this.g = new THREE.WebGLRenderTarget(4, 4, { count: 3, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(4, 4, THREE.FloatType) });
    this.ao = new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedByteType, format: THREE.RedFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    this.sheet = new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    const v = (value: unknown) => ({ value }), base = { glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: VERT };
    this.mat = new THREE.ShaderMaterial({
      ...base, fragmentShader: FRAG,
      uniforms: { tA: v(this.g.textures[0]), tB: v(this.g.textures[1]), tC: v(this.g.textures[2]), tD: v(this.g.depthTexture), tO: v(this.ao.texture), px: v(new THREE.Vector2()), pan: v(this.pan), sh: v(this.odd), S: v(1), range: v(1), wpp: v(1), line: v(1), dotK: v(1), shadeK: v(1), port: v(0), night: v(0), hasFocus: v(0), time: v(0), rain: v(0), occl: v(1), flash: v(0) },
    });
    this.occ = new THREE.ShaderMaterial({ ...base, fragmentShader: OCCL, uniforms: { tB: v(this.g.textures[1]), tD: v(this.g.depthTexture), stp: v(new THREE.Vector2()), sh: v(this.odd), range: v(1), rad: v(1) } });
    this.fin = new THREE.ShaderMaterial({ ...base, fragmentShader: SMOOTH, uniforms: { tI: v(this.sheet.texture), px: v(new THREE.Vector2()) } });
    const plane = new THREE.PlaneGeometry(2, 2); this.quadF.add(new THREE.Mesh(plane, this.fin)); this.quad.add(new THREE.Mesh(plane, this.mat)); this.quadO.add(new THREE.Mesh(plane, this.occ));
  }
  /** Size in CSS pixels and device pixel ratio. */
  setSize(w: number, h: number, ratio: number) {
    this.s = ratio; this.w = Math.max(1, Math.round(w * ratio)); this.h = Math.max(1, Math.round(h * ratio));
    this.g.setSize(this.w, this.h); this.sheet.setSize(this.w, this.h); this.ao.setSize(Math.ceil(this.w / 2), Math.ceil(this.h / 2));
  }
  render(scene: THREE.Scene, cam: THREE.OrthographicCamera, out: THREE.WebGLRenderTarget | null = null, portrait = false) {
    const U = this.mat.uniforms, wpd = (cam.top - cam.bottom) / cam.zoom / this.h;       // world units per device pixel
    // The camera only ever rests on whole pixels: when the city slides, its lines do not crawl.
    cam.updateMatrixWorld(); cam.matrixWorld.extractBasis(this.r, this.up, this.f); this.keep.copy(cam.position);
    const a = cam.position.dot(this.r), b = cam.position.dot(this.up);
    cam.position.addScaledVector(this.r, Math.round(a / wpd) * wpd - a).addScaledVector(this.up, Math.round(b / wpd) * wpd - b); cam.updateMatrixWorld();
    if (this.prev) { const d = this.f.copy(cam.position).sub(this.prev); this.pan.x += Math.round(d.dot(this.r) / wpd) / this.s; this.pan.y += Math.round(d.dot(this.up) / wpd) / this.s; this.prev.copy(cam.position); }
    else this.prev = cam.position.clone();
    const even = (v: number) => ((Math.round(v * this.s) % 2) + 2) % 2; this.odd.set(even(this.pan.x) / this.w, even(this.pan.y) / this.h);     // the half-size pass slides with the city too
    const range = cam.far - cam.near, occl = this.occlusion;
    U.px.value.set(1 / this.w, 1 / this.h); U.S.value = this.s; U.range.value = range; U.wpp.value = wpd * this.s;
    U.line.value = this.settings.line; U.dotK.value = this.settings.dot; U.shadeK.value = this.settings.shade;
    U.port.value = portrait ? 1 : 0; U.night.value = this.night; U.hasFocus.value = this.hasFocus ? 1 : 0; U.time.value = this.time; U.rain.value = portrait ? 0 : this.rain; U.occl.value = occl ? 1 : 0; U.flash.value = this.flash;
    PEN.uPen.value = Math.max(.42, this.settings.line * .62 * this.s); PEN.uDetail.value = this.detail; PEN.uTime.value = this.time; PEN.uRain.value = this.rain; PEN.uRight.value.copy(this.r); PEN.uUp.value.copy(this.up);
    const R = this.renderer;
    R.setRenderTarget(this.g); R.setClearColor(0x000000, 0); R.clear(); R.render(scene, cam);
    if (occl) {
      const rad = portrait ? .9 : .14, k = rad / wpd; this.occ.uniforms.stp.value.set(k, k); this.occ.uniforms.range.value = range; this.occ.uniforms.rad.value = rad;
      R.setRenderTarget(this.ao); R.render(this.quadO, this.qcam);
    }
    this.fin.uniforms.px.value.set(1 / this.w, 1 / this.h);
    R.setRenderTarget(this.sheet); R.render(this.quad, this.qcam); R.setRenderTarget(out); R.render(this.quadF, this.qcam);
    cam.position.copy(this.keep); cam.updateMatrixWorld();
  }
  /** A still of the scene as a canvas: portraits and the photo on the front page. */
  still(scene: THREE.Scene, cam: THREE.OrthographicCamera, w: number, h: number, portrait = false) {
    this.setSize(w, h, 1);
    const rt = new THREE.WebGLRenderTarget(w, h); this.render(scene, cam, rt, portrait);
    const buf = new Uint8Array(w * h * 4); this.renderer.readRenderTargetPixels(rt, 0, 0, w, h, buf); this.renderer.setRenderTarget(null); rt.dispose();
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!, im = x.createImageData(w, h);
    for (let y = 0; y < h; y++) im.data.set(buf.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    x.putImageData(im, 0, 0); return c;
  }
}
