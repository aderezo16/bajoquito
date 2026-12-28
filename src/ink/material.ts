import * as THREE from 'three';

/**
 * «Tinta viva»: every surface writes three textures in one pass, and the ink is drawn afterwards from them.
 *   A = flat colour (rgb) + how lit it is (a)
 *   B = view normal (rg) + how much of its neighbourhood is already printed (b) + what it is (a, see FLAG)
 *   C = pen strokes of its texture (r) + shine (g) + extra tone (b)
 */
export const FLAG = { solid: 0, live: 1, glow: 2, focus: 3, hover: 4, hill: 5, bit: 6 } as const;
export type Flag = (typeof FLAG)[keyof typeof FLAG];
/** What a surface is made of. Baked per vertex, see `bakeTextures`. */
export const TEX = { none: 0, tile: 1, slab: 2, plaza: 3, grass: 4, asphalt: 5, wall: 6, leaves: 7, water: 8, stone: 9, metal: 10, scrub: 11, gravel: 12, dirt: 13, pane: 14 } as const;

/** Printed colour per station neighbourhood: x, z and radius (negative = only blue ink). Shared by every material. */
export const PRINT = {
  uPr: { value: Array.from({ length: 15 }, () => new THREE.Vector3(0, 0, -3)) },
  uGrid: { value: new THREE.Vector2(6, 5.8) },
  uHill: { value: 0 },
};
/** What the pen needs to know each frame. The pipeline fills it in. */
export const PEN = {
  uPen: { value: 1 }, uDetail: { value: 1 }, uTime: { value: 0 }, uWind: { value: 1 }, uRain: { value: 0 },
  uRight: { value: new THREE.Vector3(1, 0, 0) }, uUp: { value: new THREE.Vector3(0, 1, 0) },
  uPlaza: { value: new THREE.Vector2() },
  /** Openings cut in the ground (escalator pits): x0, z0, x1, z1. */
  uHole: { value: new THREE.Vector4(1, 1, -1, -1) },
};

const COMMON_V = /* glsl */`
varying vec3 vInkW; varying vec3 vInkV; flat varying float vTex;
attribute float aTex; uniform float uTime, uWind;
`;
const PARS = /* glsl */`
layout(location = 1) out highp vec4 gInk;
layout(location = 2) out highp vec4 gTex;
varying vec3 vInkW; varying vec3 vInkV; flat varying float vTex;
uniform float uFlag, uHill, uPen, uDetail, uTime, uRain; uniform vec3 uPr[15], uRight, uUp; uniform vec2 uGrid, uPlaza; uniform vec4 uHole;
vec3 inkS(vec3 c){ return mix(1.055*pow(max(c,0.),vec3(1./2.4))-.055, c*12.92, step(c,vec3(.0031308))); }
float inkP(vec3 w){
  if ((uFlag > .5 && uFlag < 1.5) || uFlag > 5.5) return 1.;
  if (uFlag > 4.5) return uHill;
  int i = int(floor((w.x-uGrid.x)/uGrid.y+.5)); float p = 0.;
  for (int j=-1;j<=1;j++){ vec3 c = uPr[clamp(i+j,0,14)]; p = max(p, smoothstep(c.z+1., c.z-1., length((w.xz-c.xy)*vec2(1.,.62)))); }
  return p;
}
float h1(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x), mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x), f.y); }
/** A pen line where d (in cells) is 0; a = cells per pixel. Lines thinner than the pixel grid can hold fade away instead of flickering. */
float pen(float d, float a, float k){ return (1.-smoothstep(uPen*k-.55, uPen*k+.55, abs(d)/a))*(1.-smoothstep(.10,.24,a)); }
float joint(float c, float k){ return pen(fract(c-.5)-.5, max(fwidth(c),1e-5), k); }
/** Lamps and station mouths light what they have around: only seen in the night edition. */
float lampLight(vec3 w){ float x = mod(w.x-uGrid.x+uGrid.y*.5, uGrid.y)-uGrid.y*.5; vec3 a = vec3(x+2.18,w.y*.6,w.z-2.95), b = vec3(x-2.18,w.y*.6,w.z+1.55), c = vec3(x,(w.y-.4)*.7,w.z-2.2); return clamp(1.15*exp(-dot(a,a)*1.5)+1.15*exp(-dot(b,b)*1.5)+1.05*exp(-dot(c,c)*1.1),0.,1.); }
vec3 texInk(int t, vec3 w, vec3 n, float lit){
  vec2 s = vec2(dot(w,uRight), dot(w,uUp)); float sh = 1.-smoothstep(.05,.4,lit), ink = 0., shine = 0., tone = 0.;
  if (t==1) {                                                        // clay tiles: rows of scallops, denser in the shade
    vec3 e = normalize(vec3(n.z,0.,-n.x)+1e-5), b = cross(n,e); float v = dot(w,b)/.135, u0 = dot(w,e)/.105, av = fwidth(v), row = floor(v), u = u0+.5*mod(row,2.), x = fract(u)-.5, y = fract(v);
    float m = smoothstep(.40,.56, vn(vec2(dot(w,e),dot(w,b))*2.1+3.)+sh*.3);
    ink = pen(y-.12-.42*(1.-4.*x*x), av*1.15, .8)*m; ink = max(ink, joint(v, .7)*(1.-m)*.35);
  } else if (t==2) {                                                 // pavement slabs
    vec2 q = w.xz/vec2(.46,.44); q.x += .5*mod(floor(q.y),2.); float m = smoothstep(.45,.62, vn(w.xz*1.5)+sh*.25);
    ink = max(joint(q.y,.6), pen(fract(q.x-.5)-.5, fwidth(w.x/.46)+fwidth(w.z/.46)*.02, .6))*m;
  } else if (t==3) {                                                 // plaza: stone rings around the fountain
    vec2 d = w.xz-uPlaza; float r = length(d), k = r/.27, ring = floor(k), n0 = max(6.,floor(ring*6.)), a = (atan(d.y,d.x)/6.28318+.5)*n0+ring*.37, aw = max(fwidth(w.x),fwidth(w.z))*1.1/.27;
    float m = smoothstep(.34,.52, vn(w.xz*1.3+9.)+sh*.2);
    ink = max(pen(fract(k-.5)-.5, aw, .65), pen((fract(a-.5)-.5)*6.28318*max(k,.3)/n0, aw, .6))*m;
    tone = step(.86,h1(vec2(ring,floor(a+.0))))*.10;
  } else if (t==4) {                                                 // grass: little tufts drawn upwards on the sheet
    vec2 q = s/vec2(.19,.135), c = floor(q), f = fract(q); float r = h1(c), a = fwidth(q.x); f -= vec2(.28+.44*h1(c+7.), .12+.3*h1(c+3.));
    float up = clamp(f.y/.5,0.,1.), on = step(.62,r+vn(s*1.4)*.35)*step(0.,f.y)*step(f.y,.5), sw = sin(uTime*1.6+w.x*2.+w.z)*.05*up;
    ink = max(pen(f.x-sw, a, .75), max(pen(f.x-sw-.22*up, a, .7), pen(f.x-sw+.2*up, a, .7)))*on;
  } else if (t==5) {                                                 // asphalt: grit and the odd crack
    vec2 q = w.xz/.085, c = floor(q); float r = h1(c), a = fwidth(q.x)+fwidth(q.y);
    ink = step(.93,r)*(1.-smoothstep(.12,.12+a, length(fract(q)-.5)))*.75*(1.-smoothstep(.3,.8,a));
    float z = w.z+.16*vn(vec2(w.x*3.,3.))+.06*vn(vec2(w.x*11.,1.)); ink = max(ink, pen(fract(z*.43+.2)-.5, fwidth(z*.43), .55)*smoothstep(.63,.7,vn(vec2(w.x*.5,floor(z*.43+.2)*5.))));
  } else if (t==6) {                                                 // plaster that has lost some of its skin: bricks show in patches
    float u = dot(w.xz,normalize(vec2(-n.z,n.x)+1e-5)); vec2 q = vec2(u/.115, w.y/.05); float row = floor(q.y); float au = fwidth(q.x); q.x += .5*mod(row,2.);
    float m = smoothstep(.69,.75, vn(vec2(u*2.2+floor(w.x)*3.1, w.y*3.4+floor(w.z)*5.))+sh*.04);
    ink = max(joint(q.y,.55), pen(fract(q.x-.5)-.5, au, .55))*m*.85;
    ink = max(ink, pen(s.y-s.x*.9-floor((s.y-s.x*.9)/.07+.5)*.07, fwidth(s.y)+fwidth(s.x)*.9, .5)*smoothstep(.72,.82,vn(s*vec2(3.,2.)+50.))*sh*.0);
  } else if (t==7) {                                                 // foliage: small curls, thicker on the dark side
    vec2 q = s/vec2(.115,.095); float row = floor(q.y); q.x += .5*mod(row,2.)+.3*h1(vec2(row,2.)); vec2 c = floor(q), f = fract(q)-vec2(.5,.35); float r = h1(c), a = max(fwidth(s.x),fwidth(s.y))/.1;
    ink = pen(length(f*vec2(1.,1.15))-.33, a, .8)*step(f.y,.08+.2*r)*step(.42-sh*.34,r*.75+vn(s*3.)*.25); tone = (1.-n.y)*.10;
  } else if (t==8) {                                                 // water: rings that open from the jet
    float r = length(w.xz-uPlaza), k = r*7.-uTime*1.5+vn(w.xz*5.)*.8; ink = joint(k,.7)*smoothstep(.4,.6,vn(w.xz*7.+uTime*.3))*.8; shine = pen(fract(k*.5)-.5, fwidth(k*.5), 1.5)*step(.5,vn(w.xz*6.-uTime*.4));
  } else if (t==9) {                                                 // dressed stone
    float u = dot(w.xz,normalize(vec2(-n.z,n.x)+1e-5)); vec2 q = vec2(u/.27, w.y/.13); float row = floor(q.y), au = fwidth(q.x); q.x += .5*mod(row,2.); float m = smoothstep(.50,.62, vn(vec2(u*1.6,w.y*2.2))+sh*.12);
    ink = max(joint(q.y,.55), pen(fract(q.x-.5)-.5, au, .55))*m*.9;
  } else if (t==10) {                                                // ribbed metal
    ink = joint(w.x/.09,.6)*.8; shine = smoothstep(.80,.86,fract((s.x+s.y*.6)*.9))*.55;
  } else if (t==11) {                                                // the hillside: bushes and terraces
    vec2 q = s/vec2(.34,.2), c = floor(q); float r = h1(c); vec2 f = fract(q)-vec2(.3+.4*r,.35); float a = fwidth(q.x);
    ink = pen(length(f*vec2(1.,.75))-.2, a, .8)*step(0.,f.y)*step(.66,r+vn(s*.5)*.3);
    ink = max(ink, joint(w.y/.42+vn(w.xz*.9)*.7,.5)*smoothstep(.55,.7,vn(w.xz*.7+20.))*.6);
  } else if (t==12) {                                                // flat roofs: gravel
    vec2 q = w.xz/.075, c = floor(q); float a = fwidth(q.x)+fwidth(q.y); ink = step(.88,h1(c))*(1.-smoothstep(.13,.13+a, length(fract(q)-.5)))*.7*(1.-smoothstep(.3,.8,a));
  } else if (t==13) {                                                // bare lots
    vec2 q = s/vec2(.3,.2), c = floor(q), f = fract(q)-vec2(.2+.5*h1(c+4.),.4); float a = fwidth(q.x); ink = pen(f.y+.3*f.x*f.x, a, .6)*step(abs(f.x),.12+.12*h1(c+1.))*step(.8,h1(c)+vn(s*.8)*.12);
  } else if (t==14) {                                                // glass: the same sky crosses every window
    float q = s.x+s.y*.62, b = fract(q*.62+.3*vn(vec2(q*.3,4.))); shine = max(smoothstep(.0,.012,b)*(1.-smoothstep(.13,.142,b)), smoothstep(.19,.202,b)*(1.-smoothstep(.235,.247,b)))*.9;
    float g = fract(q*.045-uTime*.035); shine = max(shine, smoothstep(.0,.004,g)*(1.-smoothstep(.022,.03,g)));
  }
  // rain on the ground: rings that open and vanish
  if (uRain > .01 && n.y > .9 && (t==2||t==3||t==5||t==12||t==13)) {
    vec2 q = w.xz/.34, c = floor(q); float p = fract(uTime*1.5+h1(c)*9.), r = length((fract(q)-.5-(vec2(h1(c+2.),h1(c+5.))-.5)*.5)*vec2(1.,1.)), a = fwidth(q.x)+fwidth(q.y);
    ink = max(ink, pen(r-p*.3, a*.7, .7)*(1.-p)*step(h1(c+floor(uTime*1.5+h1(c)*9.)),uRain*.75)*1.2); shine = max(shine, smoothstep(.62,.7,vn(w.xz*vec2(.9,2.2)+7.))*uRain*.55);
  }
  return vec3(clamp(ink*uDetail,0.,1.), clamp(shine,0.,1.), clamp(tone,0.,1.));
}
`;
const CUT = ['tonemapping_fragment', 'colorspace_fragment', 'fog_fragment', 'premultiplied_alpha_fragment', 'dithering_fragment'];

/** Extra vertex work for things that bend, flap or tumble. `begin` moves `transformed`; `normal` turns `objectNormal`. */
export interface Hook { key: string; pars: string; normal?: string; begin: string; color?: string; fpars?: string; uniforms?: Record<string, { value: unknown }> }
const SWAY = 'if (aTex == 7.) { float k = max(0., transformed.y-.12); transformed.x += (sin(uTime*1.35+transformed.x*1.9+transformed.z*1.3)*.022+sin(uTime*3.7+transformed.z*5.+transformed.y*6.)*.006)*k*uWind; transformed.z += cos(uTime*1.1+transformed.x*1.7)*.012*k*uWind; }';

/** Makes a Lambert or Basic material write ink data instead of a finished colour. */
export function inkify<T extends THREE.MeshLambertMaterial | THREE.MeshBasicMaterial>(m: T, flag: Flag, hook?: Hook): T {
  const lit = (m as THREE.MeshLambertMaterial).isMeshLambertMaterial === true;
  const uFlag = { value: flag as number };
  m.userData.ink = uFlag;
  m.toneMapped = false;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, PRINT, PEN, { uFlag }, hook?.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + COMMON_V + (hook?.pars ?? ''))
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + (hook?.normal ?? ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (hook?.begin ?? SWAY))
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 q = vec4(transformed,1.);
          #ifdef USE_INSTANCING
          q = instanceMatrix*q;
          #endif
          vInkW = (modelMatrix*q).xyz; vInkV = mvPosition.xyz; vTex = aTex; }`);
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS + (hook?.fpars ?? ''))
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (vInkW.y < .045 && vInkW.y > -.09 && (uFlag < .5 || uFlag > 2.5) && uFlag < 4.5 && vInkW.x > uHole.x && vInkW.x < uHole.z && vInkW.z > uHole.y && vInkW.z < uHole.w) discard;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + (hook?.color ?? '') + ' vec3 inkA = diffuseColor.rgb;' + (lit ? ' diffuseColor.rgb = vec3(1.);' : ''))
      .replace('#include <opaque_fragment>', `
        vec3 inkN = ${lit ? 'normalize(normal)' : 'normalize(cross(dFdx(vInkV), dFdy(vInkV)))'};
        float inkL = ${lit ? 'clamp(outgoingLight.g, 0., 1.)' : '1.'};
        gl_FragColor = vec4(inkS(inkA), inkL);
        gInk = vec4(inkN.xy*.5+.5, inkP(vInkW), (uFlag+.5)/8.);
        gTex = vec4(texInk(int(vTex+.5), vInkW, normalize((vec4(inkN,0.)*viewMatrix).xyz), inkL), abs(vInkW.z) < 5. && uFlag != 5. ? lampLight(vInkW) : 0.);`);
    for (const c of CUT) f = f.replace(`#include <${c}>`, '');
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'ink' + (lit ? 'L' : 'B') + (hook?.key ?? '');
  return m;
}
/** The shadow of something that bends has to bend too. */
export function inkDepth(hook: Hook) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, PEN, hook.uniforms); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + COMMON_V.replace(/varying[^;]*;/g, '').replace('flat', '') + hook.pars).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + hook.begin); };
  m.customProgramCacheKey = () => 'inkD' + hook.key; return m;
}

/** Light falls through the openings in the ground too. */
export const HOLE_DEPTH = (() => {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = s => { s.uniforms.uHole = PEN.uHole; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHW;').replace('#include <project_vertex>', '#include <project_vertex>\n vHW = (modelMatrix*vec4(transformed,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHW; uniform vec4 uHole;').replace('void main() {', 'void main() { if (vHW.y < .045 && vHW.x > uHole.x-.02 && vHW.x < uHole.z+.02 && vHW.z > uHole.y-.02 && vHW.z < uHole.w+.02) discard;'); };
  m.customProgramCacheKey = () => 'inkHole'; return m;
})();

const solids = new Map<string, THREE.MeshLambertMaterial>(), glows = new Map<string, THREE.MeshBasicMaterial>();
/** Swaps every material under `root` for its ink version. Safe to call again when new meshes appear (buses). */
export function inkifyTree(root: THREE.Object3D, base: Flag = FLAG.solid, own = false) {
  const mine = own ? inkify(new THREE.MeshLambertMaterial({ vertexColors: true }), base) : null;   // round things stay round: no line on every facet
  root.traverse(o => {
    const mesh = o as THREE.Mesh; if (!mesh.isMesh) return;
    const src = mesh.material as THREE.MeshStandardMaterial & THREE.MeshBasicMaterial;
    if (Array.isArray(src) || src.userData.ink || !src.visible) return;
    const clip = src.clippingPlanes ?? null, vc = src.vertexColors;
    if (src.isMeshBasicMaterial) {
      const key = [vc, src.color.getHexString(), src.map?.uuid, !!clip].join();
      let g = glows.get(key);
      if (!g) { g = inkify(new THREE.MeshBasicMaterial({ vertexColors: vc, color: vc ? 0xffffff : src.color, map: src.map, clippingPlanes: clip }), FLAG.glow); glows.set(key, g); }
      mesh.material = g;
    } else if (mine && vc) mesh.material = mine;
    else {
      const key = [vc, src.color.getHexString(), !!clip, base].join();
      let g = solids.get(key);
      if (!g) { g = inkify(new THREE.MeshLambertMaterial({ vertexColors: vc, color: vc ? 0xffffff : src.color, clippingPlanes: clip }), base); solids.set(key, g); }
      mesh.material = g;
    }
  });
  return mine;
}
