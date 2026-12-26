/// <reference types="node" />

import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative } from "path";

import { authHeaders, isSession } from "../api/accounts";
import { PHOTON_URL } from "../places/photon";
import { API_PAUSE_MS } from "../places/placeFinder";

import { ASKING_PHOTON } from "./cityFallback";
import type { Kept } from "./keptSecrets";
import {
  type Clock,
  OTHERS_TRY_MS,
  OWED_KEY,
  owedSignOut,
  RETRY_AFTER_MS,
  TRY_LIMIT_MS,
} from "./owedSignOut";
import { apiRequest, CITY_OFF_PAUSE_MS, WEB_TOKEN, webFetch } from "./webFetch";

const API = "https://api.example.test";
const KEY = { "X-API-Key": "the-web-key" };
const USER = {
  id: 7,
  email: "ada@example.test",
  username: "ada",
  role: "user",
  created_at: "2026-12-01T10:00:00Z",
};

type Call = { url: string; init: RequestInit | undefined };

function memory(): Kept & { all: Map<string, string> } {
  const all = new Map<string, string>();
  return {
    all,
    getItem: (key) => all.get(key) ?? null,
    setItem: (key, value) => void all.set(key, value),
    removeItem: (key) => void all.delete(key),
  };
}

/**
 * The browser's fetch, played: `answer` says what each request gets (a
 * Response, or an Error for a network that fails). No request leaves.
 */
function browser(
  answer: (url: string, init: RequestInit | undefined) => Response | Error = () =>
    Response.json({}),
): { fetchFn: typeof fetch; calls: Call[] } {
  const calls: Call[] = [];
  const fetchFn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url =
      typeof input === "string" ? input : "href" in input ? input.href : input.url;
    calls.push({ url, init });
    const got = answer(url, init);
    if (got instanceof Error) {
      throw got;
    }
    return got;
  }) as typeof fetch;
  return { fetchFn, calls };
}

/** A clock the test moves: what was to run later runs when its time comes. */
function clock(): Clock & { pass(ms: number): void; waiting(): number } {
  let at = 1_000_000;
  let timers: { due: number; run: () => void }[] = [];
  return {
    now: () => at,
    later(ms, run) {
      const timer = { due: at + ms, run };
      timers.push(timer);
      return () => void (timers = timers.filter((one) => one !== timer));
    },
    pass(ms) {
      at += ms;
      const due = timers.filter((timer) => timer.due <= at);
      timers = timers.filter((timer) => timer.due > at);
      due.forEach((timer) => timer.run());
    },
    waiting: () => timers.length,
  };
}

function web(
  answer?: (url: string, init: RequestInit | undefined) => Response | Error,
  kept: Kept | null = memory(),
) {
  const time = clock();
  const played = browser(answer);
  const signOut = owedSignOut(kept, time);
  const made = webFetch({
    apiUrl: API,
    fetchFn: played.fetchFn,
    headers: KEY,
    signOut,
    now: time.now,
  });
  return { ...made, ...played, signOut, kept, pass: time.pass };
}

/** The API's refusals, as errors.py writes them. */
const refused = (status: number, code: string): Response =>
  Response.json({ error: { code, message: "…" } }, { status });

const DOWN = new TypeError("Network request failed");

/** Every header of a call, names in lower case. */
function sent(call: Call | undefined): Record<string, string> {
  const headers: Record<string, string> = {};
  new Headers(call?.init?.headers).forEach((value, name) => {
    headers[name.toLowerCase()] = value;
  });
  return headers;
}

describe("which requests are the API's", () => {
  it("is the API's address and a path, as the app spells it", () => {
    expect(apiRequest(API, `${API}/me`)).toEqual({ path: "/me", search: "" });
    expect(apiRequest(API, `${API}/cities?q=Par&x=1#top`)).toEqual({
      path: "/cities",
      search: "q=Par&x=1",
    });
    expect(apiRequest(API, API)).toEqual({ path: "/", search: "" });
    expect(apiRequest(API, `${API}?a=1`)).toEqual({ path: "/", search: "a=1" });
  });

  it("is nobody else's, however alike the address looks", () => {
    for (const url of [
      `${API}.evil.test/me`,
      `${API}@evil.test/me`,
      `${API}:8443/me`,
      `${API}\\@evil.test/me`,
      "https://evil.test/?" + API + "/me",
      "http://api.example.test/me",
      "HTTPS://API.EXAMPLE.TEST/me",
      ` ${API}/me`,
      "/me",
      "",
      `${PHOTON_URL}?q=Par`,
    ]) {
      expect(apiRequest(API, url)).toBeNull();
    }
  });

  it("is nothing at all without an API", () => {
    expect(apiRequest("", "/me")).toBeNull();
    expect(apiRequest("", "")).toBeNull();
  });
});

describe("a request to the API", () => {
  it("leaves with the cookie, and never with an Authorization", async () => {
    const { fetch, calls } = web();
    await fetch(`${API}/me`, {
      method: "GET",
      headers: { ...KEY, ...authHeaders(WEB_TOKEN), "X-MuW-Reads": "3" },
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.init?.credentials).toBe("include");
    expect(sent(calls[0])).toEqual({ "x-api-key": "the-web-key", "x-muw-reads": "3" });
  });

  it("drops the Authorization however it is spelled or carried", async () => {
    const { fetch, calls } = web();
    await fetch(`${API}/me`, { headers: { AUTHORIZATION: "Bearer a-real-token" } });
    await fetch(`${API}/me`, { headers: [["authorization", "Bearer a-real-token"]] });
    await fetch(`${API}/me`, {
      headers: new Headers({ Authorization: "Bearer a-real-token", ...KEY }),
    });
    await fetch(new URL(`${API}/me`), { headers: authHeaders("a-real-token") });
    await fetch(
      new Request(`${API}/me`, { headers: { ...KEY, ...authHeaders("a-real-token") } }),
    );
    expect(calls).toHaveLength(5);
    for (const call of calls) {
      expect(sent(call).authorization).toBeUndefined();
      expect(call.init?.credentials).toBe("include");
    }
    expect(sent(calls[2])["x-api-key"]).toBe("the-web-key");
    expect(sent(calls[4])["x-api-key"]).toBe("the-web-key");
  });

  it("keeps the rest of the request as the app made it", async () => {
    const { fetch, calls } = web();
    const { signal } = new AbortController();
    await fetch(`${API}/favorites`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...authHeaders(WEB_TOKEN) },
      body: '{"a":1}',
      signal,
    });
    expect(calls[0]?.url).toBe(`${API}/favorites`);
    expect(calls[0]?.init).toEqual({
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: '{"a":1}',
      signal,
      credentials: "include",
    });
  });

  it("gives the app the API's answer itself", async () => {
    const answer = Response.json({ error: { code: "not_found" } }, { status: 404 });
    const { fetch } = web(() => answer);
    await expect(fetch(`${API}/drawings/1`)).resolves.toBe(answer);
  });

  it("fails as the browser's fetch fails", async () => {
    const { fetch } = web(() => DOWN);
    await expect(fetch(`${API}/me`)).rejects.toBe(DOWN);
  });
});

describe("a request to anybody else", () => {
  it("is passed on as it came: no cookie, nothing touched", async () => {
    const { fetch, calls } = web();
    const init = { headers: { Authorization: "Bearer theirs", Accept: "image/png" } };
    await fetch(`${PHOTON_URL}?q=Par&limit=5`);
    await fetch("https://tiles.example.test/14/8712/5800.png", init);
    await fetch("/assets/logo.png");
    expect(calls).toEqual([
      { url: `${PHOTON_URL}?q=Par&limit=5`, init: undefined },
      { url: "https://tiles.example.test/14/8712/5800.png", init },
      { url: "/assets/logo.png", init: undefined },
    ]);
    // The very object the caller gave, not a copy with something added.
    expect(calls[1]?.init).toBe(init);
    expect(calls.some((call) => call.init?.credentials !== undefined)).toBe(false);
  });

  it("gets no cookie while a sign-out is owed either, and does not wait for it", async () => {
    const { fetch, calls, signOut } = web(() => DOWN);
    signOut.owe();
    await expect(fetch(`${PHOTON_URL}?q=Par`)).rejects.toBe(DOWN);
    expect(calls).toEqual([{ url: `${PHOTON_URL}?q=Par`, init: undefined }]);
  });

  it("never receives the app's placeholder, should a call carry it there", async () => {
    const { fetch, calls } = web();
    await fetch("https://photos.example.test/1.jpg", {
      headers: { ...authHeaders(WEB_TOKEN), Accept: "image/jpeg" },
    });
    expect(sent(calls[0])).toEqual({ accept: "image/jpeg" });
    expect(calls[0]?.init?.credentials).toBeUndefined();
  });
});

describe("signing in from the browser", () => {
  const signedIn = (status: number) => () => Response.json({ user: USER }, { status });

  it("gives the app the session it expects: the user, and the placeholder", async () => {
    for (const [path, status] of [
      ["/session", 200],
      ["/accounts", 201],
    ] as const) {
      const { fetch, calls } = web(signedIn(status));
      const response = await fetch(`${API}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...KEY },
        body: JSON.stringify({ email: USER.email, password: "pw" }),
      });
      expect(response.status).toBe(status);
      const body: unknown = await response.json();
      expect(isSession(body)).toBe(true);
      expect(body).toEqual({ user: USER, token: WEB_TOKEN });
      // With the cookie: the browser must take the one the answer sets.
      expect(calls[0]?.init?.credentials).toBe("include");
    }
  });

  it("hands the page no token of the API, should an answer carry one", async () => {
    const { fetch } = web(() => Response.json({ token: "a-real-token", user: USER }));
    const response = await fetch(`${API}/session`, { method: "POST", body: "{}" });
    const text = await response.text();
    expect(text).not.toContain("a-real-token");
    expect(JSON.parse(text)).toEqual({ user: USER, token: WEB_TOKEN });
  });

  it("leaves a refusal as the API gave it", async () => {
    const refusal = Response.json(
      { error: { code: "wrong_credentials" } },
      { status: 401 },
    );
    const { fetch } = web(() => refusal);
    await expect(fetch(`${API}/session`, { method: "POST", body: "{}" })).resolves.toBe(
      refusal,
    );
  });

  it("leaves an answer that is no session as it came", async () => {
    for (const answer of [
      new Response("<html>", { status: 200 }),
      Response.json([1, 2]),
      Response.json({ ok: true }),
    ]) {
      const { fetch } = web(() => answer);
      await expect(
        fetch(`${API}/session`, { method: "POST", body: "{}" }),
      ).resolves.toBe(answer);
    }
  });

  it("does the same for a way in through a provider, should the API open one", async () => {
    const { fetch } = web(() => Response.json({ token: "a-real-token", user: USER }));
    const response = await fetch(`${API}/session/apple`, {
      method: "POST",
      body: "{}",
    });
    await expect(response.json()).resolves.toEqual({ user: USER, token: WEB_TOKEN });
  });

  it("adds the placeholder to nothing else: GET /me is the user alone", async () => {
    const me = Response.json(USER);
    const { fetch } = web(() => me);
    await expect(fetch(`${API}/me`)).resolves.toBe(me);
    const other = Response.json({ user: USER });
    const posted = web(() => other);
    await expect(
      posted.fetch(`${API}/sessions`, { method: "POST", body: "{}" }),
    ).resolves.toBe(other);
    const read = web(() => other);
    await expect(read.fetch(`${API}/session/apple`)).resolves.toBe(other);
  });
});

describe("the placeholder", () => {
  it("goes in no header of any request, whatever the app does with its token", async () => {
    const { fetch, calls, signOut } = web();
    const asTheApp = { headers: { ...KEY, ...authHeaders(WEB_TOKEN) } };
    await fetch(`${API}/me`, asTheApp);
    await fetch(`${API}/feed?page=2`, asTheApp);
    await fetch(`${API}/favorites`, { method: "PUT", body: "{}", ...asTheApp });
    await fetch(`${API}/me`, { method: "DELETE", ...asTheApp });
    await fetch(`${API}/session`, { method: "DELETE", ...asTheApp });
    await fetch("https://elsewhere.example.test/x", asTheApp);
    signOut.owe();
    await fetch(`${API}/feed`, asTheApp);
    expect(calls.length).toBeGreaterThanOrEqual(7);
    for (const call of calls) {
      expect(JSON.stringify(sent(call))).not.toContain(WEB_TOKEN);
      expect(call.url).not.toContain(WEB_TOKEN);
      expect(String(call.init?.body ?? "")).not.toContain(WEB_TOKEN);
    }
  });

  it("is written nowhere by this file but in the sign-in's answer", () => {
    const source = readFileSync(join(__dirname, "webFetch.ts"), "utf8");
    expect(source).not.toMatch(/console\.|localStorage|document\.cookie/);
    expect(source.match(/token: WEB_TOKEN/g)).toHaveLength(1);
  });
});

describe("signing out from the browser", () => {
  const signOutCall = {
    method: "DELETE",
    headers: { ...KEY, ...authHeaders(WEB_TOKEN) },
  };

  it("is owed before it leaves, and owed no more once the API answers", async () => {
    let owedWhenSent: boolean | null = null;
    const made = web(() => {
      owedWhenSent = made.signOut.owed();
      return new Response(null, { status: 204 });
    });
    const response = await made.fetch(`${API}/session`, signOutCall);
    expect(response.status).toBe(204);
    expect(owedWhenSent).toBe(true);
    expect(made.calls[0]?.init?.credentials).toBe("include");
    await made.settle();
    expect(made.signOut.owed()).toBe(false);
    expect(made.calls).toHaveLength(1);
  });

  it("is paid by any answer of the API: it takes the cookie away with it", async () => {
    for (const answer of [
      () => new Response(null, { status: 204 }),
      () => refused(401, "not_signed_in"),
      () => refused(401, "session_expired"),
      () => refused(429, "too_many_requests"),
      () => refused(404, "http_error"),
    ]) {
      const made = web(answer);
      await made.fetch(`${API}/session`, signOutCall);
      await made.settle();
      expect(made.signOut.owed()).toBe(false);
    }
  });

  it("is not paid by the refusal of a key the API does not know: the cookie stays", async () => {
    // B1: a page still open after the web's key was changed on the server.
    const made = web(() => refused(401, "unauthorized"));
    const response = await made.fetch(`${API}/session`, signOutCall);
    // The app reads the API's answer itself, whole.
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "unauthorized" },
    });
    await made.settle();
    expect(made.signOut.owed()).toBe(true);
    expect(made.kept?.getItem(OWED_KEY)).not.toBeNull();

    // Sent again from here, it is refused the same way: still owed, and
    // nothing else leaves with the cookie.
    made.pass(RETRY_AFTER_MS);
    await made.fetch(`${API}/feed`, { headers: KEY });
    expect(made.signOut.owed()).toBe(true);
    expect(made.calls.at(-1)?.init?.credentials).toBe("omit");
  });

  it("is not paid by a 401 that does not read", async () => {
    for (const answer of [
      () => new Response("<html>", { status: 401 }),
      () => new Response(null, { status: 401 }),
    ]) {
      const made = web(answer);
      await made.fetch(`${API}/session`, signOutCall);
      await made.settle();
      expect(made.signOut.owed()).toBe(true);
    }
  });

  it("stays owed when it fails, or a proxy answers in the API's place", async () => {
    for (const answer of [DOWN, new Response(null, { status: 502 })]) {
      const made = web(() => answer);
      // The app is told as on the phone: it is out at once either way.
      await made.fetch(`${API}/session`, signOutCall).catch(() => null);
      await made.settle();
      expect(made.signOut.owed()).toBe(true);
      expect(made.kept?.getItem(OWED_KEY)).not.toBeNull();
    }
  });
});

describe("while a sign-out is owed", () => {
  /** A browser whose sign-out failed: the API is down for `/session`. */
  function owing(up: { value: boolean } = { value: false }) {
    const made = web((url, init) => {
      if (url === `${API}/session` && init?.method === "DELETE") {
        return up.value ? new Response(null, { status: 204 }) : DOWN;
      }
      if (url === `${API}/session`) {
        return Response.json({ user: USER });
      }
      return Response.json({ posts: [] });
    });
    made.signOut.owe();
    return { ...made, up };
  }

  const withCookie = (calls: Call[]): Call[] =>
    calls.filter((call) => call.init?.credentials === "include");

  it("no request leaves with the cookie but the sign-out itself", async () => {
    const made = owing();
    await made.fetch(`${API}/feed`, { headers: KEY });
    await made.fetch(`${API}/me`, { headers: { ...KEY, ...authHeaders(WEB_TOKEN) } });
    await made.fetch(`${API}/route-jobs`, { method: "POST", headers: KEY, body: "{}" });
    made.pass(RETRY_AFTER_MS);
    await made.fetch(`${API}/places?q=Par`, { headers: KEY });

    const others = made.calls.filter(
      (call) => !(call.url === `${API}/session` && call.init?.method === "DELETE"),
    );
    expect(others.map((call) => call.url)).toEqual([
      `${API}/feed`,
      `${API}/me`,
      `${API}/route-jobs`,
      `${API}/places?q=Par`,
    ]);
    for (const call of others) {
      expect(call.init?.credentials).toBe("omit");
      expect(sent(call).authorization).toBeUndefined();
    }
    for (const call of withCookie(made.calls)) {
      expect([call.url, call.init?.method]).toEqual([`${API}/session`, "DELETE"]);
    }
    expect(made.signOut.owed()).toBe(true);
  });

  it("the sign-out is sent again first, with the app's key and nothing of the account", async () => {
    const made = owing();
    await made.fetch(`${API}/feed`, { headers: KEY });
    expect(made.calls.map((call) => [call.init?.method ?? "GET", call.url])).toEqual([
      ["DELETE", `${API}/session`],
      ["GET", `${API}/feed`],
    ]);
    expect(made.calls[0]?.init).toEqual({
      method: "DELETE",
      headers: KEY,
      credentials: "include",
      signal: expect.any(AbortSignal),
    });
  });

  it("is not sent again at every request: once every RETRY_AFTER_MS", async () => {
    const made = owing();
    await Promise.all(
      [1, 2, 3, 4, 5].map((page) =>
        made.fetch(`${API}/feed?page=${page}`, { headers: KEY }),
      ),
    );
    await made.fetch(`${API}/feed?page=6`, { headers: KEY });
    expect(withCookie(made.calls)).toHaveLength(1);
    made.pass(RETRY_AFTER_MS);
    await made.fetch(`${API}/feed?page=7`, { headers: KEY });
    expect(withCookie(made.calls)).toHaveLength(2);
  });

  it("signing in is refused here, as a network that fails, and never sent", async () => {
    const made = owing();
    for (const path of ["/session", "/accounts", "/session/apple"]) {
      await expect(
        made.fetch(`${API}${path}`, { method: "POST", headers: KEY, body: "{}" }),
      ).rejects.toBeInstanceOf(TypeError);
    }
    expect(made.calls.filter((call) => call.init?.method === "POST")).toEqual([]);
  });

  it("once the API hears it, requests leave with the cookie again", async () => {
    const made = owing();
    await made.fetch(`${API}/feed`, { headers: KEY });
    made.up.value = true;
    made.pass(RETRY_AFTER_MS);

    const response = await made.fetch(`${API}/session`, {
      method: "POST",
      headers: KEY,
      body: "{}",
    });
    await expect(response.json()).resolves.toEqual({ user: USER, token: WEB_TOKEN });
    expect(made.signOut.owed()).toBe(false);
    expect(made.kept?.getItem(OWED_KEY)).toBeNull();
    // The sign-out, then the sign-in: never the other way round.
    expect(made.calls.slice(-2).map((call) => call.init?.method)).toEqual([
      "DELETE",
      "POST",
    ]);
    expect(made.calls.at(-1)?.init?.credentials).toBe("include");

    await made.fetch(`${API}/feed`, { headers: KEY });
    expect(made.calls.at(-1)?.init?.credentials).toBe("include");
  });

  it("requests wait for a sign-out on its way, and follow it", async () => {
    let answerSignOut: (response: Response) => void = () => {};
    const calls: Call[] = [];
    const fetchFn = ((input: string, init?: RequestInit) => {
      calls.push({ url: input, init });
      return init?.method === "DELETE"
        ? new Promise<Response>((resolve) => (answerSignOut = resolve))
        : Promise.resolve(Response.json({}));
    }) as typeof fetch;
    const signOut = owedSignOut(memory(), clock());
    const made = webFetch({ apiUrl: API, fetchFn, headers: KEY, signOut });

    const out = made.fetch(`${API}/session`, { method: "DELETE", headers: KEY });
    const feed = made.fetch(`${API}/feed`, { headers: KEY });
    await Promise.resolve();
    expect(calls.map((call) => call.url)).toEqual([`${API}/session`]);

    answerSignOut(new Response(null, { status: 204 }));
    await out;
    await feed;
    expect(calls.map((call) => [call.url, call.init?.credentials])).toEqual([
      [`${API}/session`, "include"],
      [`${API}/feed`, "include"],
    ]);
  });

  it("a sign-out that neither answers nor fails holds the page TRY_LIMIT_MS, no more", async () => {
    // B2: a network that swallows the request.
    const calls: Call[] = [];
    const fetchFn = ((input: string, init?: RequestInit) => {
      calls.push({ url: input, init });
      return init?.method === "DELETE"
        ? new Promise<Response>(() => {})
        : Promise.resolve(Response.json({}));
    }) as typeof fetch;
    const time = clock();
    const signOut = owedSignOut(memory(), time);
    const made = webFetch({ apiUrl: API, fetchFn, headers: KEY, signOut });
    signOut.owe();

    const feed = made.fetch(`${API}/feed`, { headers: KEY });
    let answered = false;
    void feed.then(() => (answered = true));
    time.pass(TRY_LIMIT_MS - 1);
    await Promise.resolve();
    expect(answered).toBe(false);
    expect(calls.map((call) => call.init?.method)).toEqual(["DELETE"]);

    time.pass(1);
    await feed;
    expect(calls.map((call) => [call.url, call.init?.credentials])).toEqual([
      [`${API}/session`, "include"],
      [`${API}/feed`, "omit"],
    ]);
    // The try is called off, and the sign-out is still owed.
    expect(calls[0]?.init?.signal?.aborted).toBe(true);
    expect(signOut.owed()).toBe(true);
  });

  it("settle sends it at opening, and says when nothing is owed", async () => {
    const made = owing();
    await expect(made.settle()).resolves.toBe(false);
    made.up.value = true;
    made.pass(RETRY_AFTER_MS);
    await expect(made.settle()).resolves.toBe(true);
    await expect(made.settle()).resolves.toBe(true);
    expect(made.calls).toHaveLength(2);
  });

  it("a browser opened again still owes it: the mark is the browser's", async () => {
    const kept = memory();
    const before = web(() => DOWN, kept);
    await before
      .fetch(`${API}/session`, { method: "DELETE", headers: KEY })
      .catch(() => null);
    await before.settle();

    const after = web(() => new Response(null, { status: 204 }), kept);
    expect(after.signOut.owed()).toBe(true);
    // The mark may be another tab's sign-out, still on its way: it is left
    // a moment (C3), and meanwhile nothing of this page goes to the API.
    const feed = after.fetch(`${API}/feed`, { headers: KEY });
    await Promise.resolve();
    expect(after.calls).toHaveLength(0);
    after.pass(OTHERS_TRY_MS);
    await feed;
    expect(after.calls.map((call) => [call.init?.method ?? "GET", call.url])).toEqual([
      ["DELETE", `${API}/session`],
      ["GET", `${API}/feed`],
    ]);
    expect(kept.all.size).toBe(0);
  });
});

describe("a city search the API answers «off»", () => {
  const OFF = () =>
    Response.json(
      { error: { code: "http_error", message: "City search is off on this API." } },
      { status: 503 },
    );
  const PARMA = {
    type: "Feature",
    geometry: { type: "Point", coordinates: [10.33, 44.8] },
    properties: { name: "Parma", country: "Italy", type: "city" },
  };

  function searching(photon: Response | Error = Response.json({ features: [PARMA] })) {
    // A Response is read once: each question gets its own copy.
    return web((url) => {
      if (url.startsWith(API)) {
        return OFF();
      }
      return photon instanceof Error ? photon : photon.clone();
    });
  }

  it("is asked to Photon, and answered in the API's shape", async () => {
    const { fetch, calls } = searching();
    const response = await fetch(`${API}/cities?q=Par`, { headers: KEY });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      places: [{ label: "Parma, Italy", point: [44.8, 10.33] }],
    });
    // Photon hears the question and nothing else: no key, no cookie.
    expect(calls[1]).toEqual({
      url: `${PHOTON_URL}?q=Par&limit=5&layer=city`,
      init: ASKING_PHOTON,
    });
  });

  it("covers the suggestions and «near me» too", async () => {
    const { fetch, calls } = searching();
    const suggested = await fetch(`${API}/city-suggestions?q=Par`, { headers: KEY });
    await expect(suggested.json()).resolves.toEqual({
      places: [{ label: "Parma, Italy", point: [44.8, 10.33], kind: "city" }],
    });
    const near = await fetch(`${API}/nearby-cities?lat=44.80&lon=10.33`, {
      headers: KEY,
    });
    expect(near.status).toBe(200);
    // The API said «off» once: the next search goes straight to Photon.
    expect(calls.map((call) => call.url)).toEqual([
      `${API}/city-suggestions?q=Par`,
      `${PHOTON_URL}?q=Par&limit=5`,
      "https://photon.komoot.io/reverse?lat=44.80&lon=10.33&radius=20&layer=city&limit=6",
    ]);
  });

  it("is not asked to the API again for CITY_OFF_PAUSE_MS: straight to Photon", async () => {
    // B7: each letter typed would be one more request refused, and counted.
    const { fetch, calls, pass } = searching();
    await fetch(`${API}/cities?q=P`, { headers: KEY });
    await fetch(`${API}/cities?q=Pa`, { headers: KEY });
    const near = await fetch(`${API}/nearby-cities?lat=44.80&lon=10.33`, {
      headers: KEY,
    });
    expect(near.status).toBe(200);
    expect(calls.map((call) => call.url.startsWith(API))).toEqual([
      true,
      false,
      false,
      false,
    ]);

    pass(CITY_OFF_PAUSE_MS - 1);
    await fetch(`${API}/city-suggestions?q=Par`, { headers: KEY });
    expect(calls).toHaveLength(5);
    expect(calls.at(-1)?.url).toBe(`${PHOTON_URL}?q=Par&limit=5`);

    // Then the API is asked once more, and says «off» again.
    pass(1);
    await fetch(`${API}/cities?q=Parm`, { headers: KEY });
    expect(calls.slice(5).map((call) => call.url.startsWith(API))).toEqual([
      true,
      false,
    ]);
    await fetch(`${API}/cities?q=Parma`, { headers: KEY });
    expect(calls).toHaveLength(8);
    expect(calls.at(-1)?.url.startsWith(API)).toBe(false);
  });

  it("pauses as the place search does", () => {
    expect(CITY_OFF_PAUSE_MS).toBe(API_PAUSE_MS);
  });

  it("goes back to the API as soon as it answers a search itself", async () => {
    let off = true;
    const { fetch, calls, pass } = web((url) => {
      if (!url.startsWith(API)) {
        return Response.json({ features: [PARMA] });
      }
      return off ? OFF() : Response.json({ places: [] });
    });
    await fetch(`${API}/cities?q=Par`, { headers: KEY });
    off = false;
    pass(CITY_OFF_PAUSE_MS);
    await fetch(`${API}/cities?q=Par`, { headers: KEY });
    await fetch(`${API}/cities?q=Par`, { headers: KEY });
    expect(calls.map((call) => call.url.startsWith(API))).toEqual([
      true,
      false,
      true,
      true,
    ]);
  });

  it("while it waits, asks the API after all if Photon does not answer, and Photon once", async () => {
    let photonUp = true;
    const { fetch, calls } = web((url) => {
      if (url.startsWith(API)) {
        return OFF();
      }
      return photonUp ? Response.json({ features: [PARMA] }) : DOWN;
    });
    await fetch(`${API}/cities?q=Par`, { headers: KEY });
    photonUp = false;
    const response = await fetch(`${API}/cities?q=Parm`, { headers: KEY });
    expect(response.status).toBe(503);
    expect(calls.slice(2).map((call) => call.url.startsWith(API))).toEqual([
      false,
      true,
    ]);
  });

  it("with Photon silent too, each search is one request, to the API: no storm", async () => {
    let photonUp = false;
    const { fetch, calls, pass } = web((url) => {
      if (url.startsWith(API)) {
        return OFF();
      }
      return photonUp ? Response.json({ features: [PARMA] }) : DOWN;
    });
    // The first one finds both off: the API, then Photon, once each.
    const first = await fetch(`${API}/cities?q=P`, { headers: KEY });
    expect(first.status).toBe(503);
    expect(calls.map((call) => call.url.startsWith(API))).toEqual([true, false]);

    // Every letter after it: the API alone, Photon left in peace.
    for (const text of ["Pa", "Par", "Parm", "Parma"]) {
      const response = await fetch(`${API}/cities?q=${text}`, { headers: KEY });
      expect(response.status).toBe(503);
    }
    await fetch(`${API}/city-suggestions?q=Parma`, { headers: KEY });
    expect(calls.slice(2).map((call) => call.url.startsWith(API))).toEqual([
      true,
      true,
      true,
      true,
      true,
    ]);

    // After the pause Photon is tried again, once, and answers.
    photonUp = true;
    pass(CITY_OFF_PAUSE_MS);
    const later = await fetch(`${API}/cities?q=Parma`, { headers: KEY });
    expect(later.status).toBe(200);
    expect(calls.slice(7).map((call) => call.url.startsWith(API))).toEqual([
      true,
      false,
    ]);
  });

  it("Photon silent around a point is still asked for a text, and the other way", async () => {
    // C2: its «around this point» was never tried live. Should it refuse,
    // opening «Explore» must not leave the typed searches without cities.
    const refusingReverse = web((url) => {
      if (url.startsWith(API)) {
        return OFF();
      }
      return url.includes("/reverse")
        ? new Response(null, { status: 400 })
        : Response.json({ features: [PARMA] });
    });
    const near = `${API}/nearby-cities?lat=44.80&lon=10.33`;
    expect((await refusingReverse.fetch(near, { headers: KEY })).status).toBe(503);
    const typed = await refusingReverse.fetch(`${API}/cities?q=Par`, { headers: KEY });
    expect(typed.status).toBe(200);
    const suggested = await refusingReverse.fetch(`${API}/city-suggestions?q=Par`, {
      headers: KEY,
    });
    expect(suggested.status).toBe(200);
    // «Near me» itself leaves its own door alone: the API only.
    const before = refusingReverse.calls.length;
    await refusingReverse.fetch(near, { headers: KEY });
    expect(refusingReverse.calls.slice(before).map((call) => call.url)).toEqual([near]);

    const refusingSearch = web((url) => {
      if (url.startsWith(API)) {
        return OFF();
      }
      return url.includes("/reverse")
        ? Response.json({ features: [PARMA] })
        : new Response(null, { status: 400 });
    });
    const text = await refusingSearch.fetch(`${API}/cities?q=Par`, { headers: KEY });
    expect(text.status).toBe(503);
    expect((await refusingSearch.fetch(near, { headers: KEY })).status).toBe(200);
  });

  it("a search typed over is not Photon being silent", async () => {
    // Each letter calls off the search before it: Photon said nothing
    // because nobody waited, and the next letter still asks it.
    const typing = new AbortController();
    const { fetch, calls } = web((url, init) => {
      if (url.startsWith(API)) {
        return OFF();
      }
      return init?.signal?.aborted ? DOWN : Response.json({ features: [PARMA] });
    });
    await fetch(`${API}/cities?q=P`, { headers: KEY });
    typing.abort();
    await fetch(`${API}/cities?q=Pa`, { headers: KEY, signal: typing.signal });
    const next = await fetch(`${API}/cities?q=Par`, { headers: KEY });
    expect(next.status).toBe(200);
    expect(calls.at(-1)?.url).toBe(`${PHOTON_URL}?q=Par&limit=5&layer=city`);
  });

  it("asks Photon as always while it waits: no referrer, no cookie, the text cut", async () => {
    const { fetch, calls } = searching();
    await fetch(`${API}/cities?q=Par`, { headers: KEY });
    await fetch(`${API}/cities?q=${"a".repeat(260)}`, { headers: KEY });
    expect(calls.at(-1)).toEqual({
      url: `${PHOTON_URL}?q=${"a".repeat(200)}&limit=5&layer=city`,
      init: ASKING_PHOTON,
    });
  });

  it("the place search and the rest are never held back by it", async () => {
    const { fetch, calls } = searching();
    await fetch(`${API}/cities?q=Par`, { headers: KEY });
    await fetch(`${API}/places?q=Par`, { headers: KEY });
    await fetch(`${API}/feed`, { headers: KEY });
    await fetch(`${API}/cities?q=Par`, { method: "POST", headers: KEY });
    expect(calls.slice(2).every((call) => call.url.startsWith(API))).toBe(true);
    expect(calls).toHaveLength(5);
  });

  it("keeps the API's own answer when Photon does not answer either", async () => {
    for (const photon of [DOWN, new Response(null, { status: 429 })]) {
      const { fetch } = searching(photon);
      const response = await fetch(`${API}/cities?q=Par`, { headers: KEY });
      expect(response.status).toBe(503);
      await expect(response.json()).resolves.toMatchObject({
        error: { code: "http_error" },
      });
    }
  });

  it("asks Photon for nothing else the API refuses", async () => {
    const { fetch, calls } = searching();
    await fetch(`${API}/places?q=Par`, { headers: KEY });
    await fetch(`${API}/themed-route-jobs`, {
      method: "POST",
      headers: KEY,
      body: "{}",
    });
    await fetch(`${API}/cities?q=Par`, { method: "POST", headers: KEY });
    await fetch(`${API}/cities/7`, { headers: KEY });
    expect(calls.every((call) => call.url.startsWith(API))).toBe(true);
  });

  it("asks nobody when the API answers the search itself", async () => {
    const { fetch, calls } = web(() => Response.json({ places: [] }));
    await fetch(`${API}/cities?q=Par`, { headers: KEY });
    expect(calls).toHaveLength(1);
  });
});

describe("without an API to talk to", () => {
  it("every request is somebody else's", async () => {
    const played = browser();
    const made = webFetch({
      apiUrl: null,
      fetchFn: played.fetchFn,
      headers: {},
      signOut: owedSignOut(memory(), clock()),
    });
    await made.fetch("/session", { method: "DELETE" });
    expect(played.calls).toEqual([{ url: "/session", init: { method: "DELETE" } }]);
  });
});

/**
 * A phone must never run the browser's session: no file of the app
 * imports these modules, and this test keeps it so. What mounts them is
 * the browser's own entry file (`index.web.ts`, part A2b), which a phone
 * does not load; `standIns.test.ts` keeps that for the whole of `src/web`.
 */
describe("on the phone", () => {
  const APP = join(__dirname, "..", "..");
  const MODULES = [
    "webFetch",
    "owedSignOut",
    "cityFallback",
    "keptSecrets",
    "sessionWatch",
    "webResolver",
  ];
  const WRITTEN_IN_TYPESCRIPT = MODULES.filter((name) => name !== "webResolver");

  function sourceFiles(directory: string): string[] {
    return readdirSync(directory).flatMap((name) => {
      const path = join(directory, name);
      if (statSync(path).isDirectory()) {
        return sourceFiles(path);
      }
      return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
    });
  }

  it("no file of the app loads the browser's session", () => {
    const asks = new RegExp(`["'](?:[^"']*/)?(?:${MODULES.join("|")})["']`);
    const users = [
      join(APP, "App.tsx"),
      join(APP, "index.ts"),
      ...sourceFiles(join(APP, "src")),
    ]
      .map((path) => relative(APP, path))
      .filter((where) => !where.startsWith(join("src", "web")))
      .filter((where) => asks.test(readFileSync(join(APP, where), "utf8")));
    expect(users).toEqual([]);
  });

  it("and the browser's files load each other only, and what is pure of the app", () => {
    const imports = WRITTEN_IN_TYPESCRIPT.flatMap((name) =>
      [
        ...readFileSync(join(__dirname, `${name}.ts`), "utf8").matchAll(
          /from "([^"]+)"/g,
        ),
      ].map((match) => match[1]),
    );
    expect([...new Set(imports)].sort()).toEqual([
      "../api/guards",
      "../places/photon",
      "./cityFallback",
      "./keptSecrets",
      "./owedSignOut",
    ]);
  });
});
