import * as THREE from 'three';
import { FLAG, inkify } from './material';

export type Who = 'carmen' | 'tecnico';
export interface Look { smile: boolean; blink?: boolean; talk?: boolean }

const WHO: Record<Who, { skin: string; hair: string; dress: string; over: string }> = {
  carmen: { skin: '#E8B48E', hair: '#DDE3EE', dress: '#3E5BA9', over: '#F7C552' },
  tecnico: { skin: '#B97C56', hair: '#2A2436', dress: '#F7C552', over: '#3E5BA9' },
};
const mat = inkify(new THREE.MeshLambertMaterial({ vertexColors: true }), FLAG.live);

/** People of the city seen up close, for the comic strip. Built from soft shapes, like the rest of the models. */
export function buildPortrait(who: Who, look: Look) {
  const scene = new THREE.Scene(), c = WHO[who], sides = [-1, 1];
  const add = (g: THREE.BufferGeometry, color: string, p: [number, number, number], s: [number, number, number] = [1, 1, 1], r: [number, number, number] = [0, 0, 0]) => {
    const n = g.getAttribute('position').count, a = new Float32Array(n * 3), C = new THREE.Color(color);
    for (let i = 0; i < n; i++) a.set([C.r, C.g, C.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    const m = new THREE.Mesh(g, mat); m.position.set(...p); m.scale.set(...s); m.rotation.set(...r); m.castShadow = m.receiveShadow = true; scene.add(m);
  };
  const ball = (k = 56) => new THREE.SphereGeometry(1, k, Math.round(k * 0.7)), box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
  add(ball(), c.dress, [0, -1.35, 0], [2.15, 2.6, 1.5]); add(ball(), c.over, [0, -0.55, 0.05], [2.5, 1.45, 1.75]);
  add(new THREE.CylinderGeometry(0.62, 0.72, 1.2, 40), c.skin, [0, 1.25, 0]); add(ball(), c.skin, [0, 3.1, 0], [1.52, 1.72, 1.42]);
  for (const e of sides) add(ball(24), c.skin, [e * 1.52, 3.0, -0.05], [0.26, 0.42, 0.24]);
  if (who === 'carmen') {
    add(ball(), c.hair, [0, 3.72, -0.42], [1.66, 1.5, 1.4]); add(ball(), c.hair, [0, 5.45, -0.6], [0.74, 0.7, 0.74]);
    for (const e of sides) {
      add(ball(), c.hair, [e * 0.82, 4.35, 0.62], [0.86, 0.5, 0.62], [0, 0, e * -0.45]);
      add(new THREE.TorusGeometry(0.46, 0.055, 12, 48), '#1B2A5E', [e * 0.56, 3.22, 1.42], [1, 1, 1], [0, e * 0.22, 0]);
      add(new THREE.TorusGeometry(0.34, 0.05, 8, 24, 1.5), '#8E9AB5', [e * 0.56, look.smile ? 3.68 : 3.62, 1.32], [1, 1, 1], [-0.3, 0, 0.82]);
    }
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.26, 10), '#1B2A5E', [0, 3.3, 1.5], [1, 1, 1], [0, 0, Math.PI / 2]);
    add(new THREE.CylinderGeometry(0.1, 0.1, 3.4, 16), '#8A5A34', [2.35, -1.6, 1.2]); add(new THREE.TorusGeometry(0.36, 0.1, 12, 24, Math.PI), '#8A5A34', [1.99, 0.1, 1.2]); add(ball(24), c.skin, [2.2, -0.1, 1.35], [0.42, 0.36, 0.4]);
  } else {
    add(new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), '#F7C552', [0, 3.85, -0.05], [1.82, 1.5, 1.75]); add(new THREE.CylinderGeometry(2.0, 2.05, 0.14, 48), '#F7C552', [0, 3.85, 0.12]);
    add(box(0.34, 1.3, 2.4), '#E98B3A', [0, 4.75, 0]); add(ball(), c.hair, [0, 3.3, -0.45], [1.6, 1.4, 1.2]);
    for (const e of sides) add(box(0.42, 0.09, 0.1), c.hair, [e * 0.55, 3.56, 1.4], [1, 1, 1], [0, e * 0.3, e * -0.1]);
    add(box(0.95, 0.62, 0.1), '#FBF7EC', [1.0, -0.35, 1.68], [1, 1, 1], [-0.12, 0.35, 0]);
  }
  for (const e of sides) { add(ball(20), '#141B38', [e * 0.55, 3.2, 1.34], [0.13, look.blink ? 0.025 : 0.17, 0.1]); add(ball(24), '#F0A58C', [e * 0.92, 2.62, 1.0], [0.3, 0.2, 0.16]); }
  add(ball(24), c.skin, [0, 2.86, 1.44], [0.2, 0.24, 0.22]);
  if (look.talk) add(ball(24), '#141B38', [0, 2.2, 1.27], [0.26, look.smile ? 0.2 : 0.15, 0.1]);
  else add(new THREE.TorusGeometry(0.42, 0.065, 10, 32, 1.7), '#141B38', [0, look.smile ? 2.5 : 1.86, look.smile ? 1.33 : 1.36], [1, 1, 1], [look.smile ? 0.28 : -0.3, 0, look.smile ? -Math.PI / 2 - 0.85 : Math.PI / 2 - 0.85]);
  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.position.set(-9, 16, 16); sun.target.position.set(0, 2, 0); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 50 }); sun.shadow.normalBias = 0.05; scene.add(sun, sun.target);
  const cam = new THREE.OrthographicCamera(-4.2, 4.2, 4.2, -4.2, 1, 80), y = 14 * Math.PI / 180, l = 6 * Math.PI / 180;
  cam.position.set(Math.sin(y) * Math.cos(l), Math.sin(l), Math.cos(y) * Math.cos(l)).multiplyScalar(30).add(new THREE.Vector3(0, 2.1, 0)); cam.lookAt(0, 2.1, 0);
  return { scene, cam };
}
