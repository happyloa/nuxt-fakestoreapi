import {
  isNavigationFailure,
  NavigationFailureType,
  type RouteLocationNormalized,
  type Router,
} from "vue-router";

/** 訪客最後選擇的頁面，以及是否還在換頁（僅瀏覽器端）。 */
export const latest: { to?: RouteLocationNormalized; changing: boolean } = { changing: false };

/** 換頁結束時呼叫；被更新的換頁取代的不算，因為新的還在進行。 */
export function onArrival(router: Router, arrive: () => void) {
  const settle = () => {
    latest.changing = false;
    arrive();
  };
  router.afterEach((_to, _from, failure) => {
    if (!isNavigationFailure(failure, NavigationFailureType.cancelled)) settle();
  });
  router.onError(settle);
}

export default defineNuxtRouteMiddleware((to) => {
  if (import.meta.client) Object.assign(latest, { to, changing: true });
});
