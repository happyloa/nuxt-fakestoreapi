import { isNavigationFailure, NavigationFailureType } from "vue-router";

/**
 * Signing in or out in one tab carries over to the others. Tabs only tell each
 * other that something changed; who is signed in always comes from the server.
 */
export default defineNuxtPlugin((nuxtApp) => {
  const auth = useAuthStore();
  const cart = useCartStore();
  const users = useUsersStore();
  const router = useRouter();
  const localePath = useLocalePath();
  const key = "storefront-session-changed";

  auth.$onAction(({ name, after }) => {
    if (!["loginUser", "logoutUser", "clearSession"].includes(name)) return;
    after((result) => {
      if (result === false) return;
      try {
        localStorage.setItem(key, String(Date.now()));
      } catch {
        /* Storage may be disabled. */
      }
      // A checkout that found the session expired may answer on another page.
      if (name === "clearSession") void requireLogin();
    });
  });

  // Members-only pages ask signed-out visitors to sign in. During a page change
  // the page being opened counts, not the one being left.
  let changingPage = false;
  const requireLogin = async () => {
    if (changingPage || !auth.initialized || auth.isAuthenticated) return;
    const { meta, fullPath } = router.currentRoute.value;
    if (meta.middleware !== "auth") return;
    await router.replace({ path: localePath("/login"), query: { redirect: fullPath } });
  };
  const arrive = () => {
    changingPage = false;
    void requireLogin();
  };
  router.beforeEach(() => {
    changingPage = true;
  });
  // A cancelled page change is no arrival: a newer one is still on its way.
  router.afterEach((_to, _from, failure) => {
    if (!isNavigationFailure(failure, NavigationFailureType.cancelled)) arrive();
  });
  router.onError(arrive);

  const follow = async () => {
    const previous = auth.user?.id;
    await auth.fetchUser();
    if (auth.user?.id === previous) return;
    // The cart itself follows through its own plugin.
    if (previous !== undefined) cart.forgetOrder();
    if (auth.isAuthenticated) return;
    await requireLogin();
    // Last, or the members page would say that nobody was found while it leaves.
    users.$reset();
  };

  const start = () => {
    window.addEventListener("storage", (event) => {
      if (event.key === key) void follow();
    });
    // A page kept in the back/forward cache misses those events in Firefox.
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) void follow();
    });
    // Catch up with a change made while this page was still loading.
    try {
      if (Number(localStorage.getItem(key)) > performance.timeOrigin) void follow();
    } catch {
      /* Storage may be disabled. */
    }
  };
  // After hydration, so that the first client render matches the server's.
  if (nuxtApp.isHydrating) nuxtApp.hooks.hookOnce("app:suspense:resolve", start);
  else start();
});
