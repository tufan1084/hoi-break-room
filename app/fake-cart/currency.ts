// Fake Cart — currency + geolocation (all client-side, free, no API keys).
//   ipwho.is        → visitor's currency + lat/lng (also feeds the delivery map)
//   open.er-api.com → USD→X exchange rates
// Prices are authored in USD and converted/formatted to the shopper's currency.

export interface Geo {
  currency: string;
  country: string;
  countryCode: string;
  city: string;
  lat: number;
  lng: number;
}

export interface Currency {
  code: string;
  symbol: string;
  locale: string;
  name: string;
}

// Manual-switcher options (the detected currency is added if it's not here).
export const CURRENCIES: Currency[] = [
  { code: "USD", symbol: "$", locale: "en-US", name: "US Dollar" },
  { code: "INR", symbol: "₹", locale: "en-IN", name: "Indian Rupee" },
  { code: "EUR", symbol: "€", locale: "de-DE", name: "Euro" },
  { code: "GBP", symbol: "£", locale: "en-GB", name: "British Pound" },
  { code: "AED", symbol: "د.إ", locale: "ar-AE", name: "UAE Dirham" },
  { code: "JPY", symbol: "¥", locale: "ja-JP", name: "Japanese Yen" },
  { code: "AUD", symbol: "A$", locale: "en-AU", name: "Australian Dollar" },
  { code: "CAD", symbol: "C$", locale: "en-CA", name: "Canadian Dollar" },
  { code: "SGD", symbol: "S$", locale: "en-SG", name: "Singapore Dollar" },
  { code: "CNY", symbol: "¥", locale: "zh-CN", name: "Chinese Yuan" },
  { code: "BRL", symbol: "R$", locale: "pt-BR", name: "Brazilian Real" },
  { code: "ZAR", symbol: "R", locale: "en-ZA", name: "South African Rand" },
];

export const USD: Currency = CURRENCIES[0];

export function currencyByCode(code: string): Currency | undefined {
  return CURRENCIES.find((c) => c.code === code);
}

// Approximate USD→X rates, used until (or if) the live FX call resolves/fails, so
// conversion always works and prices are never stuck in dollars.
export const FALLBACK_RATES: Record<string, number> = {
  USD: 1, INR: 83, EUR: 0.92, GBP: 0.79, AED: 3.67, JPY: 157,
  AUD: 1.52, CAD: 1.36, SGD: 1.35, CNY: 7.24, BRL: 5.4, ZAR: 18.5,
};

// Region → currency for the country-code / browser-locale fallbacks.
const REGION_CURRENCY: Record<string, string> = {
  IN: "INR", US: "USD", GB: "GBP", AE: "AED", JP: "JPY", AU: "AUD", CA: "CAD",
  SG: "SGD", CN: "CNY", BR: "BRL", ZA: "ZAR", NZ: "AUD", HK: "SGD",
  DE: "EUR", FR: "EUR", ES: "EUR", IT: "EUR", NL: "EUR", IE: "EUR", PT: "EUR",
  AT: "EUR", BE: "EUR", FI: "EUR", GR: "EUR", LU: "EUR",
};

// Currency for an ISO country code (e.g. "IN" → ₹). Used when the IP service
// gives a country but no currency (ipwho.is now omits currency).
export function currencyForRegion(region?: string): Currency | undefined {
  if (!region) return undefined;
  const code = REGION_CURRENCY[region.toUpperCase()];
  return code ? currencyByCode(code) : undefined;
}

// Instant currency guess from the browser locale (e.g. en-IN → INR). Client-only.
export function detectCurrency(): Currency | null {
  try {
    if (typeof navigator === "undefined") return null;
    const region = new Intl.Locale(navigator.language).maximize().region;
    return currencyForRegion(region) ?? null;
  } catch {
    return null;
  }
}

interface WhoisResp {
  success?: boolean;
  currency?: { code?: string };
  country?: string;
  country_code?: string;
  city?: string;
  latitude?: number | string;
  longitude?: number | string;
}

export async function fetchGeo(signal?: AbortSignal): Promise<Geo | null> {
  try {
    const res = await fetch("https://ipwho.is/", { signal });
    if (!res.ok) return null;
    const j = (await res.json()) as WhoisResp;
    if (!j || j.success === false) return null;
    return {
      currency: j.currency?.code || "", // ipwho.is often omits this; country code drives it
      country: j.country || "",
      countryCode: j.country_code || "",
      city: j.city || "",
      lat: Number(j.latitude),
      lng: Number(j.longitude),
    };
  } catch {
    return null;
  }
}

interface RatesResp {
  rates?: Record<string, number>;
}

export async function fetchRates(signal?: AbortSignal): Promise<Record<string, number>> {
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", { signal });
    if (!res.ok) return FALLBACK_RATES;
    const j = (await res.json()) as RatesResp;
    return j?.rates ?? FALLBACK_RATES;
  } catch {
    return FALLBACK_RATES;
  }
}

// Format a USD amount into the given currency using the live rate.
export function formatMoney(usd: number, cur: Currency, rate: number): string {
  const value = usd * (rate || 1);
  const zeroDecimal = cur.code === "JPY" || value >= 1000;
  try {
    return new Intl.NumberFormat(cur.locale, {
      style: "currency",
      currency: cur.code,
      maximumFractionDigits: zeroDecimal ? 0 : 2,
      minimumFractionDigits: zeroDecimal ? 0 : 2,
    }).format(value);
  } catch {
    return `${cur.symbol}${Math.round(value).toLocaleString()}`;
  }
}
