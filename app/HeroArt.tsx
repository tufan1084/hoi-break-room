"use client";

// Fills the right side of the header: a glassy dial whose core cycles through the
// games (icon + title), ringed by concentric circles and a pulsing accent glow.
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { GAMES } from "./games";
import { GAME_ICONS } from "./gameIcons";

export default function HeroArt() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((v) => (v + 1) % GAMES.length), 2800);
    return () => clearInterval(id);
  }, []);
  const g = GAMES[i];
  const Icon = GAME_ICONS[g.slug];

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 0.3, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      className="relative mx-auto aspect-square w-full max-w-[300px]"
    >
      <motion.div
        className="absolute inset-8 rounded-full blur-[60px]"
        style={{ background: g.accent }}
        animate={{ opacity: [0.16, 0.3, 0.16], scale: [1, 1.08, 1] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      />
      <div className="absolute inset-0 rounded-full border border-white/10" />
      <div className="absolute inset-9 rounded-full border border-white/[0.06]" />
      <div className="absolute inset-[4.5rem] rounded-full border border-white/[0.04]" />

      <div className="absolute inset-[26%] flex flex-col items-center justify-center gap-2 rounded-full border border-white/10 bg-white/[0.03] backdrop-blur-sm">
        <AnimatePresence mode="wait">
          <motion.span
            key={g.slug}
            initial={{ opacity: 0, scale: 0.5, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.5, y: -10 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            {Icon && <Icon className="text-5xl" style={{ color: g.accent }} />}
          </motion.span>
        </AnimatePresence>
        <AnimatePresence mode="wait">
          <motion.span
            key={g.slug + "-t"}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.45 }}
            className="font-['Bebas_Neue'] text-xs uppercase tracking-[0.15em]"
            style={{ color: g.accent }}
          >
            {g.title}
          </motion.span>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
