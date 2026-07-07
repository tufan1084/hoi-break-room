// Smoke Break → backend analytics (fire-and-forget).
//
// Sends anonymous activity to the HOI backend so the admin panel can see what
// people vent and where breaks are opened from. This is deliberately best-effort:
// every call is wrapped so a slow/absent/erroring backend NEVER affects the game.
// If NEXT_PUBLIC_API_URL is unset (e.g. pure static deploy), tracking is a no-op.

const API = process.env.NEXT_PUBLIC_API_URL || "";

// One anonymous id per browser tab/session so opens + vents can be grouped
// server-side. Not tied to any real identity; regenerated each fresh load.
let sessionId = "";
function getSessionId(): string {
  if (sessionId) return sessionId;
  try {
    sessionId = crypto.randomUUID();
  } catch {
    // Fallback for older engines without crypto.randomUUID
    sessionId = "s-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
  }
  return sessionId;
}

// Coarse location from the visitor's PUBLIC IP (via ipwho.is). Looked up in the
// browser so it works even in local dev (the server sees a loopback IP there).
// Fetched once per session and cached. No IP is stored — only city/country.
type Geo = { city: string; region: string; country: string; countryCode: string };
const EMPTY_GEO: Geo = { city: "", region: "", country: "", countryCode: "" };
let geoPromise: Promise<Geo> | null = null;
function getGeo(): Promise<Geo> {
  if (geoPromise) return geoPromise;
  geoPromise = (async () => {
    try {
      const res = await fetch("https://ipwho.is/");
      const j = await res.json();
      if (j && j.success !== false) {
        return {
          city: (j.city || "").toString().slice(0, 80),
          region: (j.region || "").toString().slice(0, 80),
          country: (j.country || "").toString().slice(0, 80),
          countryCode: (j.country_code || "").toString().slice(0, 4),
        };
      }
    } catch {
      /* best-effort */
    }
    return EMPTY_GEO;
  })();
  return geoPromise;
}

async function send(path: string, body: Record<string, unknown>): Promise<void> {
  if (!API) return;
  try {
    const geo = await getGeo();
    void fetch(`${API}/api/breakroom/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, ...geo, sessionId: getSessionId() }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* never let tracking break the game */
  }
}

/** A user started a smoke break. */
export function trackOpen(alias: string, room: string): void {
  void send("open", { alias, room });
}

/** A user let out a message. `source` = "typed" | "preset". */
export function trackVent(
  text: string,
  source: "typed" | "preset",
  alias: string,
  room: string
): void {
  const t = text.trim();
  if (!t) return;
  void send("vent", { text: t.slice(0, 300), source, alias, room });
}

/**
 * Recent anonymous vents (text only) to drift ambiently around the scene — "what
 * others let out today." Best-effort: returns [] if the backend is unset/absent.
 */
export async function fetchFeed(limit = 40): Promise<string[]> {
  if (!API) return [];
  try {
    const res = await fetch(`${API}/api/breakroom/feed?limit=${limit}`);
    const j = await res.json();
    if (j && j.success && Array.isArray(j.data)) {
      return j.data
        .map((d: { text?: string }) => (d?.text || "").toString().trim())
        .filter(Boolean);
    }
  } catch {
    /* best-effort */
  }
  return [];
}
