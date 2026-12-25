import { defineStore } from "pinia";
import type { PublicUser, SessionResponse } from "#shared/types/storefront";

type LoginError = "" | "errors.login" | "errors.loginUnavailable";

export const useAuthStore = defineStore("auth", () => {
  const user = ref<PublicUser | null>(null);
  const loading = ref(false);
  // i18n key, translated where it is shown so it follows the current locale.
  const loginError = ref<LoginError>("");
  const initialized = ref(false);
  const isAuthenticated = computed(() => user.value !== null);
  const requestFetch = useRequestFetch();
  // Goes up whenever the session changes or is checked again, so that a slow
  // check cannot bring back an older answer.
  let revision = 0;
  const fetchUser = async () => {
    const current = ++revision;
    try {
      const session = await requestFetch<SessionResponse>("/api/auth/me");
      if (current !== revision) return;
      user.value = session.authenticated ? session.user : null;
      initialized.value = true;
    } catch {
      // Keep what is known; the next members-only page checks again.
      if (current === revision) initialized.value = false;
    }
  };
  const loginUser = async (username: string, password: string) => {
    if (loading.value) return false;
    loading.value = true;
    loginError.value = "";
    try {
      const session = await $fetch<SessionResponse>("/api/auth/session", {
        method: "POST",
        body: { username, password },
      });
      revision++;
      user.value = session.authenticated ? session.user : null;
      initialized.value = true;
      return isAuthenticated.value;
    } catch (error) {
      const status = (error as { statusCode?: number } | null)?.statusCode;
      loginError.value = status === 401 ? "errors.login" : "errors.loginUnavailable";
      return false;
    } finally {
      loading.value = false;
    }
  };
  const clearSession = () => {
    revision++;
    user.value = null;
    useUsersStore().$reset();
  };
  const logoutUser = async () => {
    await $fetch("/api/auth/session", { method: "DELETE" });
    clearSession();
    useCartStore().reset();
  };
  return {
    user,
    loading,
    loginError,
    initialized,
    isAuthenticated,
    fetchUser,
    loginUser,
    logoutUser,
    clearSession,
  };
});
