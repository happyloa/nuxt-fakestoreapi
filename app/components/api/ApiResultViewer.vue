<script setup lang="ts">
const props = defineProps<{
  value: unknown;
  label: string;
}>();

const MAX_ROWS = 12;
const formatted = computed(() => JSON.stringify(props.value, null, 2));
const rows = computed(() => Math.min(formatted.value.split("\n").length, MAX_ROWS));
</script>

<template>
  <!-- 唯讀文字框本身就能用鍵盤聚焦與捲動，全選時也只會選到這份回應。
       內容寫在標籤內而不用 :value，游標才會停在開頭，聚焦時不會捲到最底。 -->
  <label class="block space-y-2">
    <span class="meta block text-slate-500 dark:text-slate-400">{{ label }}</span>
    <!-- eslint-disable vue/no-textarea-mustache -->
    <textarea
      :rows="rows"
      readonly
      wrap="off"
      spellcheck="false"
      class="block w-full resize-y bg-slate-900 p-4 font-mono text-xs leading-5 text-slate-100 dark:bg-black/40"
      >{{ formatted }}</textarea>
  </label>
</template>
