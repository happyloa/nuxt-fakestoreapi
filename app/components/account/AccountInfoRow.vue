<script setup lang="ts">
/** 帳號頁的資料列（dt/dd）；每組最後一列不加分隔線。 */
defineProps<{
  label: string;
  /** dd 是否首字母大寫（如姓名） */
  capitalize?: boolean;
}>();
</script>

<template>
  <div
    class="flex items-start justify-between gap-4 border-rule not-last:border-b not-last:pb-3 dark:border-rule-dark"
  >
    <dt class="meta shrink-0 pt-0.5 text-slate-500 dark:text-slate-400">
      {{ label }}
    </dt>
    <dd
      class="min-w-0 wrap-anywhere text-right font-semibold text-slate-900 dark:text-paper"
      :class="capitalize && 'capitalize'"
    >
      <slot />
    </dd>
  </div>
</template>
