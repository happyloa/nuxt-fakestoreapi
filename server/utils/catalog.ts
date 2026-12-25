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

const STALE_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1_000;

interface CacheEntry<T> {
  value: T;
  cachedAt: number;
}

// This is deliberately process-local: it never persists customer data, but it
// lets a warm Nuxt/Nitro instance continue serving a previously validated
// catalogue during a short upstream outage.
let catalogCache: CacheEntry<CatalogPayload> | null = null;
const productCache = new Map<number, CacheEntry<Product>>();

function cacheValue<T>(value: T): CacheEntry<T> {
  return { value, cachedAt: Date.now() };
}

function getStaleValue<T>(entry: CacheEntry<T> | null | undefined): T | null {
  if (!entry || Date.now() - entry.cachedAt > STALE_CACHE_MAX_AGE_MS) {
    return null;
  }
  return entry.value;
}

export async function getCatalog(event: H3Event): Promise<CatalogPayload> {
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
