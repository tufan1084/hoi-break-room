import type { Metadata } from "next";
import SmokeBreakGame from "./SmokeBreakGame";

export const metadata: Metadata = {
  title: "Smoke Break",
  description:
    "Light up a virtual break, vent what you can't say at work, and watch it dissolve into smoke. Nothing is saved.",
  robots: { index: false, follow: false },
};

export default function SmokeBreakPage() {
  return <SmokeBreakGame />;
}
