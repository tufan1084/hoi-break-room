"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { GAMES } from "./games";
import { GAME_ICONS } from "./gameIcons";

export default function HubGrid() {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
      {GAMES.map((game, i) => {
        const isLive = game.status === "live";
        const Icon = GAME_ICONS[game.slug];

        const card = (
          <motion.div
            initial={{ opacity: 0, y: 34 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 + i * 0.12, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            whileHover={
              isLive
                ? { y: -8, borderColor: game.accent, boxShadow: `0 26px 55px -28px ${game.accent}88` }
                : undefined
            }
            className={`group relative flex h-full min-h-[200px] flex-col overflow-hidden rounded-2xl border p-7 ${
              isLive
                ? "cursor-pointer border-white/10 bg-white/[0.03]"
                : "cursor-not-allowed border-white/5 bg-white/[0.015]"
            }`}
          >
            {/* accent glow — intensifies on hover */}
            <div
              className="pointer-events-none absolute -right-20 -top-20 h-52 w-52 rounded-full opacity-20 blur-3xl transition-all duration-500 group-hover:scale-125 group-hover:opacity-60"
              style={{ background: game.accent }}
            />
            {/* big faint index number */}
            <span className="pointer-events-none absolute right-6 top-4 font-['Bebas_Neue'] text-7xl leading-none text-white/[0.05]">
              {String(i + 1).padStart(2, "0")}
            </span>

            <div className="relative z-10 flex h-full flex-col">
              <div className="flex items-start justify-between">
                <motion.span
                  className="flex h-14 w-14 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05]"
                  animate={{ y: [0, -6, 0] }}
                  transition={{ duration: 4 + i, repeat: Infinity, ease: "easeInOut" }}
                >
                  {Icon && <Icon className="text-3xl" style={{ color: game.accent }} />}
                </motion.span>
                {!isLive && (
                  <span className="eyebrow-text rounded-full border border-white/15 px-3 py-1 uppercase tracking-widest text-white/50">
                    Coming soon
                  </span>
                )}
              </div>

              <h2
                className="mt-6 font-['Bebas_Neue'] uppercase tracking-[0.01em]"
                style={{ fontSize: "clamp(28px, 3vw, 40px)" }}
              >
                {game.title}
              </h2>
              <p className="eyebrow-text mt-1 uppercase tracking-wide" style={{ color: game.accent }}>
                {game.tagline}
              </p>
              <p className="description mt-3 text-white/60">{game.description}</p>

              {isLive && (
                <span
                  className="mt-auto inline-flex items-center gap-2 pt-6 font-['Bebas_Neue'] uppercase tracking-wider"
                  style={{ color: game.accent }}
                >
                  Play
                  <span className="transition-transform duration-300 group-hover:translate-x-1.5">→</span>
                </span>
              )}
            </div>

            {/* bottom accent line that grows in on hover */}
            <span
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] origin-left scale-x-0 transition-transform duration-500 group-hover:scale-x-100"
              style={{ background: `linear-gradient(to right, ${game.accent}, transparent)` }}
            />
          </motion.div>
        );

        return isLive ? (
          <Link key={game.slug} href={`/${game.slug}`} className="h-full">
            {card}
          </Link>
        ) : (
          <div key={game.slug} className="h-full" aria-disabled>
            {card}
          </div>
        );
      })}
    </div>
  );
}
