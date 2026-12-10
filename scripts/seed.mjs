// Seeds mock catalog data (categories, brands, products, stock) and the first admin account.
// Safe to re-run: the catalog is only seeded when the categories table is empty,
// the admin is only created if that email does not exist yet.
import mysql from 'mysql2/promise';
import { hash } from '@node-rs/argon2';

const { DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD, DB_SSL, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME } = process.env;
if (!DB_HOST || !DB_NAME || !DB_USER) { console.error('Missing DB_* variables.'); process.exit(1); }

const slugify = (s) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'item';

const CATEGORIES = [
  { key: 'alcohol', en: 'Alcoholic Drinks', sq: 'Pije Alkoolike', it: 'Bevande Alcoliche',
    info: { en: 'Premium spirits for your bar or home.', sq: 'Pije shpirtërore premium për lokalin ose shtëpinë tuaj.', it: 'Distillati premium per il tuo locale o la tua casa.' } },
  { key: 'cold', en: 'Cold Drinks', sq: 'Pije të Ftohta', it: 'Bevande Fredde',
    info: { en: 'Refreshing juices and iced teas, best served chilled.', sq: 'Lëngje dhe çaj i ftohtë freskues, më mirë të ftohtë.', it: 'Succhi e tè freddi rinfrescanti, da servire freddi.' } },
  { key: 'fizzy', en: 'Fizzy Drinks', sq: 'Pije të Gazuara', it: 'Bevande Gassate',
    info: { en: 'Classic sparkling soft drinks.', sq: 'Pije joalkoolike të gazuara klasike.', it: 'Classiche bibite gassate analcoliche.' } },
  { key: 'beer', en: 'Beers', sq: 'Birra', it: 'Birre',
    info: { en: 'Lagers and pilsners from around the world.', sq: 'Birra lager dhe pilsner nga e gjithë bota.', it: 'Lager e pilsner da tutto il mondo.' } },
  { key: 'utility', en: 'Utilities', sq: 'Aksesorë dhe Artikuj Ndihmës', it: 'Accessori e Articoli di Servizio',
    info: { en: 'Everyday supplies for bars, cafés and events.', sq: 'Artikuj të përditshëm për bare, kafene dhe evente.', it: 'Articoli quotidiani per bar, caffè ed eventi.' } },
  { key: 'water', en: 'Water', sq: 'Ujë', it: 'Acqua',
    info: { en: 'Still and sparkling water.', sq: 'Ujë natyral dhe i gazuar.', it: 'Acqua naturale e frizzante.' } },
];

const BRANDS = ["Jack Daniel's", 'Johnnie Walker', 'Absolut', 'Jägermeister', 'Bacardi', 'Bravo', 'Amita', 'Lipton',
  'Fanta', 'Coca-Cola', 'Sprite', 'Pepsi', 'Schweppes', 'Tirana Beer', 'Heineken', 'Corona', 'Peroni', 'Efes',
  'PartyPro', 'EcoServe', 'Tepelena', 'Rosa', 'San Pellegrino', 'Evian'];

// [category, brand, price(cents), stock, {en,sq,it titles}, weeklyDeal]
const same = (t) => ({ en: t, sq: t, it: t });
const PRODUCTS = [
  ['alcohol', "Jack Daniel's", 2290, 40, same("Jack Daniel's Old No.7 70cl"), true],
  ['alcohol', 'Johnnie Walker', 1790, 35, same('Johnnie Walker Red Label 70cl'), false],
  ['alcohol', 'Absolut', 1690, 50, same('Absolut Vodka 70cl'), false],
  ['alcohol', 'Jägermeister', 1890, 3, same('Jägermeister 70cl'), false],
  ['alcohol', 'Bacardi', 1590, 30, same('Bacardi Carta Blanca 70cl'), false],
  ['cold', 'Bravo', 190, 120, same('Bravo Orange Juice 1L'), false],
  ['cold', 'Bravo', 190, 100, same('Bravo Peach Juice 1L'), true],
  ['cold', 'Amita', 180, 90, same('Amita Apple Juice 1L'), false],
  ['cold', 'Amita', 180, 80, same('Amita Multivitamin 1L'), false],
  ['cold', 'Lipton', 120, 70, same('Lipton Ice Tea Lemon 0.5L'), false],
  ['fizzy', 'Fanta', 110, 200, same('Fanta Orange 0.5L'), true],
  ['fizzy', 'Coca-Cola', 110, 250, same('Coca-Cola 0.5L'), false],
  ['fizzy', 'Sprite', 110, 150, same('Sprite 0.5L'), false],
  ['fizzy', 'Pepsi', 100, 0, same('Pepsi 0.5L'), false],
  ['fizzy', 'Schweppes', 100, 60, same('Schweppes Tonic 0.33L'), false],
  ['beer', 'Tirana Beer', 120, 180, same('Tirana Beer 0.5L'), false],
  ['beer', 'Heineken', 130, 160, same('Heineken 0.33L'), true],
  ['beer', 'Corona', 160, 90, same('Corona Extra 0.33L'), false],
  ['beer', 'Peroni', 150, 85, same('Peroni Nastro Azzurro 0.33L'), false],
  ['beer', 'Efes', 130, 100, same('Efes Pilsener 0.5L'), false],
  ['utility', 'PartyPro', 150, 60, { en: 'Paper Napkins (100 pcs)', sq: 'Peceta Letre (100 copë)', it: 'Tovaglioli di Carta (100 pezzi)' }, false],
  ['utility', 'PartyPro', 250, 45, { en: 'Plastic Cups 200ml (50 pcs)', sq: 'Gota Plastike 200ml (50 copë)', it: 'Bicchieri di Plastica 200ml (50 pezzi)' }, false],
  ['utility', 'PartyPro', 180, 55, { en: 'Mixing Sticks (100 pcs)', sq: 'Kallama për Përzierje (100 copë)', it: 'Agitatori per Cocktail (100 pezzi)' }, true],
  ['utility', 'EcoServe', 220, 40, { en: 'Paper Straws (100 pcs)', sq: 'Kallama Letre (100 copë)', it: 'Cannucce di Carta (100 pezzi)' }, false],
  ['utility', 'EcoServe', 300, 25, { en: 'Kitchen Paper Roll (2-pack)', sq: 'Letër Kuzhine (pako me 2)', it: 'Rotolo Carta da Cucina (confezione da 2)' }, false],
  ['water', 'Tepelena', 70, 300, same('Tepelena Natural Water 1.5L'), false],
  ['water', 'Rosa', 60, 220, same('Rosa Mineral Water 0.5L'), false],
  ['water', 'San Pellegrino', 160, 70, same('San Pellegrino Sparkling 0.75L'), false],
  ['water', 'Evian', 130, 80, same('Evian Natural Water 1L'), true],
];

const conn = await mysql.createConnection({
  host: DB_HOST, port: Number(DB_PORT ?? 3306), user: DB_USER, password: DB_PASSWORD ?? '', database: DB_NAME,
  charset: 'utf8mb4', timezone: 'Z', ssl: DB_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
});
const LOCALES = ['en', 'sq', 'it'];

try {
  // ---- admin account ----
  if (ADMIN_EMAIL && ADMIN_PASSWORD) {
    if (ADMIN_PASSWORD.length < 12) throw new Error('ADMIN_PASSWORD must be at least 12 characters.');
    const email = ADMIN_EMAIL.trim().toLowerCase();
    const [existing] = await conn.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length === 0) {
      const passwordHash = await hash(ADMIN_PASSWORD, { memoryCost: 19456, timeCost: 2, parallelism: 1, outputLen: 32 });
      await conn.query("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')", [ADMIN_NAME || 'Admin', email, passwordHash]);
      console.log('Admin created:', email);
    } else {
      console.log('Admin already exists:', email);
    }
  } else {
    console.log('ADMIN_EMAIL / ADMIN_PASSWORD not set: skipping admin creation.');
  }

  // ---- catalog ----
  const [[{ n }]] = await conn.query('SELECT COUNT(*) AS n FROM categories');
  if (n > 0) {
    console.log('Catalog already has data: skipping mock catalog.');
  } else {
    await conn.beginTransaction();
    const catId = {};
    let order = 0;
    for (const c of CATEGORIES) {
      const [r] = await conn.query('INSERT INTO categories (sort_order) VALUES (?)', [order++]);
      catId[c.key] = r.insertId;
      for (const l of LOCALES) {
        await conn.query('INSERT INTO category_translations (category_id, locale, name, slug) VALUES (?,?,?,?)', [r.insertId, l, c[l], slugify(c[l])]);
      }
    }
    const brandId = {};
    for (const b of BRANDS) {
      const [r] = await conn.query('INSERT INTO brands (name, slug) VALUES (?, ?)', [b, slugify(b)]);
      brandId[b] = r.insertId;
    }
    for (const [cat, brand, price, stock, titles, weekly] of PRODUCTS) {
      const [r] = await conn.query('INSERT INTO products (category_id, brand_id, price_cents, is_weekly_deal) VALUES (?,?,?,?)', [catId[cat], brandId[brand], price, weekly ? 1 : 0]);
      const catDef = CATEGORIES.find((c) => c.key === cat);
      for (const l of LOCALES) {
        const by = { en: 'by', sq: 'nga', it: 'di' }[l];
        const info = `${titles[l]} ${by} ${brand}. ${catDef.info[l]}`;
        await conn.query('INSERT INTO product_translations (product_id, locale, title, slug, info) VALUES (?,?,?,?,?)', [r.insertId, l, titles[l], slugify(titles[l]), info]);
      }
      await conn.query('INSERT INTO inventory (product_id, quantity, low_stock_threshold) VALUES (?,?,5)', [r.insertId, stock]);
      await conn.query("INSERT INTO inventory_movements (product_id, type, quantity_change, quantity_after, note) VALUES (?, 'initial', ?, ?, 'Seed data')", [r.insertId, stock, stock]);
    }
    await conn.commit();
    console.log(`Seeded ${CATEGORIES.length} categories, ${BRANDS.length} brands, ${PRODUCTS.length} products.`);
  }
} catch (e) {
  try { await conn.rollback(); } catch {}
  console.error('Seed failed:', e.message);
  process.exitCode = 1;
} finally {
  await conn.end();
}
