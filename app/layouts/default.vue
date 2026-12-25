<script setup lang="ts">
// 依 i18n 設定產生 html lang 屬性、canonical、hreflang 與 og:url。
const localeHead = useLocaleHead({ seo: true });
useHead(() => ({
  htmlAttrs: localeHead.value.htmlAttrs,
  link: localeHead.value.link,
  meta: localeHead.value.meta,
}));

// 不把 #main-content 留在網址：之後每次篩選同步網址時都會被捲回頁首。
const skipToContent = () => document.getElementById("main-content")?.focus();
</script>

<template>
  <div class="flex min-h-screen flex-col bg-paper text-slate-900 dark:bg-slate-950 dark:text-paper">
    <a
      href="#main-content"
      class="sr-only focus:not-sr-only focus:fixed focus:left-5 focus:top-4 focus:z-[100] focus:bg-brand focus:px-4 focus:py-3 focus:text-white"
      @click.prevent="skipToContent"
      >{{ $t("ui.skipToContent") }}</a
    >
    <SiteHeader />
    <main
      id="main-content"
      tabindex="-1"
      class="mx-auto w-full max-w-7xl flex-1 px-5 py-8 focus:outline-none sm:px-8 sm:py-10 lg:px-10"
    >
      <slot />
    </main>
    <SiteFooter />
    <ClientOnly
      ><Teleport to="body"
        ><div class="fixed bottom-5 right-5 z-30 print:hidden">
          <BackToTop /></div></Teleport
    ></ClientOnly>
  </div>
</template>
