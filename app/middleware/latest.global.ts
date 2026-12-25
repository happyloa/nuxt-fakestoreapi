import type { RouteLocationNormalized } from "vue-router";

/** 訪客最後選擇的頁面（僅瀏覽器端），頁面可能還在載入。 */
export const latest: { to?: RouteLocationNormalized } = {};

export default defineNuxtRouteMiddleware((to) => {
  if (import.meta.client) latest.to = to;
});
