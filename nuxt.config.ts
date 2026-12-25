import tailwindcss from "@tailwindcss/vite";
import { p5Offline } from "./config/p5-offline";

export default defineNuxtConfig({
  compatibilityDate: "2026-08-01",

  modules: ["@nuxtjs/i18n", "@pinia/nuxt"],

  // Inline the global Tailwind CSS as well as component styles, so the first
  // paint does not wait for a render-blocking stylesheet request.
  features: { inlineStyles: true },

  app: {
    head: {
      link: [
        {
          rel: "icon",
          type: "image/x-icon",
          sizes: "16x16 32x32 48x48 64x64",
          href: "/favicon.ico?v=storefront-lab",
        },
        { rel: "icon", type: "image/svg+xml", sizes: "any", href: "/favicon.svg" },
        // Product photos are served by the upstream; open the connection early.
        { rel: "preconnect", href: "https://fakestoreapi.com" },
      ],
      script: [
        {
          // Apply dark mode before the first paint. Keep the storage key and
          // values in sync with app/stores/theme.ts.
          innerHTML:
            "try{var t=localStorage.getItem('theme');if(t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}",
          tagPosition: "head",
          tagPriority: "critical",
        },
      ],
    },
  },

  hooks: {
    // Nuxt prefetches every dynamic import and asset. The animation libraries
    // are for some visitors only (not on phones or with reduced motion), and a
    // page shows only some of the product photos, so let the code that needs
    // them start the download.
    "build:manifest": (manifest) => {
      for (const [file, chunk] of Object.entries(manifest)) {
        // The app cannot start without this file; load it along with the entry.
        if (chunk.isEntry) (chunk.imports ??= []).push("../i18n/i18n.config.ts");
        if (!file.startsWith("motion/") && !chunk.file.endsWith(".webp")) continue;
        for (const part of [chunk, ...(chunk.css ?? []).map((css) => manifest[css])]) {
          if (part) part.prefetch = part.preload = false;
        }
      }
    },
  },

  // Components are used without folder prefixes, e.g. <ProductGrid>, <BaseButton>.
  components: [
    {
      path: "~/components",
      pathPrefix: false,
    },
  ],

  runtimeConfig: {
    fakeStoreApiBase: "https://fakestoreapi.com",
    // NUXT_SESSION_PASSWORD: at least 32 characters, shared by every instance.
    sessionPassword: "",
    public: {
      // NUXT_PUBLIC_I18N_BASE_URL: the single public origin for canonical,
      // hreflang, og:url and absolute share-image URLs.
      i18n: {
        baseUrl: "https://nuxt-fakestoreapi.worksbyaaron.com",
      },
    },
  },

  nitro: {
    cloudflare: {
      nodeCompat: true,
      // Keep the existing Pages settings managed through the cf CLI.
      deployConfig: false,
    },
    externals: {
      // Bundle Pinia so the Nuxt plugin and stores share one instance in SSR.
      inline: ["pinia"],
    },
    storage: {
      // Bound Nitro's cache of i18n messages. The default
      // in-memory driver never evicts, so unique request keys would grow it
      // without limit.
      cache: { driver: "lru-cache", max: 500 },
    },
  },

  i18n: {
    locales: [
      { code: "zh", name: "繁體中文", language: "zh-TW", file: "zh.json" },
      { code: "en", name: "English", language: "en-US", file: "en.json" },
    ],
    defaultLocale: "zh",
    strategy: "prefix_except_default",
    detectBrowserLanguage: { fallbackLocale: "en" },
    experimental: {
      // Message URLs contain a hash of the locale files, so browsers can reuse
      // them instead of revalidating every 10 seconds.
      httpCacheDuration: 60 * 60 * 24 * 7,
    },
  },

  vite: {
    plugins: [tailwindcss(), p5Offline()],
    // The dev server bundles dependencies separately, with its own plugins.
    optimizeDeps: { rolldownOptions: { plugins: [p5Offline()] } },
  },

  css: ["~/assets/css/tailwind.css"],

  // These headers are the single source: Nitro also writes them to
  // dist/_headers for static assets on Cloudflare Pages.
  routeRules: {
    "/**": {
      headers: {
        "Content-Security-Policy": [
          "default-src 'self'",
          "script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com",
          "style-src 'self' 'unsafe-inline'",
          "font-src 'self' data:",
          "img-src 'self' data: https:",
          "connect-src 'self'",
          "base-uri 'self'",
          "form-action 'self'",
          "frame-ancestors 'none'",
          "object-src 'none'",
        ].join("; "),
        "Permissions-Policy": "camera=(), geolocation=(), microphone=(), fullscreen=(), payment=()",
        "Referrer-Policy": "strict-origin-when-cross-origin",
        "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
        "Cross-Origin-Opener-Policy": "same-origin",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
      },
    },
  },
});
