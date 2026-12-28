import * as THREE from 'three';

/**
 * «Tinta viva»: every surface writes two textures in one pass, and the ink is drawn afterwards from them.
 *   A = flat colour (rgb) + how lit it is (a)
 *   B = view normal (rg) + how much of its neighbourhood is already printed (b) + what it is (a, see FLAG)
 */
export const FLAG = { solid: 0, live: 1, glow: 2, focus: 3, hover: 4, hill: 5 } as const;
export type Flag = (typeof FLAG)[keyof typeof FLAG];

/** Printed colour per station neighbourhood: x, z and radius (negative = only blue ink). Shared by every material. */
export const PRINT = {
  uPr: { value: Array.from({ length: 15 }, () => new THREE.Vector3(0, 0, -3)) },
  uGrid: { value: new THREE.Vector2(6, 5.8) },
  uHill: { value: 0 },
};

const PARS = /* glsl */`
layout(location = 1) out highp vec4 gInk;
varying vec3 vInkW; varying vec3 vInkV;
uniform float uFlag, uHill; uniform vec3 uPr[15]; uniform vec2 uGrid;
vec3 inkS(vec3 c){ return mix(1.055*pow(max(c,0.),vec3(1./2.4))-.055, c*12.92, step(c,vec3(.0031308))); }
float inkP(vec3 w){
  if (uFlag > 4.5) return uHill;
  if (uFlag > .5 && uFlag < 1.5) return 1.;
  int i = int(floor((w.x-uGrid.x)/uGrid.y+.5)); float p = 0.;
  for (int j=-1;j<=1;j++){ vec3 c = uPr[clamp(i+j,0,14)]; p = max(p, smoothstep(c.z+1., c.z-1., length((w.xz-c.xy)*vec2(1.,.62)))); }
  return p;
}
`;
const CUT = ['tonemapping_fragment', 'colorspace_fragment', 'fog_fragment', 'premultiplied_alpha_fragment', 'dithering_fragment'];

/** Makes a Lambert or Basic material write ink data instead of a finished colour. */
export function inkify<T extends THREE.MeshLambertMaterial | THREE.MeshBasicMaterial>(m: T, flag: Flag): T {
  const lit = (m as THREE.MeshLambertMaterial).isMeshLambertMaterial === true;
  const uFlag = { value: flag as number };
  m.userData.ink = uFlag;
  m.toneMapped = false;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, PRINT, { uFlag });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vInkW; varying vec3 vInkV;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 q = vec4(transformed,1.);
          #ifdef USE_INSTANCING
          q = instanceMatrix*q;
          #endif
          vInkW = (modelMatrix*q).xyz; vInkV = mvPosition.xyz; }`);
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS)
      .replace('#include <color_fragment>', '#include <color_fragment>\n vec3 inkA = diffuseColor.rgb;' + (lit ? ' diffuseColor.rgb = vec3(1.);' : ''))
      .replace('#include <opaque_fragment>', `
        vec3 inkN = ${lit ? 'normalize(normal)' : 'normalize(cross(dFdx(vInkV), dFdy(vInkV)))'};
        gl_FragColor = vec4(inkS(inkA), ${lit ? 'clamp(outgoingLight.g, 0., 1.)' : '1.'});
        gInk = vec4(inkN.xy*.5+.5, inkP(vInkW), (uFlag+.5)/8.);`);
    for (const c of CUT) f = f.replace(`#include <${c}>`, '');
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'ink' + (lit ? 'L' : 'B');
  return m;
}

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
