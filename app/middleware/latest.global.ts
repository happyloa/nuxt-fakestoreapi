import type { RouteLocationNormalized } from "vue-router";

/** 訪客最後選擇的頁面（僅瀏覽器端），供 auth 判斷自己是否已經過時。 */
export const latest: { to?: RouteLocationNormalized } = {};

export default defineNuxtRouteMiddleware((to) => {
  if (import.meta.client) latest.to = to;
});
