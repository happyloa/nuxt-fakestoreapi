// Validates upstream responses and reduces them to the fields the app needs.
import type { Product } from "#shared/types/fakestore";
import type { PublicUser } from "#shared/types/storefront";
import { createError } from "h3";
import { MAX_ENTITY_ID, MAX_PRICE } from "#shared/utils/limits";

type UnknownRecord = Record<string, unknown>;

export function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The upstream answered, but not with the data this app expects. */
export function upstreamResponseError() {
  return createError({
    statusCode: 502,
    statusMessage: "The catalog service returned invalid data",
  });
}

export function requireRecord(value: unknown): UnknownRecord {
  if (!isRecord(value)) throw upstreamResponseError();
  return value;
}

export function requireText(value: unknown, maxLength = 500): string {
  if (typeof value !== "string") throw upstreamResponseError();

  const normalized = value.trim();
  if (!normalized || normalized.length > maxLength) {
    throw upstreamResponseError();
  }

  return normalized;
}

function requireNumber(value: unknown, minimum: number, maximum: number): number {
  const normalized = typeof value === "string" && value.trim() !== "" ? Number(value) : value;

  if (
    typeof normalized !== "number" ||
    !Number.isFinite(normalized) ||
    normalized < minimum ||
    normalized > maximum
  ) {
    throw upstreamResponseError();
  }

  return normalized;
}

function requireInteger(value: unknown, minimum: number, maximum: number): number {
  const normalized = requireNumber(value, minimum, maximum);
  if (!Number.isSafeInteger(normalized)) throw upstreamResponseError();
  return normalized;
}

function normalizeImage(value: unknown): string {
  const image = requireText(value, 2_000);

  try {
    const url = new URL(image);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error("Unsupported image protocol");
    }
    return url.toString();
  } catch {
    throw upstreamResponseError();
  }
}

export function normalizeProduct(value: unknown): Product {
  const product = requireRecord(value);
  const rating = requireRecord(product.rating);

  return {
    id: requireInteger(product.id, 1, MAX_ENTITY_ID),
    title: requireText(product.title),
    price: requireNumber(product.price, 0, MAX_PRICE),
    description: requireText(product.description, 10_000),
    category: requireText(product.category, 120),
    image: normalizeImage(product.image),
    rating: {
      rate: requireNumber(rating.rate, 0, 5),
      count: requireInteger(rating.count, 0, 10_000_000),
    },
  };
}

/** Leaves out damaged entries; a list with nothing usable is an error. */
function normalizeList<T>(value: unknown, normalize: (entry: unknown) => T): T[] {
  if (!Array.isArray(value) || value.length > 100) throw upstreamResponseError();

  const entries = value.flatMap((entry) => {
    try {
      return [normalize(entry)];
    } catch {
      return [];
    }
  });
  if (value.length && !entries.length) throw upstreamResponseError();
  return entries;
}

export function normalizeProducts(value: unknown): Product[] {
  return normalizeList(value, normalizeProduct);
}

export function normalizeCategories(value: unknown): string[] {
  return [...new Set(normalizeList(value, (category) => requireText(category, 120)))];
}

export function normalizePublicUser(value: unknown): PublicUser {
  const user = requireRecord(value);
  const name = requireRecord(user.name);
  const address = requireRecord(user.address);

  const email = requireText(user.email, 254);
  if (!email.includes("@")) throw upstreamResponseError();

  return {
    id: requireInteger(user.id, 1, MAX_ENTITY_ID),
    username: requireText(user.username, 120),
    email,
    name: {
      firstName: requireText(name.firstname, 120),
      lastName: requireText(name.lastname, 120),
    },
    address: {
      city: requireText(address.city, 160),
      street: requireText(address.street, 160),
      number: requireInteger(address.number, 0, 1_000_000),
      zipcode: requireText(address.zipcode, 32),
    },
    phone: requireText(user.phone, 64),
  };
}
