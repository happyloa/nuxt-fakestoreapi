<script setup lang="ts">
// 主視覺底板的印刷網點。預設是純 CSS 靜態網點；桌機且未要求減少動態或
// 節省流量時，才在瀏覽器閒置後載入 p5，換成會隨游標變化的版本。
const host = useTemplateRef<HTMLElement>("host");
const isLive = ref(false);
const reducedMotion = import.meta.client
  ? matchMedia("(prefers-reduced-motion: reduce)")
  : undefined;
let dispose: (() => void) | undefined;
let stopped = false;

// 卸載，或使用者中途開啟「減少動態」時，換回靜態網點。
const stop = () => {
  stopped = true;
  dispose?.();
  dispose = undefined;
  isLive.value = false;
};

onMounted(() => {
  const saveData = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
  const isDesktop = matchMedia("(min-width: 1024px) and (hover: hover)").matches;
  if (!isDesktop || saveData || prefersReducedMotion()) return;
  reducedMotion?.addEventListener("change", stop);

  onNuxtReady(async () => {
    try {
      const { createHalftone } = await import("~/motion/halftone");
      if (stopped || !host.value?.parentElement) return;
      dispose = createHalftone(host.value, host.value.parentElement, () => {
        isLive.value = true;
      });
    } catch {
      // 載入失敗時保留靜態網點。
    }
  });
});
onBeforeUnmount(() => {
  reducedMotion?.removeEventListener("change", stop);
  stop();
});
</script>

<template>
  <span
    ref="host"
    aria-hidden="true"
    class="pointer-events-none absolute inset-0 overflow-hidden"
    :class="{ halftone: !isLive }"
  />
</template>
