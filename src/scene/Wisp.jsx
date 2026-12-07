import * as THREE from 'three/webgpu';
import { MeshBasicNodeMaterial } from 'three/webgpu';
import {
  uniform,
  float,
  vec3,
  time,
  mx_noise_float,
  positionLocal,
} from 'three/tsl';

export function Wisp() {
  const geometry = new THREE.IcosahedronGeometry(0.45, 30);

  const material = new THREE.MeshBasicNodeMaterial({
    color: 0xffffff,
    wireframe: true,
  });

  // Flame animation controls
  const enable = uniform(true);
  const fps = uniform(30);
  const frameStep = uniform(1);
  const scale = uniform(0.15);
  const speed = uniform(1.0);
  const pullLocation = uniform(new THREE.Vector3(0, 0, 0));
  const pullRadius = uniform(0.5);

  const noisePosition = vec3(
    positionLocal.x,
    positionLocal.y.sub(time.mul(speed)),
    positionLocal.z,
  );

  const noise = mx_noise_float(noisePosition.mul(3.0));

  const wisp = new THREE.Mesh(geometry, material);

  const positions = geometry.attributes.position;

  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i);

    // Narrow the geometry progressively towards the top
    const taper = 1.0 - (y / 0.9) * 0.35;

    positions.setX(i, positions.getX(i) * taper);
    positions.setZ(i, positions.getZ(i) * taper);

    // Stretch vertically
    positions.setY(i, y * 1.2);
  }

  const originalPositions = positions.clone();

  positions.needsUpdate = true;
  geometry.computeVertexNormals();

  return wisp;
}
