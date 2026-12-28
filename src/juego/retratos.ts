import * as THREE from 'three';
import { FLAG, inkify } from '../ink/material';
import type { Quien } from './guion';

export interface Gesto { animo: 'bien' | 'mal' | 'serio'; ojos?: boolean; habla?: boolean }
type Pelo = 'corto' | 'largo' | 'mono' | 'melena' | 'rizos' | 'cola' | 'ralo';
interface Cara { piel: string; pelo: string; corte: Pelo; ropa: string; encima: string; lentes?: 'redondos' | 'rectos'; bigote?: boolean; gorro?: 'casco' | 'gorra' | 'sombrero'; extra?: 'baston' | 'corbata' | 'credencial' | 'chal' | 'chaleco' | 'cuello' | 'insignia' | 'silla' | 'aretes'; ancho?: number }

const CARA: Record<Quien, Cara> = {
  carmen: { piel: '#E8B48E', pelo: '#DDE3EE', corte: 'mono', ropa: '#3E5BA9', encima: '#F7C552', lentes: 'redondos', extra: 'baston' },
  tecnico: { piel: '#B97C56', pelo: '#2A2436', corte: 'corto', ropa: '#F7C552', encima: '#3E5BA9', gorro: 'casco', extra: 'credencial' },
  rosa: { piel: '#C88A68', pelo: '#3A2230', corte: 'cola', ropa: '#2B4BA0', encima: '#F4A93A', gorro: 'casco', extra: 'chaleco' },
  gaby: { piel: '#E0AC8A', pelo: '#6B3F26', corte: 'largo', ropa: '#FBF7EC', encima: '#2B4BA0', lentes: 'rectos', extra: 'cuello' },
  marcelo: { piel: '#C08560', pelo: '#2A2436', corte: 'corto', ropa: '#FBF7EC', encima: '#3A4A86', extra: 'corbata', ancho: 1.05 },
  ines: { piel: '#A86E4F', pelo: '#1F1A2E', corte: 'rizos', ropa: '#FBF7EC', encima: '#9DBF6E', extra: 'aretes' },
  ramiro: { piel: '#D7A07C', pelo: '#8E97AE', corte: 'ralo', ropa: '#CBD6EC', encima: '#7E6A55', bigote: true, lentes: 'rectos', extra: 'cuello', ancho: 1.12 },
  paula: { piel: '#EDBE9C', pelo: '#B5562F', corte: 'melena', ropa: '#FBF7EC', encima: '#3E5BA9', lentes: 'redondos', extra: 'credencial' },
  lorena: { piel: '#B5805E', pelo: '#2A2436', corte: 'largo', ropa: '#F7C552', encima: '#5F8F6A', extra: 'credencial' },
  luis: { piel: '#B07850', pelo: '#1F1A2E', corte: 'corto', ropa: '#2B4BA0', encima: '#2A3768', gorro: 'gorra', extra: 'insignia', ancho: 1.06 },
  fabian: { piel: '#C99273', pelo: '#4A3226', corte: 'corto', ropa: '#FBF7EC', encima: '#6C87C9', bigote: true, extra: 'cuello' },
  andrea: { piel: '#9C6748', pelo: '#1F1A2E', corte: 'mono', ropa: '#F0A58C', encima: '#EE7F5B', extra: 'silla' },
  mayra: { piel: '#D7A07C', pelo: '#3B2416', corte: 'melena', ropa: '#9DBF6E', encima: '#F0A58C', extra: 'aretes' },
  vecino: { piel: '#B97C56', pelo: '#2A2436', corte: 'corto', ropa: '#FBF7EC', encima: '#9DBF6E' },
  vecina: { piel: '#C88A68', pelo: '#2A2436', corte: 'largo', ropa: '#FBF7EC', encima: '#EE7F5B' },
};
const mat = inkify(new THREE.MeshLambertMaterial({ vertexColors: true }), FLAG.live);
type P3 = [number, number, number];

/** One face for each neighbour of the line. The same person always has the same face, in the street and in the news. */
const VECINO: Record<string, Cara> = {
  donsegundo: { piel: '#A86E4F', pelo: '#8E97AE', corte: 'corto', ropa: '#CBD6EC', encima: '#5F8F6A', gorro: 'sombrero', bigote: true, extra: 'cuello' },
  kevchi: { piel: '#B97C56', pelo: '#1F1A2E', corte: 'corto', ropa: '#FBF7EC', encima: '#EE7F5B' },
  patyyanez: { piel: '#D7A07C', pelo: '#6B3F26', corte: 'largo', ropa: '#FBF7EC', encima: '#9DBF6E', extra: 'aretes' },
  wcuichan: { piel: '#8F5C40', pelo: '#2A2436', corte: 'corto', ropa: '#CBD6EC', encima: '#F7C552', bigote: true, extra: 'cuello', ancho: 1.06 },
  jquishpe: { piel: '#C99273', pelo: '#8E97AE', corte: 'ralo', ropa: '#CBD6EC', encima: '#7E97CC', lentes: 'redondos', bigote: true },
  sofimena: { piel: '#E0AC8A', pelo: '#4A3226', corte: 'melena', ropa: '#FBF7EC', encima: '#F0A58C', lentes: 'redondos', extra: 'aretes' },
  mateorivas: { piel: '#D7A07C', pelo: '#4A3226', corte: 'rizos', ropa: '#FBF7EC', encima: '#3E5BA9' },
  danih: { piel: '#C88A68', pelo: '#2A2436', corte: 'cola', ropa: '#FBF7EC', encima: '#F7C552', extra: 'aretes' },
  valeproano: { piel: '#A86E4F', pelo: '#1F1A2E', corte: 'rizos', ropa: '#CBD6EC', encima: '#EE7F5B', extra: 'aretes' },
  diegopila: { piel: '#C08560', pelo: '#2A2436', corte: 'corto', ropa: '#FBF7EC', encima: '#9DBF6E', lentes: 'rectos', extra: 'cuello' },
  luchotasi: { piel: '#B97C56', pelo: '#3B2416', corte: 'corto', ropa: '#CBD6EC', encima: '#5F8F6A', bigote: true, ancho: 1.08 },
};
/** The people of the story seen up close. Same soft shapes as the city, one recipe per person. */
export function retrato(quien: Quien, g: Gesto, usuario = '') {
  const scene = new THREE.Scene(), c = VECINO[usuario] ?? CARA[quien], lados = [-1, 1], W = c.ancho ?? 1, INK = '#141B38';
  const add = (geo: THREE.BufferGeometry, color: string, p: P3, s: P3 = [1, 1, 1], r: P3 = [0, 0, 0]) => {
    const n = geo.getAttribute('position').count, a = new Float32Array(n * 3), C = new THREE.Color(color); for (let i = 0; i < n; i++) a.set([C.r, C.g, C.b], i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.scale.set(...s); m.rotation.set(...r); m.castShadow = m.receiveShadow = true; scene.add(m);
  };
  const ball = (k = 48) => new THREE.SphereGeometry(1, k, Math.round(k * .7)), box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z), tubo = (a: number, b: number, h: number, k = 32) => new THREE.CylinderGeometry(a, b, h, k), aro = (r: number, t: number, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 12, 40, arc);
  // body
  add(ball(), c.ropa, [0, -1.35, 0], [2.15 * W, 2.6, 1.5]); add(ball(), c.encima, [0, -.55, .05], [2.5 * W, 1.45, 1.75]);
  add(tubo(.62, .74, 1.2), c.piel, [0, 1.25, 0]); add(ball(), c.piel, [0, 3.1, 0], [1.52 * (1 + (W - 1) * .7), 1.72, 1.42]);
  for (const e of lados) add(ball(24), c.piel, [e * 1.52 * (1 + (W - 1) * .7), 3, -.05], [.26, .42, .24]);
  // hair
  const H = c.pelo, tapa = !c.gorro || c.gorro === 'sombrero';
  if (c.corte === 'mono') { add(ball(), H, [0, 3.72, -.42], [1.66, 1.5, 1.4]); add(ball(), H, [0, 5.45, -.6], [.74, .7, .74]); for (const e of lados) add(ball(), H, [e * .82, 4.35, .62], [.86, .5, .62], [0, 0, e * -.45]); }
  if (c.corte === 'corto') { add(ball(), H, [0, 3.55, -.42], [1.62, tapa && !c.gorro ? 1.62 : 1.2, 1.3]); if (tapa && !c.gorro) { add(ball(), H, [-.35, 4.5, .6], [1.2, .52, .72], [0, 0, .2]); add(ball(), H, [.85, 4.38, .62], [.7, .42, .55], [0, 0, -.5]); } }
  if (c.corte === 'largo') { add(ball(), H, [0, 3.0, -.72], [1.95, 2.35, 1.15]); add(ball(), H, [0, 3.95, -.3], [1.68, 1.35, 1.4]); for (const e of lados) { add(ball(), H, [e * 1.52, 1.85, .05], [.52, 1.75, .62], [0, 0, e * .06]); if (tapa) add(ball(), H, [e * .86, 4.3, .66], [.95, .48, .6], [0, 0, e * -.5]); } }
  if (c.corte === 'melena') { add(ball(), H, [0, 3.35, -.5], [1.85, 1.95, 1.3]); for (const e of lados) add(ball(), H, [e * 1.5, 2.75, .15], [.52, 1.15, .7], [0, 0, e * -.08]); add(ball(), H, [.25, 4.42, .66], [1.35, .52, .66], [0, 0, -.12]); add(ball(), H, [-.95, 4.2, .62], [.62, .5, .55], [0, 0, .7]); }
  if (c.corte === 'rizos') { for (const [x, y, z, r] of [[0, 4.9, -.2, .8], [-.9, 4.7, .1, .72], [.9, 4.7, .1, .72], [-1.55, 4, -.1, .7], [1.55, 4, -.1, .7], [-1.8, 3.1, -.35, .66], [1.8, 3.1, -.35, .66], [-1.65, 2.25, -.5, .6], [1.65, 2.25, -.5, .6], [-.45, 4.72, .75, .52], [.5, 4.72, .75, .52], [-1.2, 4.35, .7, .42], [1.2, 4.35, .7, .42], [0, 4, -1, 1.5]]) add(ball(28), H, [x, y, z], [r, r, r]); }
  if (c.corte === 'cola') { add(ball(), H, [0, 3.5, -.45], [1.62, tapa ? 1.7 : 1.3, 1.25]); if (tapa) for (const e of lados) add(ball(), H, [e * .78, 4.38, .6], [.95, .46, .62], [0, 0, e * -.42]); add(ball(), H, [1.75, 2.1, -.7], [.5, 1.35, .5], [0, 0, .25]); add(aro(.3, .09), '#F7C552', [1.5, 3.1, -.6], [1, 1, 1], [1.2, .3, 0]); for (const e of lados) add(ball(24), H, [e * 1.32, 3.35, .55], [.3, .55, .42]); }
  if (c.corte === 'ralo') { for (const e of lados) add(ball(), H, [e * 1.42, 3.35, -.3], [.42, .8, .9]); add(ball(), H, [0, 3.2, -.75], [1.5, 1.1, .85]); add(ball(24), H, [.15, 4.78, .3], [.75, .1, .4], [.3, 0, -.12]); }
  if (c.gorro === 'casco') { add(new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), quien === 'rosa' ? '#FBF7EC' : '#F7C552', [0, 3.85, -.05], [1.82, 1.5, 1.75]); add(tubo(2, 2.05, .14, 48), quien === 'rosa' ? '#FBF7EC' : '#F7C552', [0, 3.85, .12]); add(box(.34, 1.3, 2.4), quien === 'rosa' ? '#CBD6EC' : '#E98B3A', [0, 4.75, 0]); }
  if (c.gorro === 'gorra') { add(new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), '#2A3768', [0, 3.85, -.1], [1.72, 1.35, 1.65]); add(ball(), '#131B3D', [0, 3.92, 1.35], [1.25, .14, .85], [.12, 0, 0]); add(tubo(1.75, 1.75, .34, 48), '#131B3D', [0, 4, -.08], [1, 1, .96]); add(ball(24), '#F7C552', [0, 4.55, 1.36], [.3, .34, .14], [-.4, 0, 0]); }
  if (c.gorro === 'sombrero') { add(tubo(2.5, 2.6, .14, 48), '#F7E7BF', [0, 4.05, -.05], [1, 1, .95], [.06, 0, 0]); add(tubo(1.35, 1.62, 1.25, 48), '#F7E7BF', [0, 4.65, -.1], [1, 1, .95]); add(tubo(1.6, 1.65, .32, 48), '#131B3D', [0, 4.25, -.08], [1, 1, .96]); }
  // accessories
  if (c.lentes) for (const e of lados) { if (c.lentes === 'redondos') add(aro(.46, .055), '#1B2A5E', [e * .56, 3.22, 1.42], [1, 1, 1], [0, e * .22, 0]); else { for (const y of [-.28, .28]) add(box(.92, .09, .09), '#1B2A5E', [e * .56, 3.22 + y, 1.42], [1, 1, 1], [0, e * .22, 0]); for (const x of [-.44, .44]) add(box(.09, .62, .09), '#1B2A5E', [e * .56 + x * .97, 3.22, 1.42 - (x * e > 0 ? .1 : -.1)], [1, 1, 1], [0, e * .22, 0]); } }
  if (c.lentes) add(tubo(.05, .05, .26, 10), '#1B2A5E', [0, 3.3, 1.5], [1, 1, 1], [0, 0, Math.PI / 2]);
  if (c.bigote) for (const e of lados) add(ball(24), H === '#8E97AE' ? '#7A84A0' : H, [e * .3, 2.52, 1.36], [.42, .15, .16], [0, 0, e * -.2]);
  const X = c.extra;
  if (X === 'baston') { add(tubo(.1, .1, 3.4, 16), '#8A5A34', [2.35, -1.6, 1.2]); add(aro(.36, .1, Math.PI), '#8A5A34', [1.99, .1, 1.2]); add(ball(24), c.piel, [2.2, -.1, 1.35], [.42, .36, .4]); }
  if (X === 'corbata') { for (const e of lados) add(box(.62, .95, .14), '#FBF7EC', [e * .42, .62, 1.12], [1, 1, 1], [-.3, 0, e * .62]); add(box(.4, .34, .2), '#F7C552', [0, .42, 1.5], [1, 1, 1], [-.2, 0, 0]); add(box(.52, 1.9, .14), '#F7C552', [0, -.7, 1.76], [1, 1, 1], [-.05, 0, 0]); for (const y of [-.4, -1]) add(box(.54, .12, .16), '#2B4BA0', [0, y, 1.78], [1, 1, 1], [-.05, 0, .5]); }
  if (X === 'cuello') for (const e of lados) add(box(.82, 1.05, .16), '#FBF7EC', [e * .55, .5, 1.12], [1, 1, 1], [-.35, 0, e * .7]);
  if (X === 'credencial') { for (const e of lados) add(box(.12, 1.75, .07), '#131B3D', [e * .46, -.12, 1.78], [1, 1, 1], [-.12, 0, e * -.46]); add(box(.95, .72, .12), '#FBF7EC', [0, -1.02, 1.84]); add(box(.3, .34, .14), '#3E5BA9', [-.24, -1.02, 1.86]); }
  if (X === 'chaleco') { for (const e of lados) add(box(.3, 2.4, .12), '#FBF7EC', [e * 1.15, -.4, 1.6], [1, 1, 1], [-.08, e * .45, e * .06]); add(box(3.2, .28, .12), '#FBF7EC', [0, -1.25, 1.78]); }
  if (X === 'insignia') { add(ball(24), '#F7C552', [1.05, -.2, 1.62], [.34, .4, .12], [0, .4, 0]); for (const e of lados) add(box(.95, .16, .5), '#F7C552', [e * 1.62, .5, .62], [1, 1, 1], [.1, 0, e * -.52]); for (const e of lados) add(box(.62, .8, .16), '#3E5BA9', [e * .48, .55, 1.18], [1, 1, 1], [-.32, 0, e * .65]); }
  if (X === 'aretes') { for (const e of lados) { add(ball(20), '#F7C552', [e * 1.62, 2.4, .1], [.17, .17, .17]); add(ball(20), '#F7C552', [e * 1.62, 2.08, .1], [.12, .2, .12]); } add(aro(.95, .13), '#FBF7EC', [0, .72, .35], [1, .9, 1], [1.25, 0, 0]); }
  if (X === 'silla') { for (const e of lados) { add(tubo(.12, .12, 1.3, 16), '#131B3D', [e * 2.35, .1, -.9], [1, 1, 1], [.3, 0, e * -.1]); add(ball(20), '#131B3D', [e * 2.4, .75, -1.05], [.22, .2, .45]); } add(box(3.6, 1.6, .2), '#2B4BA0', [0, -.7, -1.5]); add(aro(.95, .13), '#FBF7EC', [0, .72, .35], [1, .9, 1], [1.25, 0, 0]); }
  // face
  const bien = g.animo === 'bien', mal = g.animo === 'mal';
  for (const e of lados) {
    add(ball(20), INK, [e * .55, 3.2, 1.34], [.13, g.ojos ? .025 : .17, .1]); add(ball(24), '#F0A58C', [e * .92, 2.62, 1], [.3, .2, .16]);
    if (!c.gorro || c.gorro === 'casco') add(box(.5, .09, .1), H === '#DDE3EE' ? '#8E9AB5' : H, [e * .57, bien ? 3.72 : 3.64, 1.33], [1, 1, 1], [-.25, e * .3, e * (mal ? -.32 : bien ? -.14 : 0)]);
  }
  add(ball(24), c.piel, [0, 2.86, 1.44], [.2, .24, .22]);
  const by = c.bigote ? 2.12 : 2.2;
  if (g.habla) add(ball(24), INK, [0, by, 1.27], [.26, bien ? .2 : .15, .1]);
  else if (g.animo === 'serio') add(box(.62, .1, .1), INK, [0, by, 1.29]);
  else add(aro(.42, .065, 1.7), INK, [0, bien ? by + .3 : by - .34, bien ? 1.33 : 1.36], [1, 1, 1], [bien ? .28 : -.3, 0, bien ? -Math.PI / 2 - .85 : Math.PI / 2 - .85]);
  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.position.set(-9, 16, 16); sun.target.position.set(0, 2, 0); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 50 }); sun.shadow.normalBias = .05; scene.add(sun, sun.target);
  const cam = new THREE.OrthographicCamera(-4.2, 4.2, 4.2, -4.2, 1, 80), y = 14 * Math.PI / 180, l = 6 * Math.PI / 180;
  cam.position.set(Math.sin(y) * Math.cos(l), Math.sin(l), Math.cos(y) * Math.cos(l)).multiplyScalar(30).add(new THREE.Vector3(0, 2.1, 0)); cam.lookAt(0, 2.1, 0);
  return { scene, cam };
}
