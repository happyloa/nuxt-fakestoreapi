/**
 * Accepts only same-site relative paths for post-login redirects, rejecting
 * protocol-relative URLs, backslashes and control characters (open redirect).
 */
export function safeRedirectPath(value: unknown): string | null {
  // eslint-disable-next-line no-control-regex -- rejecting them is the point
  const unsafe = /[\\\u0000-\u001f\u007f]/;
  return typeof value === "string" &&
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !unsafe.test(value)
    ? value
    : null;
}
