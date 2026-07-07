// Smoke Break — local helpers. Pure, client-safe, no network, no storage of vents.

const ADJECTIVES = [
  "Generous", "Quiet", "Restless", "Salty", "Tired", "Wandering", "Honest",
  "Burnt-out", "Caffeinated", "Sleepy", "Reluctant", "Anonymous", "Grumpy",
  "Hopeful", "Overworked", "Underpaid", "Patient", "Wired",
];

const ANIMALS = [
  "Swallow", "Otter", "Heron", "Fox", "Raven", "Sparrow", "Moth", "Wolf",
  "Cat", "Owl", "Falcon", "Deer", "Pigeon", "Whale", "Crane", "Badger",
  "Lynx", "Hare",
];

// Random throwaway handle, generated on-device. Never sent anywhere.
export function generateAlias(): string {
  const a = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const n = ANIMALS[Math.floor(Math.random() * ANIMALS.length)];
  return `${a} ${n}`;
}

// One-tap rants so people don't even have to type if they don't want to.
export const VENT_PRESETS = [
  "This could've been an email",
  "My manager 'circled back' again",
  "Who booked a 5pm meeting??",
  "I'm wildly underpaid",
  "Reply-all strikes again",
  "'Quick call?' — it's never quick",
  "I need a raise or a nap",
  "Synergy isn't a real word",
];

// Funny one-liners the wall throws back at you after a vent.
export const ACKS = [
  "Felt that.",
  "Big mood.",
  "Noted. 🔥",
  "Valid.",
  "Ugh, same.",
  "Let it out.",
  "Gone. 💨",
  "Yeah, scream it.",
  "The wall heard you.",
  "Breathe it out.",
];

// Length of one "break", in milliseconds. A real smoke break is a few minutes —
// give people time to actually decompress.
export const BREAK_DURATION_MS = 210_000; // 3.5 minutes

// ── Themed rooms ────────────────────────────────────────────────────────────
// Each room re-skins the scene: the full-screen atmosphere (CSS gradient + a
// blurred glow blob) plus the three lights in the 3D canvas. `stars` adds a
// drei starfield (used by outer space). Purely cosmetic, all client-side.
export interface RoomLights {
  ambient: { color: string; intensity: number };
  key: { color: string; intensity: number; position: [number, number, number] };
  fill: { color: string; intensity: number; position: [number, number, number] };
}
export interface RoomTheme {
  id: string;
  label: string;
  emoji: string;
  bg: string; // CSS gradient for the atmosphere layer
  glow: string; // CSS colour for the blurred glow blob
  stars?: boolean;
  lights: RoomLights;
}

export const ROOMS: RoomTheme[] = [
  {
    id: "rooftop",
    label: "Office rooftop",
    emoji: "🏢",
    bg: "linear-gradient(to bottom, #1c130c 0%, #0a0807 55%, #000 100%)",
    glow: "#ffb169",
    lights: {
      ambient: { color: "#fff2e0", intensity: 0.55 },
      key: { color: "#dfe8ff", intensity: 0.9, position: [-3, 6, 5] },
      fill: { color: "#ffd9b0", intensity: 0.35, position: [4, 2, 2] },
    },
  },
  {
    id: "alley",
    label: "Night alley",
    emoji: "🌧️",
    bg: "linear-gradient(to bottom, #10161f 0%, #0a0d12 55%, #000 100%)",
    glow: "#6f9bff",
    lights: {
      ambient: { color: "#bcd0ff", intensity: 0.4 },
      key: { color: "#cfe0ff", intensity: 0.85, position: [-3, 6, 5] },
      fill: { color: "#ff9a5a", intensity: 0.28, position: [4, 2, 2] },
    },
  },
  {
    id: "space",
    label: "Outer space",
    emoji: "🌌",
    bg: "linear-gradient(to bottom, #0b0b1a 0%, #05060f 55%, #000 100%)",
    glow: "#7a6cff",
    stars: true,
    lights: {
      ambient: { color: "#aeb8ff", intensity: 0.35 },
      key: { color: "#d3dbff", intensity: 0.7, position: [-3, 6, 5] },
      fill: { color: "#ff8a3a", intensity: 0.3, position: [4, 2, 2] },
    },
  },
  {
    id: "beach",
    label: "Beach sunset",
    emoji: "🌅",
    bg: "linear-gradient(to bottom, #3a1d16 0%, #1a0c08 55%, #000 100%)",
    glow: "#ff7a4d",
    lights: {
      ambient: { color: "#ffd8bd", intensity: 0.55 },
      key: { color: "#ffd0a0", intensity: 0.95, position: [-3, 6, 5] },
      fill: { color: "#ff6a3a", intensity: 0.4, position: [4, 2, 2] },
    },
  },
];

export const DEFAULT_ROOM = ROOMS[0].id;
