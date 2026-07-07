"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "framer-motion";
import { FiLock, FiTruck, FiRotateCcw, FiMapPin, FiCreditCard, FiX, FiSearch, FiShoppingCart, FiStar } from "react-icons/fi";
import { FaCcVisa, FaCcMastercard, FaCcAmex, FaCcPaypal } from "react-icons/fa";
import {
  PRODUCTS,
  generateCatalogue,
  fetchEverydayProducts,
  priceWithOptions,
  defaultOptions,
  productQueries,
  catColor,
  deal,
  fulfillment,
  formatCard,
  formatExp,
  formatCvc,
  type Product,
} from "./lib";
import {
  USD,
  FALLBACK_RATES,
  currencyByCode,
  currencyForRegion,
  detectCurrency,
  fetchGeo,
  fetchRates,
  formatMoney,
  type Currency,
  type Geo,
} from "./currency";
import { searchImageCascade } from "./imageSearch";

const DeliveryMap = dynamic(() => import("./DeliveryMap"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-white/5" />,
});

type View = "store" | "checkout" | "done";
interface CartLine { productId: string; opts: Record<string, string>; qty: number }
type Cart = Record<string, CartLine>;
interface Courier { name: string; vehicle: string; rating: number }

const COURIERS = ["Rahul K.", "Aarav S.", "Mei L.", "Diego R.", "Sam O.", "Priya N.", "Chen W.", "Ivan P."];
const optsKey = (opts: Record<string, string>) =>
  Object.keys(opts).sort().map((k) => `${k}:${opts[k]}`).join(",");
const lineKey = (id: string, opts: Record<string, string>) => `${id}#${optsKey(opts)}`;

export default function FakeCartGame() {
  const [view, setView] = useState<View>("store");
  const [products, setProducts] = useState<Product[]>(() => [...PRODUCTS, ...generateCatalogue()]);
  const [cart, setCart] = useState<Cart>({});
  const [activeCat, setActiveCat] = useState("All");
  const [cartOpen, setCartOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const PER_PAGE = 48;
  const [quick, setQuick] = useState<Product | null>(null);

  const [cur, setCur] = useState<Currency>(USD);
  const [rates, setRates] = useState<Record<string, number>>(FALLBACK_RATES);
  const [geo, setGeo] = useState<Geo | null>(null);
  const rate = rates[cur.code] ?? 1;
  const fmt = (usd: number) => formatMoney(usd, cur, rate);

  const [orderLines, setOrderLines] = useState<{ product: Product; opts: Record<string, string>; qty: number; unitUSD: number }[]>([]);
  const [courier, setCourier] = useState<Courier>({ name: "Rahul K.", vehicle: "Bike", rating: 4.8 });
  const [lifetimeSavedUSD, setLifetimeSavedUSD] = useState<number>(() => {
    if (typeof window === "undefined") return 0;
    return Number(localStorage.getItem("hoi_fakecart_saved_usd") || 0) || 0;
  });

  const [ship, setShip] = useState({ name: "", email: "", address: "", city: "", zip: "" });
  const [pay, setPay] = useState({ card: "", exp: "", cvc: "" });

  useEffect(() => {
    const ctrl = new AbortController();
    const local = detectCurrency();
    /* eslint-disable react-hooks/set-state-in-effect */
    if (local) setCur(local);
    /* eslint-enable react-hooks/set-state-in-effect */
    fetchRates(ctrl.signal).then(setRates).catch(() => {});
    fetchGeo(ctrl.signal)
      .then((g) => {
        if (!g) return;
        setGeo(g);
        // Prefer an explicit currency code, else derive from the country (IN → ₹).
        const chosen = currencyByCode(g.currency) ?? currencyForRegion(g.countryCode);
        if (chosen) setCur(chosen);
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, []);

  // Merge in the everyday catalogue (real products + photos) for full variety.
  useEffect(() => {
    const ctrl = new AbortController();
    fetchEverydayProducts(ctrl.signal)
      .then((extra) => {
        if (!extra.length) return;
        setProducts((prev) => {
          const ids = new Set(prev.map((p) => p.id));
          return [...prev, ...extra.filter((e) => !ids.has(e.id))];
        });
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, []);

  useEffect(() => {
    if (!cartOpen && view !== "done" && !quick) return;
    const html = document.documentElement;
    const prevHtml = html.style.overflow;
    const prevBody = document.body.style.overflow;
    html.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    return () => {
      html.style.overflow = prevHtml;
      document.body.style.overflow = prevBody;
    };
  }, [cartOpen, view, quick]);

  const categories = useMemo(() => Array.from(new Set(products.map((p) => p.category))), [products]);

  const lines = useMemo(() => {
    return Object.entries(cart)
      .map(([key, l]) => {
        const product = products.find((p) => p.id === l.productId);
        if (!product) return null;
        const unitUSD = priceWithOptions(product, l.opts);
        return { key, product, opts: l.opts, qty: l.qty, unitUSD, lineUSD: unitUSD * l.qty };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null && x.qty > 0);
  }, [cart, products]);

  const count = lines.reduce((n, l) => n + l.qty, 0);
  const subtotalUSD = lines.reduce((n, l) => n + l.lineUSD, 0);
  const orderCount = orderLines.reduce((n, l) => n + l.qty, 0);

  const q = search.trim().toLowerCase();
  const shown = products.filter(
    (p) =>
      (activeCat === "All" || p.category === activeCat) &&
      (!q || p.name.toLowerCase().includes(q) || (p.brand || "").toLowerCase().includes(q) || p.blurb.toLowerCase().includes(q) || p.category.toLowerCase().includes(q))
  );
  const visible = shown.slice(0, page * PER_PAGE);

  const addToCart = (product: Product, opts: Record<string, string>, qty = 1) => {
    const key = lineKey(product.id, opts);
    setCart((c) => ({ ...c, [key]: { productId: product.id, opts, qty: (c[key]?.qty || 0) + qty } }));
  };
  const setQty = (key: string, qty: number) =>
    setCart((c) => {
      const next = { ...c };
      if (qty <= 0) delete next[key];
      else if (next[key]) next[key] = { ...next[key], qty };
      return next;
    });
  const placeOrder = () => {
    setOrderLines(lines.map((l) => ({ product: l.product, opts: l.opts, qty: l.qty, unitUSD: l.unitUSD })));
    setCourier({
      name: COURIERS[Math.floor(Math.random() * COURIERS.length)],
      vehicle: "Bike",
      rating: Math.round((4.6 + Math.random() * 0.35) * 10) / 10,
    });
    try {
      const saved = lifetimeSavedUSD + subtotalUSD;
      localStorage.setItem("hoi_fakecart_saved_usd", String(saved));
      localStorage.setItem("hoi_fakecart_orders", String(Number(localStorage.getItem("hoi_fakecart_orders") || 0) + 1));
      setLifetimeSavedUSD(saved);
    } catch {}
    setCartOpen(false);
    setView("done");
  };

  const buyMore = () => {
    setCart({});
    setShip({ name: "", email: "", address: "", city: "", zip: "" });
    setPay({ card: "", exp: "", cvc: "" });
    setView("store");
  };

  // Read-only badge: currency + city are picked automatically from the visitor's location.
  const locationBadge = (
    <span className="flex shrink-0 items-center gap-1.5 rounded-md border border-black/10 bg-[#f1f3f6] px-2.5 py-2 text-sm text-black/60" title="Auto-detected from your location">
      <FiMapPin className="text-[#FD5A07]" />
      <span className="hidden sm:inline">{geo?.city || geo?.country || "Locating…"} · </span>
      <span className="font-semibold text-black/75">{cur.symbol} {cur.code}</span>
    </span>
  );

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen w-full bg-[#f1f3f6] font-['Barlow'] text-[#100702]">
      {/* ===== STORE ===== */}
      {view === "store" && (
        <>
          {/* Amazon/Flipkart-style sticky header */}
          <header className="sticky top-0 z-40 border-b border-black/10 bg-white/95 shadow-sm backdrop-blur">
            <div className="container mx-auto flex items-center gap-3 py-3">
              <Link href="/" title="Break Room" className="shrink-0 text-lg text-black/50 hover:text-black">←</Link>
              <span className="shrink-0 font-['Bebas_Neue'] text-2xl uppercase tracking-wide leading-none">
                <span className="text-[#FD5A07]">VOID</span>MART
              </span>
              <div className="relative flex-1">
                <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-black/40" />
                <input
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                  placeholder="Search for products, brands and more…"
                  className="w-full rounded-md border border-black/15 bg-[#f1f3f6] py-2 pl-9 pr-3 text-sm focus:border-[#FD5A07] focus:bg-white focus:outline-none"
                />
              </div>
              {locationBadge}
              <button onClick={() => setCartOpen(true)} className="relative flex shrink-0 items-center gap-2 rounded-md bg-[#100702] px-3 py-2 text-sm font-semibold text-white transition-transform hover:scale-[1.03]">
                <FiShoppingCart className="text-base" />
                <span className="hidden sm:inline">{fmt(subtotalUSD)}</span>
                {count > 0 && <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FD5A07] px-1 text-[10px] font-bold text-white">{count}</span>}
              </button>
            </div>
            {/* category bar */}
            <div className="border-t border-black/5">
              <div className="container mx-auto flex gap-2 overflow-x-auto py-2 [scrollbar-width:none]">
                {["All", ...categories].map((c) => {
                  const active = activeCat === c;
                  return (
                    <button key={c} onClick={() => { setActiveCat(c); setPage(1); }}
                      className={`shrink-0 whitespace-nowrap rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FD5A07]/50 ${active ? "border-[#FD5A07] bg-[#FD5A07] text-white" : "border-black/15 bg-white text-black/60 hover:border-black/40"}`}>
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>
          </header>

          <div className="container mx-auto pb-24 pt-5">
            <p className="mb-5 text-sm text-black/50">
              <span className="font-semibold text-black/70">{shown.length.toLocaleString()}</span> products — sneakers to private jets. Add anything, pay <span className="font-semibold text-[#FD5A07]">absolutely nothing</span>.
              Prices in {cur.code}{geo?.city ? ` · delivering to ${geo.city}` : ""}.
            </p>

            {shown.length === 0 ? (
              <p className="mt-12 text-black/50">No products match &ldquo;{search}&rdquo;. Try another search.</p>
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
                {visible.map((p) => {
                  const d = deal(p);
                  const addKey = lineKey(p.id, defaultOptions(p));
                  const inCart = cart[addKey]?.qty || 0;
                  return (
                    <div key={p.id} className="group flex flex-col overflow-hidden rounded-xl border border-black/10 bg-white transition-shadow hover:shadow-lg">
                      <button onClick={() => setQuick(p)} className="relative block w-full">
                        <ProductImage p={p} />
                        <span className="absolute left-2 top-2 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">{d.discountPct}% OFF</span>
                      </button>
                      <div className="flex flex-1 flex-col p-3.5">
                        <span className="h-4 truncate text-[11px] font-semibold uppercase leading-4 tracking-wide text-black/45">{p.brand || " "}</span>
                        <button onClick={() => setQuick(p)} className="text-left">
                          <h3 className="line-clamp-1 text-[15px] font-semibold leading-snug text-black/90 hover:text-[#FD5A07]">{p.name}</h3>
                        </button>
                        <p className="mt-1 line-clamp-2 min-h-[2.5em] text-[13px] leading-snug text-black/60">{p.blurb}</p>
                        <div className="mt-2 flex items-center gap-1.5">
                          <span className="flex items-center gap-0.5 rounded bg-emerald-600 px-1.5 py-0.5 text-[11px] font-bold text-white">
                            {d.rating} <FiStar className="text-[9px]" />
                          </span>
                          <span className="text-[11px] text-black/45">({d.reviews.toLocaleString()})</span>
                        </div>
                        <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
                          <span className="text-lg font-bold">{fmt(p.priceUSD)}</span>
                          <span className="text-xs text-black/35 line-through">{fmt(d.mrpUSD)}</span>
                          <span className="text-xs font-semibold text-emerald-600">{d.discountPct}% off</span>
                        </div>
                        <span className="mt-0.5 line-clamp-1 text-[11px] text-black/50">{fulfillment(p.category)}</span>

                        {/* action — two consistent buttons on every card, pinned to the bottom so rows align */}
                        <div className="mt-auto flex gap-2 pt-3">
                          {inCart > 0 ? (
                            <button onClick={() => setCartOpen(true)} className="flex-1 rounded border border-[#FD5A07] bg-[#FD5A07]/5 py-2 text-sm font-semibold text-[#FD5A07] transition-colors hover:bg-[#FD5A07]/10">
                              Go to cart
                            </button>
                          ) : (
                            <button onClick={() => addToCart(p, defaultOptions(p))} className="flex-1 rounded border border-[#FD5A07] py-2 text-sm font-semibold text-[#FD5A07] transition-colors hover:bg-[#FD5A07]/5">
                              Add to cart
                            </button>
                          )}
                          <button onClick={() => { addToCart(p, defaultOptions(p)); setView("checkout"); }} className="flex-1 rounded bg-[#FD5A07] py-2 text-sm font-semibold text-white transition-colors hover:bg-[#e24f04]">
                            Buy now
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {visible.length < shown.length && (
              <div className="mt-8 flex justify-center">
                <button onClick={() => setPage((p) => p + 1)} className="rounded-full border border-black/15 bg-white px-6 py-2.5 text-sm font-semibold text-black/70 shadow-sm transition-colors hover:border-[#FD5A07] hover:text-[#FD5A07]">
                  Load more ({visible.length.toLocaleString()} of {shown.length.toLocaleString()})
                </button>
              </div>
            )}
          </div>

          {/* floating cart — always reachable while scrolling */}
          <button
            onClick={() => setCartOpen(true)}
            aria-label="Open cart"
            className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#FD5A07] text-white shadow-lg shadow-black/25 transition-transform hover:scale-105"
          >
            <FiShoppingCart className="text-xl" />
            {count > 0 && (
              <span className="absolute -right-1 -top-1 flex h-6 min-w-6 items-center justify-center rounded-full bg-[#100702] px-1 text-[11px] font-bold text-white">{count}</span>
            )}
          </button>
        </>
      )}

      {/* ===== QUICK VIEW ===== */}
      <AnimatePresence>
        {quick && (
          <QuickView
            product={quick}
            fmt={fmt}
            deliverTo={geo?.city}
            onClose={() => setQuick(null)}
            onAdd={(opts, qty) => { addToCart(quick, opts, qty); setQuick(null); setCartOpen(true); }}
            onBuy={(opts, qty) => { addToCart(quick, opts, qty); setQuick(null); setView("checkout"); }}
          />
        )}
      </AnimatePresence>

      {/* ===== CART DRAWER ===== */}
      <AnimatePresence>
        {cartOpen && view === "store" && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setCartOpen(false)} className="fixed inset-0 z-[70] bg-black/40" />
            <motion.aside initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "tween", duration: 0.28, ease: "easeOut" }} className="fixed inset-y-0 right-0 z-[80] flex w-full max-w-md flex-col bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-black/10 px-5 py-4">
                <h2 className="text-xl font-bold">Your cart</h2>
                <button onClick={() => setCartOpen(false)} className="text-black/40 hover:text-black"><FiX className="text-2xl" /></button>
              </div>
              <div className="flex-1 overflow-y-auto px-5 py-4">
                {lines.length === 0 ? (
                  <p className="mt-10 text-center text-black/40">Your cart is empty. Go treat yourself — it&apos;s free.</p>
                ) : (
                  <ul className="space-y-4">
                    {lines.map(({ key, product, opts, qty, unitUSD }) => (
                      <li key={key} className="flex gap-3">
                        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-black/5"><ProductThumb p={product} /></div>
                        <div className="flex flex-1 flex-col">
                          <span className="font-semibold leading-tight">{product.name}</span>
                          {Object.keys(opts).length > 0 && <span className="text-xs text-black/45">{Object.values(opts).join(" · ")}</span>}
                          <span className="text-sm text-black/50">{fmt(unitUSD)}</span>
                          <div className="mt-auto flex items-center gap-2">
                            <button onClick={() => setQty(key, qty - 1)} className="h-7 w-7 rounded border border-black/15 text-lg leading-none hover:bg-black/5">−</button>
                            <span className="w-6 text-center font-semibold">{qty}</span>
                            <button onClick={() => setQty(key, qty + 1)} className="h-7 w-7 rounded border border-black/15 text-lg leading-none hover:bg-black/5">+</button>
                            <button onClick={() => setQty(key, 0)} className="ml-auto text-sm text-black/40 hover:text-[#FD5A07]">Remove</button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="border-t border-black/10 px-5 py-4">
                <div className="mb-3 flex items-center justify-between text-lg"><span className="font-semibold">Subtotal</span><span className="font-bold">{fmt(subtotalUSD)}</span></div>
                <button disabled={lines.length === 0} onClick={() => { setCartOpen(false); setView("checkout"); }} className="w-full rounded bg-[#FD5A07] py-3 font-['Bebas_Neue'] text-lg uppercase tracking-wider text-white transition-all hover:shadow-[0_0_25px_rgba(253,90,7,0.4)] disabled:cursor-not-allowed disabled:opacity-40">
                  Checkout
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* ===== CHECKOUT ===== */}
      {view === "checkout" && (
        <div className="pt-6">
          <div className="container mx-auto pb-24">
            <button onClick={() => setView("store")} className="mb-6 inline-flex items-center gap-1 text-sm text-black/50 transition-colors hover:text-black">← Back to store</button>
            <h1 className="flex items-center gap-3 font-['Bebas_Neue'] text-4xl font-normal uppercase tracking-[0.02em] sm:text-5xl"><FiLock className="text-[#FD5A07]" /> Secure fake checkout</h1>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm text-black/55">
              <span className="inline-flex items-center gap-1.5"><FiTruck className="text-[#FD5A07]" /> Free shipping</span>
              <span className="inline-flex items-center gap-1.5"><FiLock className="text-[#FD5A07]" /> Secure payment</span>
              <span className="inline-flex items-center gap-1.5"><FiRotateCcw className="text-[#FD5A07]" /> 30-day returns</span>
            </div>
            <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[1fr_380px]">
              <div className="space-y-6">
                <section className="rounded-xl border border-black/10 bg-white p-6">
                  <h2 className="mb-4 flex items-center gap-2 text-lg font-bold"><FiMapPin className="text-black/35" /> Shipping details</h2>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field label="Full name" value={ship.name} onChange={(v) => setShip({ ...ship, name: v })} className="sm:col-span-2" />
                    <Field label="Email" value={ship.email} onChange={(v) => setShip({ ...ship, email: v })} className="sm:col-span-2" />
                    <Field label="Address" value={ship.address} onChange={(v) => setShip({ ...ship, address: v })} className="sm:col-span-2" />
                    <Field label="City" value={ship.city} onChange={(v) => setShip({ ...ship, city: v })} />
                    <Field label="ZIP / Postcode" value={ship.zip} onChange={(v) => setShip({ ...ship, zip: v })} />
                  </div>
                </section>
                <section className="rounded-xl border border-black/10 bg-white p-6">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="flex items-center gap-2 text-lg font-bold"><FiCreditCard className="text-black/35" /> Payment</h2>
                    <div className="flex items-center gap-1.5 text-2xl"><FaCcVisa className="text-[#1a1f71]" /><FaCcMastercard className="text-[#eb001b]" /><FaCcAmex className="text-[#2e77bc]" /><FaCcPaypal className="text-[#003087]" /></div>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field label="Card number" placeholder="0000 0000 0000 0000" value={pay.card} onChange={(v) => setPay({ ...pay, card: formatCard(v) })} className="sm:col-span-2" />
                    <Field label="Expiry" placeholder="MM/YY" value={pay.exp} onChange={(v) => setPay({ ...pay, exp: formatExp(v) })} />
                    <Field label="CVC" placeholder="123" value={pay.cvc} onChange={(v) => setPay({ ...pay, cvc: formatCvc(v) })} />
                  </div>
                  <p className="mt-4 flex items-center gap-1.5 rounded-lg bg-black/[0.03] px-3 py-2 text-xs text-black/45"><FiLock className="shrink-0" /> This is a fake store. Nothing is charged, nothing ships, and none of this is saved or sent anywhere.</p>
                </section>
              </div>
              <aside className="h-fit rounded-xl border border-black/10 bg-white p-6 lg:sticky lg:top-24">
                <h2 className="mb-4 flex items-baseline justify-between text-lg font-bold">Order summary<span className="text-sm font-medium text-black/40">{count} item{count === 1 ? "" : "s"}</span></h2>
                <ul className="max-h-[40vh] space-y-3 overflow-y-auto pr-1">
                  {lines.map(({ key, product, opts, qty, lineUSD }) => (
                    <li key={key} className="flex items-center gap-3 text-sm">
                      <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-black/5"><ProductThumb p={product} /></div>
                      <span className="flex-1 text-black/70">{product.name} <span className="text-black/40">× {qty}</span>{Object.keys(opts).length > 0 && <span className="block text-xs text-black/40">{Object.values(opts).join(" · ")}</span>}</span>
                      <span className="shrink-0 font-semibold">{fmt(lineUSD)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 space-y-1 border-t border-black/10 pt-4 text-sm">
                  <Row label="Subtotal" value={fmt(subtotalUSD)} /><Row label="Shipping" value="FREE" /><Row label="Tax" value={fmt(0)} />
                </div>
                <div className="mt-3 flex justify-between border-t border-black/10 pt-3 text-lg font-bold"><span>Total</span><span>{fmt(subtotalUSD)}</span></div>
                <button onClick={placeOrder} className="mt-5 flex w-full items-center justify-center gap-2 rounded bg-[#FD5A07] py-3 font-['Bebas_Neue'] text-lg uppercase tracking-wider text-white transition-all hover:shadow-[0_0_25px_rgba(253,90,7,0.4)]"><FiLock /> Place order · {fmt(subtotalUSD)}</button>
              </aside>
            </div>
          </div>
        </div>
      )}

      {/* ===== DONE — order tracking ===== */}
      <AnimatePresence>
        {view === "done" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-[90] overflow-y-auto bg-[#100702] text-white">
            <div className="container mx-auto py-8">
              <div className="mx-auto max-w-3xl">
                <div className="mb-6 text-center">
                  <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-2xl">✓</div>
                  <h2 className="font-['Bebas_Neue'] text-4xl font-normal uppercase leading-none tracking-[0.02em] sm:text-5xl">Order placed!</h2>
                </div>

                <div className="overflow-hidden rounded-2xl border border-white/10 shadow-2xl shadow-black/40">
                  <div className="relative h-[440px] w-full sm:h-[520px]">
                    <DeliveryMap lat={geo?.lat ?? 40.73} lng={geo?.lng ?? -73.99} city={geo?.city || "your area"} courierName={courier.name} vehicle={courier.vehicle} rating={courier.rating} itemCount={orderCount} />
                  </div>
                </div>

                <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                  <h3 className="mb-3 font-['Bebas_Neue'] text-xl uppercase tracking-wide">Your order</h3>
                  <ul className="space-y-3">
                    {orderLines.map((l, i) => (
                      <li key={i} className="flex items-center gap-3 text-sm">
                        <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-white/10"><ProductThumb p={l.product} /></div>
                        <span className="flex-1 text-white/80">{l.product.name} <span className="text-white/40">× {l.qty}</span>{Object.keys(l.opts).length > 0 && <span className="block text-xs text-white/40">{Object.values(l.opts).join(" · ")}</span>}</span>
                        <span className="shrink-0 font-semibold text-white/70">{fmt(l.unitUSD * l.qty)}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <p className="mt-5 text-center text-xs text-white/40">Nothing was charged. Nothing ships. The courier isn&apos;t real. Therapy complete.</p>
                <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
                  <button onClick={buyMore} className="rounded bg-[#FD5A07] px-7 py-3 font-['Bebas_Neue'] text-lg uppercase tracking-wider text-white transition-all hover:scale-105 hover:shadow-[0_0_25px_rgba(253,90,7,0.5)]">Buy more (it&apos;s free)</button>
                  <Link href="/" className="rounded border border-white px-7 py-3 text-center font-['Bebas_Neue'] text-lg uppercase tracking-wider text-white transition-colors hover:bg-white hover:text-[#100702]">Back to Break Room</Link>
                </div>
                <p className="mt-6 text-center text-xs text-white/35">Total &quot;not-spent&quot; on this device: {fmt(lifetimeSavedUSD)}</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Quick-view modal (options change image + price; no scroll) ────────────────
const SWATCH: Record<string, string> = {
  Black: "#141414", White: "#e9e9e9", Silver: "#c2c6ca", "Midnight Blue": "#16233f", Red: "#c0202a",
};

// Image that follows the selected colour (cascades broad → falls back to base photo).
function useVariantImage(product: Product, colour?: string) {
  const [url, setUrl] = useState<string | null>(product.image ?? null);
  useEffect(() => {
    if (product.image && !colour) return; // initial state already holds the direct photo
    let alive = true;
    searchImageCascade(productQueries(product, colour)).then((u) => {
      if (alive) setUrl(u ?? product.image ?? null);
    });
    return () => { alive = false; };
  }, [product, colour]);
  return url;
}

function QuickView({ product, fmt, deliverTo, onClose, onAdd, onBuy }: {
  product: Product;
  fmt: (usd: number) => string;
  deliverTo?: string;
  onClose: () => void;
  onAdd: (opts: Record<string, string>, qty: number) => void;
  onBuy: (opts: Record<string, string>, qty: number) => void;
}) {
  const [opts, setOpts] = useState<Record<string, string>>(() => defaultOptions(product));
  const [qty, setQty] = useState(1);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const unit = priceWithOptions(product, opts);
  const d = deal(product);
  const colour = opts["Colour"];
  const imgUrl = useVariantImage(product, colour);
  const c = catColor(product.category);
  const show = imgUrl && imgUrl !== failedUrl;

  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[85] bg-black/50 backdrop-blur-sm" />
      <motion.div initial={{ opacity: 0, scale: 0.96, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96, y: 16 }} className="fixed left-1/2 top-1/2 z-[86] max-h-[92vh] w-[min(94vw,860px)] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl bg-white text-[#100702] shadow-2xl">
        <button onClick={onClose} className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-white hover:bg-black/60"><FiX /></button>
        <div className="grid grid-cols-1 sm:grid-cols-2">
          {/* image — updates with the selected colour */}
          <div className="relative h-64 min-h-full overflow-hidden bg-[#f2f3f5] sm:h-full">
            {show ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={imgUrl} src={imgUrl!} alt={product.name} className="absolute inset-0 h-full w-full object-cover" onError={() => setFailedUrl(imgUrl)} />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center" style={{ background: `radial-gradient(circle at 32% 24%, ${c}26, #eef1f4 72%)` }}>
                <span className="text-7xl">{product.emoji}</span>
              </div>
            )}
            {colour && <span className="absolute bottom-3 left-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white backdrop-blur">{colour}</span>}
          </div>

          {/* details */}
          <div className="flex max-h-[52vh] flex-col overflow-y-auto p-6 sm:max-h-[92vh]">
            <div className="mb-1 flex items-center gap-2">
              <span className="w-fit rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white" style={{ background: c }}>{product.category}</span>
              {product.brand && <span className="text-[11px] font-semibold uppercase tracking-wide text-black/45">{product.brand}</span>}
            </div>
            <h2 className="text-2xl font-bold leading-tight">{product.name}</h2>
            <div className="mt-1.5 flex items-center gap-2">
              <span className="flex items-center gap-0.5 rounded bg-emerald-600 px-1.5 py-0.5 text-[11px] font-bold text-white">{d.rating} <FiStar className="text-[9px]" /></span>
              <span className="text-[11px] text-black/45">({d.reviews.toLocaleString()} ratings)</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-black/65">{product.blurb}</p>

            {product.options?.map((o) => (
              <div key={o.label} className="mt-4">
                <span className="text-xs font-semibold uppercase tracking-wide text-black/55">
                  {o.label}{o.label === "Colour" && colour ? <span className="ml-1 normal-case text-black/45">· {colour}</span> : null}
                </span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {o.label === "Colour"
                    ? o.choices.map((ch) => {
                        const active = opts[o.label] === ch.name;
                        return (
                          <button key={ch.name} title={ch.name} onClick={() => setOpts((s) => ({ ...s, [o.label]: ch.name }))} className={`h-8 w-8 rounded-full border-2 transition ${active ? "scale-110 border-[#FD5A07]" : "border-black/15 hover:border-black/40"}`} style={{ background: SWATCH[ch.name] ?? "#ccc" }} />
                        );
                      })
                    : o.choices.map((ch) => {
                        const active = opts[o.label] === ch.name;
                        return (
                          <button key={ch.name} onClick={() => setOpts((s) => ({ ...s, [o.label]: ch.name }))} className={`rounded-lg border px-3 py-1.5 text-sm transition-colors ${active ? "border-[#FD5A07] bg-[#FD5A07]/10 font-semibold" : "border-black/15 hover:border-black/40"}`}>
                            {ch.name}{ch.delta ? <span className="ml-1 text-xs text-black/45">+{fmt(ch.delta)}</span> : null}
                          </button>
                        );
                      })}
                </div>
              </div>
            ))}

            <div className="mt-5 flex items-baseline gap-2">
              <span className="text-2xl font-bold">{fmt(unit)}</span>
              <span className="text-sm text-black/35 line-through">{fmt(d.mrpUSD)}</span>
              <span className="text-sm font-semibold text-emerald-600">{d.discountPct}% off</span>
            </div>
            <p className="mt-0.5 text-xs text-black/45">Inclusive of all taxes</p>
            <p className="mt-2 text-xs text-black/60">{fulfillment(product.category)}{deliverTo ? ` · to ${deliverTo}` : ""}</p>

            <div className="mt-4 flex items-center gap-3">
              <div className="flex items-center gap-1 rounded border border-black/15">
                <button onClick={() => setQty((n) => Math.max(1, n - 1))} className="flex h-9 w-9 items-center justify-center text-lg hover:bg-black/5">−</button>
                <span className="w-7 text-center font-bold">{qty}</span>
                <button onClick={() => setQty((n) => n + 1)} className="flex h-9 w-9 items-center justify-center text-lg hover:bg-black/5">+</button>
              </div>
              <span className="text-xs text-black/50">Total <b className="text-black/80">{fmt(unit * qty)}</b></span>
            </div>

            <div className="mt-4 flex gap-3">
              <button onClick={() => onAdd(opts, qty)} className="flex-1 rounded border-2 border-[#FD5A07] py-2.5 font-['Bebas_Neue'] text-lg uppercase tracking-wider text-[#FD5A07] transition-colors hover:bg-[#FD5A07]/5">Add to cart</button>
              <button onClick={() => onBuy(opts, qty)} className="flex-1 rounded bg-[#FD5A07] py-2.5 font-['Bebas_Neue'] text-lg uppercase tracking-wider text-white transition-colors hover:bg-[#e24f04]">Buy now</button>
            </div>
          </div>
        </div>
      </motion.div>
    </>
  );
}

// ── Real product visuals (Wikimedia photo, tile fallback while loading / on miss) ─
function useProductImage(p: Product) {
  const [url, setUrl] = useState<string | null>(p.image ?? null);
  useEffect(() => {
    if (p.image) return; // initial state already holds the direct photo
    let alive = true;
    searchImageCascade(productQueries(p)).then((u) => { if (alive) setUrl(u); });
    return () => { alive = false; };
  }, [p]);
  return url;
}

function ProductImage({ p }: { p: Product }) {
  const url = useProductImage(p);
  const [failed, setFailed] = useState(false);
  const c = catColor(p.category);
  const show = url && !failed;
  return (
    <div className="relative flex h-52 items-center justify-center overflow-hidden bg-white" style={show ? undefined : { background: `radial-gradient(circle at 32% 24%, ${c}26, #eef1f4 72%)` }}>
      {show ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={p.name} loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-contain p-3" />
      ) : (
        <>
          <span className="text-[64px] leading-none drop-shadow-sm sm:text-7xl">{p.emoji}</span>
          {p.brand && <span className="absolute bottom-2 right-3 text-[11px] font-extrabold uppercase tracking-widest text-black/15">{p.brand}</span>}
        </>
      )}
    </div>
  );
}

function ProductThumb({ p }: { p: Product }) {
  const url = useProductImage(p);
  const [failed, setFailed] = useState(false);
  const c = catColor(p.category);
  if (url && !failed)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-cover" />;
  return <div className="flex h-full w-full items-center justify-center text-2xl" style={{ background: `radial-gradient(circle at 30% 20%, ${c}26, #eef1f4)` }}>{p.emoji}</div>;
}

function Field({ label, value, onChange, placeholder, className = "" }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <label className={`flex flex-col gap-1 ${className}`}>
      <span className="text-xs font-semibold uppercase tracking-wide text-black/50">{label}</span>
      <input value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className="rounded border border-black/15 bg-white px-3 py-2 text-sm focus:border-[#FD5A07] focus:outline-none" />
    </label>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between text-black/60"><span>{label}</span><span>{value}</span></div>;
}
