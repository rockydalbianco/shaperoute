/**
 * The browser's `fetch`, as the web app uses it to talk to the API
 * (TASK-594, ADR-0460, «i. La sessione nel browser»).
 *
 * On the phone the session is a token the app holds and sends as
 * `Authorization: Bearer`. In the browser it is an HttpOnly cookie the page
 * cannot read (`services/api`, web_session.py), so three things differ, and
 * they differ here, in one place, instead of in every call of the app:
 *
 * - a request to the API leaves with the cookie (`credentials: "include"`)
 *   and never with an `Authorization`: the API would drop it anyway;
 * - signing in or up answers `{ user }` and sets the cookie; the app,
 *   written for the phone, expects `{ token, user }`. The answer is given
 *   WEB_TOKEN as its token: a fixed word that says «signed in» to the app
 *   and opens nothing. It never leaves the browser, in no header;
 * - «Sign out» is owed until the API has answered it (`owedSignOut.ts`):
 *   while it is, the sign-out is the only request sent with the cookie.
 *
 * A city search the API answers «off» is asked to Photon (`cityFallback.ts`).
 *
 * A request to anybody else (Photon, the map's tiles, a photo's host) is
 * passed on as it came: no cookie, nothing read, nothing changed.
 *
 * Nothing in the app reads this yet: part A2b mounts it in the browser's
 * own entry file. The phone never loads it.
 */

import { isRecord } from "../api/guards";

import { CITY_SEARCHES, cityFallback, photonQuestion } from "./cityFallback";
import type { OwedSignOut } from "./owedSignOut";

/**
 * How long a city search the API answered «off» is asked to Photon without
 * asking the API first: as `API_PAUSE_MS` of `places/placeFinder.ts` for
 * the places (a test keeps the two equal).
 */
export const CITY_OFF_PAUSE_MS = 3 * 60_000;

/**
 * What the app holds as its «token» in the browser. Not a secret and not a
 * session: the API never sees it, and it would open nothing there.
 */
export const WEB_TOKEN = "kept-by-the-browser";

type Input = Parameters<typeof fetch>[0];
type Init = NonNullable<Parameters<typeof fetch>[1]>;

export type WebFetch = {
  /** In the place of the browser's `fetch`. */
  fetch: typeof fetch;
  /** Sends a sign-out still owed: at opening, and when the network is
   * back. True when nothing is owed. */
  settle(): Promise<boolean>;
};

/** A request to the API: its path and what follows the «?». */
export type ApiRequest = { path: string; search: string };

/**
 * `url` as a request to the API at `base`, or null when it goes anywhere
 * else. Only an address spelled as the app spells it, `base` then a path,
 * is the API's: anything else gets no cookie.
 */
export function apiRequest(base: string, url: string): ApiRequest | null {
  if (
    base === "" ||
    (url !== base && !url.startsWith(`${base}/`) && !url.startsWith(`${base}?`))
  ) {
    return null;
  }
  const rest = url.slice(base.length).split("#")[0] ?? "";
  const mark = rest.indexOf("?");
  return {
    path: (mark < 0 ? rest : rest.slice(0, mark)) || "/",
    search: mark < 0 ? "" : rest.slice(mark + 1),
  };
}

function urlOf(input: Input): string {
  if (typeof input === "string") {
    return input;
  }
  // A Request says its address; a URL is written out as one.
  return "url" in input ? input.url : String(input);
}

function headersOf(
  headers: Init["headers"] | null | undefined,
): Record<string, string> {
  const plain: Record<string, string> = {};
  if (headers === null || headers === undefined) {
    return plain;
  }
  if (Array.isArray(headers)) {
    for (const [name, value] of headers) {
      if (name !== undefined && value !== undefined) {
        plain[name] = value;
      }
    }
  } else if (typeof (headers as Headers).forEach === "function") {
    (headers as Headers).forEach((value, name) => {
      plain[name] = value;
    });
  } else {
    Object.assign(plain, headers);
  }
  return plain;
}

/** The headers a request carries, those of a `Request` under its `init`'s. */
function requestHeaders(input: Input, init: Init | undefined): Record<string, string> {
  const own =
    typeof input === "object" && "headers" in input ? headersOf(input.headers) : {};
  return { ...own, ...headersOf(init?.headers) };
}

function isAuthorization(name: string): boolean {
  return name.toLowerCase() === "authorization";
}

function methodOf(input: Input, init: Init | undefined): string {
  const own = typeof input === "object" && "method" in input ? input.method : "GET";
  return (init?.method ?? own).toUpperCase();
}

function json(body: unknown, status: number = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/**
 * The answer of a sign-in or a sign-up as the app expects it. Whatever
 * token an answer carried is replaced too: no token of the API is ever
 * handed to the page.
 */
async function withWebToken(response: Response): Promise<Response> {
  let body: unknown;
  try {
    body = await response.clone().json();
  } catch {
    return response;
  }
  return isRecord(body) && "user" in body
    ? json({ ...body, token: WEB_TOKEN }, response.status)
    : response;
}

/**
 * `fetchFn` is the browser's own `fetch`; `apiUrl` where the API is
 * (`apiUrl()`); `headers` what every request of the app to the API carries
 * (its public key), for the sign-out sent again from here; `signOut` the
 * sign-out owed (`owedSignOut(browserKept())`).
 */
export function webFetch({
  apiUrl,
  fetchFn,
  headers,
  signOut,
  now = Date.now,
}: {
  apiUrl: string | null;
  fetchFn: typeof fetch;
  headers: Record<string, string>;
  signOut: OwedSignOut;
  /** The time in milliseconds; a test passes its own. */
  now?: () => number;
}): WebFetch {
  const base = (apiUrl ?? "").trim().replace(/\/+$/, "");

  // After the API said a city search is off it is not asked again for
  // CITY_OFF_PAUSE_MS: each letter typed would be one more request refused
  // (and counted), for an answer already known.
  let citiesOffUntil = 0;
  // And when Photon did not answer either it is left alone as long: the
  // searches then ask the API alone, one request each, as without Photon.
  // For each of Photon's two doors apart, its search by text and its
  // «around this point»: one that fails says nothing of the other.
  const photonSilentUntil = { search: 0, reverse: 0 };

  /**
   * True when an answer to a sign-out took the cookie away with it. Any
   * answer of the API does (web_session.py), but two: a proxy answering in
   * its place (500 and over), and a 401 `unauthorized`, the answer to a
   * key the API does not know (a page still open after the web's key was
   * changed): the request never got to the session, and the cookie stays.
   * Read from a copy, at once: the app reads the answer itself after.
   */
  function answered(response: Response): Promise<boolean> {
    if (response.status >= 500) {
      return Promise.resolve(false);
    }
    if (response.status !== 401) {
      return Promise.resolve(true);
    }
    let copy: Response;
    try {
      copy = response.clone();
    } catch {
      return Promise.resolve(false);
    }
    return copy.json().then(
      (body: unknown) =>
        !(isRecord(body) && isRecord(body.error) && body.error.code === "unauthorized"),
      // A 401 that does not read is nobody's answer: still owed.
      () => false,
    );
  }

  function sendSignOut(signal: AbortSignal): Promise<boolean> {
    return fetchFn(`${base}/session`, {
      method: "DELETE",
      headers: { ...headers },
      credentials: "include",
      signal,
    }).then(answered);
  }

  function settle(): Promise<boolean> {
    return signOut.settle(sendSignOut);
  }

  /** To anybody else: as it came. Only the app's placeholder, should a
   * call ever carry it there, is taken off: it goes in no header. */
  function outside(input: Input, init: Init | undefined): Promise<Response> {
    const carried = requestHeaders(input, init);
    const names = Object.keys(carried).filter(
      (name) => isAuthorization(name) && carried[name]?.includes(WEB_TOKEN),
    );
    if (names.length === 0) {
      return fetchFn(input, init);
    }
    for (const name of names) {
      delete carried[name];
    }
    return fetchFn(input, { ...init, headers: carried });
  }

  function toApi(
    input: Input,
    init: Init | undefined,
    { path, search }: ApiRequest,
  ): Promise<Response> {
    const method = methodOf(input, init);
    const carried = requestHeaders(input, init);
    for (const name of Object.keys(carried)) {
      if (isAuthorization(name)) {
        delete carried[name];
      }
    }
    const send = (credentials: "include" | "omit"): Promise<Response> =>
      fetchFn(input, { ...init, headers: carried, credentials });

    if (method === "DELETE" && path === "/session") {
      // Marked before it leaves: a page closed half-way still owes it.
      signOut.owe();
      const sent = send("include");
      void signOut.during(sent.then(answered));
      return sent;
    }

    // Every way in: with a password, a new account, and through a
    // provider (/session/apple), which the API refuses to the web today.
    const signingIn =
      method === "POST" &&
      (path === "/session" || path === "/accounts" || path.startsWith("/session/"));

    const citySearch =
      method === "GET" && (CITY_SEARCHES as readonly string[]).includes(path);

    /** Photon's answer to this city search as the API's, or null: not
     * asked while it is left alone, and never twice for one search. */
    let photonAsked = false;
    const door = path === "/nearby-cities" ? "reverse" : "search";
    async function fromPhoton(): Promise<Response | null> {
      if (
        photonAsked ||
        now() < photonSilentUntil[door] ||
        photonQuestion(path, search) === null
      ) {
        return null;
      }
      photonAsked = true;
      const places = await cityFallback(path, search, fetchFn, init?.signal);
      if (places !== null) {
        return json(places);
      }
      // A search the person typed over was called off: Photon said nothing
      // because nobody waited for it, not because it is silent.
      if (init?.signal?.aborted !== true) {
        photonSilentUntil[door] = now() + CITY_OFF_PAUSE_MS;
      }
      return null;
    }

    async function answer(sent: Promise<Response>): Promise<Response> {
      const response = await sent;
      if (signingIn) {
        return response.ok ? withWebToken(response) : response;
      }
      if (citySearch) {
        if (response.status !== 503) {
          citiesOffUntil = 0;
          return response;
        }
        citiesOffUntil = now() + CITY_OFF_PAUSE_MS;
        return (await fromPhoton()) ?? response;
      }
      return response;
    }

    function askApi(): Promise<Response> {
      if (!signOut.owed()) {
        return answer(send("include"));
      }
      return settle().then((nothingOwed) => {
        if (nothingOwed) {
          return answer(send("include"));
        }
        if (signingIn) {
          // Its answer would set a cookie the browser must take: it cannot
          // leave without the cookie, nor with the one still to take away.
          // As a network that fails: the app says the API was not reached.
          throw new TypeError("The sign-out before this is still to be sent.");
        }
        return answer(send("omit"));
      });
    }

    if (citySearch && now() < citiesOffUntil) {
      // Straight to Photon; the API only if Photon does not answer.
      return fromPhoton().then((places) => places ?? askApi());
    }
    return askApi();
  }

  function webFetchFn(input: Input, init?: Init): Promise<Response> {
    const request = apiRequest(base, urlOf(input));
    return request === null ? outside(input, init) : toApi(input, init, request);
  }

  return { fetch: webFetchFn as typeof fetch, settle };
}
