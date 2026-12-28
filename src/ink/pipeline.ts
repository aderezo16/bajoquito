import * as THREE from 'three';

/** What Andrés can adjust while looking at it. */
export interface InkSettings { line: number; dot: number; shade: number }
export const INK_DEFAULT: InkSettings = { line: 1, dot: 1, shade: 1 };

const FRAG = /* glsl */`
precision highp float;
in vec2 u; out vec4 o;
uniform sampler2D tA, tB, tD;
uniform vec2 px, pan; uniform float S, range, wpp, line, dotK, shadeK, port, night, hasFocus, time;
const vec3 INK = vec3(.075,.105,.24), TINT = vec3(.80,.85,.93), PAPER = vec3(.984,.969,.925);
float hh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
/** Round dots on a tilted grid; s = share of ink. */
float dots(vec2 g, float an, float sz, float s){
  if (s < .02) return 0.; if (s > .985) return 1.;
  mat2 m = mat2(cos(an),-sin(an),sin(an),cos(an)); vec2 c = fract(m*g/sz)-.5; float r = sqrt(s)*.72, w = .75/(sz*S)+.03;
  return 1.-smoothstep(r-w, r+w, length(c));
}
float flagOf(float a){ return floor(a*8.); }
void main(){
  vec2 g = gl_FragCoord.xy/S + pan;                                  // grid glued to the city: it moves with it
  vec2 wob = vec2(sin(g.y*.05)+sin(g.x*.031), cos(g.x*.045)+sin(g.y*.027))*.35*px*S*(1.-port*.4);
  vec2 p = u + wob;
  vec4 A = texture(tA,p), B = texture(tB,p); float z = texture(tD,p).r, has = step(z,.99999);
  float fl = has > .5 ? flagOf(B.a) : -1.;
  float live = float(fl==1.), glow = float(fl==2.), focus = float(fl==3.), hover = float(fl==4.), hill = float(fl==5.);
  // colour is printed slightly off the line, like two passes of a press
  vec2 off = vec2(-1.5,1.2)*px*S; vec3 al = texture(tA,p+off).rgb; float ha2 = step(texture(tD,p+off).r,.99999);
  vec3 bg = mix(vec3(.973,.953,.902), vec3(.937,.902,.824), u.y);
  if (port > .5){ float rr = distance(u,vec2(.5,.52)); bg = mix(TINT, PAPER, dots(g,.4,11.*port,1.15-rr*1.7)); }
  vec3 full = ha2 > .5 ? al : bg; float lum = dot(full,vec3(.3,.59,.11));
  vec3 mono = mix(vec3(.53,.62,.80), mix(TINT,PAPER,smoothstep(.62,.93,lum)), smoothstep(.28,.55,lum)); if (ha2 < .5) mono = bg;
  float P = has > .5 ? max(max(B.b, port), focus) : 1.;
  vec3 col = mix(mono, full, dots(g,.9,7.*dotK,P));
  // shade: dots of blue over whatever is below
  float shade = has*(1.-smoothstep(.05,.26,A.a))*.52*shadeK*(1.-hill*.5)*(1.-glow);
  float dt = dots(g,.4,(port>.5?8.:5.6)*dotK,shade);
  col = mix(col, col*mix(vec3(.52,.60,.84),vec3(.42,.52,.80),port), dt);
  // night edition: the same city on blue paper, wiped in from the right
  float nx = mix(1.25,-.25,night), nk = dots(g,.9,11.,smoothstep(nx-.14,nx+.14,u.x));
  if (nk > 0.){
    vec3 nb = mix(vec3(.10,.16,.38),vec3(.067,.11,.27),u.y);
    vec3 nc = mix(vec3(.085,.13,.33),vec3(.27,.36,.68),smoothstep(.2,1.,dot(full,vec3(.3,.59,.11))));
    nc = mix(nc,vec3(.47,.29,.42),clamp((full.r-full.b)*1.3,0.,1.)*.6*P); nc = mix(nc,nc*.58,dt);
    if (glow > .5) nc = al.b > al.r && lum < .5 ? vec3(.99,.80,.36) : al.b > al.r ? vec3(.50,.66,.92) : vec3(.99,.80,.36);
    if (live > .5) nc = A.rgb*vec3(.72,.74,.86);
    if (hill > .5) nc = vec3(.10,.155,.37)+nc*.25;
    col = mix(col, has > .5 ? nc : nb, nk);
  }
  // lines: a crease (normal) or a step in depth. Opposite pairs cancel slopes, so flat ground never draws.
  float w = line*(port>.5?1.7:1.15)*mix(1.,.62,hill)*mix(1.,.72,live)*S, en = 0., ed = 0., es = 0., ef = 0.; vec2 n0 = B.xy*2.-1.;
  float t0 = max(.10,wpp*5.), ws = w*(port>.5?2.:1.9);
  for (int i=0;i<4;i++){
    float a = float(i)*.7854+.2; vec2 d = vec2(cos(a),sin(a)), q = d*w*px, r = d*ws*px;
    vec2 n1 = texture(tB,p+q).xy*2.-1., n2 = texture(tB,p-q).xy*2.-1.;
    en += smoothstep(.28,.55,distance(n0,n1))+smoothstep(.28,.55,distance(n0,n2));
    ed += smoothstep(t0,t0*2.6,(texture(tD,p+q).r+texture(tD,p-q).r-2.*z)*range);
    es += smoothstep(t0*4.,t0*9.,(texture(tD,p+r).r+texture(tD,p-r).r-2.*z)*range);
    if (hasFocus > .5){ vec2 f = d*(2.6+.5*sin(time*4.))*S*px; float f1 = flagOf(texture(tB,p+f).a), f2 = flagOf(texture(tB,p-f).a); ef += float((f1==3.)!=(focus>.5))+float((f2==3.)!=(focus>.5)); }
  }
  float e = max(max(smoothstep(.04,.42,en/8.)*mix(1.,.6,hill)*mix(1.,port>.5?1.:.3,live), smoothstep(.06,.6,ed/4.)), smoothstep(.12,.7,es/4.)*(1.-hill*.5));
  vec3 lc = mix(INK, vec3(.45,.55,.77), hill); lc = mix(lc, vec3(.22,.32,.60), (1.-P)*(1.-hill)*.75);
  vec3 ln = mix(vec3(.63,.71,.95), vec3(.27,.37,.70), hill); lc = mix(lc, ln, nk);
  col = mix(col, lc, e*has*(1.-glow*.6)*mix(1.,.85,nk));
  if (hover > .5) col = mix(col, vec3(.97,.77,.32), .16);
  if (hasFocus > .5) col = mix(col, vec3(.80,.19,.12), smoothstep(.05,.45,ef/8.));
  col += (hh(floor(gl_FragCoord.xy/S*1.3))-.5)*.04;                  // paper grain stays on the sheet
  o = vec4(col,1.);
}`;

/** Draws a scene in ink: one pass over the city, one over the sheet. */
export class InkPipeline {
  readonly settings: InkSettings = { ...INK_DEFAULT };
  night = 0; hasFocus = false; time = 0;
  private g: THREE.WebGLRenderTarget;
  private mat: THREE.ShaderMaterial;
  private quad = new THREE.Scene();
  private qcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private pan = new THREE.Vector2(); private prev: THREE.Vector3 | null = null;
  private w = 1; private h = 1; private s = 1;
  private r = new THREE.Vector3(); private up = new THREE.Vector3(); private f = new THREE.Vector3(); private keep = new THREE.Vector3();

  constructor(private renderer: THREE.WebGLRenderer) {
    this.g = new THREE.WebGLRenderTarget(4, 4, { count: 2, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(4, 4, THREE.FloatType) });
    const v = (value: unknown) => ({ value });
    this.mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'out vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: FRAG,
      uniforms: { tA: v(this.g.textures[0]), tB: v(this.g.textures[1]), tD: v(this.g.depthTexture), px: v(new THREE.Vector2()), pan: v(this.pan), S: v(1), range: v(1), wpp: v(1), line: v(1), dotK: v(1), shadeK: v(1), port: v(0), night: v(0), hasFocus: v(0), time: v(0) },
    });
    this.quad.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat));
  }
  /** Size in CSS pixels and device pixel ratio. */
  setSize(w: number, h: number, ratio: number) {
    this.s = ratio; this.w = Math.max(1, Math.round(w * ratio)); this.h = Math.max(1, Math.round(h * ratio));
    this.g.setSize(this.w, this.h);
  }
  render(scene: THREE.Scene, cam: THREE.OrthographicCamera, out: THREE.WebGLRenderTarget | null = null, portrait = false) {
    const U = this.mat.uniforms, wpd = (cam.top - cam.bottom) / cam.zoom / this.h;       // world units per device pixel
    // The camera only ever rests on whole pixels: when the city slides, its lines do not crawl.
    cam.updateMatrixWorld(); cam.matrixWorld.extractBasis(this.r, this.up, this.f); this.keep.copy(cam.position);
    const a = cam.position.dot(this.r), b = cam.position.dot(this.up);
    cam.position.addScaledVector(this.r, Math.round(a / wpd) * wpd - a).addScaledVector(this.up, Math.round(b / wpd) * wpd - b); cam.updateMatrixWorld();
    if (this.prev) { const d = this.f.copy(cam.position).sub(this.prev); this.pan.x += Math.round(d.dot(this.r) / wpd) / this.s; this.pan.y += Math.round(d.dot(this.up) / wpd) / this.s; this.prev.copy(cam.position); }
    else this.prev = cam.position.clone();
    U.px.value.set(1 / this.w, 1 / this.h); U.S.value = this.s; U.range.value = cam.far - cam.near; U.wpp.value = wpd * this.s;
    U.line.value = this.settings.line; U.dotK.value = this.settings.dot; U.shadeK.value = this.settings.shade;
    U.port.value = portrait ? 1 : 0; U.night.value = this.night; U.hasFocus.value = this.hasFocus ? 1 : 0; U.time.value = this.time;
    const R = this.renderer;
    R.setRenderTarget(this.g); R.setClearColor(0x000000, 0); R.clear(); R.render(scene, cam);
    R.setRenderTarget(out); R.render(this.quad, this.qcam);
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
