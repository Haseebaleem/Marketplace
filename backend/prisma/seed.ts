/**
 * Idempotent seed. Safe to run any number of times:
 *
 *   npm run seed            categories + admin + demo data
 *   npm run seed -- --base  categories + admin only (no demo data)
 *
 * Demo data is created only for records that don't exist yet (matched by
 * email / slug), so re-running never duplicates anything and never touches
 * accounts you created yourself.
 */
import "dotenv/config"; // `npm run seed` runs tsx directly, which doesn't load .env
import bcrypt from "bcryptjs";
import sharp from "sharp";
import { prisma } from "../src/config/prisma.js";
import { slugify } from "../src/utils/slug.js";
import { closeRedis, connectRedis } from "../src/config/redis.js";
import { invalidateCatalog } from "../src/utils/cache.js";
import { ensureDirs, processImage, PRODUCTS_DIR, LOGOS_DIR } from "../src/utils/images.js";


const DEMO_PASSWORD = "Password123";

interface CategorySeed {
  name: string;
  children?: CategorySeed[];
}

const CATEGORIES: CategorySeed[] = [
  {
    name: "Electronics",
    children: [{ name: "Phones" }, { name: "Laptops" }, { name: "Headphones" }],
  },
  { name: "Clothing" },
  { name: "Home & Kitchen" },
  { name: "Books" },
  { name: "Sports & Outdoors" },
  { name: "Beauty & Personal Care" },
];

const log = (msg: string) => {
  // eslint-disable-next-line no-console
  console.log(msg);
};

const ensureCategory = async (spec: CategorySeed, parentId: string | null): Promise<void> => {
  const slug = slugify(spec.name);
  const existing = await prisma.category.findUnique({ where: { slug } });
  let id: string;
  if (existing) {
    id = existing.id;
  } else {
    const created = await prisma.category.create({ data: { name: spec.name, slug, parentId } });
    id = created.id;
    log(`  + category "${spec.name}" (${slug})`);
  }
  for (const child of spec.children ?? []) {
    await ensureCategory(child, id);
  }
};

const isProduction = process.env.NODE_ENV === "production";

const ensureAdmin = async () => {
  const email = (process.env.SEED_ADMIN_EMAIL ?? "admin@marketplace.local").toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD ?? "ChangeMe123!";
  if (isProduction) {
    const weak =
      !process.env.SEED_ADMIN_EMAIL ||
      !process.env.SEED_ADMIN_PASSWORD ||
      password === "ChangeMe123!" ||
      password.length < 12;
    if (weak) {
      throw new Error(
        "In production set SEED_ADMIN_EMAIL and a strong SEED_ADMIN_PASSWORD (12+ characters, not the example).",
      );
    }
  }
  const name = process.env.SEED_ADMIN_NAME ?? "Platform Admin";
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.role !== "ADMIN") {
      log(`  ! ${email} exists but is a ${existing.role}; not promoting it`);
    }
    return;
  }
  await prisma.user.create({
    data: {
      email,
      name,
      role: "ADMIN",
      password: await bcrypt.hash(password, 10),
      emailVerified: true,
    },
  });
  log(`  + admin ${email}`);
};

// ── Demo data ─────────────────────────────────────────────────────────────

const PALETTE = ["#2563eb", "#16a34a", "#db2777", "#ea580c", "#7c3aed", "#0891b2", "#ca8a04", "#475569"];

const escapeXml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Renders a simple branded placeholder image so the demo has real uploads. */
const placeholderImage = async (label: string, colorIndex: number, variant = 0) => {
  const bg = PALETTE[colorIndex % PALETTE.length]!;
  const accent = PALETTE[(colorIndex + 3 + variant) % PALETTE.length]!;
  const words = label.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    if ((line + " " + w).trim().length > 16) {
      lines.push(line.trim());
      line = w;
    } else {
      line = `${line} ${w}`;
    }
  }
  if (line.trim()) lines.push(line.trim());
  const text = lines
    .slice(0, 3)
    .map(
      (l, i) =>
        `<text x="600" y="${560 + i * 90 - (lines.length - 1) * 45}" font-family="Helvetica, Arial, sans-serif" font-size="80" font-weight="700" fill="#ffffff" text-anchor="middle">${escapeXml(l)}</text>`,
    )
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${bg}"/><stop offset="1" stop-color="${accent}"/>
    </linearGradient></defs>
    <rect width="1200" height="1200" fill="url(#g)"/>
    <circle cx="${300 + variant * 200}" cy="260" r="160" fill="#ffffff" fill-opacity="0.12"/>
    <circle cx="950" cy="${950 - variant * 120}" r="220" fill="#000000" fill-opacity="0.08"/>
    ${text}
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
};

interface DemoSupplier {
  email: string;
  name: string;
  storeName: string;
  description: string;
  products: Array<{
    name: string;
    category: string;
    price: number;
    stock: number;
    description: string;
  }>;
}

const DEMO_SUPPLIERS: DemoSupplier[] = [
  {
    email: "northwind@demo.local",
    name: "Sara Khan",
    storeName: "Northwind Electronics",
    description: "Phones, laptops and audio gear — sourced direct, shipped fast.",
    products: [
      { name: "Aurora X12 Smartphone", category: "phones", price: 499.0, stock: 25, description: "6.5-inch OLED display, 128 GB storage, dual camera with night mode and all-day battery." },
      { name: "Pixelate Mini Phone", category: "phones", price: 329.99, stock: 3, description: "A compact 5.4-inch phone that fits any pocket. 64 GB storage and fast charging." },
      { name: "Zenbook Air 14 Laptop", category: "laptops", price: 1099.0, stock: 10, description: "Ultra-light 14-inch laptop with 16 GB RAM, 512 GB SSD and a 12-hour battery." },
      { name: "Studio Pro Headphones", category: "headphones", price: 149.5, stock: 40, description: "Over-ear wireless headphones with active noise cancelling and 30-hour battery life." },
      { name: "Pulse Wireless Earbuds", category: "headphones", price: 59.99, stock: 0, description: "True wireless earbuds with a pocketable charging case. Sweat resistant." },
    ],
  },
  {
    email: "urbanthreads@demo.local",
    name: "Omar Ali",
    storeName: "Urban Threads",
    description: "Everyday clothing made from organic cotton.",
    products: [
      { name: "Classic Cotton Tee", category: "clothing", price: 19.99, stock: 120, description: "Soft organic cotton crew-neck t-shirt. Pre-shrunk, regular fit." },
      { name: "Everyday Denim Jacket", category: "clothing", price: 79.0, stock: 15, description: "A timeless denim jacket with a relaxed fit and brass buttons." },
      { name: "Trail Running Shoes", category: "sports-outdoors", price: 89.95, stock: 30, description: "Lightweight trail shoes with grippy soles and a breathable mesh upper." },
      { name: "Yoga Mat Pro", category: "sports-outdoors", price: 34.5, stock: 50, description: "6 mm non-slip yoga mat with carrying strap. Easy to clean." },
    ],
  },
  {
    email: "homehearth@demo.local",
    name: "Ayesha Raza",
    storeName: "Home Hearth",
    description: "Kitchen essentials, books and self-care picks for a cosy home.",
    products: [
      { name: "Cast Iron Skillet 10in", category: "home-kitchen", price: 39.99, stock: 35, description: "Pre-seasoned cast iron skillet that goes from stovetop to oven." },
      { name: "Pour Over Coffee Set", category: "home-kitchen", price: 44.0, stock: 20, description: "Glass dripper, carafe and 100 filters for a clean, bright cup." },
      { name: "The Pragmatic Builder", category: "books", price: 29.0, stock: 60, description: "A practical guide to shipping software that lasts. Paperback, 320 pages." },
      { name: "Herbal Face Serum", category: "beauty-personal-care", price: 24.5, stock: 45, description: "Lightweight hydrating serum with aloe and green tea extract." },
    ],
  },
];

const DEMO_BUYERS = [
  { email: "buyer@demo.local", name: "Bilal Ahmed" },
  { email: "buyer2@demo.local", name: "Hina Malik" },
  { email: "usman@demo.local", name: "Usman Tariq" },
  { email: "fatima@demo.local", name: "Fatima Noor" },
  { email: "zain@demo.local", name: "Zain Qureshi" },
  { email: "mariam@demo.local", name: "Mariam Siddiqui" },
];

/** Each demo buyer receives these products and reviews them: [slug, stars, title, body]. */
const DEMO_REVIEWS: Record<string, Array<[string, number, string, string]>> = {
  "buyer@demo.local": [
    ["studio-pro-headphones", 5, "Best headphones I've owned", "The noise cancelling is excellent on flights and the battery easily lasts a week of commuting. Comfortable for long sessions too."],
    ["classic-cotton-tee", 4, "Soft and fits well", "Nice heavy cotton that kept its shape after several washes. Runs slightly large, so size down if you're between sizes."],
  ],
  "usman@demo.local": [
    ["studio-pro-headphones", 4, "Great sound, snug fit", "Rich bass and clear vocals. The clamp is a bit tight for the first few days but it loosens up."],
    ["aurora-x12-smartphone", 5, "Fast and the camera is superb", "Switched from an older flagship and this feels quicker in every app. Night photos are genuinely impressive."],
    ["trail-running-shoes", 5, "Grippy on rocky trails", "Ran 40 km in them already. Great grip on loose gravel and they drain quickly after stream crossings."],
    ["pour-over-coffee-set", 4, "Lovely morning ritual", "Everything you need to start with pour-over. The kettle pours precisely; the filter holder could be sturdier."],
  ],
  "fatima@demo.local": [
    ["herbal-face-serum", 5, "My skin loves it", "Light, absorbs fast and doesn't break me out. After a month my skin looks noticeably brighter."],
    ["yoga-mat-pro", 5, "No more slipping", "Thick enough for my knees and stays put even in hot yoga. Rolls up neatly with the strap."],
    ["the-pragmatic-builder", 4, "Practical and readable", "Lots of useful advice without the fluff. A couple of chapters feel dated, but overall well worth it."],
    ["pulse-wireless-earbuds", 3, "Good for the price", "Sound is decent and pairing is quick. The case feels a bit cheap and the touch controls are sensitive."],
  ],
  "zain@demo.local": [
    ["zenbook-air-14-laptop", 5, "Light, quiet, all-day battery", "Carries like a notebook and lasts a full workday. The screen is sharp and the keyboard is comfortable to type on."],
    ["cast-iron-skillet-10in", 5, "Will outlive me", "Came well seasoned and sears steak beautifully. Heavy, as cast iron should be."],
    ["everyday-denim-jacket", 4, "Classic look", "Good thick denim and nice stitching. Sleeves are a touch long for me."],
    ["aurora-x12-smartphone", 4, "Excellent screen", "Display and speakers are fantastic. Battery gets me through a day, not much more."],
  ],
  "mariam@demo.local": [
    ["pixelate-mini-phone", 4, "Small but mighty", "Finally a phone that fits in my pocket. Snappy and the camera is better than I expected for the size."],
    ["herbal-face-serum", 4, "Gentle and calming", "Works well under makeup and calms redness. I just wish the bottle were bigger."],
    ["classic-cotton-tee", 5, "Bought three more", "Perfect everyday tee, breathable and the colours stay bright after washing."],
    ["studio-pro-headphones", 5, "Worth every rupee", "Crisp detail and the app EQ makes them sound exactly how I like. Calls are clear too."],
  ],
};

const DEMO_ADDRESS = {
  fullName: "Bilal Ahmed",
  phone: "+966 50 123 4567",
  line1: "4321 King Fahd Road, Al Olaya",
  city: "Riyadh",
  state: "Riyadh Region",
  postalCode: "12211",
  country: "Saudi Arabia",
};

const ensureDemo = async () => {
  await ensureDirs();
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const categories = new Map(
    (await prisma.category.findMany({ select: { id: true, slug: true } })).map((c) => [c.slug, c.id]),
  );

  let colorIndex = 0;
  for (const s of DEMO_SUPPLIERS) {
    let user = await prisma.user.findUnique({ where: { email: s.email } });
    if (!user) {
      const logo = await processImage({
        buffer: await placeholderImage(s.storeName.split(" ")[0]!, colorIndex + 2),
        outputDir: LOGOS_DIR,
        maxWidth: 400,
      });
      user = await prisma.user.create({
        data: {
          email: s.email,
          name: s.name,
          role: "SUPPLIER",
          password: passwordHash,
          emailVerified: true,
          supplierProfile: {
            create: {
              storeName: s.storeName,
              storeSlug: slugify(s.storeName),
              description: s.description,
              logoUrl: logo.url,
            },
          },
        },
      });
      log(`  + supplier ${s.email} (${s.storeName})`);
    }
    if (!user.identityVerifiedAt) {
      // Demo sellers stand in for sellers who already passed Nafath. No ID is stored.
      user = await prisma.user.update({
        where: { id: user.id },
        data: { identityVerifiedAt: new Date(), verifiedNameEn: s.name },
      });
    }
    for (const p of s.products) {
      colorIndex += 1;
      const slug = slugify(p.name);
      if (await prisma.product.findUnique({ where: { slug } })) continue;
      const categoryId = categories.get(p.category);
      if (!categoryId) throw new Error(`Unknown demo category ${p.category}`);
      const images = await Promise.all(
        [0, 1].map(async (variant) =>
          processImage({
            buffer: await placeholderImage(p.name, colorIndex, variant),
            outputDir: PRODUCTS_DIR,
            maxWidth: 1200,
            generateThumbnail: true,
          }),
        ),
      );
      await prisma.product.create({
        data: {
          supplierId: user.id,
          categoryId,
          name: p.name,
          slug,
          description: p.description,
          price: p.price,
          stock: p.stock,
          images: { create: images.map((img, order) => ({ url: img.url, order })) },
        },
      });
      log(`    + product ${p.name}`);
    }
  }

  for (const b of DEMO_BUYERS) {
    if (await prisma.user.findUnique({ where: { email: b.email } })) continue;
    await prisma.user.create({
      data: {
        email: b.email,
        name: b.name,
        role: "BUYER",
        password: passwordHash,
        emailVerified: true,
        buyerProfile: {
          create: { phone: DEMO_ADDRESS.phone, defaultAddress: { ...DEMO_ADDRESS, fullName: b.name } },
        },
      },
    });
    log(`  + buyer ${b.email}`);
  }

  await ensureDemoOrders();
  await ensureDemoReviews();
  await ensureDemoFinance();
};

/**
 * Delivered orders plus reviews from several buyers, so ratings, the review
 * list and "frequently bought together" have real data. Uses the real
 * services, so stock, history and ratings stay consistent.
 */
const ensureDemoReviews = async () => {
  const cart = await import("../src/services/cart.service.js");
  const orders = await import("../src/services/order.service.js");
  const reviews = await import("../src/services/review.service.js");
  const card = { cardNumber: "4242424242424242", expiry: "12/30", cvc: "123" };
  let added = 0;

  for (const [email, plan] of Object.entries(DEMO_REVIEWS)) {
    const buyer = await prisma.user.findUnique({ where: { email } });
    if (!buyer || (await prisma.review.count({ where: { buyerId: buyer.id } })) > 0) continue;
    const products = await prisma.product.findMany({
      where: { slug: { in: plan.map(([slug]) => slug) } },
      select: { id: true, slug: true, stock: true },
    });
    const bySlug = new Map(products.map((p) => [p.slug, p]));
    const actor = { id: buyer.id, role: "BUYER" as const };

    // Products this buyer doesn't already have delivered go into one new order.
    const missing = [];
    for (const [slug] of plan) {
      const p = bySlug.get(slug);
      if (!p) continue;
      const owned = await prisma.orderItem.count({ where: { productId: p.id, order: { buyerId: buyer.id }, subOrder: { status: "DELIVERED" } } });
      if (!owned && p.stock > 0) missing.push(p);
    }
    if (missing.length > 0) {
      await prisma.cartItem.deleteMany({ where: { buyerId: buyer.id } });
      for (const p of missing) await cart.addToCart(buyer.id, p.id, 1);
      const order = await orders.checkout(buyer.id, { shippingAddress: { ...DEMO_ADDRESS, fullName: buyer.name }, saveAddress: false }, null);
      await orders.payOrder(actor, order.id, card, null);
      for (const supplierId of new Set(order.items.map((i) => i.supplierId))) {
        await orders.shipSupplierItems({ id: supplierId, role: "SUPPLIER" }, order.id, `TRK-${order.orderNumber.slice(-4)}`, null);
      }
      await orders.confirmDelivery(actor, order.id, null);
    }
    for (const [slug, rating, title, body] of plan) {
      const p = bySlug.get(slug);
      if (!p) continue;
      try {
        await reviews.upsertReview(buyer.id, { productId: p.id, rating, title, body });
        added += 1;
      } catch {
        // Not delivered (e.g. out of stock when seeding): skip it.
      }
    }
  }
  if (added > 0) log(`  + ${added} demo reviews`);
};

/**
 * A handful of orders in different states so dashboards and charts have
 * something to show. Goes through the real services (cart → checkout → pay
 * → ship) so stock, history and audit logs are all consistent.
 */
const ensureDemoOrders = async () => {
  const buyer = await prisma.user.findUnique({ where: { email: "buyer@demo.local" } });
  if (!buyer) return;
  if ((await prisma.order.count({ where: { buyerId: buyer.id } })) > 0) return;

  // Imported lazily: these pull in env validation, which the base seed
  // doesn't need.
  const cart = await import("../src/services/cart.service.js");
  const orders = await import("../src/services/order.service.js");

  const bySlug = async (slug: string) =>
    prisma.product.findUniqueOrThrow({ where: { slug }, select: { id: true, supplierId: true } });
  const buyerActor = { id: buyer.id, role: "BUYER" as const };
  const card = { cardNumber: "4242424242424242", expiry: "12/30", cvc: "123" };

  const place = async (lines: Array<[string, number]>) => {
    for (const [slug, qty] of lines) {
      await cart.addToCart(buyer.id, (await bySlug(slug)).id, qty);
    }
    return orders.checkout(buyer.id, { shippingAddress: DEMO_ADDRESS, saveAddress: false }, null);
  };

  // 1. Delivered multi-vendor order.
  const o1 = await place([["studio-pro-headphones", 1], ["classic-cotton-tee", 2]]);
  await orders.payOrder(buyerActor, o1.id, card, null);
  for (const supplierId of new Set(o1.items.map((i) => i.supplierId))) {
    await orders.shipSupplierItems({ id: supplierId, role: "SUPPLIER" }, o1.id, `TRK-${o1.orderNumber.slice(-4)}`, null);
  }
  await orders.confirmDelivery(buyerActor, o1.id, null);

  // 2. Paid, partially shipped (Northwind shipped, Home Hearth hasn't).
  const o2 = await place([["zenbook-air-14-laptop", 1], ["pour-over-coffee-set", 1]]);
  await orders.payOrder(buyerActor, o2.id, card, null);
  const northwind = await bySlug("zenbook-air-14-laptop");
  await orders.shipSupplierItems({ id: northwind.supplierId, role: "SUPPLIER" }, o2.id, "TRK-NW-1001", null);

  // 3. Paid, waiting for the seller.
  const o3 = await place([["cast-iron-skillet-10in", 1], ["the-pragmatic-builder", 2]]);
  await orders.payOrder(buyerActor, o3.id, card, null);

  // 4. Placed but not paid yet (will expire after ORDER_EXPIRY_HOURS).
  await place([["yoga-mat-pro", 1]]);

  // 5. Cancelled by the buyer.
  const o5 = await place([["everyday-denim-jacket", 1]]);
  await orders.cancelOrderByBuyer(buyerActor, o5.id, "Ordered the wrong size", null);

  log("  + demo orders (delivered, partially shipped, paid, pending, cancelled)");
};

/** Example bank accounts so payouts can be tried. Test IBANs (valid checksum, not real accounts). */
const DEMO_BANKS: Record<string, { iban: string; bankName: string }> = {
  "northwind@demo.local": { iban: "SA0380000000608010167519", bankName: "Al Rajhi Bank" },
  "urbanthreads@demo.local": { iban: "SA4210000001234567890123", bankName: "Saudi National Bank" },
  "homehearth@demo.local": { iban: "SA5045000000987654321098", bankName: "Saudi Awwal Bank" },
};

/**
 * Bank details for demo sellers that have none, and ZATCA documents for
 * paid orders created before e-invoicing existed.
 */
const ensureDemoFinance = async () => {
  for (const [email, bank] of Object.entries(DEMO_BANKS)) {
    const user = await prisma.user.findUnique({ where: { email }, select: { supplierProfile: { select: { id: true, iban: true, storeName: true } } } });
    const profile = user?.supplierProfile;
    if (profile && !profile.iban) {
      await prisma.supplierProfile.update({ where: { id: profile.id }, data: { ...bank, accountHolder: profile.storeName } });
    }
  }
  const missing = await prisma.order.count({ where: { paidAt: { not: null }, invoices: { none: {} } } });
  if (missing > 0) {
    const invoices = await import("../src/services/invoice.service.js");
    await invoices.backfillInvoices(500);
    log(`  + ZATCA invoices for ${missing} paid orders`);
  }
};

const main = async () => {
  // Demo accounts have public passwords: never create them in production.
  // DEMO_MODE (a public demo) is the one production case that wants them.
  const demoSite = process.env.DEMO_MODE === "true";
  const baseOnly = (isProduction && !demoSite) || process.argv.includes("--base") || process.env.SEED_DEMO === "false";
  log("Seeding categories…");
  for (const top of CATEGORIES) await ensureCategory(top, null);
  log("Seeding admin…");
  await ensureAdmin();
  if (!baseOnly) {
    log("Seeding demo data…");
    await ensureDemo();
  }
  // A running API would otherwise keep serving the cached catalogue.
  await connectRedis();
  await invalidateCatalog();
  log("Done.");
};

main()
  .catch((err) => {
    // eslint-disable-next-line no-console
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeRedis();
    await prisma.$disconnect();
    // Services imported for demo orders use the app's Prisma singleton.
    const app = await import("../src/config/prisma.js").catch(() => null);
    await app?.prisma.$disconnect();
  });
