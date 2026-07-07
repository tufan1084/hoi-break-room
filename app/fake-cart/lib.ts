// Fake Cart — catalogue + helpers. Pure, client-safe. No real orders.
// Curated from everyday to ultra-luxury (cars, bikes, jets, yachts, real estate…),
// with per-product options that adjust the price. Prices are a base in USD; the UI
// converts them to the shopper's local currency (see currency.ts). Photos are
// best-effort real images from LoremFlickr, with an icon/gradient fallback.

export interface ProductOption {
  label: string; // e.g. "Trim", "Storage", "Colour"
  choices: { name: string; delta: number }[]; // delta added to the base price (USD)
}

export interface Product {
  id: string;
  name: string;
  brand?: string;
  priceUSD: number;
  category: string;
  emoji: string; // fallback tile + flavour
  blurb: string;
  keywords: string; // for the real-photo lookup
  image?: string; // direct real-photo URL (everyday products fetched with their own photo)
  options?: ProductOption[];
}

// ── Reusable option sets ─────────────────────────────────────────────────────
const COLOUR: ProductOption = {
  label: "Colour",
  choices: [
    { name: "Black", delta: 0 },
    { name: "White", delta: 0 },
    { name: "Silver", delta: 0 },
    { name: "Midnight Blue", delta: 0 },
  ],
};
const CAR_TRIM: ProductOption = {
  label: "Trim",
  choices: [
    { name: "Standard", delta: 0 },
    { name: "Sport", delta: 25_000 },
    { name: "Track Edition", delta: 60_000 },
  ],
};
const PHONE_STORAGE: ProductOption = {
  label: "Storage",
  choices: [
    { name: "128GB", delta: 0 },
    { name: "256GB", delta: 100 },
    { name: "512GB", delta: 300 },
    { name: "1TB", delta: 500 },
  ],
};
const LAPTOP_SPEC: ProductOption = {
  label: "Configuration",
  choices: [
    { name: "16GB · 512GB", delta: 0 },
    { name: "32GB · 1TB", delta: 600 },
    { name: "64GB · 2TB", delta: 1400 },
  ],
};
const STRAP: ProductOption = {
  label: "Strap",
  choices: [
    { name: "Steel bracelet", delta: 0 },
    { name: "Leather", delta: 0 },
    { name: "Rose gold", delta: 12_000 },
  ],
};

export const PRODUCTS: Product[] = [
  // ── Supercars ──────────────────────────────────────────────────────────────
  { id: "car-sf90", name: "SF90 Stradale", brand: "Ferrari", priceUSD: 555_000, category: "Supercars", emoji: "🏎️", blurb: "1000hp plug-in hybrid V8. 0–60 in 2.5s.", keywords: "ferrari,supercar", options: [CAR_TRIM, COLOUR] },
  { id: "car-revuelto", name: "Revuelto", brand: "Lamborghini", priceUSD: 608_000, category: "Supercars", emoji: "🏎️", blurb: "V12 hybrid flagship. Pure theatre.", keywords: "lamborghini,supercar", options: [CAR_TRIM, COLOUR] },
  { id: "car-911", name: "911 Turbo S", brand: "Porsche", priceUSD: 230_000, category: "Supercars", emoji: "🏎️", blurb: "The everyday supercar. 640hp flat-six.", keywords: "porsche,911", options: [CAR_TRIM, COLOUR] },
  { id: "car-spectre", name: "Spectre", brand: "Rolls-Royce", priceUSD: 420_000, category: "Supercars", emoji: "🚗", blurb: "Ultra-luxury electric coupé. Silent power.", keywords: "rolls,royce,car", options: [COLOUR] },
  { id: "car-plaid", name: "Model S Plaid", brand: "Tesla", priceUSD: 95_000, category: "Supercars", emoji: "🚗", blurb: "1020hp EV. 0–60 in under 2s.", keywords: "tesla,car", options: [COLOUR] },
  { id: "car-chiron", name: "Chiron Super Sport", brand: "Bugatti", priceUSD: 3_900_000, category: "Supercars", emoji: "🏎️", blurb: "1600hp quad-turbo W16. 300+ mph.", keywords: "bugatti,hypercar", options: [COLOUR] },

  // ── Motorbikes ───────────────────────────────────────────────────────────
  { id: "moto-v4", name: "Panigale V4", brand: "Ducati", priceUSD: 30_000, category: "Motorbikes", emoji: "🏍️", blurb: "MotoGP-derived superbike. 215hp.", keywords: "ducati,motorcycle", options: [COLOUR] },
  { id: "moto-h2", name: "Ninja H2R", brand: "Kawasaki", priceUSD: 58_000, category: "Motorbikes", emoji: "🏍️", blurb: "Supercharged track weapon. 310hp.", keywords: "kawasaki,motorcycle" },
  { id: "moto-fatboy", name: "Fat Boy 114", brand: "Harley-Davidson", priceUSD: 22_000, category: "Motorbikes", emoji: "🏍️", blurb: "Iconic cruiser. Milwaukee-Eight V-twin.", keywords: "harley,motorcycle", options: [COLOUR] },
  { id: "moto-gs", name: "R 1250 GS", brand: "BMW", priceUSD: 20_500, category: "Motorbikes", emoji: "🏍️", blurb: "The go-anywhere adventure tourer.", keywords: "bmw,motorcycle,adventure" },

  // ── Private Air ────────────────────────────────────────────────────────────
  { id: "jet-g700", name: "G700", brand: "Gulfstream", priceUSD: 78_000_000, category: "Private Jets", emoji: "✈️", blurb: "Ultra-long-range business jet. Sleeps 10.", keywords: "private,jet" },
  { id: "jet-vision", name: "Vision Jet G2", brand: "Cirrus", priceUSD: 3_500_000, category: "Private Jets", emoji: "✈️", blurb: "Single-engine personal jet with a parachute.", keywords: "small,jet,aircraft" },
  { id: "jet-heli", name: "429 GlobalRanger", brand: "Bell", priceUSD: 7_800_000, category: "Private Jets", emoji: "🚁", blurb: "Twin-engine executive helicopter.", keywords: "helicopter" },

  // ── Yachts & Water ─────────────────────────────────────────────────────────
  { id: "boat-azimut", name: "Grande 36M", brand: "Azimut", priceUSD: 14_000_000, category: "Yachts", emoji: "🛥️", blurb: "36-metre superyacht. Five staterooms.", keywords: "yacht,luxury" },
  { id: "boat-sunseeker", name: "Predator 65", brand: "Sunseeker", priceUSD: 4_200_000, category: "Yachts", emoji: "🛥️", blurb: "Sport yacht built for speed and style.", keywords: "yacht,speedboat" },
  { id: "boat-seadoo", name: "RXP-X 325", brand: "Sea-Doo", priceUSD: 20_000, category: "Yachts", emoji: "🌊", blurb: "The most powerful production jet ski.", keywords: "jet,ski,watercraft" },

  // ── Real Estate ──────────────────────────────────────────────────────────
  { id: "home-villa", name: "Beverly Hills Villa", priceUSD: 24_000_000, category: "Real Estate", emoji: "🏛️", blurb: "12 beds, infinity pool, city views.", keywords: "luxury,mansion,villa" },
  { id: "home-penthouse", name: "Dubai Sky Penthouse", priceUSD: 15_000_000, category: "Real Estate", emoji: "🏙️", blurb: "Full-floor penthouse over the marina.", keywords: "penthouse,dubai,skyline" },
  { id: "home-island", name: "Private Island", priceUSD: 48_000_000, category: "Real Estate", emoji: "🏝️", blurb: "Your own slice of the Caribbean.", keywords: "private,island,tropical" },
  { id: "home-chalet", name: "Alpine Ski Chalet", priceUSD: 9_500_000, category: "Real Estate", emoji: "🏔️", blurb: "Ski-in ski-out luxury in the Alps.", keywords: "chalet,alps,mountain" },

  // ── Watches & Jewellery ──────────────────────────────────────────────────
  { id: "watch-daytona", name: "Cosmograph Daytona", brand: "Rolex", priceUSD: 42_000, category: "Watches", emoji: "⌚", blurb: "The legendary racing chronograph.", keywords: "rolex,watch,luxury", options: [STRAP] },
  { id: "watch-nautilus", name: "Nautilus 5711", brand: "Patek Philippe", priceUSD: 140_000, category: "Watches", emoji: "⌚", blurb: "The most coveted steel sports watch.", keywords: "luxury,watch,patek", options: [STRAP] },
  { id: "watch-royaloak", name: "Royal Oak", brand: "Audemars Piguet", priceUSD: 55_000, category: "Watches", emoji: "⌚", blurb: "The original luxury sports watch.", keywords: "luxury,watch,steel", options: [STRAP] },
  { id: "jewel-necklace", name: "Diamond Rivière Necklace", priceUSD: 260_000, category: "Watches", emoji: "💎", blurb: "38 carats of flawless brilliance.", keywords: "diamond,necklace,jewellery" },
  { id: "jewel-ring", name: "5ct Solitaire Ring", priceUSD: 95_000, category: "Watches", emoji: "💍", blurb: "A flawless round-brilliant solitaire.", keywords: "diamond,ring,engagement" },

  // ── Electronics ──────────────────────────────────────────────────────────
  { id: "el-iphone", name: "iPhone 16 Pro Max", brand: "Apple", priceUSD: 1199, category: "Electronics", emoji: "📱", blurb: "Titanium. A18 Pro. Best iPhone camera yet.", keywords: "iphone,smartphone", options: [PHONE_STORAGE, COLOUR] },
  { id: "el-macbook", name: "MacBook Pro 16″", brand: "Apple", priceUSD: 2499, category: "Electronics", emoji: "💻", blurb: "M4 Max. Liquid Retina XDR. All-day battery.", keywords: "macbook,laptop", options: [LAPTOP_SPEC] },
  { id: "el-vision", name: "Vision Pro", brand: "Apple", priceUSD: 3499, category: "Electronics", emoji: "🥽", blurb: "Spatial computing. It has to be seen.", keywords: "vr,headset,apple" },
  { id: "el-tv", name: "83″ OLED 8K TV", brand: "LG", priceUSD: 6999, category: "Electronics", emoji: "📺", blurb: "Perfect blacks on a cinema-scale panel.", keywords: "oled,tv,television" },
  { id: "el-camera", name: "Alpha 1 II", brand: "Sony", priceUSD: 6499, category: "Electronics", emoji: "📷", blurb: "50MP full-frame flagship mirrorless.", keywords: "camera,mirrorless" },
  { id: "el-ps5", name: "PlayStation 5 Pro", brand: "Sony", priceUSD: 699, category: "Electronics", emoji: "🎮", blurb: "Ray-traced 4K gaming at high frame rates.", keywords: "playstation,console" },
  { id: "el-drone", name: "Mavic 3 Pro", brand: "DJI", priceUSD: 2199, category: "Electronics", emoji: "🚁", blurb: "Hasselblad triple-camera flagship drone.", keywords: "drone,quadcopter" },

  // ── Fashion ──────────────────────────────────────────────────────────────
  { id: "fash-birkin", name: "Birkin 30", brand: "Hermès", priceUSD: 22_000, category: "Fashion", emoji: "👜", blurb: "The most exclusive handbag in the world.", keywords: "handbag,luxury,leather", options: [COLOUR] },
  { id: "fash-louboutin", name: "So Kate 120", brand: "Louboutin", priceUSD: 995, category: "Fashion", emoji: "👠", blurb: "The iconic red-soled stiletto.", keywords: "heels,shoes,fashion" },
  { id: "fash-jordan", name: "Air Jordan 1 Retro", brand: "Nike", priceUSD: 220, category: "Fashion", emoji: "👟", blurb: "The sneaker that started it all.", keywords: "sneakers,jordan", options: [COLOUR] },
  { id: "fash-suit", name: "Bespoke Wool Suit", brand: "Tom Ford", priceUSD: 6000, category: "Fashion", emoji: "🤵", blurb: "Hand-tailored on Savile Row.", keywords: "suit,tailoring,menswear" },

  // ── Home & Lifestyle ───────────────────────────────────────────────────────
  { id: "home-espresso", name: "Linea Mini", brand: "La Marzocco", priceUSD: 6500, category: "Home", emoji: "☕", blurb: "Café-grade espresso on your countertop.", keywords: "espresso,machine,coffee" },
  { id: "home-sofa", name: "Togo Modular Sofa", brand: "Ligne Roset", priceUSD: 8500, category: "Home", emoji: "🛋️", blurb: "The design-icon lounge you sink into.", keywords: "sofa,designer,furniture", options: [COLOUR] },
  { id: "home-headphones", name: "Momentum 4", brand: "Sennheiser", priceUSD: 380, category: "Home", emoji: "🎧", blurb: "Audiophile ANC over-ears, 60h battery.", keywords: "headphones,audio", options: [COLOUR] },
  { id: "home-fridge", name: "Family Hub Fridge", brand: "Samsung", priceUSD: 4200, category: "Home", emoji: "🧊", blurb: "Smart 4-door fridge with a touchscreen.", keywords: "refrigerator,kitchen" },

  // ── Experiences ──────────────────────────────────────────────────────────
  { id: "exp-space", name: "Suborbital Space Flight", brand: "Blue Origin", priceUSD: 450_000, category: "Experiences", emoji: "🚀", blurb: "Cross the Kármán line. See the curve.", keywords: "rocket,space" },
  { id: "exp-cruise", name: "World Cruise · 180 Days", brand: "Regent", priceUSD: 120_000, category: "Experiences", emoji: "🛳️", blurb: "Circumnavigate the globe in a suite.", keywords: "cruise,ship,ocean" },
  { id: "exp-f1", name: "F1 Paddock Club · Season", priceUSD: 85_000, category: "Experiences", emoji: "🏁", blurb: "Every Grand Prix, trackside and VIP.", keywords: "formula1,racing" },
];

// Deterministic accent colour per category (chips + image fallbacks).
const PALETTE = ["#334155", "#b45309", "#be185d", "#6d28d9", "#047857", "#0369a1", "#c2410c", "#0f766e"];
export function catColor(cat: string): string {
  let h = 0;
  for (let i = 0; i < cat.length; i++) h = (h * 31 + cat.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

// ── Generated catalogue ──────────────────────────────────────────────────────
// A large, procedurally-built set of plausible products (brand × generic type) so
// the store feels like a real marketplace (1000+ items). Deterministic — no random
// so SSR/CSR match. Images come from the cascade search (brand + keyword).
interface GenCat {
  category: string; emoji: string; keyword: string;
  brands: string[]; types: string[]; min: number; max: number;
}
const GEN: GenCat[] = [
  { category: "Smartphones", emoji: "📱", keyword: "smartphone", min: 150, max: 1500,
    brands: ["Samsung", "Xiaomi", "OnePlus", "Google", "Motorola", "Realme", "Oppo", "Vivo", "Nothing", "Asus", "Honor"],
    types: ["5G Smartphone", "Pro Smartphone", "Lite Smartphone", "Ultra Smartphone", "Foldable Phone", "Camera Phone", "Gaming Phone", "Budget Phone"] },
  { category: "Laptops", emoji: "💻", keyword: "laptop", min: 400, max: 3200,
    brands: ["Dell", "HP", "Lenovo", "Asus", "Acer", "MSI", "Razer", "Microsoft", "LG"],
    types: ["Ultrabook", "Business Laptop", "Gaming Laptop", "2-in-1 Laptop", "Creator Laptop", "Student Laptop", "Workstation"] },
  { category: "Headphones", emoji: "🎧", keyword: "headphones", min: 40, max: 550,
    brands: ["Sony", "Bose", "Sennheiser", "JBL", "Beats", "Audio-Technica", "Skullcandy", "Marshall", "Jabra"],
    types: ["Noise-Cancelling Headphones", "Wireless Earbuds", "Over-Ear Headphones", "Studio Headphones", "Sport Earbuds", "Gaming Headset"] },
  { category: "Cameras", emoji: "📷", keyword: "camera", min: 300, max: 4500,
    brands: ["Canon", "Nikon", "Sony", "Fujifilm", "Panasonic", "Olympus", "GoPro"],
    types: ["Mirrorless Camera", "DSLR Camera", "Vlogging Camera", "Action Camera", "Instant Camera", "Cinema Camera"] },
  { category: "Televisions", emoji: "📺", keyword: "television", min: 250, max: 6000,
    brands: ["Samsung", "LG", "Sony", "TCL", "Hisense", "Panasonic"],
    types: ["OLED TV", "QLED TV", "4K Smart TV", "Mini-LED TV", "8K TV", "Google TV"] },
  { category: "Tablets", emoji: "📲", keyword: "tablet computer", min: 120, max: 1800,
    brands: ["Apple", "Samsung", "Lenovo", "Xiaomi", "Microsoft", "Huawei"],
    types: ["Pro Tablet", "Lite Tablet", "Kids Tablet", "Drawing Tablet", "2-in-1 Tablet"] },
  { category: "Sneakers", emoji: "👟", keyword: "sneakers", min: 45, max: 260,
    brands: ["Nike", "Adidas", "Puma", "New Balance", "Reebok", "Asics", "Converse", "Vans", "Under Armour"],
    types: ["Running Shoes", "Training Shoes", "Casual Sneakers", "High-Tops", "Court Shoes", "Slip-Ons"] },
  { category: "Wristwatches", emoji: "⌚", keyword: "wristwatch", min: 60, max: 1200,
    brands: ["Casio", "Seiko", "Citizen", "Fossil", "Tissot", "Garmin", "Apple", "Samsung", "Titan"],
    types: ["Smartwatch", "Chronograph", "Automatic Watch", "Dive Watch", "Fitness Watch", "Dress Watch"] },
  { category: "Gaming", emoji: "🎮", keyword: "video game console", min: 60, max: 900,
    brands: ["Sony", "Microsoft", "Nintendo", "Valve", "Asus", "Logitech", "Razer"],
    types: ["Game Console", "Handheld Console", "Wireless Controller", "Gaming Mouse", "Mechanical Keyboard", "Racing Wheel"] },
  { category: "Home Appliances", emoji: "🔌", keyword: "home appliance", min: 60, max: 1600,
    brands: ["Dyson", "Philips", "Bosch", "LG", "Samsung", "Panasonic", "Xiaomi", "Havells"],
    types: ["Cordless Vacuum", "Air Fryer", "Dishwasher", "Microwave Oven", "Air Purifier", "Robot Vacuum", "Washing Machine"] },
  { category: "Kitchen", emoji: "🍳", keyword: "kitchen appliance", min: 20, max: 800,
    brands: ["KitchenAid", "Instant Pot", "Ninja", "Breville", "Prestige", "Philips", "Nespresso"],
    types: ["Stand Mixer", "Pressure Cooker", "Blender", "Coffee Maker", "Toaster", "Food Processor", "Kettle"] },
  { category: "Furniture", emoji: "🛋️", keyword: "furniture", min: 90, max: 2400,
    brands: ["IKEA", "West Elm", "Herman Miller", "La-Z-Boy", "Ashley", "Urban Ladder", "Muji"],
    types: ["Fabric Sofa", "Recliner Chair", "Ergonomic Chair", "Queen Bed", "Study Desk", "Bookshelf", "Coffee Table"] },
  { category: "Sports", emoji: "🏋️", keyword: "sports equipment", min: 15, max: 500,
    brands: ["Wilson", "Nike", "Adidas", "Yonex", "Spalding", "Decathlon", "Cosco"],
    types: ["Tennis Racket", "Football", "Badminton Set", "Basketball", "Yoga Mat", "Dumbbell Set", "Cricket Bat"] },
  { category: "Beauty", emoji: "💄", keyword: "cosmetics makeup", min: 6, max: 120,
    brands: ["Maybelline", "L'Oréal", "MAC", "Nykaa", "Lakmé", "Sugar", "Sephora"],
    types: ["Matte Lipstick", "Liquid Foundation", "Kajal Pencil", "Face Serum", "Compact Powder", "Eyeliner", "Sunscreen"] },
  { category: "Audio", emoji: "🔊", keyword: "bluetooth speaker", min: 25, max: 900,
    brands: ["JBL", "Bose", "Sony", "Marshall", "Sonos", "Ultimate Ears", "boAt"],
    types: ["Bluetooth Speaker", "Party Speaker", "Soundbar", "Smart Speaker", "Portable Speaker"] },
  { category: "Fashion", emoji: "👕", keyword: "clothing apparel", min: 12, max: 260,
    brands: ["Zara", "H&M", "Levi's", "Uniqlo", "Tommy Hilfiger", "Calvin Klein", "Nike", "Puma"],
    types: ["Cotton T-Shirt", "Denim Jeans", "Hoodie", "Bomber Jacket", "Polo Shirt", "Chinos", "Sweatshirt"] },
  { category: "Toys", emoji: "🧸", keyword: "toy", min: 8, max: 220,
    brands: ["LEGO", "Hasbro", "Mattel", "Funko", "Nerf", "Hot Wheels"],
    types: ["Building Set", "Action Figure", "Board Game", "Plush Toy", "RC Car", "Puzzle"] },
];

// Small deterministic hash → 0..1.
const hash01 = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967295;
};

export function generateCatalogue(): Product[] {
  const out: Product[] = [];
  for (const g of GEN) {
    for (const brand of g.brands) {
      for (const type of g.types) {
        const id = `gen-${g.category}-${brand}-${type}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");
        const r = hash01(id);
        const priceUSD = Math.round((g.min + r * (g.max - g.min)) / 5) * 5;
        out.push({
          id,
          name: `${brand} ${type}`,
          brand,
          priceUSD,
          category: g.category,
          emoji: g.emoji,
          blurb: `${type} by ${brand}. Genuine ${g.category.toLowerCase()} — quality you can trust.`,
          keywords: `${brand} ${g.keyword}`,
        });
      }
    }
  }
  return out;
}

// Category-appropriate fulfilment line (a private island isn't "30-day returns").
const FULFILL: Record<string, string> = {
  Supercars: "Doorstep delivery · home test drive",
  Motorbikes: "Doorstep delivery · test ride",
  "Private Jets": "White-glove delivery · concierge onboarding",
  Yachts: "Marina delivery · sea trial included",
  "Real Estate": "Private viewing · ownership transfer",
  Watches: "Free insured delivery · 30-day returns",
  Electronics: "Free delivery · 7-day replacement",
  Fashion: "Free delivery · easy returns",
  Home: "Free delivery · installation included",
  Experiences: "Instant e-voucher · flexible dates",
};
export function fulfillment(cat: string): string {
  return FULFILL[cat] ?? "Free delivery";
}

// Cascade of search terms for the photo lookup: specific → broad → category, so a
// product always resolves to a real, relevant image (never a bare emoji tile).
export function productQueries(p: Product, colour?: string): string[] {
  const base = `${p.brand ? p.brand + " " : ""}${p.name}`.trim();
  const broad = p.keywords ? p.keywords.replace(/[,_-]+/g, " ").trim() : "";
  const list: string[] = [];
  if (colour) list.push(`${base} ${colour}`);
  list.push(base);
  if (broad) list.push(broad);
  list.push(p.category);
  return list;
}

const titleCase = (s: string) => s.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

interface DummyProduct {
  id: number;
  title: string;
  price: number;
  description: string;
  category: string;
  thumbnail: string;
  brand?: string;
}

// The everyday half of the "everything store": real products + real reliable photos
// (cdn.dummyjson.com) across ~25 categories. Merged with the curated luxury list.
export async function fetchEverydayProducts(signal?: AbortSignal): Promise<Product[]> {
  try {
    const res = await fetch(
      "https://dummyjson.com/products?limit=0&select=title,price,description,category,thumbnail,brand",
      { signal }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as { products?: DummyProduct[] };
    return (json.products ?? []).map((p) => ({
      id: `dj-${p.id}`,
      name: p.title || "Product",
      brand: p.brand,
      priceUSD: Number(p.price) || 0,
      category: titleCase(p.category || "Misc"),
      emoji: "🛍️",
      blurb: (p.description || "").slice(0, 110),
      keywords: p.category || "product",
      image: p.thumbnail || undefined,
    }));
  } catch {
    return [];
  }
}

// Deterministic "store" metadata (rating, reviews, discount, struck MRP) so the
// store reads like a real marketplace. Stable per product id.
export interface Deal { rating: number; reviews: number; discountPct: number; mrpUSD: number }
export function deal(p: Product): Deal {
  let h = 2166136261;
  for (let i = 0; i < p.id.length; i++) { h ^= p.id.charCodeAt(i); h = Math.imul(h, 16777619); }
  const next = (n: number) => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (Math.abs(h) % 1000) / 1000 * n; };
  const rating = Math.min(4.9, Math.round((3.8 + next(1.1)) * 10) / 10);
  const reviews = Math.round(140 + next(9000));
  const discountPct = Math.round(6 + next(38)); // 6–44%
  const mrpUSD = Math.round(p.priceUSD / (1 - discountPct / 100));
  return { rating, reviews, discountPct, mrpUSD };
}

// Price of a product given the selected options (base + deltas), in USD.
export function priceWithOptions(p: Product, opts: Record<string, string>): number {
  let total = p.priceUSD;
  for (const o of p.options ?? []) {
    const chosen = opts[o.label];
    const c = o.choices.find((x) => x.name === chosen);
    if (c) total += c.delta;
  }
  return total;
}

// Default = first choice of every option.
export function defaultOptions(p: Product): Record<string, string> {
  const out: Record<string, string> = {};
  for (const o of p.options ?? []) out[o.label] = o.choices[0].name;
  return out;
}

// Light checkout formatting so it *feels* real (none of it is used).
// Whatever the user types, we display a running fake number 1,2,3,…,9,0,1,…
// (its length tracks how many characters they've entered), so it always looks
// like a valid card being filled in — no matter which keys they press.
const seqDigits = (n: number) => Array.from({ length: n }, (_, i) => (i + 1) % 10).join("");

export const formatCard = (v: string) => {
  const n = Math.min(16, v.replace(/\s/g, "").length); // count everything but our spaces
  return seqDigits(n).replace(/(.{4})/g, "$1 ").trim();
};

export const formatExp = (v: string) => {
  const n = Math.min(4, v.replace(/\//g, "").length); // count everything but our slash
  const d = seqDigits(n);
  return n > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};

export const formatCvc = (v: string) => seqDigits(Math.min(4, v.length));
