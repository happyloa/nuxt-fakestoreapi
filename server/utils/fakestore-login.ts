// Login against the upstream; its token never leaves the server.
import type { PublicUser } from "#shared/types/storefront";
import type { H3Event } from "h3";
import { parseEntityId } from "#shared/utils/limits";
import { requestFakeStore } from "./fakestore";
import {
  isRecord,
  normalizePublicUser,
  requireRecord,
  requireText,
  upstreamResponseError,
} from "./fakestore-schema";

function getUserIdFromLoginToken(token: string): number | null {
  const [, segment = ""] = token.split(".");
  try {
    const payload: unknown = JSON.parse(atob(segment.replace(/-/g, "+").replace(/_/g, "/")));
    return isRecord(payload) ? parseEntityId(payload.sub) : null;
  } catch {
    return null;
  }
}

export async function authenticateWithFakeStore(
  event: H3Event,
  username: string,
  password: string,
): Promise<string> {
  const response = requireRecord(
    await requestFakeStore(event, "/auth/login", {
      method: "POST",
      body: { username, password },
      unauthorizedMessage: "Invalid credentials",
    }),
  );

  return requireText(response.token, 4_096);
}

/**
 * The token is read only from a successful HTTPS response of Fake Store's
 * login endpoint. It must never be accepted from a browser cookie or request.
 */
export async function getPublicUserAfterUpstreamLogin(
  event: H3Event,
  token: string,
): Promise<PublicUser> {
  const userId = getUserIdFromLoginToken(token);
  if (!userId) throw upstreamResponseError();
  return normalizePublicUser(await requestFakeStore(event, `/users/${userId}`));
}
