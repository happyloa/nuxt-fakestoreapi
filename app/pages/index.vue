<script setup lang="ts">
const productsStore = useProductsStore();
const { t } = useI18n();

// SSR 載入的目錄透過 Pinia payload 帶到用戶端；之後切回首頁時 store 已有資料，不會重新下載。
const {
  status,
  error: asyncError,
  refresh,
} = await useLazyAsyncData("catalog", async () => {
  await productsStore.loadCatalog();
  return true;
});

// 503 讓搜尋引擎稍後再來；不用 502，Cloudflare 可能會換成它自己的錯誤頁。
if (import.meta.server && asyncError.value) setResponseStatus(useRequestEvent()!, 503);

const isPageLoading = usePageLoading(status, () => productsStore.catalogLoaded);

const pageError = computed(() => {
  // 更新失敗時，沿用已經載入的商品。
  if (asyncError.value && !productsStore.catalogLoaded) {
    return asyncError.value.statusCode === 502 ? t("errors.catalogUnavailable") : t("errors.load");
  }
  return "";
});

const {
  selectedCategory,
  sortOrder,
  searchQuery,
  filteredProducts,
  hasActiveFilters,
  resetFilters,
} = useProductFilters(() => productsStore.products);

const handleAddToCart = useAddToCart();

usePageSeo(() => ({
  title: t("seo.home.title"),
  description: t("seo.home.description"),
}));
</script>

<template>
  <div class="space-y-20 sm:space-y-28">
    <ProductHero :loading="isPageLoading" />
    <section id="catalog" aria-labelledby="catalog-heading">
      <div class="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h2
            id="catalog-heading"
            tabindex="-1"
            class="text-[clamp(2.25rem,5vw,3.75rem)] focus:outline-none font-extrabold leading-display tracking-heading"
          >
            {{ $t("products.listingTitle") }}
          </h2>
          <p class="mt-3 text-sm text-slate-600 dark:text-slate-400">
            {{ $t("products.listingDescription") }}
          </p>
        </div>
        <p
          v-if="!isPageLoading && !pageError"
          aria-live="polite"
          class="meta tabular-nums text-slate-500 dark:text-slate-400"
        >
          {{ $t("products.resultsCount", filteredProducts.length) }}
        </p>
      </div>
      <ProductFilterPanel
        :loading="isPageLoading"
        :categories="productsStore.categories"
        :counts="productsStore.categoryCounts"
        :total="productsStore.total"
        :selected-category="selectedCategory"
        :sort-order="sortOrder"
        :search-query="searchQuery"
        :has-active-filters="hasActiveFilters"
        @update:category="selectedCategory = $event"
        @update:sort="sortOrder = $event"
        @update:search="searchQuery = $event"
        @reset="resetFilters"
      />
      <ProductGrid
        :products="filteredProducts"
        :loading="isPageLoading"
        :error="pageError"
        :has-active-filters="hasActiveFilters"
        @add-to-cart="handleAddToCart"
        @reset="resetFilters"
        @retry="refresh()"
      />
    </section>
  </div>
</template>
