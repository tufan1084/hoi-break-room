import type { Metadata } from "next";
import FakeCartGame from "./FakeCartGame";

export const metadata: Metadata = {
  title: "Fake Cart",
  description:
    "A store that looks completely real. Fill your cart, check out, place the order — total spent: $0. Nothing is charged, shipped, or saved.",
  robots: { index: false, follow: false },
};

export default function FakeCartPage() {
  return <FakeCartGame />;
}
