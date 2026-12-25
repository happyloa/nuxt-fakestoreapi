<script setup lang="ts">
const theme = useThemeStore();
const { t } = useI18n();
const isDark = computed(() => theme.resolved === "dark");
</script>
<template>
  <ClientOnly>
    <button
      type="button"
      class="flex h-11 w-11 items-center justify-center text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-paper"
      :aria-pressed="isDark"
      :aria-label="t('header.theme.toggleLabel')"
      :title="t(isDark ? 'header.theme.light' : 'header.theme.dark')"
      @click="theme.toggle()"
    >
      <SiteIcon :name="isDark ? 'sun' : 'moon'" class="h-5 w-5" />
    </button>
    <template #fallback
      ><span v-bind="$attrs" class="flex h-11 w-11" aria-hidden="true"
    /></template>
  </ClientOnly>
</template>
