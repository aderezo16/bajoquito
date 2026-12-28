import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { stationX } from '../world/config';
import { FLAG, inkify } from './material';
import { paint } from './toys';

/** The trains, seen through the avenue as if the street were tracing paper. They set the pulse of the city. */
export class Metro {
  readonly mesh: THREE.InstancedMesh; private t = 200; private m = new THREE.Matrix4(); private last = [-99, -99];
  /** Seconds stopped and seconds between stations. */
  static STOP = 2.4; static GO = 3.4; static EVERY = 4;
  onArrive: (station: number) => void = () => {};
  constructor() {
    const pill = (w: number, h: number, y: number, c: string) => { const s = new THREE.Shape(), r = h * .42, x = w / 2, z = h / 2; s.moveTo(-x + r, -z); s.lineTo(x - r, -z); s.quadraticCurveTo(x, -z, x, -z + r); s.lineTo(x, z - r); s.quadraticCurveTo(x, z, x - r, z); s.lineTo(-x + r, z); s.quadraticCurveTo(-x, z, -x, z - r); s.lineTo(-x, -z + r); s.quadraticCurveTo(-x, -z, -x + r, -z); return paint(new THREE.ShapeGeometry(s, 4).rotateX(-Math.PI / 2).translate(0, y, 0), c); };
    this.mesh = new THREE.InstancedMesh(mergeGeometries([pill(.60, .155, 0, '#131B3D'), pill(.56, .115, .002, '#F7C552')])!, inkify(new THREE.MeshLambertMaterial({ vertexColors: true }), FLAG.bit), 60); this.mesh.frustumCulled = false; this.mesh.count = 0;
  }
  update(dt: number) {
    this.t += dt; const T = Metro.STOP + Metro.GO, E = Metro.EVERY; let n = 0;
    for (const [d, dir] of [[0, 1], [1, -1]] as const) {
      const t = this.t / T + (d ? E / 2 : 0), base = Math.floor(t), f = (t - base) * T, k = f < Metro.STOP ? 0 : (f - Metro.STOP) / Metro.GO, e = k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
      // train number j / E left at beat j, so it moves one station per beat
      for (let j = Math.floor(base / E) * E; j >= base - 17; j -= E) { const i = base - j - 1; if (i < -1 || i > 15) continue; const at = dir > 0 ? i : 14 - i, x = stationX(at) + dir * e * 5.8; if (base !== this.last[d] && i >= 0 && i <= 14) this.onArrive(at);
        for (let c = -1; c <= 1; c++) if (n < 60) this.mesh.setMatrixAt(n++, this.m.makeTranslation(x + c * .63, .019, dir > 0 ? .47 : .65)); }
      this.last[d] = base;
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true;
  }
}
