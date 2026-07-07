"use client";

/* Imperative model setup (normalise size, find head bone) runs in effects and
   mutates three objects — fine for r3f, but trips the compiler lint rules. */
/* eslint-disable react-hooks/immutability */

import { Suspense, useEffect, useRef, useState, type RefObject } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, useGLTF, ContactShadows } from "@react-three/drei";
import * as THREE from "three";
import Smoke3D from "./Smoke3D";

interface SceneRefs {
  smokingRef: RefObject<boolean>;
  inhalingRef: RefObject<boolean>;
  puffQueueRef: RefObject<number[]>;
}

// A normal/casual rigged human (not army). CORS-friendly via jsDelivr.
const MODEL = "https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Models@master/2.0/CesiumMan/glTF-Binary/CesiumMan.glb";
useGLTF.preload(MODEL);

const TARGET_H = 1.8; // normalise every model to this height (metres)

function Human({ onMouth }: { onMouth: (p: [number, number, number]) => void }) {
  const { scene } = useGLTF(MODEL);

  useEffect(() => {
    // Normalise: scale to TARGET_H, drop feet to y=0, centre on x/z.
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(scene);
    const size = new THREE.Vector3();
    box.getSize(size);
    const s = TARGET_H / (size.y || 1);
    scene.scale.setScalar(s);
    scene.updateMatrixWorld(true);
    const box2 = new THREE.Box3().setFromObject(scene);
    scene.position.x -= (box2.min.x + box2.max.x) / 2;
    scene.position.z -= (box2.min.z + box2.max.z) / 2;
    scene.position.y -= box2.min.y;
    scene.updateMatrixWorld(true);

    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; }
    });

    // Anchor the cigarette to the head: prefer a bone named *head*, else top-box.
    let head: THREE.Object3D | null = null;
    scene.traverse((o) => { if (!head && /head/i.test(o.name)) head = o; });
    const v = new THREE.Vector3();
    if (head) (head as THREE.Object3D).getWorldPosition(v);
    else v.set(0, TARGET_H * 0.9, 0);
    onMouth([v.x, v.y - 0.06, v.z + 0.12]);
  }, [scene, onMouth]);

  return <primitive object={scene} dispose={null} />;
}

function Cigarette({
  pos,
  smokingRef,
  inhalingRef,
}: { pos: [number, number, number] } & Pick<SceneRefs, "smokingRef" | "inhalingRef">) {
  const light = useRef<THREE.PointLight>(null);
  const ember = useRef<THREE.MeshBasicMaterial>(null);
  useFrame((state) => {
    const lit = smokingRef.current;
    const flick = 1 + Math.sin(state.clock.elapsedTime * 9) * 0.18;
    if (light.current) light.current.intensity = (lit ? (inhalingRef.current ? 3 : 1.4) : 0.04) * flick;
    if (ember.current) ember.current.color.setHex(lit ? 0xff5a07 : 0x6e6052);
  });
  return (
    <group position={pos} rotation={[0, 0, 0.4]}>
      <mesh>
        <cylinderGeometry args={[0.012, 0.012, 0.14, 16]} />
        <meshStandardMaterial color="#f3f0ea" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.012, 0.011, 0.02, 16]} />
        <meshBasicMaterial ref={ember} color="#ff5a07" toneMapped={false} />
      </mesh>
      <pointLight ref={light} position={[0, 0.12, 0]} color="#ff6a12" distance={1.4} decay={2} />
    </group>
  );
}

export default function CharacterScene(refs: SceneRefs) {
  const [mouth, setMouth] = useState<[number, number, number]>([0, 1.6, 0.12]);

  return (
    <Canvas camera={{ position: [0, 1.1, 3.4], fov: 42 }} gl={{ antialias: true, alpha: true }} dpr={[1, 2]} shadows>
      <ambientLight intensity={0.65} />
      <directionalLight position={[3, 6, 4]} intensity={1.1} castShadow />
      <directionalLight position={[-4, 3, -2]} intensity={0.4} color="#9bb8ff" />

      <Suspense fallback={null}>
        <Human onMouth={setMouth} />
        <Cigarette pos={mouth} smokingRef={refs.smokingRef} inhalingRef={refs.inhalingRef} />
        <Smoke3D origin={mouth} scale={0.35} {...refs} />
        <ContactShadows position={[0, 0.01, 0]} opacity={0.5} scale={6} blur={2.4} far={3} />
      </Suspense>

      <OrbitControls
        enablePan={false}
        minDistance={2}
        maxDistance={7}
        target={[0, 1, 0]}
        minPolarAngle={0.4}
        maxPolarAngle={Math.PI / 1.9}
      />
    </Canvas>
  );
}
