import { defineEventHandler } from "h3";

/** Prepares the request headers that i18n reads the visitor's language from. */
export default defineEventHandler((event) => {
  const { headers } = event.node.req;

  // Crawlers such as Googlebot send no Accept-Language. Without this they get the
  // English fallback meant for visitors who prefer another language, and could
  // never read the Chinese home page at its own canonical URL.
  headers["accept-language"] ||= "zh-TW";

  // A damaged value would make every page fail. The response sets a new one.
  headers.cookie &&= headers.cookie
    .split(";")
    .filter((cookie) => {
      const [name, value] = cookie.split("=", 2).map((part) => part.trim());
      return name !== "i18n_redirected" || value === "zh" || value === "en";
    })
    .join(";");
});
