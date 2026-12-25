/**
 * "/" is only ever rendered in Chinese, but i18n reads the language cookie again
 * while the page starts. Another page may have changed it since, for example when
 * Back shows "/" from the browser cache; the page would end up half translated.
 */
export default defineNuxtPlugin({
  enforce: "pre", // before i18n picks the language
  setup(nuxtApp) {
    nuxtApp.hook("i18n:beforeLocaleSwitch", (change) => {
      if (change.initialSetup && location.pathname === "/") change.newLocale = "zh";
    });
  },
});
