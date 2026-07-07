"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { FiCoffee } from "react-icons/fi";

export default function Nav() {
  return (
    <motion.header
      initial={{ y: -64, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-x-0 top-0 z-50 border-b border-white/[0.06] bg-[#100702]/70 backdrop-blur-md"
    >
      <div className="container mx-auto flex h-16 items-center justify-between">
        <Link href="/" className="group flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FD5A07] text-black shadow-[0_0_18px_rgba(253,90,7,0.4)] transition-transform group-hover:scale-105">
            <FiCoffee className="text-lg" />
          </span>
          <span className="font-['Bebas_Neue'] text-xl uppercase tracking-[0.08em] leading-none">
            The Break Room
          </span>
        </Link>
        <span className="hidden items-center gap-2 text-xs text-white/45 sm:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e]" />
          No sign-up · Free · Nothing saved
        </span>
      </div>
    </motion.header>
  );
}
