// Real product photos from Wikimedia Commons — free, no API key, CORS-friendly
// (origin=*). Searches Commons for a bitmap matching the product and returns a
// ~600px thumbnail URL. Results are cached (and in-flight requests de-duped) so
// each product is fetched at most once. Returns null on miss → caller shows a tile.

const cache = new Map<string, string | null>();
const inflight = new Map<string, Promise<string | null>>();

export function imageQuery(name: string, brand?: string): string {
  return `${brand ? brand + " " : ""}${name}`.trim();
}

interface WImageInfo { thumburl?: string }
interface WPage { imageinfo?: WImageInfo[] }
interface WResp { query?: { pages?: Record<string, WPage> } }

export function searchImage(query: string, signal?: AbortSignal): Promise<string | null> {
  if (cache.has(query)) return Promise.resolve(cache.get(query) ?? null);
  const existing = inflight.get(query);
  if (existing) return existing;

  const url =
    "https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*" +
    "&generator=search&gsrnamespace=6&gsrlimit=1&prop=imageinfo&iiprop=url&iiurlwidth=600" +
    `&gsrsearch=${encodeURIComponent(query + " filetype:bitmap")}`;

  const p = fetch(url, { signal })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error("bad status"))))
    .then((j: WResp) => {
      const pages = j.query?.pages;
      const first = pages ? Object.values(pages)[0] : undefined;
      const thumb = first?.imageinfo?.[0]?.thumburl ?? null;
      cache.set(query, thumb);
      inflight.delete(query);
      return thumb;
    })
    .catch(() => {
      cache.set(query, null);
      inflight.delete(query);
      return null;
    });

  inflight.set(query, p);
  return p;
}

// Try queries in order (specific → broad) and return the first real photo, so a
// product always gets *some* relevant image (e.g. "Azimut Grande 36M" → "yacht").
export async function searchImageCascade(queries: string[], signal?: AbortSignal): Promise<string | null> {
  for (const q of queries) {
    if (!q) continue;
    const u = await searchImage(q, signal);
    if (u) return u;
  }
  return null;
}
