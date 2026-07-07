"use client";

import { motion, type Variants } from "framer-motion";

const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.12, delayChildren: 0.05 } },
};
const item: Variants = {
  hidden: { opacity: 0, y: 26 },
  show: { opacity: 1, y: 0, transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] } },
};

export default function Hero() {
  return (
    <motion.div variants={container} initial="hidden" animate="show" className="max-w-2xl">
      {/* eyebrow */}
      <motion.div variants={item} className="mb-4 flex items-center gap-3">
        <span className="h-[2px] w-8 shrink-0 bg-[#FD5A07]" />
        <span className="eyebrow-text uppercase leading-none text-[#FD5A07]">Stress-relief games</span>
      </motion.div>

      {/* headline */}
      <motion.h1
        variants={item}
        className="font-['Bebas_Neue'] font-normal uppercase leading-[0.9] tracking-[0.02em]"
        style={{ fontSize: "clamp(38px, 4.8vw, 78px)" }}
      >
        Take a break.
        <span className="mt-1 block text-white/25">Blow off steam.</span>
      </motion.h1>

      {/* description */}
      <motion.p variants={item} className="description mt-5 max-w-xl text-white/65">
        Short, pointless, oddly satisfying games for when work is too much.
        Nothing here is real. Nothing is saved. Nobody is judging you.
      </motion.p>

      {/* live indicator */}
      <motion.div variants={item} className="mt-6 flex items-center gap-2.5 text-sm text-white/45">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#22c55e] opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-[#22c55e]" />
        </span>
        Open now — pick a game below
      </motion.div>
    </motion.div>
  );
}
