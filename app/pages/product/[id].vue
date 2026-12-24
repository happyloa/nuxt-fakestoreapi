<script setup lang="ts">
import { parseEntityId } from "#shared/utils/limits";
import { getProductById } from "~/services/fakestore/products";

const route = useRoute();
const localePath = useLocalePath();
const productsStore = useProductsStore();
const { t } = useI18n();

definePageMeta({
  validate: (route) => parseEntityId(String(route.params.id)) !== null,
});
const productId = computed(() => Number(route.params.id));
const {
  data: product,
  status,
  error,
  refresh,
} = await useLazyAsyncData(
  () => `product-${productId.value}`,
  () => getProductById(productId.value),
  {
    // 從首頁點進來時沿用目錄裡已有的完整商品資料，不必再等一次 API；
    // 手動重試（refresh）仍會重新請求。
    getCachedData: (key, nuxtApp, ctx) =>
      nuxtApp.isHydrating
        ? nuxtApp.payload.data[key]
        : ctx.cause === "initial"
          ? productsStore.productById(productId.value)
          : undefined,
  },
);
const loading = usePageLoading(status, () => product.value?.id === productId.value);

const notFound = { statusCode: 404, statusMessage: "Product not found" };
if (import.meta.server) {
  if (error.value?.statusCode === 404) throw createError(notFound);
  // 503 讓搜尋引擎稍後再來；不用 502，Cloudflare 可能會換成它自己的錯誤頁。
  if (error.value) setResponseStatus(useRequestEvent()!, 503);
} else {
  watch(error, (failure) => {
    if (failure?.statusCode === 404) showError({ ...notFound, fatal: true });
  }, { immediate: true });

  // 只在瀏覽器保留單獨載入的商品，避免 SSR 重複傳送同一份資料。
  watch(product, (item) => {
    if (!item || productsStore.productById(item.id) === item) return;
    productsStore.details[item.id] = item;
    productsStore.detailTimes[item.id] = Date.now();
  }, { immediate: true });
}

const errorMessage = computed(() => {
  if (!error.value) return "";
  return error.value.statusCode === 502
    ? t("products.details.upstreamUnavailable")
    : t("products.details.loadError");
});

usePageSeo(() => ({
  title: t("seo.productDetail.title", {
    name: product.value?.title ?? t("products.details.fallbackName"),
  }),
  description: product.value?.description ?? t("seo.productDetail.description"),
  image: product.value?.image,
  type: "product",
}));

// 商品結構化資料 (JSON-LD)，提升搜尋結果的 Rich Snippet（價格、評分星等）
useHead(() => {
  const p = product.value;
  if (!p) return {};
  return {
    script: [
      {
        type: "application/ld+json",
        innerHTML: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Product",
          name: p.title,
          image: p.image,
          description: p.description,
          category: p.category,
          offers: {
            "@type": "Offer",
            price: p.price,
            priceCurrency: "USD",
            availability: "https://schema.org/InStock",
          },
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: p.rating.rate,
            reviewCount: p.rating.count,
          },
        }).replace(/</g, "\\u003c"),
      },
    ],
  };
});

const addToCart = useAddToCart();
</script>

<template>
  <div class="space-y-6">
    <BackLink :to="localePath('/')">{{ $t("products.details.back") }}</BackLink>

    <div v-if="loading" class="grid gap-10 lg:grid-cols-12 lg:gap-14" aria-busy="true">
      <BaseSkeleton class="w-full aspect-square lg:col-span-7" />
      <div class="space-y-5 lg:col-span-5">
        <BaseSkeleton class="h-3 w-full" />
        <BaseSkeleton class="h-10 w-[85%]" />
        <BaseSkeleton class="h-8 w-[30%]" />
        <BaseSkeleton class="h-24 w-full" />
        <BaseSkeleton class="h-13 w-full" />
      </div>
    </div>

    <BaseAlert v-else-if="errorMessage" variant="error" class="space-y-3">
      <p>{{ errorMessage }}</p>
      <BaseButton variant="outline" size="sm" @click="refresh()">{{
        $t("ui.retry")
      }}</BaseButton>
    </BaseAlert>

    <ProductDetail
      v-else-if="product"
      :product="product"
      @add-to-cart="addToCart"
    />
  </div>
</template>
