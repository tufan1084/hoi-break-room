"use client";

import { motion } from "framer-motion";
import { GAMES } from "./games";

export default function SectionLabel() {
  const live = GAMES.filter((g) => g.status === "live").length;
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.28, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className="mb-6 flex items-center gap-3"
    >
      <span className="h-[2px] w-8 shrink-0 bg-white/25" />
      <span className="eyebrow-text uppercase text-white/45">Choose your game</span>
      <span className="eyebrow-text rounded-full border border-white/10 px-2.5 py-0.5 text-white/40">
        {live} live
      </span>
    </motion.div>
  );
}
