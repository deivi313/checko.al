import { Suspense, type ReactNode } from 'react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import { getBrandsWithCounts, getCategories, isSortKey, listProducts, type CategoryItem } from '@/lib/services/catalog';
import { ResetIcon, CheckIcon } from './icons';
import { FilterDrawer } from './FilterDrawer';
import { MultiSelectFilter } from './MultiSelectFilter';
import { Pagination } from './Pagination';
import { ProductCard } from './ProductCard';
import { SearchAutocomplete } from './SearchAutocomplete';
import { SortSelect } from './SortSelect';

export type SearchParams = Record<string, string | string[] | undefined>;
type Params = { q?: string; product?: string; category?: string[]; brand?: string[]; sort?: string; deals?: string; stock?: string };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const toIds = (value: string | string[] | undefined) => {
  const values = Array.isArray(value) ? value : value ? [value] : [];
  return [...new Set(values
    .filter((id) => /^\d{1,12}$/.test(id))
    .map(Number)
    .filter((id) => Number.isSafeInteger(id) && id > 0))].slice(0, 50);
};

function ToggleLink({ href, on, children }: { href: string; on: boolean; children: ReactNode }) {
  return (
    <Link href={href} scroll={false} aria-current={on ? 'true' : undefined} className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm hover:bg-surface">
      <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border border-brand ${on ? 'bg-brand text-white' : 'bg-white'}`}>{on && <CheckIcon className="h-3 w-3" />}</span>
      {children}
    </Link>
  );
}

async function WeeklyDealsSection({ locale }: { locale: AppLocale }) {
  const [t, weeklyDeals] = await Promise.all([
    getTranslations({ locale, namespace: 'shop' }),
    listProducts({ locale, weeklyDeal: true, pageSize: 8, sort: 'newest', withTotal: false }),
  ]);
  if (weeklyDeals.items.length === 0) return null;

  return (
    <section aria-labelledby="weekly-deals-heading" className="mt-12 rounded-2xl border border-accent/40 bg-accent/5 p-4 sm:p-6">
      <header className="mb-5 border-b border-accent/30 pb-4">
        <h2 id="weekly-deals-heading" className="text-2xl font-extrabold text-brand sm:text-3xl">{t('weeklyDeals')}</h2>
        <p className="mt-1 text-sm text-neutral-700">{t('weeklyDealsIntro')}</p>
      </header>
      <div className="product-listing-grid grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
        {weeklyDeals.items.map((product) => <ProductCard key={product.id} product={product} />)}
      </div>
    </section>
  );
}

/** Shared by /products and /category/*: search on top, filter sidebar (categories + brands) on the left, grid on the right. */
export async function ProductListing({ locale, basePath, sp, fixedCategoryId, pageSize, showWeeklyDealsSection = false }: {
  locale: AppLocale; basePath: string; sp: SearchParams; fixedCategoryId?: number; pageSize?: number; showWeeklyDealsSection?: boolean;
}) {
  const t = await getTranslations('shop');
  const q = first(sp.q)?.trim().slice(0, 100) || undefined;
  const productRaw = first(sp.product);
  const productId = productRaw && /^\d{1,12}$/.test(productRaw) && Number.isSafeInteger(Number(productRaw))
    ? Number(productRaw)
    : undefined;
  const categoryIds = fixedCategoryId ? [fixedCategoryId] : toIds(sp.category);
  const brandIds = toIds(sp.brand);
  const sortRaw = first(sp.sort);
  const sort = isSortKey(sortRaw) ? sortRaw : 'newest';
  const deals = !showWeeklyDealsSection && first(sp.deals) === '1';
  const inStock = first(sp.stock) === '1';
  const page = Math.min(Math.max(1, Number(first(sp.page)) || 1), 1000);

  const [result, categories, brands] = await Promise.all([
    listProducts({ locale, q, productId, categoryIds, brandIds, weeklyDeal: deals, inStock, sort, page, pageSize }),
    fixedCategoryId ? Promise.resolve([] as CategoryItem[]) : getCategories(locale),
    getBrandsWithCounts(),
  ]);

  const current: Params = {
    q, product: productId ? String(productId) : undefined,
    category: fixedCategoryId || categoryIds.length === 0 ? undefined : categoryIds.map(String),
    brand: brandIds.length === 0 ? undefined : brandIds.map(String), sort: sort === 'newest' ? undefined : sort,
    deals: deals ? '1' : undefined, stock: inStock ? '1' : undefined,
  };
  /** URL of this listing with some filters changed (always back to page 1). */
  const hrefWith = (patch: Partial<Params>) => {
    const next = { ...current, ...patch };
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) {
      if (Array.isArray(v)) v.forEach((value) => qs.append(k, value));
      else if (v) qs.set(k, v);
    }
    const s = qs.toString();
    return s ? `${basePath}?${s}` : basePath;
  };
  const hasFilters = Boolean(current.q || current.product || current.category?.length || current.brand?.length || current.deals || current.stock);
  const sortOptions = [
    { value: 'newest', label: t('sortNewest') }, { value: 'price_asc', label: t('sortPriceAsc') },
    { value: 'price_desc', label: t('sortPriceDesc') }, { value: 'name', label: t('sortName') },
  ];

  const panel = (
    <div className="space-y-6">
      {categories.length > 0 && (
        <MultiSelectFilter
          name="category"
          heading={t('categories')}
          allLabel={t('allCategories')}
          options={categories.map((category) => ({ id: category.id, label: category.name, count: category.productCount }))}
          selectedIds={categoryIds}
          clearHref={hasFilters ? basePath : undefined}
          clearLabel={t('clear')}
        />
      )}
      <MultiSelectFilter
        name="brand"
        heading={t('brands')}
        allLabel={t('allBrands')}
        options={brands.map((brand) => ({ id: brand.id, label: brand.name, count: brand.productCount }))}
        selectedIds={brandIds}
        clearHref={categories.length === 0 && hasFilters ? basePath : undefined}
        clearLabel={t('clear')}
      />
      {!showWeeklyDealsSection && (
        <section className="border-t border-line pt-4">
          <ToggleLink href={hrefWith({ deals: deals ? undefined : '1' })} on={deals}>{t('onlyDeals')}</ToggleLink>
        </section>
      )}
      {hasFilters && <Link href={basePath} scroll={false} className="btn-outline btn-sm w-full">{t('clear')}</Link>}
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Search on top (keeps the other filters) */}
      <form method="get" action={`/${locale}${basePath}`} role="search" className="flex gap-2">
        {current.category?.map((id) => <input key={id} type="hidden" name="category" value={id} />)}
        {current.brand?.map((id) => <input key={id} type="hidden" name="brand" value={id} />)}
        {current.sort && <input type="hidden" name="sort" value={current.sort} />}
        {current.deals && <input type="hidden" name="deals" value="1" />}
        {current.stock && <input type="hidden" name="stock" value="1" />}
        <SearchAutocomplete
          id="products-search"
          defaultValue={q ?? ''}
          placeholder={t('searchPlaceholder')}
          ariaLabel={t('search')}
          clearLabel={t('clearSearch')}
          clearHref={q ? hrefWith({ q: undefined }) : undefined}
          inputClassName="input h-12 pl-11 pr-12 text-base"
          iconClassName="left-3.5"
          wrapperClassName="flex-1"
        />
        <button type="submit" className="btn h-12 px-6 text-base">{t('searchButton')}</button>
      </form>

      <div className="grid gap-6 xl:grid-cols-[250px_1fr]">
        <div className="col-span-full flex items-center gap-2 xl:hidden">
          <FilterDrawer
            title={t('filters')}
            description={t('filterDescription')}
            closeLabel={t('closeFilters')}
            showResultsLabel={t('showResults')}
          >
            {panel}
          </FilterDrawer>
          <SortSelect value={sort} label={t('sort')} options={sortOptions} />
          <Link href={basePath} scroll={false} className="btn-outline ml-auto min-h-11 px-3" aria-label={t('resetFilters')} title={t('resetFilters')}>
            <ResetIcon className="h-5 w-5" />
            <span className="hidden sm:inline">{t('reset')}</span>
          </Link>
        </div>
        <aside className="card sticky top-24 hidden h-[70dvh] self-start overflow-y-auto p-3 xl:block">{panel}</aside>

        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-neutral-700" aria-live="polite">{t('results', { count: result.total })}</p>
            <div className="hidden xl:block">
              <SortSelect value={sort} label={t('sort')} options={sortOptions} variant="select" />
            </div>
          </div>
          {result.items.length === 0 ? (
            <div className="card p-10 text-center"><p className="font-semibold">{t('noResults')}</p></div>
          ) : (
            <div key={result.page} className="product-listing-grid product-listing-page-transition grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
              {result.items.map((p, i) => <ProductCard key={p.id} product={p} priority={i === 0} />)}
            </div>
          )}
          <Pagination page={result.page} pageCount={result.pageCount} pathname={basePath} params={{ ...current }} />
          {showWeeklyDealsSection && (
            <div id="weekly-deals" className="scroll-mt-24">
              <Suspense fallback={null}>
                <WeeklyDealsSection locale={locale} />
              </Suspense>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
