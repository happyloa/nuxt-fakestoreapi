<script setup lang="ts">
// 標題逐行由下方升起。只用 CSS，伺服器輸出的首屏不必等 JavaScript 就會播放。
const props = defineProps<{ text: string }>();
const lines = computed(() => props.text.split("\n"));
</script>

<template>
  <span v-for="(line, index) in lines" :key="index" class="rise-line">
    <span :style="{ animationDelay: `${index * 90}ms` }">{{ line }}</span>
  </span>
</template>
