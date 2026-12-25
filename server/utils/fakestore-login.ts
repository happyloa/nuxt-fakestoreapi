// Login against the upstream; its token never leaves the server.
import type { PublicUser } from "#shared/types/storefront";
import type { H3Event } from "h3";
import { parseEntityId } from "#shared/utils/limits";
import { getErrorStatus, requestFakeStore, unauthorizedError } from "./fakestore";
import {
  isRecord,
  normalizePublicUser,
  requireRecord,
  requireText,
  upstreamResponseError,
} from "./fakestore-schema";

function getUserIdFromTrustedLoginToken(token: string): number | null {
  const payloadSegment = token.split(".")[1];
  if (!payloadSegment || payloadSegment.length > 4_096) return null;

  try {
    const normalizedPayload = payloadSegment
      .replace(/-/g, "+")
      .replace(/_/g, "/")
      .padEnd(Math.ceil(payloadSegment.length / 4) * 4, "=");
    const payload: unknown = JSON.parse(atob(normalizedPayload));

    if (!isRecord(payload)) return null;

    if (typeof payload.exp === "number" && payload.exp * 1_000 <= Date.now()) {
      return null;
    }

    return parseEntityId(payload.sub);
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

  const token = requireText(response.token, 4_096);
  if (token.includes(" ")) throw upstreamResponseError();
  return token;
}

/**
 * The token is read only from a successful HTTPS response of Fake Store's
 * login endpoint. It must never be accepted from a browser cookie or request.
 */
export async function getPublicUserAfterUpstreamLogin(
  event: H3Event,
  token: string,
): Promise<PublicUser> {
  const userId = getUserIdFromTrustedLoginToken(token);
  if (!userId) throw unauthorizedError("Your session is invalid or expired");

  try {
    return normalizePublicUser(
      await requestFakeStore(event, `/users/${userId}`, {
        notFoundMessage: "User not found",
        unauthorizedMessage: "Your session is invalid or expired",
      }),
    );
  } catch (error) {
    if (getErrorStatus(error) === 404) {
      throw unauthorizedError("Your session is invalid or expired");
    }
    throw error;
  }
}
