// Products and categories, with a stale copy for upstream outages.
import type { Product } from "#shared/types/fakestore";
import type { CatalogPayload } from "#shared/types/storefront";
import { createError, type H3Event } from "h3";
import { getErrorStatus, requestFakeStore } from "./fakestore";
import {
  normalizeCategories,
  normalizeProduct,
  normalizeProducts,
  upstreamResponseError,
} from "./fakestore-schema";

const FRESH_MS = 5 * 60 * 1_000;
const STALE_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1_000;

interface CacheEntry<T> {
  value: T;
  cachedAt: number;
  /** Last load, or last failed attempt to replace the value. */
  checkedAt: number;
}

// This is deliberately process-local: it never persists customer data, but it
// lets a warm Nuxt/Nitro instance continue serving a previously validated
// catalogue during a short upstream outage.
//
// Only finished loads are shared. Nitro's cached handlers also let requests wait
// for a load that another request started; Workers cancels that load when its
// visitor leaves, and every later request for the same key would then fail.
let catalogCache: CacheEntry<CatalogPayload> | null = null;
const productCache = new Map<number, CacheEntry<Product>>();

function cacheValue<T>(value: T): CacheEntry<T> {
  const now = Date.now();
  return { value, cachedAt: now, checkedAt: now };
}

function getFreshValue<T>(entry: CacheEntry<T> | null | undefined): T | null {
  return entry && Date.now() - entry.checkedAt < FRESH_MS ? entry.value : null;
}

/** For a failed load: the previous value, which then counts as fresh for a while. */
function getStaleValue<T>(entry: CacheEntry<T> | null | undefined): T | null {
  if (!entry || Date.now() - entry.cachedAt > STALE_CACHE_MAX_AGE_MS) {
    return null;
  }
  entry.checkedAt = Date.now();
  return entry.value;
}

export async function getCatalog(event: H3Event): Promise<CatalogPayload> {
  const fresh = getFreshValue(catalogCache);
  if (fresh) return fresh;

  try {
    const [products, categories] = await Promise.all([
      requestFakeStore(event, "/products"),
      requestFakeStore(event, "/products/categories"),
    ]);
    const catalog = {
      products: normalizeProducts(products),
      categories: normalizeCategories(categories),
    };

    catalogCache = cacheValue(catalog);
    for (const product of catalog.products) {
      productCache.set(product.id, cacheValue(product));
    }
    return catalog;
  } catch (error) {
    const staleCatalog = getStaleValue(catalogCache);
    if (staleCatalog) return staleCatalog;
    throw error;
  }
}

export async function getProduct(event: H3Event, id: number): Promise<Product> {
  const fresh = getFreshValue(productCache.get(id));
  if (fresh) return fresh;

  try {
    const response = await requestFakeStore(event, `/products/${id}`, {
      notFoundMessage: "Product not found",
    });
    // Fake Store answers unknown ids with 200 and an empty body, which ofetch
    // resolves to "" on Node and to undefined/null on other runtimes.
    if (response === null || response === undefined || response === "") {
      throw createError({ statusCode: 404, statusMessage: "Product not found" });
    }
    const product = normalizeProduct(response);

    if (product.id !== id) throw upstreamResponseError();
    productCache.set(product.id, cacheValue(product));
    return product;
  } catch (error) {
    if (getErrorStatus(error) === 404) throw error;
    const staleProduct = getStaleValue(productCache.get(id));
    if (staleProduct) return staleProduct;
    throw error;
  }
}
