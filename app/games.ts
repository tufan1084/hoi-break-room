// Central registry of Break Room games.
// Adding a new game = add one entry here + a folder at app/<slug>/.
// The hub page (app/page.tsx) renders cards straight from this list.

export interface GameMeta {
  slug: string;
  title: string;
  tagline: string;
  description: string;
  emoji: string;
  accent: string; // hex, used for the card glow/accent
  status: "live" | "soon";
}

export const GAMES: GameMeta[] = [
  {
    slug: "smoke-break",
    title: "Smoke Break",
    tagline: "Step out. Vent. Let it rise.",
    description:
      "Light up a virtual break, type the thing you can't say at work, and watch it dissolve into smoke. Nothing is saved.",
    emoji: "🚬",
    accent: "#FD5A07",
    status: "live",
  },
  {
    slug: "fake-cart",
    title: "Fake Cart",
    tagline: "Buy everything. Spend nothing.",
    description:
      "A store that looks completely real — fill your cart, check out, place the order. Total spent: $0. Therapy complete.",
    emoji: "🛒",
    accent: "#3b82f6",
    status: "live",
  },
];
