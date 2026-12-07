import * as THREE from 'three/webgpu';
import {
  uniform,
  float,
  vec3,
  time,
  mx_noise_float,
  positionLocal,
  texture,
  mix,
  color,
} from 'three/tsl';

export function Wisp() {
  const geometry = new THREE.IcosahedronGeometry(0.45, 30);

  const material = new THREE.MeshBasicNodeMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
  });

  // 1. Deform geometry into egg shape
  const positions = geometry.attributes.position;

  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i);

    const taper = 1.0 - (y / 0.9) * 0.35;

    positions.setX(i, positions.getX(i) * taper);
    positions.setZ(i, positions.getZ(i) * taper);
    positions.setY(i, y * 1.2);
  }

  positions.needsUpdate = true;
  geometry.computeVertexNormals();

  // 2. Save egg-shaped starting positions
  const originalPositions = positions.clone();

  // 3. Flame animation controls
  const enable = uniform(true);
  const fps = uniform(30);
  const frameStep = uniform(1);
  const scale = uniform(0.25);
  const speed = uniform(1.0);

  const pullLocation = uniform(new THREE.Vector3(0, 0, 0));

  const pullRadius = uniform(1.0);

  // 4. Generate procedural noise
  const noisePosition = vec3(
    positionLocal.x,
    positionLocal.y.sub(time.mul(speed)),
    positionLocal.z,
  );

  const noise = mx_noise_float(noisePosition.mul(3.0));

  // 5. Calculate radial pull mask
  const pullDistance = positionLocal.sub(pullLocation).length();

  const pullMask = float(1.0).sub(pullDistance.div(pullRadius)).saturate();

  // 6. Calculate displacement
  const displacement = noise.mul(pullMask).mul(scale);

  // 7. Apply displacement to vertices
  material.positionNode = positionLocal.add(vec3(0.0, displacement, 0.0));

  const textureLoader = new THREE.TextureLoader();
  const flameTexture = textureLoader.load('/textures/flame.png');
  const flameSample = texture(flameTexture);

  const flameColour = mix(color(0x000000), color(0xffffff), flameSample.r);

  material.colorNode = flameColour;
  material.opacityNode = flameSample.a;
  material.transparent = true;

  // 8. Create mesh
  const wisp = new THREE.Mesh(geometry, material);

  return wisp;
}
