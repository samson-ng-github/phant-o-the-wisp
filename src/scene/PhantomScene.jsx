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
} from 'three/tsl';
import { Wisp } from './Wisp.jsx';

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

    const wisps = [
      {
        position: [-0.8, 1.6, 0],
        scale: 1.0,
      },
      {
        position: [2., 0, 0],
        scale: 0.8,
      },
      {
        position: [-0.2, -1.2, 0.8],
        scale: 0.9,
      },
    ];

  wisps.forEach(({ position, scale }) => {
    const randomOffset = Math.random() * 10;

    const wisp = Wisp(randomOffset);

    wisp.position.set(...position);
    wisp.scale.multiplyScalar(scale);

    scene.add(wisp);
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
