import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FLAG, Hook, inkDepth, inkify } from './material';
import { Pigeons, paint } from './toys';
import type { People } from './people';

const GAIT: Hook = {
  key: 'dog', pars: 'attribute float aPart; attribute vec4 aRun;',
  begin: `{ int k = int(aPart+.5); float ph = aRun.x, am = aRun.y, sit = aRun.z; vec3 q = transformed;
    if (k>=1 && k<=4) { vec3 h = vec3(q.x>0.?.13:-.13, .40, k<=2?.30:-.30); float a = sin(ph+(k==1||k==4?0.:3.1416))*am*.75; if (k>=3) a = mix(a,-1.35,sit); q -= h; q = vec3(q.x, q.y*cos(a)-q.z*sin(a), q.y*sin(a)+q.z*cos(a)); q += h; }
    if (k==5) { vec3 h = vec3(0.,.56,-.44); float a = sin(aRun.w)*.6; q -= h; q = vec3(q.x*cos(a)+q.z*sin(a), q.y, -q.x*sin(a)+q.z*cos(a)); q += h; }
    q.y += abs(sin(ph))*am*.05; if (sit > 0.) { float a = -.62*sit; vec3 h = vec3(0.,.12,-.34); if (k<1||k>4||k<=2) { q -= h; q = vec3(q.x, q.y*cos(a)-q.z*sin(a), q.y*sin(a)+q.z*cos(a)); q += h; if (k==1||k==2) q.y = max(q.y,.02); q.y -= .16*sit; } else q.y -= .14*sit; q.y = max(q.y,.01); }
    transformed = q; }`,
};
interface Dog { x: number; z: number; h: number; tx: number; tz: number; v: number; ph: number; wait: number; sit: number; home: [number, number, number, number]; size: number; hunt: boolean; w: number }
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
/** The dogs of the neighbourhood: they wander, sit down, and cannot resist a pigeon. */
export class Dogs {
  readonly mesh: THREE.InstancedMesh; readonly list: Dog[] = []; private run: THREE.InstancedBufferAttribute; private M = new THREE.Matrix4(); private Q = new THREE.Quaternion(); private S = new THREE.Vector3(); private V = new THREE.Vector3();
  constructor(homes: [number, number, number, number][], private birds: Pigeons) {
    const P: [THREE.BufferGeometry, string, number][] = [[new THREE.CapsuleGeometry(.17, .46, 4, 10).rotateX(Math.PI / 2).translate(0, .52, 0), '#FFFFFF', 0], [new THREE.SphereGeometry(.17, 10, 8).scale(1, 1, 1.05).translate(0, .78, .46), '#FFFFFF', 6], [new THREE.CapsuleGeometry(.075, .12, 3, 8).rotateX(Math.PI / 2).translate(0, .73, .64), '#FFFFFF', 6], [new THREE.SphereGeometry(.045, 6, 5).translate(0, .76, .76), '#131B3D', 6], [new THREE.CapsuleGeometry(.035, .22, 3, 6).rotateX(-.7).translate(0, .68, -.53), '#FFFFFF', 5]];
    for (const s of [-1, 1]) { P.push([new THREE.ConeGeometry(.075, .19, 5).rotateZ(s * -.35).translate(s * .12, .93, .40), '#C9C4D8', 6], [new THREE.SphereGeometry(.026, 5, 4).translate(s * .085, .83, .60), '#131B3D', 6]); for (const [z, k] of [[.30, s > 0 ? 1 : 2], [-.30, s > 0 ? 3 : 4]] as const) P.push([new THREE.CapsuleGeometry(.05, .32, 3, 6).translate(s * .1, .21, z), '#FFFFFF', k]); }
    const g = mergeGeometries(P.map(([q, c, k]) => { const r = paint(q, c); r.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(r.getAttribute('position').count).fill(k), 1)); return r; }))!;
    this.run = new THREE.InstancedBufferAttribute(new Float32Array(homes.length * 4), 4); g.setAttribute('aRun', this.run);
    this.mesh = new THREE.InstancedMesh(g, inkify(new THREE.MeshLambertMaterial({ vertexColors: true }), FLAG.live, GAIT), homes.length); this.mesh.customDepthMaterial = inkDepth(GAIT); this.mesh.castShadow = true; this.mesh.frustumCulled = false;
    const fur = ['#C98B62', '#FBF7EC', '#F4A93A', '#8E9AB5', '#5A3A2A', '#F9D9A0', '#B97C56']; homes.forEach((h, i) => { this.mesh.setColorAt(i, new THREE.Color(fur[i % fur.length])); const x = rnd(h[0], h[1]), z = rnd(h[2], h[3]); this.list.push({ x, z, h: rnd(0, 6), tx: x, tz: z, v: 0, ph: 0, wait: rnd(0, 4), sit: 0, home: h, size: rnd(.21, .27), hunt: false, w: 0 }); });
  }
  update(dt: number, people: People) {
    this.list.forEach((d, i) => {
      const dx = d.tx - d.x, dz = d.tz - d.z, L = Math.hypot(dx, dz), going = L > .06; let sp = d.hunt ? 1.35 : .5;
      if (!going) { d.wait -= dt; if (d.hunt) { this.birds.scare(d.x, d.z, 1); d.hunt = false; d.wait = rnd(2, 5); } if (d.wait < 0) { const b = Math.random() < .3 ? this.birds.list.find(q => q.fly <= 0 && q.x > d.home[0] - 1 && q.x < d.home[1] + 1 && q.z > d.home[2] - 2 && q.z < d.home[3] + 2) : undefined; if (b) { d.tx = b.x; d.tz = b.z; d.hunt = true; } else { d.tx = rnd(d.home[0], d.home[1]); d.tz = rnd(d.home[2], d.home[3]); } d.wait = Math.random() < .5 ? rnd(4, 9) : rnd(.5, 2); } }
      const near = going ? people.nearest(d.x + Math.sin(d.h) * .2, d.z + Math.cos(d.h) * .2, .16) : null; if (near) sp *= .3;
      d.v += ((going ? Math.min(sp, L * 3 + .08) : 0) - d.v) * Math.min(1, dt * 6); if (going) { let t = Math.atan2(dx, dz) - d.h; t = Math.atan2(Math.sin(t), Math.cos(t)); d.h += THREE.MathUtils.clamp(t * 7, -6, 6) * dt; if (Math.abs(t) > 1) d.v *= .8; }
      d.x += Math.sin(d.h) * d.v * dt; d.z += Math.cos(d.h) * d.v * dt; d.ph += d.v * dt / (d.size * .30); d.sit += ((!going && d.wait > 1.5 ? 1 : 0) - d.sit) * Math.min(1, dt * 5); d.w += dt * (d.sit > .5 ? 7 : 13);
      this.run.array.set([d.ph, Math.min(1, d.v / .4), d.sit, d.w], i * 4); this.Q.setFromAxisAngle(this.V.set(0, 1, 0), d.h); this.M.compose(this.V.set(d.x, .012, d.z), this.Q, this.S.setScalar(d.size)); this.mesh.setMatrixAt(i, this.M);
    });
    this.mesh.instanceMatrix.needsUpdate = true; this.run.needsUpdate = true;
  }
}
