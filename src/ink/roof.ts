import * as THREE from 'three';
import { Place } from '../world/surface';
import { FLAG, TEX, inkify } from './material';

/** A tiled hip roof for the Municipio, whose approved model ends in a flat slab. */
export function tileRoof(p: Place) {
  const b = new THREE.Box3(); p.group.updateMatrixWorld(true);
  const parts = p.group.children.filter(c => !p.hit.includes(c)); parts.forEach(c => b.expandByObject(c));
  const hit = new THREE.Raycaster(new THREE.Vector3(b.min.x + 0.5, 20, (b.min.z + b.max.z) / 2), new THREE.Vector3(0, -1, 0)).intersectObjects(parts, true)[0];
  const y = hit ? hit.point.y : 1.6, x0 = b.min.x - 0.02, x1 = b.max.x + 0.02, z0 = b.min.z - 0.02, z1 = b.max.z + 0.02, h = 0.55;
  const V = [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [x0 + 1, y + h, z1 - 0.95], [x1 - 1, y + h, z1 - 0.95], [x1 - 1, y + h, z0 + 0.95], [x0 + 1, y + h, z0 + 0.95]];
  const F = [[0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7], [4, 5, 6], [4, 6, 7]];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(F.flatMap(f => f.flatMap(k => V[k])), 3)); g.computeVertexNormals(); g.setAttribute('aTex', new THREE.Float32BufferAttribute(new Float32Array(F.length * 3).fill(TEX.tile), 1));
  const m = new THREE.Mesh(g, inkify(new THREE.MeshLambertMaterial({ color: '#F4A93A' }), FLAG.solid)); m.castShadow = m.receiveShadow = true;
  return m;
}
