<script setup lang="ts">
import type { ComponentPublicInstance } from "vue";
import type { CreateProductPayload } from "#shared/types/fakestore";
import { createProduct } from "~/services/fakestore/products";

const productsStore = useProductsStore();
const { t } = useI18n();
const notifications = useNotificationsStore();
const localePath = useLocalePath();
const { draft, reset } = useProductDraft();
const submitting = ref(false);
const submitFailed = ref(false);
const productForm = useTemplateRef<ComponentPublicInstance>("productForm");

definePageMeta({ middleware: "auth" });

const {
  error: categoriesError,
  status,
  refresh,
} = await useLazyAsyncData("product-form-categories", async () => {
  await productsStore.loadCategories();
  return true;
});

// Fake Store 只回傳示範結果、不會真正新增商品，因此不寫入商品目錄。
const handleSubmit = async (payload: CreateProductPayload) => {
  const sent = JSON.stringify(draft.value);
  submitting.value = true;
  submitFailed.value = false;
  try {
    const created = await createProduct(payload);
    notifications.success(t("notifications.productCreated", { title: created.title }));
    // 等待期間可能已經在填下一件：內容沒變才清空，不在欄位裡才把焦點帶回第一欄。
    if (JSON.stringify(draft.value) === sent) reset();
    if (!document.activeElement?.matches("input, textarea, select"))
      productForm.value?.$el.querySelector("input")?.focus();
  } catch {
    submitFailed.value = true;
  } finally {
    submitting.value = false;
  }
};

usePageSeo(() => ({
  title: t("seo.newProduct.title"),
  description: t("seo.newProduct.description"),
}));
</script>

<template>
  <div class="space-y-8">
    <BackLink :to="localePath('/')">{{ $t("products.form.back") }}</BackLink>

    <BaseSectionHeading
      :level="1"
      :title="$t('products.form.heading')"
      :description="$t('products.form.subheading')"
    />

    <BaseAlert v-if="categoriesError" variant="error">
      <p class="mb-3">{{ $t("errors.load") }}</p>
      <BaseButton variant="outline" size="sm" :loading="status === 'pending'" @click="refresh()">{{
        $t("ui.retry")
      }}</BaseButton>
    </BaseAlert>

    <ProductForm
      ref="productForm"
      :categories="productsStore.categories"
      :loading="submitting"
      @submit="handleSubmit"
    />

    <BaseAlert v-if="submitFailed" variant="error">
      {{ $t("errors.save") }}
    </BaseAlert>
  </div>
</template>
