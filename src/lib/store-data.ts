import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import { CatalogItem, DEFAULT_JEWELRY_SHOWCASE, DEFAULT_BEAUTY_SHOWCASE } from "./catalog-data";
import { prisma } from "./prisma";

export interface StoreCategory {
  id: string;
  name: string;
  slug: string;
  universe: "JEWELRY" | "BEAUTY_SKIN_HAIR";
  description?: string;
  image?: string;
  sortOrder?: number;
  isActive: boolean;
  createdAt: string;
}

export interface StoreUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: "ADMIN" | "STAFF" | "SELLER" | "CUSTOMER";
  passwordHash: string;
  sellerShopName?: string;
  sellerBio?: string;
  sellerWhatsApp?: string;
  sellerInstagram?: string;
  sellerTikTok?: string;
  sellerFacebook?: string;
  sellerCity?: string;
  sellerCommission?: number; // admin profit margin %
  adminProfitMargin?: number; // e.g. 15 for 15%
  status: "ACTIVE" | "SUSPENDED";
  createdAt: string;
}

export type StoreProduct = CatalogItem;

// Default initial categories that Admin can manage and expand
const defaultCategories: StoreCategory[] = [
  {
    id: "cat-skincare",
    name: "Silk Skincare & Serums",
    slug: "silk-skincare",
    universe: "BEAUTY_SKIN_HAIR",
    description: "Bio-fermented silk peptides, rose damascena toners & night glow elixirs",
    isActive: true,
    sortOrder: 1,
    createdAt: new Date().toISOString(),
  },
  {
    id: "cat-facewash",
    name: "Facewash & Cleansers",
    slug: "facewash-cleansers",
    universe: "BEAUTY_SKIN_HAIR",
    description: "Cloud foaming rose cleansers, 24K gold face polishes & tea tree clarifying washes",
    isActive: true,
    sortOrder: 2,
    createdAt: new Date().toISOString(),
  },
  {
    id: "cat-hair",
    name: "Hair Elixirs & Fragrance",
    slug: "hair-fragrance",
    universe: "BEAUTY_SKIN_HAIR",
    description: "Moroccan cashmere argan hair oils, amber perfume mists & leave-in silk glazes",
    isActive: true,
    sortOrder: 3,
    createdAt: new Date().toISOString(),
  },
  {
    id: "cat-lips",
    name: "Luxe Lip Care & Velvet Rouges",
    slug: "luxe-lips",
    universe: "BEAUTY_SKIN_HAIR",
    description: "Velvet matte liquid lipsticks, 24K gold lip oils & boxed lip caskets",
    isActive: true,
    sortOrder: 4,
    createdAt: new Date().toISOString(),
  },
  {
    id: "cat-chokers",
    name: "Bridal Chokers & Necklaces",
    slug: "chokers-necklaces",
    universe: "JEWELRY",
    description: "18K & 22K gold-plated bridal chokers, freshwater baroque pearls & royal emerald drops",
    isActive: true,
    sortOrder: 5,
    createdAt: new Date().toISOString(),
  },
  {
    id: "cat-earrings",
    name: "Earrings & Traditional Jhumkas",
    slug: "earrings-jhumkas",
    universe: "JEWELRY",
    description: "Handcrafted Mughal Meenakari jhumkas, chandbalis & solitaire studs",
    isActive: true,
    sortOrder: 6,
    createdAt: new Date().toISOString(),
  },
  {
    id: "cat-rings",
    name: "Rings & Solitaires",
    slug: "rings-solitaires",
    universe: "JEWELRY",
    description: "2-carat crown solitaire rings, cocktail emeralds & eternity chevron bands",
    isActive: true,
    sortOrder: 7,
    createdAt: new Date().toISOString(),
  },
  {
    id: "cat-bangles",
    name: "Royal Kundan & Bangles",
    slug: "kundan-bangles",
    universe: "JEWELRY",
    description: "Polki diamond kara pairs, zircon tennis bracelets & pearl cuffs",
    isActive: true,
    sortOrder: 8,
    createdAt: new Date().toISOString(),
  },
];

// Default initial users
const defaultUsers: StoreUser[] = [
  {
    id: "usr-admin-1",
    name: "Veloura Atelier Admin",
    email: "admin@veloura.pk",
    phone: "+92 321 9954325",
    role: "ADMIN",
    passwordHash: "$2a$10$bkiZ5AKUsindNlxkOClbDuHI76jlKp5U6GPa/9B9CuGY.SS3ogQYa",
    status: "ACTIVE",
    createdAt: new Date().toISOString(),
  },
  {
    id: "usr-admin-2",
    name: "Jiya Ahmad (Founder)",
    email: "admin@veloura.com",
    phone: "+92 321 9954325",
    role: "ADMIN",
    passwordHash: "$2a$10$bkiZ5AKUsindNlxkOClbDuHI76jlKp5U6GPa/9B9CuGY.SS3ogQYa",
    status: "ACTIVE",
    createdAt: new Date().toISOString(),
  },
  {
    id: "usr-staff-1",
    name: "Zainab Raza (Order Dispatch Manager)",
    email: "zainab.staff@veloura.pk",
    phone: "+92 301 4455667",
    role: "STAFF",
    passwordHash: "$2a$10$SRTFI6QEAIyAt7BhcLaMU.gVShSowALAxKQNqm.hNmZbiLayg3M1y",
    status: "ACTIVE",
    createdAt: new Date().toISOString(),
  },
  {
    id: "usr-seller-1",
    name: "Lahore Heritage Pearls & Jewels",
    email: "vendor.jewels@veloura.pk",
    phone: "+92 300 8899112",
    role: "SELLER",
    passwordHash: "$2a$10$Zpm/hOHqgBzS4dObuE7WAOKC5.zlR1uexHH7AR3DmtQVHXghr9p7K",
    sellerShopName: "Lahore Heritage Jewels & Pearls",
    sellerBio: "Handcrafted 18K & 22K gold-plated bridal jewellery, royal Kundan chokers & organic baroque pearls.",
    sellerWhatsApp: "+92 300 8899112",
    sellerInstagram: "https://instagram.com/veloura.jewels",
    sellerTikTok: "https://tiktok.com/@velourajewels",
    sellerFacebook: "https://facebook.com/velourajewels",
    sellerCity: "Lahore",
    sellerCommission: 15,
    adminProfitMargin: 15,
    status: "ACTIVE",
    createdAt: new Date().toISOString(),
  },
];

interface DBState {
  users: StoreUser[];
  products: StoreProduct[];
  categories: StoreCategory[];
}

let memoryState: DBState | null = null;

function getDbFile(): string {
  if (process.env.VERCEL) {
    return path.join("/tmp", "store-db.json");
  }
  return path.join(process.cwd(), "data", "store-db.json");
}

function loadDb(): DBState {
  if (memoryState) return memoryState;

  // 1. Try persistent file (temp or project data)
  const candidateFiles = [
    getDbFile(),
    path.join(process.cwd(), "data", "store-db.json"),
  ];

  for (const fpath of candidateFiles) {
    try {
      if (fs.existsSync(fpath)) {
        const raw = fs.readFileSync(fpath, "utf-8");
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.products) && parsed.products.length > 0) {
          memoryState = {
            users: parsed.users && parsed.users.length > 0 ? parsed.users : defaultUsers,
            categories: parsed.categories && parsed.categories.length > 0 ? parsed.categories : defaultCategories,
            products: parsed.products,
          };
          return memoryState;
        }
      }
    } catch (err) {
      // Continue to next candidate
    }
  }

  // Fallback to initial showcases if empty
  const initialProducts = [
    ...DEFAULT_JEWELRY_SHOWCASE,
    ...DEFAULT_BEAUTY_SHOWCASE,
  ];

  memoryState = {
    users: defaultUsers,
    categories: defaultCategories,
    products: initialProducts,
  };

  saveDb(memoryState);
  return memoryState;
}

function saveDb(state: DBState) {
  try {
    const targetFile = getDbFile();
    const dir = path.dirname(targetFile);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(targetFile, JSON.stringify(state, null, 2), "utf-8");
  } catch (err) {
    console.warn("Notice: Persistent DB write skipped in serverless environment:", err);
  }
}

// ── METADATA & PRISMA HELPERS ──────────────────────────────────────────────
const META_PREFIX = "__veloura_";

export function encodeProductTags(
  userTags: string[] = [],
  meta: {
    universe?: string;
    subCategory?: string;
    isDeal?: boolean;
    dealBadge?: string;
    sellerId?: string;
    sellerShopName?: string;
  } = {}
): string[] {
  const clean = userTags
    .map((t) => (typeof t === "string" ? t.trim() : ""))
    .filter((t) => t.length > 0 && !t.startsWith(META_PREFIX));

  const encoded = [...clean];
  if (meta.universe) encoded.push(`${META_PREFIX}universe:${meta.universe}`);
  if (meta.subCategory) encoded.push(`${META_PREFIX}sub:${meta.subCategory}`);
  if (meta.isDeal) encoded.push(`${META_PREFIX}deal:1`);
  if (meta.dealBadge) encoded.push(`${META_PREFIX}badge:${meta.dealBadge}`);
  if (meta.sellerId) encoded.push(`${META_PREFIX}seller:${meta.sellerId}`);
  if (meta.sellerShopName) encoded.push(`${META_PREFIX}shop:${meta.sellerShopName}`);
  return encoded;
}

export function decodeProductTags(rawTags: string[] = []): {
  cleanTags: string[];
  universe?: "JEWELRY" | "BEAUTY_SKIN_HAIR";
  subCategory?: string;
  isDeal?: boolean;
  dealBadge?: string;
  sellerId?: string;
  sellerShopName?: string;
} {
  const cleanTags: string[] = [];
  let universe: "JEWELRY" | "BEAUTY_SKIN_HAIR" | undefined;
  let subCategory: string | undefined;
  let isDeal: boolean | undefined;
  let dealBadge: string | undefined;
  let sellerId: string | undefined;
  let sellerShopName: string | undefined;

  for (const tag of rawTags || []) {
    if (typeof tag !== "string") continue;
    if (tag.startsWith(`${META_PREFIX}universe:`)) {
      const val = tag.slice(`${META_PREFIX}universe:`.length);
      if (val === "JEWELRY" || val === "BEAUTY_SKIN_HAIR") universe = val;
    } else if (tag.startsWith(`${META_PREFIX}sub:`)) {
      subCategory = tag.slice(`${META_PREFIX}sub:`.length);
    } else if (tag === `${META_PREFIX}deal:1`) {
      isDeal = true;
    } else if (tag.startsWith(`${META_PREFIX}badge:`)) {
      dealBadge = tag.slice(`${META_PREFIX}badge:`.length);
    } else if (tag.startsWith(`${META_PREFIX}seller:`)) {
      sellerId = tag.slice(`${META_PREFIX}seller:`.length);
    } else if (tag.startsWith(`${META_PREFIX}shop:`)) {
      sellerShopName = tag.slice(`${META_PREFIX}shop:`.length);
    } else if (!tag.startsWith(META_PREFIX)) {
      cleanTags.push(tag);
    }
  }

  return { cleanTags, universe, subCategory, isDeal, dealBadge, sellerId, sellerShopName };
}

export function inferUniverseFromCategory(name = "", slug = ""): "JEWELRY" | "BEAUTY_SKIN_HAIR" {
  const haystack = `${name} ${slug}`.toLowerCase();
  const jewelryKeywords = [
    "jewel",
    "ring",
    "choker",
    "jhumka",
    "earring",
    "bangle",
    "necklace",
    "pearl",
    "kundan",
    "bracelet",
    "pendant",
    "anklet",
    "bridal",
    "solitaire",
    "polki",
    "chandbali",
    "kara",
  ];
  return jewelryKeywords.some((kw) => haystack.includes(kw)) ? "JEWELRY" : "BEAUTY_SKIN_HAIR";
}

export function isDbConnectionError(err: any): boolean {
  const code = err?.code || "";
  const msg = String(err?.message || "").toLowerCase();
  return (
    code === "P1001" ||
    code === "P1002" ||
    code === "P1003" ||
    code === "P1008" ||
    code === "P1017" ||
    msg.includes("can't reach database server") ||
    msg.includes("econnrefused") ||
    msg.includes("etimedout") ||
    msg.includes("enotfound") ||
    msg.includes("connection") ||
    msg.includes("engine is not yet connected")
  );
}

export function mapPrismaProduct(p: any): StoreProduct {
  const decoded = decodeProductTags(p.tags || []);
  const dbCatName = p.category?.name || "";
  const dbCatSlug = p.category?.slug || "";
  const universe = decoded.universe || inferUniverseFromCategory(dbCatName, dbCatSlug);
  const hasSale = Boolean(p.salePrice && p.salePrice > 0 && p.salePrice < p.price);
  const isDeal = decoded.isDeal !== undefined ? decoded.isDeal : hasSale;

  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    description: p.description || p.name,
    shortDescription: p.shortDescription || (p.description ? p.description.slice(0, 110) : p.name),
    price: Number(p.price),
    salePrice: p.salePrice !== null && p.salePrice !== undefined ? Number(p.salePrice) : null,
    sku: p.sku || `VEL-${String(p.id).slice(-4)}`,
    universe,
    subCategory: decoded.subCategory || dbCatName || (universe === "JEWELRY" ? "Fine Jewellery" : "Silk Skincare"),
    category: {
      id: p.category?.id || "cat-default",
      name: dbCatName || "General",
      slug: dbCatSlug || "general",
    },
    brand: p.brand || "VELOURA",
    stock: Number(p.stock ?? 0),
    isPublished: Boolean(p.isPublished),
    isFeatured: Boolean(p.isFeatured),
    isDeal,
    dealBadge: decoded.dealBadge || (isDeal ? "SPECIAL DEAL" : undefined),
    tags: decoded.cleanTags,
    images: Array.isArray(p.images)
      ? p.images.map((img: any) => ({
          id: img.id,
          url: img.url,
          alt: img.alt || p.name,
          isPrimary: Boolean(img.isPrimary),
          sortOrder: Number(img.sortOrder ?? 0),
        }))
      : [],
    sellerId: decoded.sellerId,
    sellerShopName: decoded.sellerShopName,
    createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : String(p.createdAt || new Date().toISOString()),
  };
}

export function syncStoreCacheProduct(product: StoreProduct) {
  try {
    const db = loadDb();
    const idx = db.products.findIndex((p) => p.id === product.id || p.slug === product.slug);
    if (idx >= 0) {
      db.products[idx] = { ...db.products[idx], ...product };
    } else {
      db.products.unshift(product);
    }
    saveDb(db);
  } catch {
    // Non-fatal in serverless
  }
}

export function removeStoreCacheProduct(idOrSlug: string) {
  try {
    const db = loadDb();
    const prevLen = db.products.length;
    db.products = db.products.filter((p) => p.id !== idOrSlug && p.slug !== idOrSlug);
    if (db.products.length !== prevLen) {
      saveDb(db);
    }
  } catch {
    // Non-fatal in serverless
  }
}

// ── CATEGORIES API ─────────────────────────────────────────────────────────
export async function getStoreCategories(universe?: string): Promise<StoreCategory[]> {
  const db = loadDb();
  const storeCatsBySlug = new Map(db.categories.map((c) => [c.slug, c]));

  let list: StoreCategory[] = db.categories.filter((c) => c.isActive);

  try {
    const prismaCats = await prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });

    if (prismaCats && prismaCats.length > 0) {
      const mergedMap = new Map<string, StoreCategory>();

      for (const c of list) {
        mergedMap.set(c.slug, c);
      }

      for (const pc of prismaCats) {
        const matched = storeCatsBySlug.get(pc.slug);
        const inferredUniverse =
          matched?.universe ||
          (pc.description?.includes("[JEWELRY]")
            ? "JEWELRY"
            : pc.description?.includes("[BEAUTY_SKIN_HAIR]")
            ? "BEAUTY_SKIN_HAIR"
            : inferUniverseFromCategory(pc.name, pc.slug));

        mergedMap.set(pc.slug, {
          id: pc.id,
          name: pc.name,
          slug: pc.slug,
          universe: inferredUniverse,
          description: pc.description?.replace(/\s*\[(JEWELRY|BEAUTY_SKIN_HAIR)\]\s*/g, "").trim() || matched?.description || "",
          image: pc.image || matched?.image || "",
          sortOrder: pc.sortOrder,
          isActive: pc.isActive,
          createdAt: pc.createdAt.toISOString(),
        });
      }

      list = Array.from(mergedMap.values());
    }
  } catch {
    // Fallback to store-db categories
  }

  if (universe && universe !== "ALL" && universe !== "DEALS") {
    list = list.filter((c) => c.universe === universe);
  }
  return list.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
}

export async function addStoreCategory(cat: {
  name: string;
  universe: "JEWELRY" | "BEAUTY_SKIN_HAIR";
  description?: string;
  image?: string;
}): Promise<StoreCategory> {
  const db = loadDb();
  const cleanName = cat.name.trim();
  const slug =
    cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || `cat-${Date.now()}`;

  const existing = db.categories.find(
    (c) => c.slug === slug || c.name.toLowerCase() === cleanName.toLowerCase()
  );

  let savedCat: StoreCategory;
  if (existing) {
    savedCat = existing;
  } else {
    savedCat = {
      id: `cat-${Date.now().toString().slice(-6)}`,
      name: cleanName,
      slug,
      universe: cat.universe,
      description: cat.description?.trim() || "",
      image: cat.image || "",
      sortOrder: db.categories.length + 1,
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    db.categories.push(savedCat);
    saveDb(db);
  }

  // Also ensure category exists in Prisma PostgreSQL
  try {
    const descWithTag = `${savedCat.description || cleanName} [${cat.universe}]`.trim();
    const prismaCat = await prisma.category.upsert({
      where: { slug: savedCat.slug },
      update: { name: savedCat.name, isActive: true },
      create: {
        name: savedCat.name,
        slug: savedCat.slug,
        description: descWithTag,
        image: savedCat.image || null,
        sortOrder: savedCat.sortOrder || 0,
        isActive: true,
      },
    });
    return {
      ...savedCat,
      id: prismaCat.id,
    };
  } catch {
    return savedCat;
  }
}

export async function updateStoreCategory(id: string, updates: Partial<StoreCategory>): Promise<StoreCategory | null> {
  const db = loadDb();
  const idx = db.categories.findIndex((c) => c.id === id || c.slug === id);
  let updatedLocal: StoreCategory | null = null;

  if (idx !== -1) {
    db.categories[idx] = {
      ...db.categories[idx],
      ...updates,
      id: db.categories[idx].id,
    };
    saveDb(db);
    updatedLocal = db.categories[idx];
  }

  try {
    const existingPrisma = await prisma.category.findFirst({
      where: { OR: [{ id }, { slug: id }] },
    });
    if (existingPrisma) {
      const updatedPrisma = await prisma.category.update({
        where: { id: existingPrisma.id },
        data: {
          ...(updates.name && { name: updates.name.trim() }),
          ...(updates.description !== undefined && { description: updates.description }),
          ...(updates.image !== undefined && { image: updates.image }),
          ...(updates.isActive !== undefined && { isActive: updates.isActive }),
          ...(updates.sortOrder !== undefined && { sortOrder: updates.sortOrder }),
        },
      });
      return {
        id: updatedPrisma.id,
        name: updatedPrisma.name,
        slug: updatedPrisma.slug,
        universe: updates.universe || inferUniverseFromCategory(updatedPrisma.name, updatedPrisma.slug),
        description: updatedPrisma.description || "",
        image: updatedPrisma.image || "",
        sortOrder: updatedPrisma.sortOrder,
        isActive: updatedPrisma.isActive,
        createdAt: updatedPrisma.createdAt.toISOString(),
      };
    }
  } catch {
    // Ignore if Prisma unavailable
  }

  return updatedLocal;
}

export async function deleteStoreCategory(id: string): Promise<boolean> {
  const db = loadDb();
  const initialLen = db.categories.length;
  const target = db.categories.find((c) => c.id === id || c.slug === id);
  db.categories = db.categories.filter((c) => c.id !== id && c.slug !== id);
  let deleted = db.categories.length !== initialLen;
  if (deleted) {
    saveDb(db);
  }

  try {
    const existingPrisma = await prisma.category.findFirst({
      where: { OR: [{ id }, { slug: target?.slug || id }] },
    });
    if (existingPrisma) {
      await prisma.category.delete({ where: { id: existingPrisma.id } });
      deleted = true;
    }
  } catch {
    // Ignore if Prisma unavailable
  }

  return deleted;
}

// ── PRODUCTS API ───────────────────────────────────────────────────────────
export async function getStoreProducts(filter?: {
  universe?: "JEWELRY" | "BEAUTY_SKIN_HAIR" | "DEALS" | string | null;
  subCategory?: string | null;
  categorySlug?: string | null;
  deals?: boolean;
  featured?: boolean;
  search?: string | null;
  sort?: string;
  limit?: number;
  sellerId?: string | null;
  includeUnpublished?: boolean;
}): Promise<StoreProduct[]> {
  // 1. Query Prisma PostgreSQL as primary source of truth
  try {
    const where: any = filter?.includeUnpublished ? {} : { isPublished: true };
    if (filter?.featured) {
      where.isFeatured = true;
    }
    if (filter?.categorySlug) {
      where.category = { slug: filter.categorySlug };
    }

    const prismaProds = await prisma.product.findMany({
      where,
      include: {
        category: true,
        images: { orderBy: { sortOrder: "asc" } },
      },
      orderBy: { createdAt: "desc" },
    });

    if (prismaProds && prismaProds.length > 0) {
      let mapped: StoreProduct[] = prismaProds.map(mapPrismaProduct);

      if (filter?.deals || filter?.universe === "DEALS") {
        mapped = mapped.filter(
          (p) => p.isDeal || (p.salePrice && p.salePrice > 0 && p.salePrice < p.price)
        );
      } else if (filter?.universe && filter.universe !== "ALL") {
        mapped = mapped.filter((p) => p.universe === filter.universe);
      }

      if (filter?.subCategory && !filter.subCategory.startsWith("All")) {
        mapped = mapped.filter(
          (p) =>
            p.subCategory === filter.subCategory ||
            p.category?.name === filter.subCategory
        );
      }

      if (filter?.sellerId) {
        mapped = mapped.filter((p) => p.sellerId === filter.sellerId);
      }

      if (filter?.search) {
        const q = filter.search.toLowerCase();
        mapped = mapped.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q) ||
            (p.subCategory && p.subCategory.toLowerCase().includes(q)) ||
            (p.category?.name && p.category.name.toLowerCase().includes(q)) ||
            p.tags.some((t) => t.toLowerCase().includes(q))
        );
      }

      if (filter?.sort === "price-asc") {
        mapped.sort((a, b) => (a.salePrice || a.price) - (b.salePrice || b.price));
      } else if (filter?.sort === "price-desc") {
        mapped.sort((a, b) => (b.salePrice || b.price) - (a.salePrice || a.price));
      } else {
        mapped.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      }

      if (filter?.limit) {
        mapped = mapped.slice(0, filter.limit);
      }

      return mapped;
    }
  } catch (dbErr) {
    console.warn("Prisma getStoreProducts fallback:", dbErr);
  }

  // 2. Fallback from JSON / Memory DB (when DB is empty or unreachable)
  const db = loadDb();
  let list = filter?.includeUnpublished ? [...db.products] : db.products.filter((p) => p.isPublished);

  // Deals tab / filter: show products marked as deal OR having a sale price
  if (filter?.deals || filter?.universe === "DEALS") {
    list = list.filter((p) => p.isDeal || (p.salePrice && p.salePrice > 0 && p.salePrice < p.price));
  } else if (filter?.universe && filter.universe !== "ALL") {
    list = list.filter((p) => p.universe === filter.universe);
  }

  // Category filter
  if (filter?.categorySlug) {
    list = list.filter((p) => p.category?.slug === filter.categorySlug);
  }

  // SubCategory filter
  if (filter?.subCategory && !filter.subCategory.startsWith("All")) {
    list = list.filter((p) => p.subCategory === filter.subCategory || p.category?.name === filter.subCategory);
  }

  if (filter?.featured) {
    list = list.filter((p) => p.isFeatured);
  }

  if (filter?.sellerId) {
    list = list.filter((p) => p.sellerId === filter.sellerId);
  }

  if (filter?.search) {
    const q = filter.search.toLowerCase();
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.subCategory && p.subCategory.toLowerCase().includes(q)) ||
        (p.category?.name && p.category.name.toLowerCase().includes(q)) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
    );
  }

  if (filter?.sort === "price-asc") {
    list.sort((a, b) => (a.salePrice || a.price) - (b.salePrice || b.price));
  } else if (filter?.sort === "price-desc") {
    list.sort((a, b) => (b.salePrice || b.price) - (a.salePrice || a.price));
  } else {
    // Newest first
    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  if (filter?.limit) {
    list = list.slice(0, filter.limit);
  }

  return list;
}

export async function getStoreProductBySlugOrId(identifier: string): Promise<StoreProduct | null> {
  // 1. Check Prisma PostgreSQL first so updates are always fresh
  try {
    const p = await prisma.product.findFirst({
      where: {
        OR: [{ slug: identifier }, { id: identifier }],
      },
      include: {
        category: true,
        images: { orderBy: { sortOrder: "asc" } },
      },
    });

    if (p) {
      return mapPrismaProduct(p);
    }
  } catch {
    // Continue to fallback
  }

  // 2. Fallback to store-db.json
  const db = loadDb();
  return db.products.find((p) => p.slug === identifier || p.id === identifier) || null;
}

export async function upsertStoreProduct(productData: Partial<StoreProduct>): Promise<StoreProduct> {
  const db = loadDb();
  let prodIndex = -1;

  if (productData.id) {
    prodIndex = db.products.findIndex((p) => p.id === productData.id);
  } else if (productData.slug) {
    prodIndex = db.products.findIndex((p) => p.slug === productData.slug);
  }

  if (prodIndex >= 0) {
    const existing = db.products[prodIndex];
    const updated: StoreProduct = {
      ...existing,
      ...productData,
      id: existing.id,
      slug: productData.slug || existing.slug,
      price: Number(productData.price ?? existing.price),
      salePrice: productData.salePrice !== undefined ? (productData.salePrice ? Number(productData.salePrice) : null) : existing.salePrice,
      isDeal: productData.isDeal !== undefined ? Boolean(productData.isDeal) : existing.isDeal,
      dealBadge: productData.dealBadge || existing.dealBadge,
      images: productData.images || existing.images,
    };
    db.products[prodIndex] = updated;
    saveDb(db);
    return updated;
  } else {
    const newId = productData.id || `prod-${Date.now()}`;
    const newSlug =
      productData.slug ||
      (productData.name
        ? productData.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
        : `prod-${Date.now()}`);

    // Auto calculate price if sellerBasePrice and adminProfitMargin are provided
    let finalPrice = Number(productData.price || 0);
    if (productData.sellerBasePrice && productData.adminProfitMargin) {
      const margin = Math.round(productData.sellerBasePrice * (productData.adminProfitMargin / 100));
      finalPrice = productData.sellerBasePrice + margin;
    }

    const newProduct: StoreProduct = {
      id: newId,
      name: productData.name || "Untitled Creation",
      slug: newSlug,
      description: productData.description || "",
      shortDescription:
        productData.shortDescription || (productData.description ? productData.description.slice(0, 110) + "..." : ""),
      price: finalPrice,
      salePrice: productData.salePrice ? Number(productData.salePrice) : null,
      isDeal: Boolean(productData.isDeal),
      dealBadge: productData.dealBadge || (productData.isDeal ? "SPECIAL DEAL" : undefined),
      sku: productData.sku || `VEL-NEW-${Date.now().toString().slice(-4)}`,
      category: productData.category || {
        id: "cat-skincare",
        name: "Silk Skincare & Serums",
        slug: "silk-skincare",
      },
      universe: productData.universe || "BEAUTY_SKIN_HAIR",
      subCategory: productData.subCategory || "Facewash & Cleansers",
      brand: productData.brand || "VELOURA Haute Atelier",
      stock: Number(productData.stock ?? 15),
      isPublished: productData.isPublished !== undefined ? Boolean(productData.isPublished) : true,
      isFeatured: Boolean(productData.isFeatured),
      tags: productData.tags || [],
      images:
        productData.images && productData.images.length > 0
          ? productData.images
          : [],
      sellerId: productData.sellerId || "usr-admin-1",
      sellerName: productData.sellerName || "Veloura Atelier Admin",
      sellerShopName: productData.sellerShopName || "Veloura Haute Atelier",
      sellerBasePrice: productData.sellerBasePrice,
      adminProfitMargin: productData.adminProfitMargin || 15,
      createdAt: new Date().toISOString(),
    };

    db.products.unshift(newProduct);
    saveDb(db);
    return newProduct;
  }
}

export async function deleteStoreProduct(id: string): Promise<boolean> {
  const db = loadDb();
  const initialLen = db.products.length;
  db.products = db.products.filter((p) => p.id !== id && p.slug !== id);
  if (db.products.length !== initialLen) {
    saveDb(db);
    return true;
  }
  return false;
}

// ── USER / SELLER PROFILE API ──────────────────────────────────────────────
export async function getStoreUsers(): Promise<StoreUser[]> {
  const db = loadDb();
  return db.users;
}

export async function addStoreUser(userData: {
  name: string;
  email: string;
  phone?: string;
  password?: string;
  role: "ADMIN" | "STAFF" | "SELLER" | "CUSTOMER";
  sellerShopName?: string;
  sellerCommission?: number;
  adminProfitMargin?: number;
}): Promise<StoreUser> {
  const db = loadDb();
  const cleanEmail = userData.email.trim().toLowerCase();

  const existing = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
  if (existing) {
    throw new Error("User with this email already exists in Atelier");
  }

  const rawPassword = userData.password || "welcome123";
  const passwordHash = await bcrypt.hash(rawPassword, 10);
  const margin =
    userData.adminProfitMargin !== undefined
      ? Number(userData.adminProfitMargin)
      : userData.sellerCommission !== undefined
      ? Number(userData.sellerCommission)
      : 15;

  const newUser: StoreUser = {
    id: `usr-${Date.now().toString().slice(-6)}`,
    name: userData.name.trim(),
    email: cleanEmail,
    phone: userData.phone?.trim() || "",
    role: userData.role,
    passwordHash,
    sellerShopName:
      userData.sellerShopName?.trim() || (userData.role === "SELLER" ? `${userData.name}'s Shop` : undefined),
    sellerCommission: margin,
    adminProfitMargin: margin,
    sellerCity: "Lahore",
    status: "ACTIVE",
    createdAt: new Date().toISOString(),
  };

  db.users.unshift(newUser);
  saveDb(db);
  return newUser;
}

export async function updateStoreUser(id: string, updates: Partial<StoreUser>): Promise<StoreUser | null> {
  const db = loadDb();
  const idx = db.users.findIndex((u) => u.id === id);
  if (idx === -1) return null;

  db.users[idx] = {
    ...db.users[idx],
    ...updates,
    id: db.users[idx].id,
  };
  saveDb(db);
  return db.users[idx];
}

export async function updateSellerProfile(
  userId: string,
  profile: {
    sellerShopName?: string;
    sellerBio?: string;
    sellerWhatsApp?: string;
    sellerInstagram?: string;
    sellerTikTok?: string;
    sellerFacebook?: string;
    sellerCity?: string;
    phone?: string;
    name?: string;
  }
): Promise<StoreUser | null> {
  const db = loadDb();
  const idx = db.users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;

  db.users[idx] = {
    ...db.users[idx],
    ...profile,
  };

  if (profile.sellerShopName) {
    db.products.forEach((p) => {
      if (p.sellerId === userId) {
        p.sellerShopName = profile.sellerShopName;
      }
    });
  }

  saveDb(db);
  return db.users[idx];
}

export async function deleteStoreUser(id: string): Promise<boolean> {
  const db = loadDb();
  const target = db.users.find((u) => u.id === id);
  if (target && target.email === "admin@veloura.pk") {
    throw new Error("Super Admin cannot be deleted");
  }
  const initialLen = db.users.length;
  db.users = db.users.filter((u) => u.id !== id);
  if (db.products) {
    db.products.forEach((p) => {
      if (p.sellerId === id) {
        p.isPublished = false;
      }
    });
  }
  if (db.users.length !== initialLen) {
    saveDb(db);
    return true;
  }
  return false;
}

export async function findUserByEmail(email: string): Promise<StoreUser | null> {
  const db = loadDb();
  const cleanEmail = email.trim().toLowerCase();
  return db.users.find((u) => u.email.toLowerCase() === cleanEmail) || null;
}

export async function findUserById(id: string): Promise<StoreUser | null> {
  const db = loadDb();
  return db.users.find((u) => u.id === id) || null;
}
