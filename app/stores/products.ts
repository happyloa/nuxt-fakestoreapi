import { defineStore } from "pinia";
import type { Product } from "#shared/types/fakestore";
import type { CatalogPayload } from "#shared/types/storefront";
import { isFresh, sharedRequest } from "~/utils/page-cache";

const request = sharedRequest<CatalogPayload>();
// The server route already retries the upstream; retrying here would double the wait.
const fetchCatalog = () => $fetch<CatalogPayload>("/api/catalog", { retry: 0 });

/**
 * 商店頁使用的商品目錄（來自有快取的 /api/catalog）。
 * API 操作台的查詢與 CRUD 直接呼叫 services，不寫入這裡，
 * 因為 Fake Store 不會保存異動，寫進目錄只會出現無法開啟的假商品。
 * 載入失敗時錯誤會拋給呼叫端，由頁面的 useAsyncData 呈現。
 */
export const useProductsStore = defineStore("products", {
  state: () => ({
    products: [] as Product[],
    catalogAt: 0,
    categoriesAt: 0,
    detailTimes: {} as Record<number, number>,
    details: {} as Record<number, Product>,
    categories: [] as string[],
  }),
  getters: {
    catalogLoaded: (state) => state.catalogAt > 0,
    productById: (state) => (id: number) =>
      (isFresh(state.catalogAt) ? state.products.find((item) => item.id === id) : undefined) ??
      (isFresh(state.detailTimes[id] ?? 0) ? state.details[id] : undefined),
    total: (state) => state.products.length,
    /** 各分類的商品數，key 為分類 id */
    categoryCounts: (state) =>
      state.products.reduce<Record<string, number>>((counts, product) => {
        counts[product.category] = (counts[product.category] ?? 0) + 1;
        return counts;
      }, {}),
    averagePrice: (state) =>
      state.products.length
        ? state.products.reduce((sum, product) => sum + product.price, 0) / state.products.length
        : 0,
  },
  actions: {
    /** 載入完整目錄；已有資料時沿用，切換頁面不會重複下載。 */
    async loadCatalog() {
      if (isFresh(this.catalogAt)) return;
      const catalog = await request(this, fetchCatalog);
      this.products = catalog.products;
      this.categories = catalog.categories;
      this.catalogAt = this.categoriesAt = Date.now();
      this.detailTimes = {};
      this.details = {};
    },
    /** 保留單獨載入的商品，回到同一頁時不必重新請求。 */
    rememberProduct(product: Product) {
      if (this.productById(product.id) === product) return;
      this.details[product.id] = product;
      this.detailTimes[product.id] = Date.now();
    },
    /** 只需要分類時使用，避免頁面 payload 夾帶整份商品。 */
    async loadCategories() {
      if (isFresh(this.categoriesAt)) return;
      this.categories = (await request(this, fetchCatalog)).categories;
      this.categoriesAt = Date.now();
    },
  },
});
