# The Break Room — project memory

Standalone **stress-relief games** web app. Originally built inside the HOI marketing
site (`HOI web V3/highonv3-frontend/app/break-room/`) and then extracted into this
dedicated project because it's really its own product. No backend — everything is
client-side.

## Tech stack
- **Next.js 16** (App Router, Turbopack) + **React 19** + **TypeScript**
- **Tailwind CSS v4** — note: use `bg-linear-to-*` (NOT the v3 `bg-gradient-to-*`)
- **framer-motion** (animation), **react-icons** (`/fi` Feather, `/fa` Font Awesome)
- **three / @react-three/fiber / @react-three/drei** (the 3D smoke scene)
- **leaflet** (real OpenStreetMap delivery-tracking map in Fake Cart; client-only, ssr:false)
- No Redux, no axios, no backend calls. All state is local/`localStorage`.

## Run
```
npm install
npm run dev      # http://localhost:3000
npm run build    # verifies static build of /, /smoke-break, /fake-cart
```

## Structure & routes
```
app/
  layout.tsx        root layout (dark bg, Barlow font, noindex)
  globals.css       Tailwind import + Google fonts + .container/.description/.eyebrow-text
  page.tsx          "The Break Room" hub  → route: / (server; composes the below)
  Nav.tsx           fixed top nav bar — FiCoffee logo badge + wordmark + "free" pill (client)
  gameIcons.ts      slug → react-icon map (FaSmoking, FiShoppingCart) — replaces emoji on the hub
  Backdrop.tsx      animated ambient bg — drifting/pulsing brand-colour orbs (client)
  Hero.tsx          animated hero (staggered eyebrow/headline/desc + live dot) (client)
  HeroArt.tsx       header right-side "vibe dial" — rings + core cycling game emoji/title (client, lg+)
  SectionLabel.tsx  "Choose your game" divider + live count (client)
  HubGrid.tsx       animated game cards — float emoji, accent hover glow/lift, index no. (client)
  games.ts          game registry (slug/title/tagline/emoji/accent/status)
  smoke-break/      route: /smoke-break
    page.tsx, SmokeBreakGame.tsx, SmokeScene.tsx, Smoke3D.tsx, CharacterScene.tsx, lib.ts
  fake-cart/        route: /fake-cart ("VOID MART")
    page.tsx, FakeCartGame.tsx, lib.ts (catalogue+options), currency.ts (geo/FX),
    imageSearch.ts (Wikimedia photos), DeliveryMap.tsx (Leaflet)
```
Add a game = add an entry to `games.ts` + a folder `app/<slug>/`. HubGrid links to `/<slug>`.

## Design system (kept identical to the HOI site)
- Fonts: **Bebas Neue** for headings (`font-['Bebas_Neue']`, uppercase, `tracking-[0.02em]`),
  **Barlow** for body. Helper classes in `globals.css`: `.container`, `.description`, `.eyebrow-text`.
- Brand orange **`#FD5A07`**, dark **`#100702`**.
- Hero heading scale: `clamp(30px, 4.17vw, 80px)` (matches the HOI hero — don't oversize).
- Eyebrow pattern: a `w-8 h-[2px] bg-[#FD5A07]` bar + `.eyebrow-text uppercase text-[#FD5A07]`.

## Game 1 — Smoke Break (`/smoke-break`)
A cathartic "step outside for a smoke break." Vertical **3D cigarette** (react-three-fiber).
- **Files:** `SmokeBreakGame.tsx` (UI + state + HTML overlay), `SmokeScene.tsx` (the `<Canvas>`
  cigarette + lights), `Smoke3D.tsx` (reusable GPU particle smoke), `audio.ts` (procedural ASMR),
  `lib.ts` (alias, presets, ACKS, `BREAK_DURATION_MS`, `ROOMS` themes). `CharacterScene.tsx` = a
  3D-human variant, **currently paused** (its dynamic import is commented out in `SmokeBreakGame.tsx`).
- **Mechanic:** press/hold anywhere = take a drag → the cigarette **burns fast while held**,
  normal on release (driven by `progressRef` / `elapsedRef` in the timer). Ember color lerps
  dim-red → bright-orange on click. No screen shake, no white flash (both removed on request).
- **Stress**, not a progress bar: starts 100, drops on vent/drag + passive; mood face 😤→🧘 +
  timer shown top-right. The break ends only via the top-left "← Break Room" link or when the
  cigarette burns out (no early-exit button).
- **Cigarette tip (important, iterated heavily):** white paper (burns down via `progressRef`,
  `BURN_FRACTION` 0.9 — burns down to a short stub so it visibly "finishes") → **flush glowing ember disc** on the paper top (no dark gap) → a
  **realistic ash on a burn-line model** — ash is the *burned material*, filling the gap between the
  descending burn line (`P`) and a **fixed top** (`ashTop` ref, starts at `PAPER_MAX`). So the ember
  eats DOWN, the white paper shrinks, and ash forms **in place as a result of burning** — it never
  grows up past where it started. `ashBody` (unit-height, scaled to `ashTop−P`) uses `makeAshGeometry`
  — a **lumpy, tapered, CLOSED** cylinder with jittered vertices (no hollow "hole"; crumblier toward the
  tip) — mapped with `makeAshTexture` (**grey with lots of black char**: mottled grey highlights, dense
  black patches/flecks, near-black tip). `ashCap` = a small **charred crumb** at the tip. A **glowing
  ember-ring torus** (`emberRing`, emissive, brightens on inhale) sits at the paper→ash burn line. All
  driven each frame. **Auto-drops** on its own once `ashTop − P > AUTO_DROP_H` (0.5); **double-tap/click** also flicks
  it off: `ashTop` drops to the burn line (attached ash vanishes) and a **clump crumbles into grey grit**
  — `FLAKES` (18 tiny dodecahedrons in `fallGroup`), each with its own scatter velocity + spin + gravity,
  converted to tip-local via inverted `tip.getWorldQuaternion` so it falls off in WORLD space (not into
  the shaft). Ash then reforms below as burning continues. Driven by the `ashDropRef` counter. Speckled
  cork filter
  via a generated CanvasTexture. Slight tilt so the tip is visible. Smoke origin follows the
  burning tip (`originRef`).
- **Vents:** typed/preset rants appear as **chat bubbles that float up and fan out left/right**
  (`makeFloaty` gives each a side + random `dx`/`rise`/`dur`; x drifts outward as they rise so
  same-side ones never stack). Capped at `MAX_FLOATIES` (6, oldest dropped) so a preset-spam burst
  stays readable; no per-bubble alias label (alias is in the top bar). The user's OWN bubble is
  brand-accented (orange border/ring, brighter) so it reads as the "current" message with priority.
- **Ambient today-feed:** on light-up the game GETs `/api/breakroom/feed` (`fetchFeed` in `track.ts`)
  — today's anonymous vent **texts** (backfilled with recent ones if today is quiet; padded with
  `VENT_PRESETS` if still <5). A spawner (`AMBIENT_INTERVAL` 2.4s) drips them as **dim** bubbles
  (capped `AMBIENT_MAX` 8). Placement is **responsive**, computed at render from `makeAmbient`'s raw
  `r1/r2/far` + an `isMobile` (`matchMedia ≤639px`) flag: **desktop** cycles 4 lanes (near-L, near-R,
  far-L, far-R) fanning out beside the cigarette (near ~46–136px, far ~22–34vw from centre via
  `right/left:50%`+margin); **mobile** rises a **centred stream up the empty top** (`x:"-50%"`,
  `max-w-[62vw]`) so the page never looks empty. Plus subtle **`SideSmoke`** plumes (blurred rising
  radial-gradient blobs, 6/side) on both sides. Vents ARE tracked to the backend, raw text expires 3d.
- **Layout (organised):** top bar = consistent **pill controls** (back + room chip left; combined
  mood+timer pill, ASMR toggle, alias right). Suggested rant chips live in a **left glass panel**
  ("Need a line?"); the 🍩 smoke-ring lives in a **right glass panel** ("Tricks") that mirrors it for
  balance. Top/bottom **scrims** keep corner UI legible over the 3D scene. **Mobile (`<sm`):** both
  side panels are hidden (they'd cover the cigarette) — presets become a **horizontal scroll strip**
  above the input, the ring is a **round button beside the input**, and the warning sits **pack-style
  just above the preset chips** (inside the bottom controls; bottom-left on desktop). The ambient
  today-feed also shows on mobile as a centred stream (see above).
- **Health warning:** an **amber-highlighted** statutory strip ("⚠️ Smoking is injurious to health").
  Desktop: floats at the **bottom-left corner** (`hidden sm:block`). Mobile: a compact copy inside the
  bottom controls, above the preset chips. Purely cosmetic, `pointer-events-none` (desktop one).
- **Themed rooms** (`ROOMS` in `lib.ts`): each re-skins the atmosphere (CSS gradient `theme.bg` +
  glow) **and** the 3 canvas lights (`theme.lights`); `space` adds a drei `<Stars>` field. Picked
  on the idle overlay ("Pick your spot") and cycled mid-break via the top-bar chip. Persisted in
  `localStorage` `hoi_smoke_room`. Add a room = one entry in `ROOMS`.
- **ASMR audio** (`audio.ts`, `SmokeAudio` class): **prefers real recorded samples** from
  `public/sounds/*.mp3` (see that README) and **falls back to synthesis** per-sound if a file is
  missing. Synth is tuned to a *soft cigarette draw*, NOT a bonfire: a breathy sizzle bed + very
  sparse granular pops that only rise while inhaling (`level²`, near-silent at rest) — earlier
  louder/denser crackle read as a campfire, so keep it subtle. Plus moving-wind ambient, two-scratch
  lighter, exhale `puff(strength)`, ring `ring()`. AudioContext built lazily on first gesture
  (`lightUp`). 🔊 toggle in the top bar; pref in `hoi_smoke_asmr`. Created/disposed in mount effect.
- **Smoke ring / donut** (🍩 button, bottom-right): `blowRing()` pushes to `ringQueueRef` →
  `Smoke3D.ring()` seeds 36 particles on a circle that rise + slowly widen with ~0 turbulence so
  the hole holds. First-time "blow a ring" hint until used.

## Game 2 — Fake Cart (`/fake-cart`, "VOID MART")
A store that looks 100% real but charges/ships/saves nothing. Rebuilt as an "advanced" store.
- **Files:** `FakeCartGame.tsx` (UI/state), `lib.ts` (`PRODUCTS` catalogue + options + helpers),
  `currency.ts` (geo/FX/format), `DeliveryMap.tsx` (Leaflet tracking, client-only).
- **Catalogue = curated luxury + fetched everyday** (`products` state). Curated `PRODUCTS` (`lib.ts`):
  Supercars, Motorbikes, Private Jets, Yachts, Real Estate, Watches, Electronics, Fashion, Home,
  Experiences — realistic **USD base prices** + per-product **options** (`ProductOption` — Trim/Storage/
  Colour, each choice a USD `delta`). `generateCatalogue()` procedurally builds **~840 plausible
  products** (brand × generic type across ~17 categories — phones, laptops, cameras, TVs, sneakers,
  watches, gaming, appliances, fashion, toys…; deterministic, no random so SSR matches). On mount
  `fetchEverydayProducts()` also merges **DummyJSON** (~194 real products w/ their own photos, `image`
  field). Total **~1,080 products**. The grid **paginates** (`PER_PAGE` 48, "Load more") — resets on
  category/search change — so 1000+ items stay fast and don't fire 1000 image requests at once. (True
  50k-scale needs a paid dataset + image API key.) `deal(p)` adds deterministic rating/reviews/disc%/MRP.
- **Product photos:** everyday items use their DummyJSON `image` directly; luxury uses **Wikimedia
  Commons** via `imageSearch.ts` — `searchImageCascade(productQueries(p))` tries **specific → broad
  keywords → category** (so "Azimut Grande 36M" → a real yacht photo, never a bare emoji). Keyless
  (`origin=*`), cached + in-flight de-duped. Colour swatches re-query with the colour. Emoji tile is
  last-resort only.
- **Currency + location (`currency.ts`) — fully automatic, no manual picker:** instant guess from the
  **browser locale** (`detectCurrency`), refined by `ipwho.is`. NOTE: ipwho.is now **omits `currency`**,
  so currency is derived from its **`country_code`** via `currencyForRegion` (IN→₹) — this was the "stuck
  in USD in India" bug. `open.er-api.com` gives USD→X rates with a **built-in `FALLBACK_RATES`** table so
  conversion always works. Header shows a **read-only location badge** (city · currency); all prices flow
  through `fmt(usd) = formatMoney(usd, cur, rate)` (`Intl`).
- **Store UI:** Amazon/Flipkart-style **sticky header** (VOIDMART logo, search, currency, cart badge) +
  scrollable category bar; product cards show discount badge, rating chip, price + struck MRP + %-off.
- **Advanced cart:** clicking a product opens a **quick-view modal** (`QuickView`, no scroll) to pick
  options + qty (price updates live), **Add to cart** or **Buy now**. **Colour swatches re-fetch a
  colour-matched photo** (`useVariantImage`). Fulfilment copy is **per-category** (`fulfillment()` — a
  private island isn't "30-day returns"). No-option cards show an **inline qty stepper** once added (so
  adding gives visible feedback). Cart is keyed by product **+ option combo** (`lineKey`) → variants are
  separate lines. Flow: store → cart drawer → checkout → **order tracking**.
- **Order tracking (`DeliveryMap`, `view === "done"`):** a **real OpenStreetMap** styled like a live
  quick-commerce tracker (Swiggy/Blinkit/Uber) — **light Carto Voyager tiles** (Google-Maps-like) via
  Leaflet, centred on the shopper's location. **Circular badge markers** (`badgeIcon`): 🏪 store, a
  **pulsing** 🏠 home (Tailwind `animate-ping` ring), and a 🛵 courier badge. The courier drives a
  **real OSRM road route** (fallback: straight line) from a hyperlocal 🏪 store (~3 km) to the door over
  ~60s along a **white-cased brand-orange "travelled" path** over a muted grey planned road. `fitBounds`
  uses `paddingBottomRight` so the route clears the bottom status card. Swiggy/Uber-style card (ETA,
  status steps, courier name/rating). rAF timestamp drives the animation (no `Date.now`). Total charged
  is always `fmt(0)`; only an anonymous local **USD** "not-spent" tally (`hoi_fakecart_saved_usd`) persists.
- **Scroll lock:** `<html>`+`<body>` overflow frozen while the cart drawer, quick-view, or tracking is open.

## Conventions & gotchas
- **Client-only 3D / maps:** scenes and the Leaflet `DeliveryMap` are loaded with
  `next/dynamic({ ssr: false })` (Leaflet touches `window`; `leaflet/dist/leaflet.css` is imported in the
  component). Marker icons are emoji `divIcon`s (avoids Leaflet's broken default-icon bundler paths).
- **External calls (fake-cart):** `ipwho.is` (geo/currency), `open.er-api.com` (FX), `router.project-osrm.org`
  (route), `commons.wikimedia.org` (product photos) — all free/no-key, each with a graceful fallback
  (locale currency, `FALLBACK_RATES`, straight-line route, emoji tile).
- **ESLint (React Compiler rules):** imperative three.js code that reads/mutates buffers during
  render/`useFrame` trips `react-hooks/refs` / `react-hooks/immutability` — `Smoke3D.tsx` disables
  the specific rule at the top with a comment. `Date.now()`/`Math.random()` in a component body
  trip `react-hooks/purity`; keep them in module scope or a `const now = () => Date.now()` helper.
  Client-only init that must run post-mount (localStorage/random alias) uses a targeted
  `eslint-disable react-hooks/set-state-in-effect` — that rule fires inconsistently, so a
  disable there may show as "unused" (a warning, not a build error).
- **No backend / no images config needed** (fake-cart uses plain `<img>`, not `next/image`).
- Always keep `tsc --noEmit` and `eslint` clean before finishing.

## History / status
- Extracted from `HOI web V3` on 2026-06-30. Both games build clean (static).
- 3D "real human" model was tried (three.js Soldier = too army; CesiumMan = globe-headed mascot);
  paused. If revisited, drop a proper rigged `.glb` (e.g. Ready Player Me) into `public/` and point
  `CharacterScene.tsx` at it, then re-enable the toggle in `SmokeBreakGame.tsx`.
- The originals may still exist in the HOI web project unless later deleted.
