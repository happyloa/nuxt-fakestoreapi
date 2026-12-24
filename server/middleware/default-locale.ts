import { defineEventHandler, getHeader } from "h3";

// Crawlers such as Googlebot send no Accept-Language. Without this they get the
// English fallback meant for visitors who prefer another language, and could
// never read the Chinese home page at its own canonical URL.
export default defineEventHandler((event) => {
  if (!getHeader(event, "accept-language")) {
    event.node.req.headers["accept-language"] = "zh-TW";
  }
});
