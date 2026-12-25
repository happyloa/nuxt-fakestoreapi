import { latest } from "./latest.global";

/**
 * 路由守衛 (auth)
 * 未經伺服器工作階段驗證者導向登入頁，並保留原本想去的頁面，
 * 登入成功後可導回。避免僅靠頁面內 v-if 隱藏 UI。
 */
export default defineNuxtRouteMiddleware(async (to) => {
  const auth = useAuthStore();
  if (!auth.initialized) await auth.fetchUser();
  if (auth.isAuthenticated) return;
  // 還在確認時已經改去別頁：不要再把人帶到登入頁。
  if (import.meta.client && latest.to !== to) return;

  const localePath = useLocalePath();
  // 按「上一頁」回到這裡時，網址已經是這一頁；直接取代它，再按一次才離得開。
  const wentBack = import.meta.client && history.state?.current === to.fullPath;
  return navigateTo(
    { path: localePath("/login"), query: { redirect: to.fullPath } },
    { replace: wentBack },
  );
});
