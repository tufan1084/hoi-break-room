"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "framer-motion";
import { generateAlias, VENT_PRESETS, ACKS, BREAK_DURATION_MS, ROOMS, DEFAULT_ROOM } from "./lib";
import { SmokeAudio } from "./audio";
import { trackOpen, trackVent, fetchFeed } from "./track";

const SmokeScene = dynamic(() => import("./SmokeScene"), { ssr: false });
// 3D human character mode — paused for now. Code kept in CharacterScene.tsx.
// const CharacterScene = dynamic(() => import("./CharacterScene"), { ssr: false });

const STRESS_PER_VENT = 16;
const STRESS_PER_DRAG = 9;

type Phase = "idle" | "smoking" | "done";
interface Floaty { id: number; text: string; side: "l" | "r"; dx: number; rise: number; dur: number }
const MAX_FLOATIES = 6;

// Ambient "what others vented today" bubbles. Positioning is computed at render
// time (responsive) from these raw factors, so desktop can fan them out to the
// sides while mobile rises a centred stream up the empty top.
interface Ambient { id: number; text: string; side: "l" | "r"; far: boolean; r1: number; r2: number; dur: number }
const AMBIENT_MAX = 8;
const AMBIENT_INTERVAL = 2400;

const buzz = (ms: number | number[]) => {
  try {
    if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(ms);
  } catch {}
};
const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
const now = () => Date.now();

// Module scope so Math.random stays out of the component body (react-hooks/purity).
const makeFloaty = (id: number, text: string): Floaty => ({
  id,
  text: text.slice(0, 120),
  side: id % 2 === 0 ? "l" : "r",
  dx: Math.round(Math.random() * 36),
  rise: 270 + Math.round(Math.random() * 90),
  dur: 6.5 + Math.random() * 1.5,
});

const makeAmbient = (id: number, text: string): Ambient => {
  // Cycle 4 lanes so BOTH near-the-cigarette and out-on-the-sides always get filled
  // (desktop): 0 near-left, 1 near-right, 2 far-left, 3 far-right.
  const lane = id % 4;
  return {
    id,
    text: text.slice(0, 90),
    side: lane % 2 === 0 ? "l" : "r",
    far: lane >= 2,
    r1: Math.random(), // horizontal factor (offset within its band)
    r2: Math.random(), // vertical factor (start height)
    dur: 9 + Math.random() * 4,
  };
};

// Ambient smoke rising on each side of the scene (denser column of soft puffs).
function SideSmoke({ side }: { side: "l" | "r" }) {
  return (
    <div className={`pointer-events-none absolute inset-y-0 z-[13] w-[34vw] overflow-hidden ${side === "l" ? "left-0" : "right-0"}`}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <motion.div
          key={i}
          className="absolute rounded-full"
          style={{
            width: 210 + i * 26,
            height: 210 + i * 26,
            bottom: -110,
            [side === "l" ? "left" : "right"]: -60 + i * 20,
            background: "radial-gradient(circle, rgba(255,255,255,0.11), rgba(255,255,255,0) 70%)",
            filter: "blur(30px)",
          }}
          initial={{ y: "0vh", opacity: 0 }}
          animate={{
            y: ["0vh", "-114vh"],
            opacity: [0, 0.75, 0.6, 0],
            x: side === "l" ? [0, 20, 8] : [0, -20, -8],
          }}
          transition={{ duration: 12 + i * 2, repeat: Infinity, ease: "easeOut", delay: i * 2.2 }}
        />
      ))}
    </div>
  );
}

export default function SmokeBreakGame() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [alias, setAlias] = useState("…");
  const [elapsedMs, setElapsedMs] = useState(0);
  const [stress, setStress] = useState(100);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Floaty[]>([]);
  const [ack, setAck] = useState<string | null>(null);
  const [ventCount, setVentCount] = useState(0);
  const [breaks, setBreaks] = useState(0);
  const [hasDragged, setHasDragged] = useState(false);
  const [room, setRoom] = useState(DEFAULT_ROOM);
  const [asmrOn, setAsmrOn] = useState(true);
  const [feed, setFeed] = useState<string[]>([]);
  const [ambient, setAmbient] = useState<Ambient[]>([]);
  const [isMobile, setIsMobile] = useState(false);

  const smokingRef = useRef(false);
  const inhalingRef = useRef(false);
  const puffQueueRef = useRef<number[]>([]);
  const ringQueueRef = useRef<number[]>([]);
  const ashDropRef = useRef(0);
  const lastTapRef = useRef(0);
  const progressRef = useRef(0);
  const inhaleStartRef = useRef(0);
  const elapsedRef = useRef(0);
  const fxId = useRef(0);
  const ambId = useRef(0);
  const feedIdxRef = useRef(0);
  const audioRef = useRef<SmokeAudio | null>(null);

  const theme = ROOMS.find((r) => r.id === room) ?? ROOMS[0];

  const secondsLeft = Math.max(0, Math.ceil((BREAK_DURATION_MS - elapsedMs) / 1000));

  const mood =
    stress > 75 ? { face: "😤", label: "Wound up", color: "#ef4444" } :
    stress > 50 ? { face: "😮‍💨", label: "Simmering", color: "#f97316" } :
    stress > 25 ? { face: "😌", label: "Easing off", color: "#f59e0b" } :
    stress > 5  ? { face: "😎", label: "Pretty chill", color: "#84cc16" } :
                  { face: "🧘", label: "Zen achieved", color: "#22c55e" };

  useEffect(() => {
    // Client-only init after mount (keeps SSR HTML matching first client render).
    const stored = Number(localStorage.getItem("hoi_smoke_breaks") || 0);
    const storedRoom = localStorage.getItem("hoi_smoke_room");
    const storedAsmr = localStorage.getItem("hoi_smoke_asmr");
    const asmr = storedAsmr === null ? true : storedAsmr === "1";
    const audio = new SmokeAudio();
    audio.setEnabled(asmr);
    audioRef.current = audio;
    /* eslint-disable react-hooks/set-state-in-effect */
    setAlias(generateAlias());
    if (!Number.isNaN(stored)) setBreaks(stored);
    if (storedRoom && ROOMS.some((r) => r.id === storedRoom)) setRoom(storedRoom);
    setAsmrOn(asmr);
    /* eslint-enable react-hooks/set-state-in-effect */
    return () => audio.dispose();
  }, []);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Track viewport so the ambient feed can lay out differently on phones.
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    smokingRef.current = phase === "smoking";
  }, [phase]);

  const finishBreak = () => {
    inhalingRef.current = false;
    audioRef.current?.stop();
    setPhase("done");
    setBreaks((b) => {
      const n = b + 1;
      try { localStorage.setItem("hoi_smoke_breaks", String(n)); } catch {}
      return n;
    });
  };

  useEffect(() => {
    if (phase !== "smoking") return;
    const id = setInterval(() => {
      // Holding (inhaling) burns the cigarette faster; released it burns normally.
      elapsedRef.current += inhalingRef.current ? 300 : 100;
      progressRef.current = Math.min(1, elapsedRef.current / BREAK_DURATION_MS);
      setStress((s) => Math.max(0, s - 0.04));
      if (elapsedRef.current >= BREAK_DURATION_MS) {
        elapsedRef.current = BREAK_DURATION_MS;
        setElapsedMs(BREAK_DURATION_MS);
        finishBreak();
      } else {
        setElapsedMs(elapsedRef.current);
      }
    }, 100);
    return () => clearInterval(id);
  }, [phase]);

  // Drift other people's vents up the sides while smoking. Pads with preset lines
  // when the live feed is sparse so the scene never feels empty.
  useEffect(() => {
    if (phase !== "smoking") return;
    const pool = feed.length >= 5 ? feed : [...feed, ...VENT_PRESETS];
    if (pool.length === 0) return;
    feedIdxRef.current = 0;
    const spawn = () => {
      const text = pool[feedIdxRef.current % pool.length];
      feedIdxRef.current += 1;
      const id = ambId.current++;
      setAmbient((a) => [...a, makeAmbient(id, text)].slice(-AMBIENT_MAX));
    };
    const first = setTimeout(spawn, 600);
    const iv = setInterval(spawn, AMBIENT_INTERVAL);
    return () => { clearTimeout(first); clearInterval(iv); };
  }, [phase, feed]);

  const dropStress = (amount: number) => {
    setStress((s) => Math.max(0, s - amount));
  };

  // ── Actions ───────────────────────────────────────────────────────────
  const lightUp = () => {
    elapsedRef.current = 0;
    progressRef.current = 0;
    setElapsedMs(0);
    setStress(100);
    setVentCount(0);
    setMessages([]);
    setAmbient([]);
    setAck(null);
    setHasDragged(false);
    setPhase("smoking");
    audioRef.current?.start();
    audioRef.current?.light();
    buzz(12);
    trackOpen(alias, room);
    // Pull what others vented today so the scene fills with drifting thoughts.
    void fetchFeed().then((f) => setFeed(f));
  };

  const startInhale = () => {
    if (phase !== "smoking") return;
    // Double-tap / double-click anywhere = flick the ash off the tip.
    const t = now();
    if (t - lastTapRef.current < 300) ashDropRef.current++;
    lastTapRef.current = t;
    inhalingRef.current = true;
    inhaleStartRef.current = t;
    setHasDragged(true);
    audioRef.current?.setInhaling(true);
    buzz(8);
  };

  const endInhale = () => {
    if (!inhalingRef.current) return;
    inhalingRef.current = false;
    const held = now() - inhaleStartRef.current;
    // A quick click already inhales hard; holding longer makes it even bigger.
    const strength = Math.min(2, Math.max(0.9, held / 400));
    puffQueueRef.current.push(strength);
    dropStress(STRESS_PER_DRAG * strength);
    audioRef.current?.setInhaling(false);
    audioRef.current?.puff(strength);
    buzz(22);
  };

  const vent = (text: string, source: "typed" | "preset" = "typed") => {
    const t = text.trim();
    if (!t || phase !== "smoking") return;
    trackVent(t, source, alias, room);
    const id = fxId.current++;
    const f = makeFloaty(id, t);
    // Keep only the most recent few so a burst never turns into an unreadable pile.
    setMessages((m) => [...m, f].slice(-MAX_FLOATIES));
    setInput("");
    setVentCount((v) => v + 1);
    dropStress(STRESS_PER_VENT);
    puffQueueRef.current.push(1.25);
    audioRef.current?.puff(1.1);
    buzz([14, 30, 14]);
    const line = pick(ACKS);
    setAck(line);
    window.setTimeout(() => setAck((cur) => (cur === line ? null : cur)), 1600);
  };

  const blowRing = () => {
    if (phase !== "smoking") return;
    ringQueueRef.current.push(1.15);
    audioRef.current?.ring();
    buzz([10, 24]);
  };

  const selectRoom = (id: string) => {
    setRoom(id);
    try { localStorage.setItem("hoi_smoke_room", id); } catch {}
  };

  const cycleRoom = () => {
    const i = ROOMS.findIndex((r) => r.id === room);
    selectRoom(ROOMS[(i + 1) % ROOMS.length].id);
  };

  const toggleAsmr = () => {
    setAsmrOn((on) => {
      const next = !on;
      audioRef.current?.resume();
      audioRef.current?.setEnabled(next);
      try { localStorage.setItem("hoi_smoke_asmr", next ? "1" : "0"); } catch {}
      return next;
    });
  };


  // ── Render ────────────────────────────────────────────────────────────
  return (
    <div className="fixed inset-0 z-[100] overflow-hidden bg-black font-['Barlow'] text-white select-none">
      {/* atmosphere behind the 3D canvas — re-skinned per room */}
      <div className="absolute inset-0 transition-[background] duration-700" style={{ background: theme.bg }} />
      <div
        className="pointer-events-none absolute -top-24 right-[12%] h-[460px] w-[460px] rounded-full opacity-[0.14] blur-[130px] transition-colors duration-700"
        style={{ background: theme.glow }}
      />
      <div className="pointer-events-none absolute inset-0 z-[21] [box-shadow:inset_0_0_220px_60px_rgba(0,0,0,0.78)]" />
      {/* top/bottom scrims so the corner UI stays legible over the scene */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[15] h-24 bg-linear-to-b from-black/55 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[15] h-44 bg-linear-to-t from-black/65 to-transparent" />

      <svg width="0" height="0" className="absolute" aria-hidden>
        <filter id="smoke-rough">
          <feTurbulence type="fractalNoise" baseFrequency="0.01 0.014" numOctaves={2} seed={7} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale={3} />
        </filter>
      </svg>

      {/* 3D scene — click/hold anywhere to take a drag */}
      <div
        onPointerDown={startInhale}
        onPointerUp={endInhale}
        onPointerLeave={endInhale}
        onPointerCancel={endInhale}
        className="absolute inset-0 z-10 cursor-pointer touch-none"
      >
        <SmokeScene smokingRef={smokingRef} inhalingRef={inhalingRef} puffQueueRef={puffQueueRef} ringQueueRef={ringQueueRef} ashDropRef={ashDropRef} progressRef={progressRef} theme={theme} />
      </div>

      {/* a little ambient smoke rising on both sides */}
      {phase === "smoking" && (
        <>
          <SideSmoke side="l" />
          <SideSmoke side="r" />
        </>
      )}

      {/* ambient feed — what OTHERS vented today. Desktop fans them out beside the
          cigarette; mobile rises a centred stream that fills the empty top. Dimmer
          than your own message, which stays bright & central (priority). */}
      <div className="pointer-events-none absolute inset-0 z-[16]">
        <AnimatePresence>
          {ambient.map((a) => {
            const off = a.far ? `${Math.round(22 + a.r1 * 12)}vw` : `${Math.round(46 + a.r1 * 90)}px`;
            const style: CSSProperties = isMobile
              ? { top: `${12 + a.r2 * 24}%`, left: "50%" } // centred stream in the empty upper area
              : a.side === "l"
                ? { top: `${14 + a.r2 * 58}%`, right: "50%", marginRight: off }
                : { top: `${14 + a.r2 * 58}%`, left: "50%", marginLeft: off };
            const shift = isMobile ? "-50%" : 0; // centre horizontally on mobile
            return (
              <motion.div
                key={a.id}
                initial={{ opacity: 0, x: shift, y: 34 }}
                animate={{ opacity: [0, 0.55, 0.55, 0], x: shift, y: [34, -30, -150, -240] }}
                exit={{ opacity: 0 }}
                transition={{ duration: a.dur, ease: "easeOut", times: [0, 0.16, 0.72, 1] }}
                onAnimationComplete={() => setAmbient((xs) => xs.filter((x) => x.id !== a.id))}
                className="absolute"
                style={style}
              >
                <div className="max-w-[62vw] rounded-2xl border border-white/[0.06] bg-black/30 px-3 py-1.5 text-center text-xs leading-snug text-white/45 shadow-md backdrop-blur-sm sm:max-w-[190px] sm:text-left">
                  {a.text}
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* vent messages — chat bubbles that float UP beside the cigarette, fanning out left/right */}
      <div className="pointer-events-none absolute bottom-[24%] left-1/2 top-[20%] z-20 w-[min(80vw,480px)] -translate-x-1/2">
        <AnimatePresence>
          {messages.map((m) => (
            <motion.div
              key={m.id}
              initial={{ opacity: 0, y: 30, scale: 0.94 }}
              animate={{
                opacity: [0, 1, 1, 0],
                y: [30, 0, -m.rise * 0.63, -m.rise],
                x: m.side === "l" ? [0, -6, -18, -30] : [0, 6, 18, 30],
                scale: [0.94, 1, 1, 0.98],
              }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: m.dur, ease: "easeOut", times: [0, 0.12, 0.72, 1] }}
              onAnimationComplete={() => setMessages((ms) => ms.filter((x) => x.id !== m.id))}
              className={`absolute bottom-0 ${m.side === "l" ? "left-0" : "right-0"}`}
              style={m.side === "l" ? { marginLeft: m.dx } : { marginRight: m.dx }}
            >
              <div className="max-w-[220px] rounded-2xl rounded-bl-sm border border-[#FD5A07]/25 bg-black/45 px-3.5 py-2 text-sm font-medium leading-snug text-white shadow-[0_2px_22px_rgba(0,0,0,0.45)] ring-1 ring-[#FD5A07]/10 backdrop-blur-md">
                {m.text}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* top bar — consistent pill controls */}
      <div className="absolute left-0 top-0 z-30 flex w-full items-center justify-between gap-2 px-4 py-4 text-sm sm:px-6">
        <div className="flex items-center gap-2">
          <Link href="/" className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-white/70 backdrop-blur transition-colors hover:border-white/25 hover:text-white">
            ← Break Room
          </Link>
          {phase === "smoking" && (
            <button
              onClick={cycleRoom}
              title="Change scenery"
              className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-white/70 backdrop-blur transition-colors hover:border-[#FD5A07]/50 hover:text-white"
            >
              <span>{theme.emoji}</span>
              <span className="hidden sm:inline">{theme.label}</span>
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          {phase === "smoking" && (
            <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 backdrop-blur">
              <motion.span key={mood.face} initial={{ scale: 0.6 }} animate={{ scale: 1 }} className="text-base leading-none">{mood.face}</motion.span>
              <span className="hidden text-white/75 sm:inline">{mood.label}</span>
              <span className="tabular-nums text-white/45">
                {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
              </span>
            </div>
          )}
          <button
            onClick={toggleAsmr}
            title={asmrOn ? "Mute ASMR" : "Play ASMR"}
            aria-label={asmrOn ? "Mute ASMR" : "Play ASMR"}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 backdrop-blur transition-colors hover:border-[#FD5A07]/50"
          >
            {asmrOn ? "🔊" : "🔇"}
          </button>
          <span className="hidden rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-white/55 backdrop-blur sm:inline">{alias}</span>
        </div>
      </div>

      {/* statutory-style health warning — desktop only here (bottom-left corner).
          On mobile it lives inside the bottom controls, pack-style (see below). */}
      {phase === "smoking" && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.5 }}
          className="pointer-events-none absolute bottom-4 left-4 z-20 hidden sm:block"
        >
          <div className="flex items-center gap-2 rounded-md border border-amber-400/45 bg-amber-950/40 px-3 py-1.5 shadow-[0_0_18px_rgba(251,191,36,0.18)] backdrop-blur">
            <span className="text-sm leading-none">⚠️</span>
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-amber-200/90 sm:text-[11px]">
              Smoking is injurious to health
            </span>
          </div>
        </motion.div>
      )}

      {/* suggested lines — LEFT panel (desktop; mobile uses the bottom scroller) */}
      {phase === "smoking" && (
        <div className="absolute left-4 top-1/2 z-30 hidden w-[min(52vw,224px)] -translate-y-1/2 sm:left-6 sm:block">
          <div className="rounded-2xl border border-white/10 bg-black/25 p-3 shadow-xl backdrop-blur-md">
            <span className="mb-2 block px-1 text-[11px] uppercase tracking-widest text-white/40">Need a line?</span>
            <div data-lenis-prevent className="flex max-h-[44vh] flex-col gap-1.5 overflow-y-auto pr-1">
              {VENT_PRESETS.map((p) => (
                <button
                  key={p}
                  onClick={() => vent(p, "preset")}
                  className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-left text-xs text-white/70 transition-colors hover:border-[#FD5A07]/50 hover:bg-white/[0.08] hover:text-white"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* drag hint — centred below the cigarette until the first drag */}
      {phase === "smoking" && !hasDragged && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 1, 0.5] }}
          transition={{ duration: 2.2, repeat: Infinity }}
          className="pointer-events-none absolute bottom-[22%] left-1/2 z-20 -translate-x-1/2 rounded-full bg-black/30 px-3 py-1 text-sm text-white/55 backdrop-blur"
        >
          hold anywhere to take a drag 💨
        </motion.div>
      )}

      {/* tricks — RIGHT panel (desktop; mobile uses the ring button by the input) */}
      {phase === "smoking" && (
        <div className="absolute right-4 top-1/2 z-30 hidden -translate-y-1/2 sm:right-6 sm:block">
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-white/10 bg-black/25 p-3 shadow-xl backdrop-blur-md">
            <span className="text-[11px] uppercase tracking-widest text-white/40">Tricks</span>
            <button
              onClick={blowRing}
              aria-label="Blow a smoke ring"
              className="flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-white/5 text-2xl transition-transform hover:scale-110 hover:border-[#FD5A07]/50 active:scale-95"
            >
              🍩
            </button>
            <span className="text-[10px] text-white/40">blow a ring</span>
          </div>
        </div>
      )}

      {/* vent controls */}
      {phase === "smoking" && (
        <div className="absolute inset-x-0 bottom-0 z-30 px-5 pb-6">
          <div className="mx-auto max-w-xl">
            {/* mobile health warning — pack-style, above the controls (desktop has it bottom-left) */}
            <div className="mb-2 flex justify-center sm:hidden">
              <div className="flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-950/40 px-2.5 py-1 shadow-[0_0_14px_rgba(251,191,36,0.15)] backdrop-blur">
                <span className="text-xs leading-none">⚠️</span>
                <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-amber-200/90">Smoking is injurious to health</span>
              </div>
            </div>

            {/* mobile preset chips — horizontal scroll (desktop uses the left panel) */}
            <div className="mb-3 flex gap-2 overflow-x-auto pb-1 sm:hidden">
              {VENT_PRESETS.map((p) => (
                <button
                  key={p}
                  onClick={() => vent(p, "preset")}
                  className="shrink-0 whitespace-nowrap rounded-full border border-white/10 bg-black/35 px-3 py-1.5 text-xs text-white/75 backdrop-blur"
                >
                  {p}
                </button>
              ))}
            </div>

            <div className="mb-2 h-5 text-center">
              <AnimatePresence>
                {ack && (
                  <motion.span key={ack} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-sm font-semibold text-[#FD5A07]">
                    {ack}
                  </motion.span>
                )}
              </AnimatePresence>
            </div>

            <div className="flex items-center gap-2">
              <form onSubmit={(e) => { e.preventDefault(); vent(input); }} className="flex flex-1 items-center gap-2 rounded-full border border-white/10 bg-black/40 px-4 py-2 backdrop-blur">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  maxLength={120}
                  placeholder="Say the thing you can't say at work…"
                  className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-white/35 focus:outline-none"
                />
                <button type="submit" className="shrink-0 rounded-full bg-[#FD5A07] px-4 py-1.5 text-sm font-semibold text-black transition-opacity hover:opacity-90">
                  Exhale 💨
                </button>
              </form>
              {/* mobile smoke-ring button (desktop uses the Tricks panel) */}
              <button
                type="button"
                onClick={blowRing}
                aria-label="Blow a smoke ring"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-black/40 text-xl backdrop-blur transition-transform active:scale-95 sm:hidden"
              >
                🍩
              </button>
            </div>
            <p className="mt-2 text-center text-[11px] text-white/30">Nothing you type is saved or sent. It rises, then it&apos;s gone.</p>
          </div>
        </div>
      )}

      {/* idle overlay */}
      <AnimatePresence>
        {phase === "idle" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/40 px-6 text-center backdrop-blur-sm">
            <span className="eyebrow-text uppercase tracking-[0.2em] text-[#FD5A07]">Smoke Break</span>
            <h1 className="mt-3 font-['Bebas_Neue'] text-5xl uppercase leading-none tracking-[0.01em] sm:text-6xl">Step outside.</h1>
            <p className="description mt-4 max-w-sm text-white/60">Light up, hold to take a drag, and vent whatever&apos;s eating you. Watch your stress literally go up in smoke.</p>

            {/* pick your spot */}
            <div className="mt-8 flex flex-col items-center gap-2">
              <span className="text-[11px] uppercase tracking-widest text-white/40">Pick your spot</span>
              <div className="flex flex-wrap justify-center gap-2">
                {ROOMS.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => selectRoom(r.id)}
                    className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors ${
                      room === r.id
                        ? "border-[#FD5A07] bg-[#FD5A07]/15 text-white"
                        : "border-white/10 bg-white/5 text-white/60 hover:border-white/30 hover:text-white"
                    }`}
                  >
                    <span>{r.emoji}</span>
                    <span>{r.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <button onClick={lightUp} className="mt-8 rounded bg-[#FD5A07] px-8 py-3 font-['Bebas_Neue'] text-lg uppercase tracking-wider text-white transition-all duration-300 hover:scale-105 hover:shadow-[0_0_25px_rgba(253,90,7,0.5)]">
              Light up
            </button>
            {breaks > 0 && <p className="mt-5 font-['Barlow'] text-xs text-white/35">Breaks taken on this device: {breaks}</p>}
          </motion.div>
        )}
      </AnimatePresence>

      {/* done overlay */}
      <AnimatePresence>
        {phase === "done" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/55 px-6 text-center backdrop-blur-sm">
            <motion.div initial={{ scale: 0.7 }} animate={{ scale: 1 }} className="text-6xl">😮‍💨</motion.div>
            <h2 className="mt-2 font-['Bebas_Neue'] text-5xl uppercase leading-none tracking-[0.01em] sm:text-6xl">Break&apos;s over.</h2>
            <p className="description mt-4 text-white/80">
              Stress released: <span className="font-semibold text-[#22c55e]">{Math.round(100 - stress)}%</span>
              {ventCount > 0 && <> · {ventCount} thing{ventCount === 1 ? "" : "s"} let out</>}
            </p>
            <p className="description mt-1 text-sm text-white/45">0 cigarettes actually smoked. Nothing was saved.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <button onClick={lightUp} className="rounded bg-[#FD5A07] px-7 py-3 font-['Bebas_Neue'] text-lg uppercase tracking-wider text-white transition-all hover:scale-105 hover:shadow-[0_0_25px_rgba(253,90,7,0.5)]">
                Another break
              </button>
              <Link href="/" className="rounded border border-white px-7 py-3 font-['Bebas_Neue'] text-lg uppercase tracking-wider text-white transition-colors hover:bg-white hover:text-[#100702]">
                Back to Break Room
              </Link>
            </div>
            <p className="mt-6 font-['Barlow'] text-xs text-white/35">Breaks taken on this device: {breaks}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
