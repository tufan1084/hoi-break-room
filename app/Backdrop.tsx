"use client";

// Ambient animated background for the hub: slow-drifting, pulsing brand-colour orbs.
// Purely decorative, sits behind the content.
import { motion } from "framer-motion";

export default function Backdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <motion.div
        className="absolute -top-48 left-1/2 h-[540px] w-[540px] -translate-x-1/2 rounded-full bg-[#FD5A07]/15 blur-[130px]"
        animate={{ scale: [1, 1.15, 1], opacity: [0.55, 0.85, 0.55] }}
        transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute top-1/3 -left-40 h-[400px] w-[400px] rounded-full bg-[#3b82f6]/10 blur-[120px]"
        animate={{ scale: [1, 1.2, 1], x: [0, 50, 0] }}
        transition={{ duration: 13, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute -bottom-24 right-0 h-[380px] w-[380px] rounded-full bg-[#FD5A07]/10 blur-[120px]"
        animate={{ scale: [1, 1.12, 1], y: [0, -40, 0] }}
        transition={{ duration: 11, repeat: Infinity, ease: "easeInOut" }}
      />
    </div>
  );
}
