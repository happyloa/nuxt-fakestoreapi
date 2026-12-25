import { createError, defineEventHandler, getRouterParam } from "h3";
import { parseEntityId } from "#shared/utils/limits";
import { getProduct } from "../../utils/catalog";

function parseProductId(value: string | undefined): number {
  const id = parseEntityId(value);
  if (id === null) {
    throw createError({ statusCode: 400, statusMessage: "Invalid product id" });
  }
  return id;
}

export default defineEventHandler((event) =>
  getProduct(event, parseProductId(getRouterParam(event, "id"))),
);
