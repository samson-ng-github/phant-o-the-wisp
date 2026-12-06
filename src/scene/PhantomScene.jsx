import { useEffect, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  color,
  float,
  normalWorld,
  positionWorld,
  cameraPosition,
  mix,
  positionLocal,
  time,
  mx_fractal_noise_float,
  vec3,
} from 'three/tsl';

export default function PhantomScene() {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;

    let renderer;
    let controls;
    let disposed = false;
    let model;
    let timer;

    const scene = new THREE.Scene();

    scene.background = new THREE.Color(0x061310);

    // const textureLoader = new THREE.TextureLoader();

    // textureLoader.load('/textures/graveyard.png', (texture) => {
    //   texture.mapping = THREE.EquirectangularReflectionMapping;
    //   scene.background = texture;
    // });

    // Enclosing striped background sphere
    const backgroundGeometry = new THREE.SphereGeometry(100, 64, 64);

    const backgroundMaterial = new THREE.MeshBasicNodeMaterial({
      side: THREE.BackSide,
    });

    const stripePattern = positionLocal.x
      .add(positionLocal.y)
      .add(time.mul(50))
      .mul(0.1)
      .sin()
      .step(0.0);

    backgroundMaterial.colorNode = stripePattern.mix(
      color(0x000000),
      color(0xffffff),
    );

    const backgroundSphere = new THREE.Mesh(
      backgroundGeometry,
      backgroundMaterial,
    );

    scene.add(backgroundSphere);

    // Temporary environment for testing glass transmission

    // Forest floor
    const floorGeometry = new THREE.PlaneGeometry(30, 30);

    const floorMaterial = new THREE.MeshStandardMaterial({
      color: 0x142b25,
      roughness: 0.9,
    });

    const floor = new THREE.Mesh(floorGeometry, floorMaterial);

    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.76;

    // scene.add(floor);

    // Temporary refraction test objects
    const sphereGeometry = new THREE.SphereGeometry(0.7, 48, 48);

    const sphereMaterials = [
      new THREE.MeshBasicMaterial({ color: 0xff3355 }),
      new THREE.MeshBasicMaterial({ color: 0x33ff99 }),
      new THREE.MeshBasicMaterial({ color: 0x3388ff }),
    ];

    const spherePositions = [
      [-2.5, 1.5, -2],
      [0, 1.5, -2],
      [2.5, 1.5, -2],
    ];

    spherePositions.forEach((position, index) => {
      const sphere = new THREE.Mesh(sphereGeometry, sphereMaterials[index]);

      sphere.position.set(...position);
      //   scene.add(sphere);
    });

    // Vertical objects behind the Phantom
    const testObjects = [
      { x: -2.5, z: -2.5, color: 0x167c70 },
      { x: 2.5, z: -3, color: 0x244d91 },
      { x: 0, z: -4, color: 0x579b83 },
    ];

    testObjects.forEach((item) => {
      const geometry = new THREE.BoxGeometry(0.35, 4, 0.35);

      const material = new THREE.MeshStandardMaterial({
        color: item.color,
        roughness: 0.8,
      });

      const object = new THREE.Mesh(geometry, material);

      object.position.set(item.x, 0, item.z);

      //   scene.add(object);
    });

    const camera = new THREE.PerspectiveCamera(
      50,
      window.innerWidth / window.innerHeight,
      0.1,
      200,
    );

    camera.position.set(0, 2, 8);

    // Ambient light
    const ambientLight = new THREE.HemisphereLight(0x9deaff, 0x071510, 2);

    scene.add(ambientLight);

    // Directional light
    const keyLight = new THREE.DirectionalLight(0x9cecff, 3);

    keyLight.position.set(3, 5, 4);
    scene.add(keyLight);

    async function initialise() {
      try {
        renderer = new THREE.WebGPURenderer({
          antialias: true,
          forceWebGL: true,
        });

        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

        renderer.setSize(container.clientWidth, container.clientHeight);

        await renderer.init();

        console.log('Renderer backend:', renderer.backend);
        console.log('Renderer:', renderer);

        const loader = new OBJLoader();

        try {
          model = await loader.loadAsync('/models/dude.obj');

          if (disposed) {
            model.traverse((child) => {
              if (child.isMesh) {
                child.geometry.dispose();
              }
            });
            return;
          }

          const phantomMaterial = new THREE.MeshPhysicalNodeMaterial({
            color: 0x8acbc0,
            metalness: 0,
            roughness: 0.5,
            transmission: 1.0,
            thickness: 3.0,
            ior: 1.5,
            side: THREE.DoubleSide,
          });

          const opacity = float(0.5).add(time.sin().mul(0.5));
          phantomMaterial.opacityNode = opacity;
          phantomMaterial.transparent = true;

          const black = color(0x000000);
          const white = color(0xffffff);

          // Rotate the stripe pattern
          const angle = time.mul(-0.5);

          const rotatedX = positionLocal.x
            .mul(angle.cos())
            .sub(positionLocal.z.mul(angle.sin()));

          // Move the pattern upwards
          const stripePattern = positionLocal.y
            .add(positionLocal.x)
            .add(time.mul(5.0))
            .mul(0.25)
            .sin()
            .step(0.0);

          phantomMaterial.colorNode = mix(black, white, stripePattern);

          // Calculate the direction from the surface towards the camera.
          const viewDirection = cameraPosition.sub(positionWorld).normalize();

          // Calculate the Fresnel effect.
          const fresnel = float(1.0)
            .sub(normalWorld.dot(viewDirection).saturate())
            .pow(2.0);

          // Add black-blue emission around the silhouette.
          phantomMaterial.emissiveNode = color(0x00dfff).mul(fresnel).mul(2.0);

          model.traverse((child) => {
            if (child.isMesh) {
              child.material = phantomMaterial;
              console.log('Geometry indexed:', child.geometry.index !== null);
              console.log(
                'Vertex count:',
                child.geometry.attributes.position.count,
              );
              console.log(
                'Normal count:',
                child.geometry.attributes.normal?.count,
              );
            }
          });

          // Measure the model.
          const bounds = new THREE.Box3().setFromObject(model);
          const size = bounds.getSize(new THREE.Vector3());
          const center = bounds.getCenter(new THREE.Vector3());

          // Scale it to approximately 3.5 scene units tall.
          const scale = 3.5 / size.y;
          model.scale.setScalar(scale);

          // Recalculate bounds after scaling and centre the model.
          bounds.setFromObject(model);
          bounds.getCenter(center);
          model.position.sub(center);

          scene.add(model);

          console.log('Phantom model loaded!');
          console.log('Original dimensions:', size);
        } catch (error) {
          console.error('Could not load Phantom model:', error);
        }

        if (disposed) {
          renderer.dispose();
          return;
        }

        container.appendChild(renderer.domElement);

        controls = new OrbitControls(camera, renderer.domElement);

        controls.enableDamping = true;
        controls.dampingFactor = 0.05;

        controls.target.set(0, 0, 0);

        timer = new THREE.Timer();
        timer.connect(document);

        renderer.setAnimationLoop(() => {
          timer.update();

          controls.update();
          renderer.render(scene, camera);
        });
      } catch (error) {
        console.error('Renderer error:', error);
      }
    }

    initialise();

    function handleResize() {
      if (!renderer) return;

      camera.aspect = container.clientWidth / container.clientHeight;

      camera.updateProjectionMatrix();

      renderer.setSize(container.clientWidth, container.clientHeight);
    }

    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;

      window.removeEventListener('resize', handleResize);

      controls?.dispose();

      renderer?.setAnimationLoop(null);
      renderer?.dispose();

      if (renderer?.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }

      if (model) {
        model.traverse((child) => {
          if (child.isMesh) {
            child.geometry.dispose();
            child.material.dispose();
          }
        });
      }

      if (timer) {
        timer.dispose();
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
      }}
    />
  );
}
