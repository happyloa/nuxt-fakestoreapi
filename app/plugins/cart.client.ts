export default defineNuxtPlugin((nuxtApp) => {
  const cart = useCartStore();
  const key = "storefront-cart-v1";

  // Read browser-only state right after hydration so SSR markup and the first
  // client render agree, without the idle delay of onNuxtReady (items added in
  // that gap would otherwise be overwritten by the stored cart).
  const restore = () => {
    try {
      cart.restore(localStorage.getItem(key));
    } catch {
      /* Storage may be disabled. */
    } finally {
      cart.restored = true;
    }
    let following = false;
    cart.$subscribe(
      (_mutation, state) => {
        if (following) return;
        try {
          localStorage.setItem(key, JSON.stringify(state.items));
        } catch {
          /* Keep the in-memory cart usable. */
        }
      },
      { detached: true, flush: "sync" },
    );
    // Follow changes made in other tabs; otherwise the next change here would
    // write back an old copy and drop what they added. Never store what was
    // just received: a tab that is behind would undo the newer cart, and tabs
    // could keep overwriting each other.
    const follow = (value: string | null) => {
      following = true;
      try {
        cart.followOtherTab(value);
      } finally {
        following = false;
      }
    };
    window.addEventListener("storage", (event) => {
      if (event.key === key) follow(event.newValue);
    });
    // A page kept in the back/forward cache misses those events in Firefox.
    window.addEventListener("pageshow", (event) => {
      if (!event.persisted) return;
      try {
        follow(localStorage.getItem(key));
      } catch {
        /* Storage may be disabled. */
      }
    });
  };

  if (nuxtApp.isHydrating) nuxtApp.hooks.hookOnce("app:suspense:resolve", restore);
  else restore();
});
