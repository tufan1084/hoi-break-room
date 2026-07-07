"use client";

import { useMemo, useRef, type RefObject } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Stars } from "@react-three/drei";
import * as THREE from "three";
import Smoke3D from "./Smoke3D";
import { ROOMS, type RoomTheme } from "./lib";

interface SceneRefs {
  smokingRef: RefObject<boolean>;
  inhalingRef: RefObject<boolean>;
  puffQueueRef: RefObject<number[]>;
  ringQueueRef: RefObject<number[]>;
  ashDropRef: RefObject<number>;
  progressRef: RefObject<number>;
}

const GROUP_Y = -1.4;
const FILTER_H = 0.7;
const PAPER_MAX = 2.0;
const BURN_FRACTION = 0.9; // by the end the cigarette is a short stub (it "finishes")
const AUTO_DROP_H = 0.5; // ash falls on its own once it grows past this length

// Tiny ash grit for the flick-off: each bit gets its own scatter velocity + spin so
// the clump crumbles into powder and falls (not a rigid flake tumbling like paper).
const FLAKE_GREYS = ["#cfc9c0", "#a8a29a", "#8a847c", "#dfdad2", "#736c64"];
const FLAKES = Array.from({ length: 18 }, () => {
  const a = Math.random() * Math.PI * 2;
  const sp = 0.15 + Math.random() * 0.45;
  return {
    ox: (Math.random() - 0.5) * 0.16,
    oy: Math.random() * 0.14,
    oz: (Math.random() - 0.5) * 0.16,
    vx: Math.cos(a) * sp * 0.4,
    vy: -0.1 - Math.random() * 0.3,
    vz: Math.sin(a) * sp * 0.4 + 0.15, // slight bias toward camera
    size: 0.014 + Math.random() * 0.03,
    rot: [Math.random() * 3.14, Math.random() * 3.14, Math.random() * 3.14] as [number, number, number],
    spin: [(Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6] as [number, number, number],
    color: FLAKE_GREYS[Math.floor(Math.random() * FLAKE_GREYS.length)],
  };
});

// ── Generated textures (no asset files) ──────────────────────────────────
function makeGlowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,200,110,0.9)");
  g.addColorStop(0.45, "rgba(255,110,30,0.35)");
  g.addColorStop(1, "rgba(255,90,10,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

function makeCorkTexture() {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 128;
  const ctx = c.getContext("2d")!;
  const grd = ctx.createLinearGradient(0, 0, 0, 128);
  grd.addColorStop(0, "#dba65d");
  grd.addColorStop(0.5, "#c98f43");
  grd.addColorStop(1, "#b97f3a");
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 340; i++) {
    const x = Math.random() * 256, y = Math.random() * 128, r = Math.random() * 1.6 + 0.4;
    ctx.fillStyle = Math.random() > 0.5 ? "rgba(255,240,210,0.7)" : "rgba(120,80,30,0.5)";
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(2, 1);
  t.needsUpdate = true;
  return t;
}

function makeTobaccoTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#4a3018";
  ctx.fillRect(0, 0, 128, 128);
  const cols = ["#6b4a26", "#3a2410", "#7d5a30", "#5a3a1e", "#2c1c0d"];
  for (let i = 0; i < 300; i++) {
    const x = Math.random() * 128, y = Math.random() * 128, len = Math.random() * 11 + 3, a = Math.random() * Math.PI * 2;
    ctx.strokeStyle = cols[Math.floor(Math.random() * cols.length)];
    ctx.lineWidth = Math.random() * 1.5 + 0.4;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

// Real cigarette ash: mottled pale GREY near the ember fading to a dark, charred
// tip — random blotches + black char flecks (no regular pattern), and fine speckle.
function makeAshTexture() {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 256;
  const ctx = c.getContext("2d")!;
  // cylinder V maps top→canvas-top, so top of canvas = charred tip, bottom = pale base
  const g = ctx.createLinearGradient(0, 256, 0, 0);
  g.addColorStop(0, "#8f8a82");   // base — grey (near the ember)
  g.addColorStop(0.45, "#a8a39b"); // ash grey highlight
  g.addColorStop(0.8, "#544f48");
  g.addColorStop(1, "#201c18");    // charred, near-black tip
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
  const blob = (x: number, y: number, r: number, col: string) => {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, col);
    rg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  };
  // soft mottled grey/white blotches (the ashy highlights)
  for (let i = 0; i < 34; i++) {
    blob(Math.random() * 256, Math.random() * 256, 8 + Math.random() * 22,
      Math.random() > 0.5 ? "rgba(224,220,212,0.42)" : "rgba(138,133,125,0.4)");
  }
  // charred BLACK patches — spread throughout, denser toward the tip
  for (let i = 0; i < 155; i++) {
    const y = Math.random() * 256;
    if (Math.random() < 0.45 + (1 - y / 256) * 0.45) {
      blob(Math.random() * 256, y, 2 + Math.random() * 13, "rgba(16,13,10,0.72)");
    }
  }
  // fine powdery speckle (more dark grit than light)
  for (let i = 0; i < 760; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, r = Math.random() * 1.3;
    ctx.fillStyle = Math.random() > 0.42 ? "rgba(18,15,12,0.55)" : "rgba(240,237,231,0.42)";
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(2, 1);
  t.needsUpdate = true;
  return t;
}

// A lumpy, tapered ash column (closed, so no hollow "hole"): unit height, wide at
// the burn line, narrowing to a crumbly tip. Vertices are jittered — more toward
// the top — so the silhouette is irregular like real ash, not a clean cylinder.
function makeAshGeometry() {
  const g = new THREE.CylinderGeometry(0.085, 0.166, 1, 22, 9, false);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const yy = v.y + 0.5; // 0 (base) → 1 (tip)
    const r = Math.hypot(v.x, v.z);
    if (r > 1e-4) {
      const j = (Math.random() - 0.5) * (0.014 + yy * 0.055); // crumblier toward the tip
      v.x += (v.x / r) * j;
      v.z += (v.z / r) * j;
    }
    v.y += (Math.random() - 0.5) * 0.02;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function Cigarette({
  smokingRef,
  inhalingRef,
  progressRef,
  ashDropRef,
  originRef,
}: Pick<SceneRefs, "smokingRef" | "inhalingRef" | "progressRef" | "ashDropRef"> & {
  originRef: RefObject<[number, number, number]>;
}) {
  const paper = useRef<THREE.Mesh>(null);
  const tip = useRef<THREE.Group>(null);
  const ashGroup = useRef<THREE.Group>(null);
  const ashBody = useRef<THREE.Mesh>(null);
  const ashCap = useRef<THREE.Mesh>(null);
  const fallGroup = useRef<THREE.Group>(null);
  const ringMat = useRef<THREE.MeshBasicMaterial>(null);
  const emberRing = useRef<THREE.MeshStandardMaterial>(null);
  const glow = useRef<THREE.Sprite>(null);
  const glowMat = useRef<THREE.SpriteMaterial>(null);
  const light = useRef<THREE.PointLight>(null);

  // Ash = the burned material between the descending burn line (P) and a fixed top
  // (ashTop). Double-tap drops ashTop to the burn line so the ash falls and reforms.
  const dropSeen = useRef(0);
  const dropStart = useRef(-1);
  const ashTop = useRef(PAPER_MAX);
  const ashScaleAtDrop = useRef(1);

  const glowTex = useMemo(() => makeGlowTexture(), []);
  const corkTex = useMemo(() => makeCorkTexture(), []);
  const tobaccoTex = useMemo(() => makeTobaccoTexture(), []);
  const ashTex = useMemo(() => makeAshTexture(), []);
  const ashGeo = useMemo(() => makeAshGeometry(), []);
  const scratch = useMemo(() => new THREE.Vector3(), []);
  const scratchAsh = useMemo(() => new THREE.Vector3(), []);
  const qInv = useMemo(() => new THREE.Quaternion(), []);
  const cDim = useMemo(() => new THREE.Color("#c23206"), []);
  const cHot = useMemo(() => new THREE.Color("#ff9a2a"), []);
  const cOff = useMemo(() => new THREE.Color("#3a2c1e"), []);

  useFrame((state) => {
    const lit = smokingRef.current;
    const inh = inhalingRef.current;
    const t = state.clock.elapsedTime;
    const progress = progressRef.current || 0;

    const P = PAPER_MAX * (1 - BURN_FRACTION * progress);
    if (paper.current) {
      paper.current.scale.y = P;
      paper.current.position.y = P / 2;
    }
    if (tip.current) {
      tip.current.position.y = P;
      tip.current.getWorldPosition(scratch);
      originRef.current = [scratch.x, scratch.y + 0.05, scratch.z];
    }
    // Ash is the BURNED material: it fills the gap between the descending burn line
    // (P) and a fixed top (ashTop). So the cigarette burns DOWN and ash appears as a
    // result — it never grows up past where it started. Double-tap flicks it off:
    // ashTop drops to the burn line (ash gone) and it reforms below as burning continues.
    if (P > ashTop.current + 1e-3) ashTop.current = PAPER_MAX; // burn line rose = new break
    const dropCount = ashDropRef.current || 0;
    if (dropCount !== dropSeen.current) {
      dropSeen.current = dropCount;
      const fell = ashTop.current - P;
      if (fell > 0.03) {
        dropStart.current = t;
        ashScaleAtDrop.current = Math.min(1.4, Math.max(0.35, fell / 0.5));
        ashTop.current = P; // the ash above the burn line is now gone
      }
    }
    // Auto-drop: once the ash grows long enough it falls under its own weight.
    if (dropStart.current < 0 && ashTop.current - P > AUTO_DROP_H) {
      dropStart.current = t;
      ashScaleAtDrop.current = Math.min(1.4, Math.max(0.35, (ashTop.current - P) / 0.5));
      ashTop.current = P;
    }
    const ashH = Math.max(0, ashTop.current - P);
    if (ashBody.current) {
      ashBody.current.visible = ashH > 0.03; // no ash for the first few seconds
      ashBody.current.scale.y = Math.max(0.0001, ashH);
      ashBody.current.position.y = ashH / 2;
    }
    if (ashCap.current) {
      ashCap.current.visible = ashH > 0.06;
      ashCap.current.position.y = ashH;
      const cs = Math.min(1, ashH / 0.22); // dome grows in — never pops full-size
      ashCap.current.scale.set(cs, cs * 0.5, cs);
    }
    if (fallGroup.current) {
      if (dropStart.current >= 0 && tip.current) {
        const dt = t - dropStart.current;
        const DUR = 1.1;
        if (dt < DUR) {
          fallGroup.current.visible = true;
          tip.current.getWorldQuaternion(qInv);
          qInv.invert();
          const kids = fallGroup.current.children;
          const fs = ashScaleAtDrop.current;
          for (let i = 0; i < kids.length && i < FLAKES.length; i++) {
            const f = FLAKES[i];
            // per-bit world motion: scatter out + gravity, then rotate into tip space
            scratchAsh.set(f.ox + f.vx * dt, f.oy + f.vy * dt - 2.2 * dt * dt, f.oz + f.vz * dt);
            scratchAsh.applyQuaternion(qInv);
            const k = kids[i];
            k.position.copy(scratchAsh);
            k.rotation.set(f.rot[0] + f.spin[0] * dt, f.rot[1] + f.spin[1] * dt, f.rot[2] + f.spin[2] * dt);
            k.scale.setScalar(Math.max(0.0001, f.size * fs * (1 - dt / DUR)));
          }
        } else {
          fallGroup.current.visible = false;
          dropStart.current = -1;
        }
      } else {
        fallGroup.current.visible = false;
      }
    }

    const flick = 1 + Math.sin(t * 11) * 0.12 + Math.sin(t * 29) * 0.07;
    if (ringMat.current) ringMat.current.color.lerp(!lit ? cOff : inh ? cHot : cDim, 0.25);
    if (emberRing.current) emberRing.current.emissiveIntensity = (!lit ? 0.1 : inh ? 3.2 : 1.6) * flick;
    if (glow.current) glow.current.scale.setScalar((inh ? 0.34 : 0.22) * flick);
    if (glowMat.current) glowMat.current.opacity = (!lit ? 0 : inh ? 0.55 : 0.2) * flick;
    if (light.current) light.current.intensity = (!lit ? 0.04 : inh ? 2.8 : 1.15) * flick;
  });

  return (
    <group position={[0, -0.9, 0]} rotation={[0.32, 0.2, 0]}>
      {/* white paper */}
      <mesh ref={paper} position={[0, PAPER_MAX / 2, 0]}>
        <cylinderGeometry args={[0.18, 0.18, 1, 36]} />
        <meshStandardMaterial color="#f7f6f3" roughness={0.95} metalness={0} />
      </mesh>
      {/* cork filter (speckled) — flush with the paper, no protruding band */}
      <mesh position={[0, -FILTER_H / 2, 0]}>
        <cylinderGeometry args={[0.18, 0.18, FILTER_H, 36]} />
        <meshStandardMaterial map={corkTex} roughness={0.8} metalness={0} />
      </mesh>

      {/* burning tip (follows the burn line) */}
      <group ref={tip} position={[0, PAPER_MAX, 0]}>
        {/* glowing ember cross-section, flush with the paper top (no dark gap) */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
          <circleGeometry args={[0.179, 32]} />
          <meshBasicMaterial ref={ringMat} color="#c23206" toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
        {/* darker burnt centre for depth (shown when there's no ash yet) */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.007, 0]}>
          <circleGeometry args={[0.075, 24]} />
          <meshStandardMaterial map={tobaccoTex} color="#3a2616" roughness={1} metalness={0} />
        </mesh>
        {/* glowing ember ring at the burn line (paper → ash junction) */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <torusGeometry args={[0.166, 0.013, 10, 30]} />
          <meshStandardMaterial ref={emberRing} color="#5a1e06" emissive="#ff5410" emissiveIntensity={2.2} toneMapped={false} roughness={1} metalness={0} />
        </mesh>
        {/* real ash — the BURNED part of the cigarette. Its top is pinned (ashTop)
            while the burn line descends, so ash forms as the cigarette burns down and
            never grows upward. Height + position are driven each frame. */}
        <group ref={ashGroup}>
          {/* lumpy, tapered, mottled-grey ash column (geometry jittered for realism) */}
          <mesh ref={ashBody} geometry={ashGeo} visible={false}>
            <meshStandardMaterial map={ashTex} roughness={1} metalness={0} />
          </mesh>
          {/* charred crumbly tip crumb */}
          <mesh ref={ashCap} visible={false}>
            <dodecahedronGeometry args={[0.085, 0]} />
            <meshStandardMaterial color="#2c2620" roughness={1} metalness={0} />
          </mesh>
        </group>
        {/* detached ash — crumbles into grey grit that scatters + falls on double-tap */}
        <group ref={fallGroup} visible={false}>
          {FLAKES.map((f, i) => (
            <mesh key={i} position={[f.ox, f.oy, f.oz]} scale={f.size} rotation={f.rot}>
              <dodecahedronGeometry args={[1, 0]} />
              <meshStandardMaterial color={f.color} roughness={1} metalness={0} />
            </mesh>
          ))}
        </group>
        {/* glow halo */}
        <sprite ref={glow} position={[0, 0.05, 0]} scale={0.22}>
          <spriteMaterial ref={glowMat} map={glowTex} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.2} />
        </sprite>
        <pointLight ref={light} position={[0, 0.07, 0]} color="#ff7a1a" distance={8} decay={2} />
      </group>
    </group>
  );
}

export default function SmokeScene(refs: SceneRefs & { theme?: RoomTheme }) {
  const originRef = useRef<[number, number, number]>([1.5, GROUP_Y + PAPER_MAX, 0]);
  const theme = refs.theme ?? ROOMS[0];
  const { ambient, key, fill } = theme.lights;
  return (
    <Canvas camera={{ position: [0, 0.2, 7], fov: 42 }} gl={{ antialias: true, alpha: true }} dpr={[1, 2]}>
      <ambientLight intensity={ambient.intensity} color={ambient.color} />
      <directionalLight position={key.position} intensity={key.intensity} color={key.color} />
      <directionalLight position={fill.position} intensity={fill.intensity} color={fill.color} />
      {theme.stars && (
        <Stars radius={80} depth={40} count={3000} factor={3} saturation={0} fade speed={0.6} />
      )}
      <Cigarette
        smokingRef={refs.smokingRef}
        inhalingRef={refs.inhalingRef}
        progressRef={refs.progressRef}
        ashDropRef={refs.ashDropRef}
        originRef={originRef}
      />
      <Smoke3D
        originRef={originRef}
        smokingRef={refs.smokingRef}
        inhalingRef={refs.inhalingRef}
        puffQueueRef={refs.puffQueueRef}
        ringQueueRef={refs.ringQueueRef}
      />
    </Canvas>
  );
}
