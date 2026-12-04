import { useEffect, useRef } from 'react';

import * as THREE from 'three/webgpu';

import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export default function PhantomScene() {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;

    let renderer;
    let controls;
    let disposed = false;

    const scene = new THREE.Scene();

    scene.background = new THREE.Color(0x061310);

    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / container.clientHeight,
      0.1,
      100,
    );

    camera.position.set(0, 2, 6);

    // Ambient light
    const ambientLight = new THREE.HemisphereLight(0x9deaff, 0x071510, 2);

    scene.add(ambientLight);

    // Directional light
    const keyLight = new THREE.DirectionalLight(0x9cecff, 3);

    keyLight.position.set(3, 5, 4);
    scene.add(keyLight);

    // Temporary object
    const geometry = new THREE.IcosahedronGeometry(1, 2);

    const material = new THREE.MeshStandardMaterial({
      color: 0x28aeb5,
      roughness: 0.3,
      metalness: 0.2,
      wireframe: true,
    });

    const phantom = new THREE.Mesh(geometry, material);

    scene.add(phantom);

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
          renderer.dispose();
          return;
        }

        container.appendChild(renderer.domElement);

        controls = new OrbitControls(camera, renderer.domElement);

        controls.enableDamping = true;
        controls.dampingFactor = 0.05;

        controls.target.set(0, 0, 0);

        const clock = new THREE.Clock();

        renderer.setAnimationLoop(() => {
          const time = clock.getElapsedTime();

          phantom.rotation.y = time * 0.4;
          phantom.rotation.x = Math.sin(time) * 0.1;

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

      geometry.dispose();
      material.dispose();

      if (renderer?.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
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
