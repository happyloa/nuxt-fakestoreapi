<script setup lang="ts">
import type { ApiOperationState } from "~/composables/useApiOperation";

withDefaults(
  defineProps<{
    title: string;
    description?: string;
    /** useApiOperation() 的 state */
    state: ApiOperationState<unknown>;
    /** 送出按鈕文字 */
    action: string;
    /** 破壞性操作（刪除）使用外框按鈕 */
    destructive?: boolean;
    resultLabel?: string;
  }>(),
  { description: "", destructive: false, resultLabel: "" },
);

const emit = defineEmits<{ submit: [] }>();

// 欄位有誤時收起上一次的結果，舊回應才不會和錯誤並排。
const invalid = ref(false);
const submit = () => {
  invalid.value = false;
  emit("submit");
};
</script>

<template>
  <BaseCard class="space-y-6">
    <BaseSectionHeading :title="title" :description="description" :level="3" />
    <ValidatedForm class="space-y-4" @submit="submit" @invalid="invalid = true">
      <slot />
      <BaseButton
        type="submit"
        :loading="state.loading"
        :variant="destructive ? 'outline' : 'primary'"
        >{{ action }}</BaseButton
      >
    </ValidatedForm>
    <BaseAlert v-if="state.error && !invalid" variant="error">{{ state.error }}</BaseAlert>
    <!-- 一直存在的狀態區域只替換文字，螢幕閱讀器才會穩定念出結果。 -->
    <div role="status">
      <BaseAlert v-if="state.success && !invalid" variant="success" :live="false">{{
        state.success
      }}</BaseAlert>
    </div>
    <ApiResultViewer
      v-if="state.result != null && !invalid"
      :label="resultLabel || $t('api.results.response')"
      :value="state.result"
    />
  </BaseCard>
</template>
