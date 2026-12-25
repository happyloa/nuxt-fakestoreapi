<script setup lang="ts">
defineProps<{
  title: string;
  description: string;
  level: 1 | 3;
  /** 放在標題元素本身，供 aria-labelledby 只取標題文字 */
  headingId?: string;
}>();
</script>

<template>
  <hgroup class="mb-8 space-y-3">
    <component
      :is="'h' + level"
      :id="headingId"
      :class="
        level === 1
          ? 'text-[clamp(2.5rem,6vw,4.75rem)] leading-display tracking-heading'
          : 'text-xl tracking-heading sm:text-2xl'
      "
      class="font-extrabold text-slate-900 dark:text-paper"
    >
      <RiseText v-if="level === 1" :text="title" />
      <template v-else>{{ title }}</template>
    </component>
    <p
      class="max-w-xl text-sm leading-6 text-slate-600 dark:text-slate-300 sm:text-base sm:leading-7"
    >
      {{ description }}
    </p>
  </hgroup>
</template>
