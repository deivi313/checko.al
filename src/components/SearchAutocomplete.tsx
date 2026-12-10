'use client';

import { useEffect, useState, type Ref } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { CloseIcon, SearchIcon } from './icons';

type Suggestions = {
  products: { id: number; title: string; brandName: string }[];
  brands: { id: number; name: string }[];
  categories: { id: number; name: string }[];
};

export function SearchAutocomplete({
  id,
  name = 'q',
  defaultValue = '',
  value,
  onValueChange,
  placeholder,
  ariaLabel,
  clearLabel,
  clearHref,
  inputClassName,
  iconClassName,
  wrapperClassName = '',
  inputRef,
  enabled = true,
  onSelect,
}: {
  id: string;
  name?: string;
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  placeholder: string;
  ariaLabel: string;
  clearLabel: string;
  clearHref?: string;
  inputClassName: string;
  iconClassName: string;
  wrapperClassName?: string;
  inputRef?: Ref<HTMLInputElement>;
  enabled?: boolean;
  onSelect?: () => void;
}) {
  const locale = useLocale();
  const t = useTranslations('nav');
  const [internalValue, setInternalValue] = useState(defaultValue);
  const [suggestions, setSuggestions] = useState<Suggestions | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [isOpen, setIsOpen] = useState(true);
  const searchValue = value ?? internalValue;
  const query = searchValue.trim();
  const setValue = (next: string) => {
    setIsOpen(true);
    if (onValueChange) onValueChange(next);
    else setInternalValue(next);
  };
  const selectSuggestion = () => {
    setIsOpen(false);
    onSelect?.();
  };

  useEffect(() => {
    if (!enabled || query.length < 2) {
      setSuggestions(null);
      setLoading(false);
      setError(false);
      return;
    }

    setSuggestions(null);
    setLoading(false);
    setError(false);
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ q: query, locale });
        const response = await fetch(`/api/search?${params}`, { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) throw new Error(`Search suggestions request failed (${response.status})`);
        setSuggestions(await response.json() as Suggestions);
      } catch (requestError) {
        if (!controller.signal.aborted) {
          console.error('[searchSuggestions] failed', requestError);
          setError(true);
          setSuggestions(null);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 180);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [enabled, locale, query]);

  return (
    <div className={`relative ${wrapperClassName}`}>
      <SearchIcon className={`pointer-events-none absolute top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-500 ${iconClassName}`} />
      <input
        ref={inputRef}
        id={id}
        name={name}
        value={searchValue}
        onChange={(event) => setValue(event.target.value)}
        maxLength={100}
        placeholder={placeholder}
        aria-label={ariaLabel}
        aria-autocomplete="list"
        aria-expanded={enabled && isOpen && query.length >= 2}
        aria-controls={`${id}-suggestions`}
        autoComplete="off"
        className={inputClassName}
      />
      {searchValue && (clearHref ? (
        <Link
          href={clearHref}
          aria-label={clearLabel}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full border border-neutral-300 bg-neutral-100 p-1.5 text-neutral-800 hover:bg-neutral-200"
        >
          <CloseIcon className="h-5 w-5" />
        </Link>
      ) : (
        <button
          type="button"
          aria-label={clearLabel}
          onClick={() => setValue('')}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full border border-neutral-300 bg-neutral-100 p-1.5 text-neutral-800 hover:bg-neutral-200"
        >
          <CloseIcon className="h-5 w-5" />
        </button>
      ))}
      {enabled && isOpen && query.length >= 2 && (
        <div id={`${id}-suggestions`} className="absolute left-0 right-0 top-full z-50 mt-2 max-h-80 overflow-y-auto rounded-xl border border-line bg-white p-2 text-ink shadow-xl">
          {loading && <p role="status" className="px-3 py-2 text-sm text-neutral-600">{t('searching')}</p>}
          {error && <p role="alert" className="px-3 py-2 text-sm text-red-700">{t('searchError')}</p>}
          {!loading && !error && suggestions?.products.length === 0 && suggestions.brands.length === 0 && suggestions.categories.length === 0 && (
            <p className="px-3 py-2 text-sm text-neutral-600">{t('noSearchMatches')}</p>
          )}
          {!error && suggestions && suggestions.products.length > 0 && (
            <section>
              <h2 className="px-3 py-1 text-xs font-bold uppercase tracking-wide text-neutral-500">{t('productMatches')}</h2>
              <ul>
                {suggestions.products.map((product) => (
                  <li key={product.id}>
                    <Link
                      href={`/products?product=${product.id}`}
                      onClick={selectSuggestion}
                      className="block rounded-lg px-3 py-2 text-sm hover:bg-surface focus-visible:bg-surface"
                    >
                      <span className="block font-semibold">{product.title}</span>
                      <span className="block text-xs text-neutral-600">{product.brandName}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {!error && suggestions && suggestions.brands.length > 0 && (
            <section className={suggestions.products.length > 0 ? 'mt-2 border-t border-line pt-2' : ''}>
              <h2 className="px-3 py-1 text-xs font-bold uppercase tracking-wide text-neutral-500">{t('brandMatches')}</h2>
              <ul>
                {suggestions.brands.map((brand) => (
                  <li key={brand.id}>
                    <Link
                      href={`/products?brand=${brand.id}`}
                      onClick={selectSuggestion}
                      className="block rounded-lg px-3 py-2 text-sm font-semibold hover:bg-surface focus-visible:bg-surface"
                    >
                      {brand.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {!error && suggestions && suggestions.categories.length > 0 && (
            <section className={suggestions.products.length > 0 || suggestions.brands.length > 0 ? 'mt-2 border-t border-line pt-2' : ''}>
              <h2 className="px-3 py-1 text-xs font-bold uppercase tracking-wide text-neutral-500">{t('categoryMatches')}</h2>
              <ul>
                {suggestions.categories.map((category) => (
                  <li key={category.id}>
                    <Link
                      href={`/products?category=${category.id}`}
                      onClick={selectSuggestion}
                      className="block rounded-lg px-3 py-2 text-sm font-semibold hover:bg-surface focus-visible:bg-surface"
                    >
                      {category.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
