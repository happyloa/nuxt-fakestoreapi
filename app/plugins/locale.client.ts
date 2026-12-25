import { latest, onArrival } from "~/middleware/latest.global";

/** Keeps the language in step with the address of the page that is shown. */
export default defineNuxtPlugin({
  enforce: "pre", // before i18n picks the language
  setup(nuxtApp) {
    // "/" is only ever rendered in Chinese, but i18n reads the language cookie
    // again while the page starts. Another page may have changed it since, for
    // example when Back shows "/" from the browser cache; the page would end up
    // half translated.
    nuxtApp.hook("i18n:beforeLocaleSwitch", (change) => {
      if (change.initialSetup && location.pathname === "/") change.newLocale = "zh";
    });

    // A page change that a newer one replaced still applies its language once
    // the translations arrive.
    const followPage = () => {
      if (latest.changing || nuxtApp.isHydrating) return;
      const { $i18n, $router } = useNuxtApp();
      const locale = /^\/en(\/|$)/i.test($router.currentRoute.value.path) ? "en" : "zh";
      if ($i18n.locale.value !== locale) void $i18n.setLocale(locale);
    };
    nuxtApp.hook("app:created", () => {
      onArrival(nuxtApp.$router as ReturnType<typeof useRouter>, () =>
        nuxtApp.runWithContext(followPage),
      );
    });
    // The language switch changes the language first and the page right after.
    nuxtApp.hook("i18n:localeSwitched", () => {
      setTimeout(() => nuxtApp.runWithContext(followPage));
    });
  },
});
