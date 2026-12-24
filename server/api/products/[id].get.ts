import { createError, getRouterParam } from "h3";
import { parseEntityId } from "#shared/utils/limits";
import { getProduct } from "../../utils/fakestore";

function parseProductId(value: string | undefined): number {
  const id = parseEntityId(value);
  if (id === null) {
    throw createError({ statusCode: 400, statusMessage: "Invalid product id" });
  }
  return id;
}

// One cache entry per product id; the query string is ignored. Error
// responses (400/404/502) are never cached. The key is validated too: Nitro
// strips punctuation from it, so a raw "1.5" would hit the entry for 15.
export default defineCachedEventHandler(
  (event) => getProduct(event, parseProductId(getRouterParam(event, "id"))),
  {
    name: "product",
    maxAge: 300,
    swr: true,
    getKey: (event) => String(parseProductId(getRouterParam(event, "id"))),
  },
);
