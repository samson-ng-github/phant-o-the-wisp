import * as THREE from 'three/webgpu';
import {
  uniform,
  float,
  vec4,
  vec3,
  vec2,
  time,
  mx_noise_float,
  positionLocal,
  texture,
  mix,
  color,
  normalView,
  Fn,
  cameraPosition,
  normalWorld,
  positionWorld,
} from 'three/tsl';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export function Wisp(animationOffset = 0) {
  // Create a base sphere geometry
  const geometry = new THREE.IcosahedronGeometry(0.45, 30);

  // Apply the phantom's material to the wisp
  const material = new THREE.MeshPhysicalNodeMaterial({
    color: 0x8acbc0,
    metalness: 0,
    roughness: 0.5,
    transmission: 0.8,
    thickness: 3.0,
    ior: 1.5,
  });

  // Apply fresnel effect
  const viewDirection = cameraPosition.sub(positionWorld).normalize();
  const fresnel = float(1.0)
    .sub(normalWorld.dot(viewDirection).saturate())
    .pow(2.0);
  material.emissiveNode = color(0x00dfff).mul(fresnel).mul(2.0);

  // Deform sphere into egg shape
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i);
    const taper = 1.0 - (y / 0.9) * 0.35;
    positions.setX(i, positions.getX(i) * taper);
    positions.setZ(i, positions.getZ(i) * taper);
    positions.setY(i, y * 1.2);
  }

  // Smooth the geometry
  positions.needsUpdate = true;
  const smoothGeometry = mergeVertices(geometry);
  smoothGeometry.computeVertexNormals();
  geometry.dispose();

  // Flame animation controls
  const enable = uniform(true);
  const fps = uniform(30);
  const frameStep = uniform(1);
  const scale = uniform(0.25);
  const speed = uniform(1.0);
  const pullLocation = uniform(new THREE.Vector3(0, 0, 0));
  const pullRadius = uniform(1.0);

  // Generate procedural noise
  const noisePosition = vec3(
    positionLocal.x,
    positionLocal.y.sub(time.add(animationOffset).mul(speed)),
    positionLocal.z,
  );
  const noise = mx_noise_float(noisePosition.mul(3.0));
  const pullDistance = positionLocal.sub(pullLocation).length();
  const pullMask = float(1.0).sub(pullDistance.div(pullRadius)).saturate();
  const displacement = noise.mul(pullMask).mul(scale);
  material.positionNode = positionLocal.add(
    vec3(displacement, displacement, displacement),
  );

  // Load wisp texture
  const textureLoader = new THREE.TextureLoader();
  const wispTexture = textureLoader.load('/textures/wisp.png');
  material.userData.wispTexture = wispTexture;

  // Apply Matcap texture to the wisp surface
  const matcap = getMatcapNode(wispTexture);
  material.colorNode = matcap.node.rgb;

  // Makes
  const opacity = float(0.5).add(time.sin().mul(0.5));
  material.opacityNode = matcap.node.a.mul(opacity);
  material.transparent = true;

  // Create mesh and return
  const wisp = new THREE.Mesh(smoothGeometry, material);
  wisp.scale.setScalar(1 / 0.45);
  return wisp;
}

const matcapNode = Fn(({ texture: t, uniforms: u }) => {
  const mappedUv = normalView.add(0.5).sub(u.offset);
  const tex = texture(t, mappedUv);
  const wispColour = mix(u.colorBlack, u.colorWhite, tex.r);
  return vec4(wispColour, tex.a);
});

function getMatcapNode(matcapTexture) {
  const uniforms = {
    colorBlack: uniform(color(0x000000)),
    colorWhite: uniform(color(0xffffff)),
    offset: uniform(vec2(-0.72, -0.3)),
    scale: uniform(1),
  };

  return {
    uniforms,
    node: matcapNode({
      texture: matcapTexture,
      uniforms,
    }),
  };
}
