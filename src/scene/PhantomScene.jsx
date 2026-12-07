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
    let phantomMaterial;
    const wispMeshes = [];

    // Create the Three.js scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x061310);

    // Create the tunnel using a giant sphere
    const backgroundGeometry = new THREE.SphereGeometry(100, 64, 64);
    const backgroundMaterial = new THREE.MeshBasicNodeMaterial({
      side: THREE.BackSide,
    });

    // Add black and white stripes
    const backgroundStripes = positionLocal.x
      .add(positionLocal.y)
      .add(time.mul(50))
      .mul(0.1)
      .sin()
      .step(0.0);
    backgroundMaterial.colorNode = backgroundStripes.mix(
      color(0x000000),
      color(0xffffff),
    );

    const backgroundSphere = new THREE.Mesh(
      backgroundGeometry,
      backgroundMaterial,
    );
    scene.add(backgroundSphere);

    // Create three wisps at different locations.
    const wisps = [
      { position: [-0.8, 1.6, 0] },
      { position: [2.0, 0, 0] },
      { position: [-0.2, -1.2, 0.8] },
    ];

    // Add wisps to scene, each with unique animationOffset
    wisps.forEach(({ position }) => {
      const randomOffset = Math.random() * 10;
      const wisp = Wisp(randomOffset);
      wisp.position.set(...position);
      scene.add(wisp);
      wispMeshes.push(wisp);
    });

    // Set up camera and its initial viewing position.
    const camera = new THREE.PerspectiveCamera(
      50,
      container.clientWidth / container.clientHeight,
      0.1,
      200,
    );
    camera.position.set(0, 2, 8);

    // Add soft ambient and directional lightings
    const ambientLight = new THREE.HemisphereLight(0x9deaff, 0x071510, 2);
    scene.add(ambientLight);
    const keyLight = new THREE.DirectionalLight(0x9cecff, 3);
    keyLight.position.set(3, 5, 4);
    scene.add(keyLight);

    // Initialise the WebGL 2 renderer using Three.js WebGPU and WebGL backend.
    async function initialise() {
      try {
        renderer = new THREE.WebGPURenderer({
          antialias: true,
          forceWebGL: true,
        });

        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(container.clientWidth, container.clientHeight);

        await renderer.init();

        if (disposed) {
          return;
        }

        console.log('Renderer backend:', renderer.backend);

        // Load the phantom model
        const loader = new OBJLoader();

        try {
          model = await loader.loadAsync('/models/dude.obj');
          if (disposed) {
            model.traverse((child) => {
              if (child.isMesh) child.geometry.dispose();
            });
            renderer.dispose();
            return;
          }

          // Create a translucent material with bg distortion
          phantomMaterial = new THREE.MeshPhysicalNodeMaterial({
            color: 0x8acbc0,
            metalness: 0,
            roughness: 0.5,
            transmission: 1.0,
            thickness: 3.0,
            ior: 1.5,
            side: THREE.DoubleSide,
          });

          // Makes phantom fade in and out
          const opacity = float(0.5).add(time.sin().mul(0.5));
          phantomMaterial.opacityNode = opacity;
          phantomMaterial.transparent = true;

          // Apply black and white stripes to phantom
          const black = color(0x000000);
          const white = color(0xffffff);
          const stripePattern = positionLocal.y
            .add(positionLocal.x)
            .add(time.mul(5.0))
            .mul(0.25)
            .sin()
            .step(0.0);
          phantomMaterial.colorNode = mix(black, white, stripePattern);

          // Add fresnel effect
          const viewDirection = cameraPosition.sub(positionWorld).normalize();
          const fresnel = float(1.0)
            .sub(normalWorld.dot(viewDirection).saturate())
            .pow(2.0);
          phantomMaterial.emissiveNode = color(0x00dfff).mul(fresnel).mul(2.0);

          // Apply the material to every child mesh.
          model.traverse((child) => {
            if (child.isMesh) {
              if (child.material) {
                child.material.dispose();
              }
              child.material = phantomMaterial;
            }
          });

          // Set phantom size and position and add to scene
          const bounds = new THREE.Box3().setFromObject(model);
          const size = bounds.getSize(new THREE.Vector3());
          const scale = 3.5 / size.y;
          model.scale.setScalar(scale);
          bounds.setFromObject(model);
          const center = bounds.getCenter(new THREE.Vector3());
          model.position.sub(center);
          scene.add(model);

          console.log('Phantom model loaded!');
          console.log('Original dimensions:', size);
        } catch (error) {
          console.error('Could not load Phantom model:', error);
        }

        if (disposed) {
          return;
        }

        // Add OrbitControls
        container.appendChild(renderer.domElement);
        controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.05;
        controls.target.set(0, 0, 0);

        // Update the camera controls on every frame.
        renderer.setAnimationLoop(() => {
          controls.update();
          renderer.render(scene, camera);
        });
      } catch (error) {
        console.error('Renderer error:', error);
      }
    }

    initialise();

    // Handle windoe resize
    function handleResize() {
      if (!renderer) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    }
    window.addEventListener('resize', handleResize);

    // Clean up when the component unmounts.
    return () => {
      disposed = true;

      window.removeEventListener('resize', handleResize);

      controls?.dispose();
      renderer?.setAnimationLoop(null);

      if (renderer?.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }

      if (model) {
        model.traverse((child) => {
          if (child.isMesh) {
            child.geometry.dispose();
          }
        });
      }

      phantomMaterial?.dispose();

      wispMeshes.forEach((wisp) => {
        wisp.geometry.dispose();
        wisp.material.userData.wispTexture?.dispose();
        wisp.material.dispose();
      });

      backgroundGeometry.dispose();
      backgroundMaterial.dispose();

      renderer?.dispose();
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
