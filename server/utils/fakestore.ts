// HTTP client for the upstream Fake Store API.
import { createError, type H3Event } from "h3";
import { isRecord } from "./fakestore-schema";

const DEFAULT_FAKE_STORE_API_URL = "https://fakestoreapi.com";

/**
 * Shared options for every upstream request. Redirects are not followed (the
 * allow-list only covers the first hop; "manual" also works on Workers) but
 * count as a failure, or their empty body would read as "not found". Fake
 * Store answers unknown ids with an empty body, which becomes null. Other
 * bodies that are not JSON stay text: ofetch parses before it checks the
 * status, so throwing here would hide a plain-text 401 or an HTML 503. Text is
 * never relayed, because every caller requires a JSON object or array.
 */
export const UPSTREAM_FETCH_OPTIONS = {
  timeout: 8_000,
  redirect: "manual",
  onResponse: ({ response }: { response: Pick<Response, "status"> }) => {
    if (response.status >= 300 && response.status < 400) throw new Error("Unexpected redirect");
  },
  parseResponse: (text: string): unknown => {
    if (text === "") return null;
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  },
} as const;

interface UpstreamRequestOptions {
  method?: "POST";
  body?: Record<string, string>;
  notFoundMessage?: string;
  unauthorizedMessage?: string;
}

/** Upstream base URL without a trailing slash; falls back when the env value is empty. */
export function getFakeStoreBaseUrl(event: H3Event): string {
  let baseUrl = useRuntimeConfig(event).fakeStoreApiBase || DEFAULT_FAKE_STORE_API_URL;
  while (baseUrl.endsWith("/")) baseUrl = baseUrl.slice(0, -1);
  return baseUrl;
}

export function getErrorStatus(error: unknown): number | undefined {
  return isRecord(error) && typeof error.statusCode === "number" ? error.statusCode : undefined;
}

function upstreamUnavailableError() {
  return createError({
    statusCode: 502,
    statusMessage: "The catalog service is temporarily unavailable",
  });
}

export async function requestFakeStore(
  event: H3Event,
  path: string,
  options: UpstreamRequestOptions = {},
): Promise<unknown> {
  try {
    return await $fetch<unknown>(`${getFakeStoreBaseUrl(event)}${path}`, {
      ...UPSTREAM_FETCH_OPTIONS,
      method: options.method,
      body: options.body,
      // Retrying a GET masks brief DNS/network failures without retrying
      // mutations or credential submissions.
      retry: options.method ? 0 : 1,
      retryDelay: 300,
    });
  } catch (error) {
    const status = getErrorStatus(error);

    // Only a rejected login means "not authorized" here. A 401 or 403 on public
    // data, or a 403 from the upstream's firewall, is an outage for visitors.
    if (status === 401 && options.unauthorizedMessage) {
      throw createError({ statusCode: 401, statusMessage: options.unauthorizedMessage });
    }

    if (status === 404 && options.notFoundMessage) {
      throw createError({
        statusCode: 404,
        statusMessage: options.notFoundMessage,
      });
    }

    throw upstreamUnavailableError();
  }
}
