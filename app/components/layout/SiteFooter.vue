<script setup lang="ts">
const localePath = useLocalePath();
const year = useState("footerYear", () => new Date().getFullYear());
// 頁尾字標每次捲到時逐字升起。版面會隨內容改變高度，所以用
// IntersectionObserver 判斷，不依賴預先算好的捲動位置。
const wordmark = useTemplateRef<HTMLElement>("wordmark");
useGsap(wordmark, ({ gsap }, root) => {
  const letters = gsap.fromTo(
    "span",
    { yPercent: 110 },
    { yPercent: 0, duration: 0.9, ease: "power4.out", stagger: 0.035, paused: true },
  );
  letters.progress(1);
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry?.isIntersecting) letters.pause(0);
    else if (letters.progress() === 0) letters.play();
  });
  observer.observe(root);
  return () => observer.disconnect();
});
// 從頁尾連結換頁後，把焦點移到主要內容，鍵盤使用者才不會留在頁尾。
const footer = useTemplateRef<HTMLElement>("footer");
const route = useRoute();
watch(
  () => route.path,
  () => {
    if (!footer.value?.contains(document.activeElement)) return;
    document.getElementById("main-content")?.focus({ preventScroll: true });
  },
);
const linkClass =
  "text-slate-600 hover:text-slate-900 hover:underline underline-offset-4 dark:text-slate-400 dark:hover:text-paper";
</script>
<template>
  <footer ref="footer" class="mt-24 border-t border-rule dark:border-rule-dark">
    <div class="@container mx-auto max-w-7xl overflow-hidden px-5 pt-12 sm:px-8 lg:px-10">
      <div class="grid gap-10 sm:grid-cols-[1fr_auto_auto] sm:gap-16">
        <p class="max-w-sm text-sm leading-6 text-slate-600 dark:text-slate-400">
          {{ $t("footer.description") }}
        </p>
        <div>
          <h2 class="meta mb-4 text-slate-500 dark:text-slate-400">
            {{ $t("footer.sections.shop") }}
          </h2>
          <ul class="space-y-2.5 text-sm">
            <li>
              <NuxtLink :to="localePath('/')" :class="linkClass">{{
                $t("navigation.products")
              }}</NuxtLink>
            </li>
            <li>
              <NuxtLink :to="localePath('/cart')" :class="linkClass">{{
                $t("navigation.cart")
              }}</NuxtLink>
            </li>
            <li>
              <NuxtLink :to="localePath('/api')" :class="linkClass">{{
                $t("navigation.apiPlayground")
              }}</NuxtLink>
            </li>
          </ul>
        </div>
        <div>
          <h2 class="meta mb-4 text-slate-500 dark:text-slate-400">
            {{ $t("footer.sections.project") }}
          </h2>
          <ul class="space-y-2.5 text-sm">
            <li>
              <a
                href="https://github.com/happyloa/nuxt-fakestoreapi"
                target="_blank"
                rel="noopener noreferrer"
                :class="linkClass"
                >{{ $t("footer.links.sourceCode") }}</a
              >
            </li>
            <li>
              <a
                href="https://fakestoreapi.com/docs"
                target="_blank"
                rel="noopener noreferrer"
                :class="linkClass"
                >Fake Store API</a
              >
            </li>
            <li>
              <a
                href="https://nuxt.com/docs"
                target="_blank"
                rel="noopener noreferrer"
                :class="linkClass"
                >Nuxt</a
              >
            </li>
          </ul>
        </div>
      </div>
      <!-- 字標寬度約為字級的 6.3 倍，以容器寬度換算字級讓它剛好撐滿版心。 -->
      <p
        ref="wordmark"
        class="mt-14 select-none overflow-y-clip print:*:transform-none! pt-[0.05em] whitespace-pre text-[calc(100cqw/6.4)] font-extrabold leading-[0.8] tracking-[-0.06em] text-slate-900 dark:text-paper"
        aria-hidden="true"
      >
        <span v-for="(letter, index) in 'Storefront Lab'" :key="index" class="inline-block">{{
          letter
        }}</span>
      </p>
      <!-- 右側留白給固定在角落的「回到頂端」按鈕。 -->
      <div
        class="meta mt-6 flex flex-col gap-1 border-t border-rule py-5 text-slate-500 sm:flex-row sm:justify-between pr-14 min-[87.5rem]:pr-0 dark:border-rule-dark dark:text-slate-400"
      >
        <p>{{ $t("footer.copyright", { year }) }}</p>
        <p>{{ $t("footer.demoNotice") }}</p>
      </div>
    </div>
  </footer>
</template>
