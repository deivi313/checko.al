import 'server-only';
import { QueryTypes } from 'sequelize';
import { getSequelize } from '@/lib/db';
import { getModels } from '@/lib/db/models';
import { routing, type AppLocale } from '@/i18n/routing';
import { PAGE_SIZE } from '@/lib/constants';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

export type ProductCard = {
  id: number; slug: string; title: string; priceCents: number; imageUrl: string | null;
  info: string; brandId: number; brandName: string; categoryId: number; categoryName: string; stock: number; weeklyDeal: boolean;
};

export const SORTS = {
  newest: 'p.id DESC',
  price_asc: 'p.price_cents ASC, p.id DESC',
  price_desc: 'p.price_cents DESC, p.id DESC',
  name: 'title ASC, p.id DESC',
} as const;
export type SortKey = keyof typeof SORTS;
export const isSortKey = (v: unknown): v is SortKey => typeof v === 'string' && Object.hasOwn(SORTS, v);

const CARD_SELECT = `
SELECT p.id, p.price_cents AS priceCents, p.image_url AS imageUrl, p.is_weekly_deal AS weeklyDeal, i.quantity AS stock,
  COALESCE(pt.title, pe.title) AS title, COALESCE(pt.info, pe.info) AS info, COALESCE(pt.slug, pe.slug) AS slug,
  b.id AS brandId, b.name AS brandName, c.id AS categoryId, COALESCE(ct.name, ce.name) AS categoryName`;

const CARD_FROM = `
FROM products p
JOIN inventory i ON i.product_id = p.id
JOIN brands b ON b.id = p.brand_id
JOIN categories c ON c.id = p.category_id AND c.is_active = 1
JOIN product_translations pe ON pe.product_id = p.id AND pe.locale = 'en'
LEFT JOIN product_translations pt ON pt.product_id = p.id AND pt.locale = :locale
JOIN category_translations ce ON ce.category_id = c.id AND ce.locale = 'en'
LEFT JOIN category_translations ct ON ct.category_id = c.id AND ct.locale = :locale
WHERE p.is_active = 1`;

const toCard = (r: Row): ProductCard => ({
  id: Number(r.id), slug: String(r.slug), title: String(r.title), priceCents: Number(r.priceCents),
  imageUrl: r.imageUrl ?? null, info: String(r.info ?? ''), brandId: Number(r.brandId), brandName: String(r.brandName),
  categoryId: Number(r.categoryId), categoryName: String(r.categoryName), stock: Number(r.stock),
  weeklyDeal: Boolean(r.weeklyDeal),
});

export const escapeLike = (s: string) => s.replace(/[\\%_]/g, (m) => `\\${m}`);

const WATER_SEARCH_TERMS = ['water', 'aqua', 'acqua', 'uje', 'ujë'];
const normalizeForSearch = (value: string) =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function searchPatterns(query: string) {
  const normalized = normalizeForSearch(query.trim());
  const terms = WATER_SEARCH_TERMS.some((term) => normalizeForSearch(term) === normalized)
    ? WATER_SEARCH_TERMS
    : [query.slice(0, 100)];
  return terms.map((term) => `%${escapeLike(term)}%`);
}

function searchReplacements(patterns: string[]): Row {
  return Object.fromEntries(patterns.map((pattern, index) => [`search${index}`, pattern]));
}

function productSearchCondition(patterns: string[]) {
  const matches = patterns.map((_, index) =>
    `(translation.title LIKE :search${index} OR translation.info LIKE :search${index})`,
  );
  const brandMatches = patterns.map((_, index) => `b.name LIKE :search${index}`);
  return `(
    EXISTS (
      SELECT 1 FROM product_translations translation
      WHERE translation.product_id = p.id AND (${matches.join(' OR ')})
    )
    OR (${brandMatches.join(' OR ')})
  )`;
}

export type ListOptions = {
  locale: AppLocale; q?: string; productId?: number; categoryId?: number; categoryIds?: number[]; brandId?: number; brandIds?: number[];
  weeklyDeal?: boolean; inStock?: boolean; sort?: SortKey; page?: number; pageSize?: number; withTotal?: boolean;
};

type ProductListPage = { items: ProductCard[]; total: number; page: number; pageCount: number };
type ProductListItems = { items: ProductCard[]; page: number };

export function listProducts(o: ListOptions & { withTotal: false }): Promise<ProductListItems>;
export function listProducts(o: ListOptions & { withTotal?: true }): Promise<ProductListPage>;
export async function listProducts(o: ListOptions): Promise<ProductListPage | ProductListItems> {
  const sq = getSequelize();
  const pageSize = o.pageSize ?? PAGE_SIZE;
  const page = Math.max(1, Math.floor(o.page ?? 1));
  const replacements: Row = { locale: o.locale, limit: pageSize, offset: (page - 1) * pageSize };
  let where = '';
  if (o.productId) { where += ' AND p.id = :productId'; replacements.productId = o.productId; }
  if (o.categoryIds?.length) { where += ' AND p.category_id IN (:categoryIds)'; replacements.categoryIds = o.categoryIds; }
  else if (o.categoryId) { where += ' AND p.category_id = :categoryId'; replacements.categoryId = o.categoryId; }
  if (o.brandIds?.length) { where += ' AND p.brand_id IN (:brandIds)'; replacements.brandIds = o.brandIds; }
  else if (o.brandId) { where += ' AND p.brand_id = :brandId'; replacements.brandId = o.brandId; }
  if (o.weeklyDeal) where += ' AND p.is_weekly_deal = 1';
  if (o.inStock) where += ' AND i.quantity > 0';
  if (o.q) {
    const patterns = searchPatterns(o.q);
    where += ` AND ${productSearchCondition(patterns)}`;
    Object.assign(replacements, searchReplacements(patterns));
  }
  const order = SORTS[o.sort ?? 'newest']; // whitelisted: user input never reaches ORDER BY
  const rowsQuery = sq.query<Row>(
    `${CARD_SELECT} ${CARD_FROM} ${where} ORDER BY ${order} LIMIT :limit OFFSET :offset`,
    { replacements, type: QueryTypes.SELECT },
  );
  if (o.withTotal === false) return { items: (await rowsQuery).map(toCard), page };

  const [rows, [count]] = await Promise.all([
    rowsQuery,
    sq.query<Row>(`SELECT COUNT(*) AS n ${CARD_FROM} ${where}`, { replacements, type: QueryTypes.SELECT }),
  ]);
  const total = Number(count?.n ?? 0);
  return { items: rows.map(toCard), total, page, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function searchSuggestions(query: string, locale: AppLocale) {
  const patterns = searchPatterns(query);
  const searchParams = searchReplacements(patterns);
  const prefix = `${escapeLike(query.slice(0, 100))}%`;
  const [products, categories, brands] = await Promise.all([
    getSequelize().query<Row>(
      `SELECT p.id, COALESCE(pt.title, pe.title) AS title, b.name AS brandName
       ${CARD_FROM}
       AND ${productSearchCondition(patterns)}
       ORDER BY CASE WHEN COALESCE(pt.title, pe.title) LIKE :prefix THEN 0 ELSE 1 END, title ASC
       LIMIT 6`,
      { replacements: { locale, prefix, ...searchParams }, type: QueryTypes.SELECT },
    ),
    getSequelize().query<Row>(
      `SELECT c.id, COALESCE(ct.name, ce.name) AS name
       FROM categories c
       JOIN category_translations ce ON ce.category_id = c.id AND ce.locale = 'en'
       LEFT JOIN category_translations ct ON ct.category_id = c.id AND ct.locale = :locale
       WHERE c.is_active = 1
         AND EXISTS (
           SELECT 1 FROM category_translations translation
           WHERE translation.category_id = c.id
             AND (${patterns.map((_, index) =>
               `(translation.name LIKE :search${index} OR translation.slug LIKE :search${index})`,
             ).join(' OR ')})
         )
       ORDER BY CASE WHEN COALESCE(ct.name, ce.name) LIKE :prefix THEN 0 ELSE 1 END, name ASC
       LIMIT 4`,
      { replacements: { locale, prefix, ...searchParams }, type: QueryTypes.SELECT },
    ),
    getSequelize().query<Row>(
      `SELECT b.id, b.name
       FROM brands b
       JOIN products p ON p.brand_id = b.id AND p.is_active = 1
       JOIN categories c ON c.id = p.category_id AND c.is_active = 1
       WHERE (${patterns.map((_, index) => `b.name LIKE :search${index}`).join(' OR ')})
       GROUP BY b.id, b.name
       ORDER BY CASE WHEN b.name LIKE :prefix THEN 0 ELSE 1 END, b.name ASC
       LIMIT 4`,
      { replacements: { prefix, ...searchParams }, type: QueryTypes.SELECT },
    ),
  ]);
  return {
    products: products.map((product) => ({
      id: Number(product.id), title: String(product.title), brandName: String(product.brandName),
    })),
    brands: brands.map((brand) => ({ id: Number(brand.id), name: String(brand.name) })),
    categories: categories.map((category) => ({ id: Number(category.id), name: String(category.name) })),
  };
}

/** Used by the cart and checkout: the current price/stock/title for ids that live in the browser's localStorage. */
export async function getProductsByIds(ids: number[], locale: AppLocale): Promise<ProductCard[]> {
  const clean = [...new Set(ids.filter((n) => Number.isSafeInteger(n) && n > 0))].slice(0, 50);
  if (clean.length === 0) return [];
  const rows = await getSequelize().query<Row>(`${CARD_SELECT} ${CARD_FROM} AND p.id IN (:ids)`, {
    replacements: { locale, ids: clean }, type: QueryTypes.SELECT,
  });
  return rows.map(toCard);
}

export async function getHomeData(locale: AppLocale) {
  const [weekly, latest, categories] = await Promise.all([
    listProducts({ locale, weeklyDeal: true, pageSize: 8, withTotal: false }),
    listProducts({ locale, pageSize: 8, sort: 'newest', withTotal: false }),
    getCategories(locale),
  ]);
  return { weekly: weekly.items, latest: latest.items, categories };
}

export type CategoryItem = { id: number; name: string; slug: string; productCount: number };

export async function getCategories(locale: AppLocale): Promise<CategoryItem[]> {
  const rows = await getSequelize().query<Row>(
    `SELECT c.id, COALESCE(ct.name, ce.name) AS name, COALESCE(ct.slug, ce.slug) AS slug,
       (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.is_active = 1) AS productCount
     FROM categories c
     JOIN category_translations ce ON ce.category_id = c.id AND ce.locale = 'en'
     LEFT JOIN category_translations ct ON ct.category_id = c.id AND ct.locale = :locale
     WHERE c.is_active = 1 ORDER BY c.sort_order, c.id`,
    { replacements: { locale }, type: QueryTypes.SELECT },
  );
  return rows.map((r) => ({ id: Number(r.id), name: String(r.name), slug: String(r.slug), productCount: Number(r.productCount) }));
}

export async function getBrands() {
  const rows = await getModels().Brand.findAll({ order: [['name', 'ASC']] });
  return rows.map((b) => ({
    id: Number(b.get('id')), name: String(b.get('name')), slug: String(b.get('slug')),
    logoUrl: (b.get('logoUrl') as string | null) ?? null,
  }));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Tr = { get: (k: string) => any };
function slugsOf(translations: Tr[], field = 'slug'): Record<AppLocale, string> {
  const en = String(translations.find((t) => t.get('locale') === 'en')?.get(field) ?? '');
  const out = {} as Record<AppLocale, string>;
  for (const l of routing.locales) out[l] = String(translations.find((t) => t.get('locale') === l)?.get(field) ?? en);
  return out;
}
const pick = (translations: Tr[], locale: AppLocale) =>
  translations.find((t) => t.get('locale') === locale) ?? translations.find((t) => t.get('locale') === 'en');

export async function getCategory(id: number, locale: AppLocale) {
  const { Category, CategoryTranslation } = getModels();
  const c = await Category.findOne({ where: { id, isActive: true }, include: [{ model: CategoryTranslation, as: 'translations' }] });
  if (!c) return null;
  const trs = (c.get('translations') ?? []) as Tr[];
  return { id: Number(c.get('id')), name: String(pick(trs, locale)?.get('name') ?? ''), slugs: slugsOf(trs) };
}

export type ProductDetail = ProductCard & {
  slugs: Record<AppLocale, string>; categorySlug: string; createdAt: Date; updatedAt: Date;
};

export async function getProduct(id: number, locale: AppLocale): Promise<ProductDetail | null> {
  const { Product, Brand, Category, CategoryTranslation, ProductTranslation, Inventory } = getModels();
  const p = await Product.findOne({
    where: { id, isActive: true },
    include: [
      { model: Brand },
      { model: Category, include: [{ model: CategoryTranslation, as: 'translations' }] },
      { model: ProductTranslation, as: 'translations' },
      { model: Inventory, as: 'inventory' },
    ],
  });
  if (!p) return null;
  const category = p.get('Category') as Tr;
  if (!category || !category.get('isActive')) return null;
  const trs = (p.get('translations') ?? []) as Tr[];
  const ctrs = (category.get('translations') ?? []) as Tr[];
  const t = pick(trs, locale);
  return {
    id: Number(p.get('id')),
    slug: String(t?.get('slug') ?? ''),
    title: String(t?.get('title') ?? ''),
    info: String(t?.get('info') || pick(trs, 'en')?.get('info') || ''),
    priceCents: Number(p.get('priceCents')),
    imageUrl: (p.get('imageUrl') as string | null) ?? null,
    brandId: Number((p.get('Brand') as Tr).get('id')),
    brandName: String((p.get('Brand') as Tr).get('name')),
    categoryId: Number(category.get('id')),
    categoryName: String(pick(ctrs, locale)?.get('name') ?? ''),
    categorySlug: String(pick(ctrs, locale)?.get('slug') ?? ''),
    stock: Number((p.get('inventory') as Tr | null)?.get('quantity') ?? 0),
    weeklyDeal: Boolean(p.get('isWeeklyDeal')),
    slugs: slugsOf(trs),
    createdAt: p.get('createdAt') as Date,
    updatedAt: p.get('updatedAt') as Date,
  };
}

export async function getSitemapData() {
  const sq = getSequelize();
  const products = await sq.query<Row>(
    `SELECT p.id, pt.locale, pt.slug, p.updated_at AS updatedAt FROM products p
     JOIN categories c ON c.id = p.category_id AND c.is_active = 1
     JOIN product_translations pt ON pt.product_id = p.id WHERE p.is_active = 1`, { type: QueryTypes.SELECT });
  const categories = await sq.query<Row>(
    `SELECT c.id, ct.locale, ct.slug, c.updated_at AS updatedAt FROM categories c
     JOIN category_translations ct ON ct.category_id = c.id WHERE c.is_active = 1`, { type: QueryTypes.SELECT });
  return { products, categories };
}

export async function getPublicReviews(limit = 12) {
  const { Review, User } = getModels();
  const rows = await Review.findAll({ include: [{ model: User, attributes: ['name'] }], order: [['createdAt', 'DESC']], limit });
  const [stats] = await getSequelize().query<Row>('SELECT COUNT(*) AS n, COALESCE(AVG(rating),0) AS avg FROM reviews', { type: QueryTypes.SELECT });
  return {
    count: Number(stats?.n ?? 0),
    average: Number(stats?.avg ?? 0),
    items: rows.map((r) => {
      const [first = '', ...rest] = String((r.get('User') as Tr).get('name')).split(' ');
      return {
        id: Number(r.get('id')),
        rating: Number(r.get('rating')),
        comment: String(r.get('comment')),
        author: rest.length ? `${first} ${rest[rest.length - 1][0]}.` : first, // privacy: "Anna K."
        createdAt: r.get('createdAt') as Date,
      };
    }),
  };
}

export type BrandItem = { id: number; name: string; slug: string; logoUrl: string | null; productCount: number };

/** Brands that currently have at least one visible product (used by the brand carousel and the product filters). */
export async function getBrandsWithCounts(): Promise<BrandItem[]> {
  const rows = await getSequelize().query<Row>(
    `SELECT b.id, b.name, b.slug, b.logo_url AS logoUrl, COUNT(p.id) AS productCount
     FROM brands b
     JOIN products p ON p.brand_id = b.id AND p.is_active = 1
     JOIN categories c ON c.id = p.category_id AND c.is_active = 1
     GROUP BY b.id, b.name, b.slug, b.logo_url ORDER BY b.name`,
    { type: QueryTypes.SELECT },
  );
  return rows.map((r) => ({
    id: Number(r.id), name: String(r.name), slug: String(r.slug), logoUrl: (r.logoUrl as string | null) ?? null,
    productCount: Number(r.productCount),
  }));
}
