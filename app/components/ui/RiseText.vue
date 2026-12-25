<script setup lang="ts">
// 標題逐行由下方升起。只用 CSS，伺服器輸出的首屏不必等 JavaScript 就會播放。
const props = defineProps<{ text: string }>();
const lines = computed(() => props.text.split("\n"));
</script>

<template>
  <!-- 內距避免字尾被裁切，負外距再把它抵銷。 -->
  <span
    v-for="(line, index) in lines"
    :key="index"
    class="-mt-[0.08em] -mb-[0.2em] block overflow-y-clip pt-[0.08em] pb-[0.2em] not-first:-mt-[0.28em]"
  >
    <span class="block animate-rise" :style="{ animationDelay: `${index * 90}ms` }">{{
      line
    }}</span>
  </span>
</template>
