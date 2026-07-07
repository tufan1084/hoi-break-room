"use client";

// Real delivery tracking: an OpenStreetMap (Carto dark) map centred on the
// shopper's detected location, with a courier that drives a real road route from
// a nearby "store" to their door, plus a Swiggy/Uber-style status card.
// Loaded only client-side (parent imports it with ssr:false).
import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

type LL = [number, number]; // [lat, lng]
const DURATION_MS = 120_000; // courier reaches the door in ~2 min (slow, calming pace)

interface Props {
  lat: number;
  lng: number;
  city: string;
  courierName: string;
  vehicle: string;
  rating: number;
  itemCount: number;
}

// Circular badge marker (quick-commerce style) — pass the inner HTML + box size.
const badgeIcon = (size: number, inner: string) =>
  L.divIcon({ html: inner, className: "", iconSize: [size, size], iconAnchor: [size / 2, size / 2] });

function haversine(a: LL, b: LL) {
  const R = 6371;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const la1 = (a[0] * Math.PI) / 180;
  const la2 = (b[0] * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

const STEPS = [
  { label: "Order confirmed", at: 0 },
  { label: "Picked up", at: 0.12 },
  { label: "On the way", at: 0.22 },
  { label: "Delivered", at: 1 },
];

export default function DeliveryMap({ lat, lng, city, courierName, vehicle, rating, itemCount }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [prog, setProg] = useState(0);

  useEffect(() => {
    if (!boxRef.current) return;
    let cancelled = false;
    let raf = 0;

    const dest: LL = [lat, lng];
    const store: LL = [lat + 0.032, lng + 0.04]; // a "dark store" a few km away (a longer, bigger route)

    const map = L.map(boxRef.current, {
      zoomControl: false,
      attributionControl: true,
      scrollWheelZoom: false,
    }).setView(dest, 14);

    // Clean, real Google-Maps-like light basemap (roads, parks, labels).
    L.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png", {
      subdomains: "abcd",
      maxZoom: 20,
      attribution: '&copy; OpenStreetMap &copy; CARTO',
    }).addTo(map);

    // Quick-commerce style markers: shop, pulsing home, and a courier badge.
    const storeIcon = badgeIcon(
      34,
      `<div style="width:34px;height:34px;border-radius:9999px;background:#fff;border:2px solid #111827;box-shadow:0 2px 6px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;font-size:17px;line-height:1">🏪</div>`
    );
    const homeIcon = badgeIcon(
      46,
      `<div style="position:relative;width:46px;height:46px">
         <span class="animate-ping" style="position:absolute;inset:3px;border-radius:9999px;background:rgba(253,90,7,.28)"></span>
         <div style="position:absolute;inset:8px;width:30px;height:30px;border-radius:9999px;background:#fff;border:2.5px solid #FD5A07;box-shadow:0 2px 7px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;font-size:16px;line-height:1">🏠</div>
       </div>`
    );
    const courierIcon = badgeIcon(
      42,
      `<div style="width:42px;height:42px;border-radius:9999px;background:#FD5A07;border:2.5px solid #fff;box-shadow:0 5px 12px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;font-size:20px;line-height:1">🛵</div>`
    );
    const deliveredIcon = badgeIcon(
      44,
      `<div style="width:44px;height:44px;border-radius:9999px;background:#16a34a;border:2.5px solid #fff;box-shadow:0 5px 12px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;font-size:22px;line-height:1;color:#fff;font-weight:800">✓</div>`
    );

    L.marker(store, { icon: storeIcon }).addTo(map);
    L.marker(dest, { icon: homeIcon }).addTo(map);
    const courier = L.marker(store, { icon: courierIcon, zIndexOffset: 1000 }).addTo(map);

    // Route: muted planned road under a white-cased brand-orange "travelled" path.
    const fullLine = L.polyline([store, dest], { color: "#64748b", weight: 5, opacity: 0.35, lineCap: "round", lineJoin: "round" }).addTo(map);
    const doneCasing = L.polyline([], { color: "#ffffff", weight: 9, opacity: 0.95, lineCap: "round", lineJoin: "round" }).addTo(map);
    const doneLine = L.polyline([], { color: "#FD5A07", weight: 5, opacity: 1, lineCap: "round", lineJoin: "round" }).addTo(map);

    const animate = (route: LL[]) => {
      // cumulative distances for constant-speed interpolation
      const cum = [0];
      for (let i = 1; i < route.length; i++) cum[i] = cum[i - 1] + haversine(route[i - 1], route[i]);
      const total = cum[cum.length - 1] || 1;

      fullLine.setLatLngs(route);
      // Frame the whole trip, leaving room at the bottom for the status card.
      map.fitBounds(L.latLngBounds(route), { animate: false, paddingTopLeft: [36, 36], paddingBottomRight: [36, 200] });
      setTimeout(() => !cancelled && map.invalidateSize(), 60);

      let start = 0;
      let lastP = -1;
      let lastFit = 0;
      const step = (ts: number) => {
        if (cancelled) return;
        if (!start) start = ts;
        const p = Math.min(1, (ts - start) / DURATION_MS);

        const target = p * total;
        let i = 0;
        while (i < route.length - 1 && cum[i + 1] < target) i++;
        let pt: LL;
        if (i >= route.length - 1) pt = route[route.length - 1];
        else {
          const seg = cum[i + 1] - cum[i] || 1;
          const t = (target - cum[i]) / seg;
          pt = [route[i][0] + (route[i + 1][0] - route[i][0]) * t, route[i][1] + (route[i + 1][1] - route[i][1]) * t];
        }
        courier.setLatLng(pt);
        const travelled = [...route.slice(0, i + 1), pt];
        doneCasing.setLatLngs(travelled);
        doneLine.setLatLngs(travelled);

        // Auto-zoom: keep tightening the view onto the shrinking courier → door path.
        if (p < 1 && p - lastFit >= 0.2) {
          lastFit = p;
          const remaining = [pt, ...route.slice(i + 1)] as LL[];
          if (remaining.length >= 2)
            map.fitBounds(L.latLngBounds(remaining), { animate: true, duration: 1.4, paddingTopLeft: [40, 40], paddingBottomRight: [40, 200], maxZoom: 16 });
        }

        if (Math.abs(p - lastP) >= 0.01 || p === 1) {
          lastP = p;
          setProg(p);
        }
        if (p >= 1) {
          // Delivered: mark the door with a green ✓ and zoom in on it.
          courier.setIcon(deliveredIcon);
          map.setView(dest, 16, { animate: true });
        } else {
          raf = requestAnimationFrame(step);
        }
      };
      raf = requestAnimationFrame(step);
    };

    // Real road route from OSRM (falls back to a straight line).
    const url = `https://router.project-osrm.org/route/v1/driving/${store[1]},${store[0]};${dest[1]},${dest[0]}?overview=full&geometries=geojson`;
    fetch(url)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j) => {
        const coords = j?.routes?.[0]?.geometry?.coordinates as [number, number][] | undefined;
        if (cancelled) return;
        const road = coords && coords.length > 1 ? coords.map(([lo, la]) => [la, lo] as LL) : [store, dest];
        // OSRM snaps to the nearest road, so bookend the path with the exact store
        // + door points — the courier then starts at 🏪 and finishes right on 🏠.
        animate([store, ...road, dest]);
      })
      .catch(() => {
        if (!cancelled) animate([store, dest]);
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      map.remove();
    };
  }, [lat, lng]);

  const delivered = prog >= 1;
  const etaMin = Math.max(1, Math.ceil((1 - prog) * 9));
  const status = delivered
    ? "Delivered — enjoy! (nothing actually came)"
    : prog < 0.12
    ? "Courier is picking up your order"
    : prog < 0.9
    ? `On the way to ${city}`
    : "Arriving now";

  return (
    <div className="relative h-full w-full bg-[#e5e7eb]">
      <div ref={boxRef} className="absolute inset-0 z-0" />

      {/* status card overlay */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[400] p-3">
        <div className="pointer-events-auto rounded-xl border border-white/10 bg-[#161215]/90 p-4 shadow-2xl backdrop-blur-md">
          {/* ETA + status */}
          <div className="flex items-center justify-between">
            <div>
              <div className="font-['Bebas_Neue'] text-2xl uppercase leading-none tracking-wide text-white">
                {delivered ? "Delivered" : `Arriving in ~${etaMin} min`}
              </div>
              <div className="mt-1 text-xs text-white/55">{status}</div>
            </div>
            <div className="text-3xl">{delivered ? "📦" : "🛵"}</div>
          </div>

          {/* progress steps */}
          <div className="mt-3 flex items-center gap-1">
            {STEPS.map((s, i) => {
              const done = prog >= s.at - 0.0001 && (s.at < 1 || delivered);
              return (
                <div key={s.label} className="flex flex-1 items-center gap-1">
                  <span className={`h-1.5 flex-1 rounded-full ${done ? "bg-[#FD5A07]" : "bg-white/12"}`} />
                  {i === STEPS.length - 1 && <span className={`h-2 w-2 rounded-full ${delivered ? "bg-[#FD5A07]" : "bg-white/12"}`} />}
                </div>
              );
            })}
          </div>
          <div className="mt-1.5 flex justify-between text-[10px] uppercase tracking-wide text-white/40">
            {STEPS.map((s) => <span key={s.label}>{s.label}</span>)}
          </div>

          {/* courier row */}
          <div className="mt-3 flex items-center gap-3 border-t border-white/10 pt-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FD5A07] font-bold text-black">
              {courierName.charAt(0)}
            </div>
            <div className="flex-1">
              <div className="text-sm font-semibold text-white">{courierName}</div>
              <div className="text-xs text-white/50">{vehicle} · ⭐ {rating.toFixed(1)} · {itemCount} item{itemCount === 1 ? "" : "s"}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
