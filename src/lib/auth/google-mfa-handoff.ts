/**
 * Google sign-in for an account with an authenticator does not get a session: the API redirects to
 * `/login?mfa=<preAuthToken>&methods=authenticator,email&redirect=...` and the login form runs its
 * usual MFA step with that token. (v1.4 3c)
 *
 * Read once and removed from the address bar straight away, so the pending token is not left in
 * history or sent onward as a Referer.
 */
export type GoogleMfaHandoff = { preAuthToken: string; methods: Array<"authenticator" | "email"> };

export function takeGoogleMfaHandoff(loc: Pick<Location, "search" | "pathname" | "hash"> = window.location,
  hist: Pick<History, "replaceState" | "state"> = window.history): GoogleMfaHandoff | null {
  const params = new URLSearchParams(loc.search);
  const token = params.get("mfa");
  if (!token) return null;
  const methods = (params.get("methods") ?? "authenticator")
    .split(",")
    .filter((m): m is "authenticator" | "email" => m === "authenticator" || m === "email");
  params.delete("mfa");
  params.delete("methods");
  const rest = params.toString();
  hist.replaceState(hist.state, "", `${loc.pathname}${rest ? `?${rest}` : ""}${loc.hash}`);
  return { preAuthToken: token, methods: methods.length ? methods : ["authenticator"] };
}
