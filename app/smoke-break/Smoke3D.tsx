"use client";

/* Imperative Three.js particle system — reads/mutates a buffer pool during
   render + every frame, which trips the React-Compiler lint rules. */
/* eslint-disable react-hooks/refs */

import { useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface Props {
  origin?: [number, number, number];
  originRef?: RefObject<[number, number, number]>;
  scale?: number;
  smokingRef: RefObject<boolean>;
  inhalingRef: RefObject<boolean>;
  puffQueueRef: RefObject<number[]>;
  ringQueueRef?: RefObject<number[]>;
}

const COUNT = 700;

function makeSmokeTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.4, "rgba(255,255,255,0.45)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

const VERT = `
  attribute float aAlpha;
  attribute float aScale;
  varying float vAlpha;
  void main() {
    vAlpha = aAlpha;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aScale * (340.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;
const FRAG = `
  uniform sampler2D uTex;
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    vec4 t = texture2D(uTex, gl_PointCoord);
    float a = t.a * vAlpha;
    if (a < 0.01) discard;
    gl_FragColor = vec4(uColor, a);
  }
`;

interface P {
  active: boolean;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  life: number; decay: number; size: number; grow: number;
  seed: number; freq: number; amp: number; a0: number;
}
interface Store {
  positions: Float32Array; alpha: Float32Array; scale: Float32Array;
  parts: P[]; cursor: number; acc: number; time: number;
}
function makeStore(): Store {
  const positions = new Float32Array(COUNT * 3);
  const alpha = new Float32Array(COUNT);
  const scale = new Float32Array(COUNT);
  const parts: P[] = Array.from({ length: COUNT }, () => ({
    active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
    life: 0, decay: 0, size: 0, grow: 0, seed: 0, freq: 0, amp: 0, a0: 0,
  }));
  return { positions, alpha, scale, parts, cursor: 0, acc: 0, time: 0 };
}

export default function Smoke3D({ origin, originRef, scale = 1, smokingRef, inhalingRef, puffQueueRef, ringQueueRef }: Props) {
  const S = scale;
  const getOrigin = (): [number, number, number] => originRef?.current ?? origin ?? [0, 0, 0];
  const geom = useRef<THREE.BufferGeometry>(null);
  const tex = useMemo(() => makeSmokeTexture(), []);
  const uniforms = useMemo(
    () => ({ uTex: { value: tex }, uColor: { value: new THREE.Color("#d7d7da") } }),
    [tex]
  );

  const storeRef = useRef<Store | null>(null);
  if (!storeRef.current) storeRef.current = makeStore();
  const store = storeRef.current;

  const free = () => {
    for (let i = 0; i < COUNT; i++) {
      store.cursor = (store.cursor + 1) % COUNT;
      if (!store.parts[store.cursor].active) return store.parts[store.cursor];
    }
    return null;
  };

  const wisp = () => {
    const p = free();
    if (!p) return;
    const o = getOrigin();
    p.active = true;
    p.x = o[0] + (Math.random() - 0.5) * 0.06 * S;
    p.y = o[1];
    p.z = o[2] + (Math.random() - 0.5) * 0.06 * S;
    p.vx = (Math.random() - 0.5) * 0.08;
    p.vy = 0.5 + Math.random() * 0.35;
    p.vz = (Math.random() - 0.5) * 0.08;
    p.life = 1; p.decay = 0.3 + Math.random() * 0.1;
    p.size = (0.18 + Math.random() * 0.12) * S; p.grow = 0.5 * S;
    p.seed = Math.random() * 6.28; p.freq = 0.6 + Math.random() * 0.6;
    p.amp = (0.15 + Math.random() * 0.15) * S; p.a0 = 0.16 + Math.random() * 0.06;
  };

  const puff = (strength: number) => {
    const n = Math.round(22 * strength);
    const o = getOrigin();
    for (let i = 0; i < n; i++) {
      const p = free();
      if (!p) return;
      p.active = true;
      p.x = o[0] + (Math.random() - 0.5) * 0.2 * S;
      p.y = o[1] + (Math.random() - 0.5) * 0.12 * S;
      p.z = o[2] + (Math.random() - 0.5) * 0.2 * S;
      p.vx = (Math.random() - 0.5) * 0.5;
      p.vy = 0.45 + Math.random() * 0.7 * strength;
      p.vz = (Math.random() - 0.5) * 0.5;
      p.life = 1; p.decay = 0.18 + Math.random() * 0.08;
      p.size = (0.4 + Math.random() * 0.4 * strength) * S; p.grow = 0.7 * S;
      p.seed = Math.random() * 6.28; p.freq = 0.4 + Math.random() * 0.5;
      p.amp = (0.25 + Math.random() * 0.25) * S; p.a0 = 0.18 + Math.random() * 0.06;
    }
  };

  // A smoke ring: particles seeded on a circle that rises and slowly widens,
  // with almost no turbulence so the hole holds its shape.
  const ring = (strength: number) => {
    const o = getOrigin();
    const n = 36;
    const r0 = 0.18 * S;
    for (let i = 0; i < n; i++) {
      const p = free();
      if (!p) return;
      const a = (i / n) * Math.PI * 2;
      p.active = true;
      p.x = o[0] + Math.cos(a) * r0;
      p.y = o[1] + 0.02;
      p.z = o[2] + Math.sin(a) * r0;
      p.vx = Math.cos(a) * 0.1 * strength;
      p.vz = Math.sin(a) * 0.1 * strength;
      p.vy = 0.45 + 0.12 * strength;
      p.life = 1; p.decay = 0.11;
      p.size = 0.14 * S; p.grow = 0.25 * S;
      p.seed = 0; p.freq = 0; p.amp = 0.01;
      p.a0 = 0.22;
    }
  };

  useFrame((_, dRaw) => {
    const d = Math.min(dRaw, 0.05);
    store.time += d;
    if (smokingRef.current) {
      store.acc += d * 26;
      while (store.acc >= 1) {
        store.acc -= 1;
        wisp();
        if (inhalingRef.current) wisp();
      }
    }
    const q = puffQueueRef.current;
    while (q.length) puff(q.shift() as number);
    const rq = ringQueueRef?.current;
    while (rq && rq.length) ring(rq.shift() as number);

    const { parts, positions, alpha, scale: scl } = store;
    for (let i = 0; i < COUNT; i++) {
      const p = parts[i];
      if (!p.active) { alpha[i] = 0; continue; }
      p.life -= p.decay * d;
      if (p.life <= 0) { p.active = false; alpha[i] = 0; continue; }
      p.vy *= 1 - 0.25 * d;
      p.x += (p.vx + Math.sin(store.time * p.freq + p.seed) * p.amp) * d;
      p.y += p.vy * d;
      p.z += p.vz * d;
      p.size += p.grow * d;
      const age = 1 - p.life;
      positions[i * 3] = p.x;
      positions[i * 3 + 1] = p.y;
      positions[i * 3 + 2] = p.z;
      alpha[i] = Math.max(0, p.life) * p.a0 * Math.min(1, age * 6);
      scl[i] = p.size;
    }
    if (geom.current) {
      geom.current.attributes.position.needsUpdate = true;
      geom.current.attributes.aAlpha.needsUpdate = true;
      geom.current.attributes.aScale.needsUpdate = true;
    }
  });

  return (
    <points>
      <bufferGeometry ref={geom}>
        <bufferAttribute attach="attributes-position" args={[store.positions, 3]} />
        <bufferAttribute attach="attributes-aAlpha" args={[store.alpha, 1]} />
        <bufferAttribute attach="attributes-aScale" args={[store.scale, 1]} />
      </bufferGeometry>
      <shaderMaterial transparent depthWrite={false} uniforms={uniforms} vertexShader={VERT} fragmentShader={FRAG} />
    </points>
  );
}
