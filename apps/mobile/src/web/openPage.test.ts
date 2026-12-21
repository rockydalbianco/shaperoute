import type { Depot } from "./fileStore";
import { type Kept, KEPT_PREFIX } from "./keptSecrets";
import {
  type Browser,
  type Channel,
  channelPages,
  FILES_CHANNEL,
  openPage,
  whenShownAgain,
} from "./openPage";
import { type Clock, OTHERS_TRY_MS, OWED_KEY } from "./owedSignOut";
import { SESSION_KEY } from "./sessionWatch";
import { isPageOpen, ownChange, pageClosed, pageFiles } from "./thisPage";
import { WEB_TOKEN } from "./webFetch";

const API = "https://api.example";
const KEY = { "X-API-Key": "web-key" };
const KEPT_SESSION = KEPT_PREFIX + SESSION_KEY;
const NOTE = "file:///document/note.json";

const session = (id: number): string =>
  JSON.stringify({ user: { id, username: "ada" }, token: WEB_TOKEN });

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

type Heard = (event: unknown) => void;

function memory(): Kept & { all: Map<string, string> } {
  const all = new Map<string, string>();
  return {
    all,
    getItem: (key) => all.get(key) ?? null,
    setItem: (key, value) => void all.set(key, value),
    removeItem: (key) => void all.delete(key),
  };
}

/** A clock the test moves. */
function clock(): Clock & { pass(ms: number): void } {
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
  };
}

/** A store of files a test can look into, shared by the pages given it. */
function depotOf(kept: Map<string, Uint8Array> = new Map()): Depot {
  return {
    all: async () => [...kept.entries()],
    keys: async () => [...kept.keys()],
    get: async (uri) => kept.get(uri) ?? null,
    put: async (uri, content) => void kept.set(uri, content),
    remove: async (uri) => void kept.delete(uri),
  };
}

function listeners() {
  const all = new Map<string, Set<Heard>>();
  return {
    all,
    addEventListener(type: string, heard: Heard) {
      all.set(type, (all.get(type) ?? new Set()).add(heard));
    },
    removeEventListener(type: string, heard: Heard) {
      all.get(type)?.delete(heard);
    },
    fire(type: string, event: unknown = {}) {
      [...(all.get(type) ?? [])].forEach((heard) => heard(event));
    },
    count: () => [...all.values()].reduce((sum, set) => sum + set.size, 0),
  };
}

/** The channels of one browser: what one page posts the others hear. */
function channels() {
  const open: { name: string; ears: ReturnType<typeof listeners> }[] = [];
  return class implements Channel {
    private readonly me: (typeof open)[number];

    constructor(name: string) {
      this.me = { name, ears: listeners() };
      open.push(this.me);
    }

    postMessage(message: unknown): void {
      open
        .filter((other) => other !== this.me && other.name === this.me.name)
        .forEach((other) => other.ears.fire("message", { data: message }));
    }

    addEventListener(type: string, heard: Heard): void {
      this.me.ears.addEventListener(type, heard);
    }

    removeEventListener(type: string, heard: Heard): void {
      this.me.ears.removeEventListener(type, heard);
    }
  };
}

type Call = { url: string; init: RequestInit | undefined; on: unknown };

/** A window as the opening sees it. */
function browser({
  kept = memory(),
  answer = () => new Response(null, { status: 204 }),
  BroadcastChannel,
}: {
  kept?: Kept | null;
  answer?: (url: string) => Response | Error;
  BroadcastChannel?: Browser["BroadcastChannel"];
} = {}) {
  const win = listeners();
  const doc = listeners();
  const calls: Call[] = [];
  const reload = jest.fn();
  const document = { visibilityState: "visible", ...doc };
  const scope: Browser = {
    addEventListener: win.addEventListener,
    removeEventListener: win.removeEventListener,
    ...(kept === null ? {} : { localStorage: kept }),
    ...(BroadcastChannel === undefined ? {} : { BroadcastChannel }),
    fetch: function (this: unknown, input: unknown, init?: RequestInit) {
      calls.push({ url: String(input), init, on: this });
      const made = answer(String(input));
      return made instanceof Error ? Promise.reject(made) : Promise.resolve(made);
    } as typeof fetch,
    document,
    location: { reload },
  };
  return {
    scope,
    calls,
    reload,
    win,
    doc,
    hide() {
      document.visibilityState = "hidden";
      doc.fire("visibilitychange");
    },
    show() {
      document.visibilityState = "visible";
      doc.fire("visibilitychange");
    },
    listening: () => win.count() + doc.count(),
  };
}

const opened: { close(): void }[] = [];

async function open(
  made: ReturnType<typeof browser>,
  { depot = depotOf(), time = clock() }: { depot?: Depot; time?: Clock } = {},
) {
  const page = await openPage({
    apiUrl: API,
    headers: KEY,
    scope: made.scope,
    depot,
    clock: time,
  });
  opened.push(page);
  return page;
}

/** Lets what was started without being awaited run. */
const settled = async (): Promise<void> => {
  for (let i = 0; i < 20; i += 1) {
    await Promise.resolve();
  }
};

afterEach(() => {
  opened.splice(0).forEach((page) => page.close());
  pageClosed();
});

describe("the page's fetch", () => {
  it("takes the browser's place: to the API with the cookie, never with a token", async () => {
    const made = browser();
    const before = made.scope.fetch;
    await open(made);
    expect(made.scope.fetch).not.toBe(before);

    await made.scope.fetch(`${API}/me`, {
      headers: { ...KEY, Authorization: `Bearer ${WEB_TOKEN}` },
    });
    expect(made.calls).toHaveLength(1);
    const { url, init, on } = made.calls[0] ?? {};
    expect(url).toBe(`${API}/me`);
    expect(init?.credentials).toBe("include");
    expect(Object.keys(init?.headers ?? {}).map((name) => name.toLowerCase())).toEqual([
      "x-api-key",
    ]);
    // The browser's own fetch is called on its window, or it refuses.
    expect(on).toBe(made.scope);
  });

  it("leaves a request to anybody else as it came", async () => {
    const made = browser();
    await open(made);
    await made.scope.fetch("https://tiles.example/1/2/3.png");
    expect(made.calls).toEqual([
      { url: "https://tiles.example/1/2/3.png", init: undefined, on: made.scope },
    ]);
  });

  it("is given back when the page is closed", async () => {
    const made = browser();
    const before = made.scope.fetch;
    const page = await open(made);
    page.close();
    expect(made.scope.fetch).toBe(before);
    expect(made.listening()).toBe(0);
  });
});

describe("a sign-out the API has not heard", () => {
  it("is sent at opening, after the moment left to the tab that may still be sending it", async () => {
    const kept = memory();
    kept.setItem(OWED_KEY, "1");
    const made = browser({ kept });
    const time = clock();
    await open(made, { time });
    await settled();
    expect(made.calls).toHaveLength(0);

    time.pass(OTHERS_TRY_MS);
    await settled();
    expect(made.calls.map((call) => [call.init?.method, call.url])).toEqual([
      ["DELETE", `${API}/session`],
    ]);
    expect(made.calls[0]?.init?.credentials).toBe("include");
    expect(kept.all.has(OWED_KEY)).toBe(false);
  });

  it("is sent again when the network is back", async () => {
    const kept = memory();
    kept.setItem(OWED_KEY, "1");
    let down = true;
    const made = browser({
      kept,
      answer: () =>
        down ? new TypeError("Failed to fetch") : new Response(null, { status: 204 }),
    });
    const time = clock();
    await open(made, { time });
    time.pass(OTHERS_TRY_MS);
    await settled();
    expect(made.calls).toHaveLength(1);
    expect(kept.all.has(OWED_KEY)).toBe(true);

    down = false;
    time.pass(60_000);
    made.win.fire("online");
    await settled();
    expect(made.calls).toHaveLength(2);
    expect(kept.all.has(OWED_KEY)).toBe(false);
  });

  it("sends nothing at opening when nothing is owed", async () => {
    const made = browser();
    await open(made);
    made.win.fire("online");
    await settled();
    expect(made.calls).toHaveLength(0);
  });
});

describe("who the page shows", () => {
  function signedIn(id: number) {
    const kept = memory();
    kept.setItem(KEPT_SESSION, session(id));
    return kept;
  }

  it("starts the page again when another tab signs somebody else in", async () => {
    const kept = signedIn(7);
    const made = browser({ kept });
    await open(made);

    kept.setItem(KEPT_SESSION, session(8));
    made.win.fire("storage", {
      key: KEPT_SESSION,
      oldValue: session(7),
      newValue: session(8),
      storageArea: kept,
    });
    expect(made.reload).toHaveBeenCalledTimes(1);
  });

  it("is not started again by what is not about who is signed in", async () => {
    const kept = signedIn(7);
    const made = browser({ kept });
    await open(made);
    made.win.fire("storage", {
      key: "theme",
      oldValue: "dark",
      newValue: "light",
      storageArea: kept,
    });
    // A frame's own storage emptied: not what the app keeps.
    made.win.fire("storage", {
      key: null,
      oldValue: null,
      newValue: null,
      storageArea: memory(),
    });
    expect(made.reload).not.toHaveBeenCalled();
  });

  it("starts again when the event cannot even be looked at", async () => {
    const made = browser({ kept: signedIn(7) });
    await open(made);
    made.win.fire("storage", {
      get key(): string {
        throw new Error("SecurityError");
      },
    });
    expect(made.reload).toHaveBeenCalledTimes(1);
  });

  it("looks again when its tab is made visible, and when «Back» brings it back", async () => {
    const kept = signedIn(7);
    const made = browser({ kept });
    await open(made);
    made.hide();
    made.show();
    made.win.fire("pageshow", { persisted: false });
    expect(made.reload).not.toHaveBeenCalled();

    // Another tab signed out while this one was set aside.
    kept.removeItem(KEPT_SESSION);
    made.hide();
    expect(made.reload).not.toHaveBeenCalled();
    made.show();
    expect(made.reload).toHaveBeenCalledTimes(1);

    const other = browser({ kept: signedIn(7) });
    await open(other);
    other.scope.localStorage?.setItem(KEPT_SESSION, session(8));
    other.win.fire("pageshow", { persisted: true });
    expect(other.reload).toHaveBeenCalledTimes(1);
  });

  it("does not take its own sign-in for another's", async () => {
    const kept = memory();
    const made = browser({ kept });
    await open(made);
    // The stand-in of expo-secure-store wrote the session, and said so.
    kept.setItem(KEPT_SESSION, session(7));
    ownChange();
    made.hide();
    made.show();
    expect(made.reload).not.toHaveBeenCalled();
  });

  it("does not take its own sign-out for another's", async () => {
    const kept = signedIn(7);
    const made = browser({
      kept,
      answer: () => new TypeError("Failed to fetch"),
    });
    await open(made);
    await made.scope
      .fetch(`${API}/session`, { method: "DELETE", headers: KEY })
      .catch(() => null);
    kept.removeItem(KEPT_SESSION);
    ownChange();
    expect(kept.all.has(OWED_KEY)).toBe(true);
    made.hide();
    made.show();
    expect(made.reload).not.toHaveBeenCalled();
  });

  it("opens where the browser keeps nothing for the page", async () => {
    const made = browser({ kept: null });
    const page = await open(made);
    expect(page.store.readable).toBe(true);
    made.hide();
    made.show();
    expect(made.reload).not.toHaveBeenCalled();
  });
});

describe("the files the browser kept", () => {
  it("are in memory when the opening resolves, and the page's from then", async () => {
    const kept = new Map([[NOTE, bytes("kept")]]);
    expect(isPageOpen()).toBe(false);
    const page = await open(browser(), { depot: depotOf(kept) });
    expect(isPageOpen()).toBe(true);
    expect(pageFiles.text(NOTE)).toBe("kept");

    pageFiles.write("file:///document/new.json", "new");
    await page.store.settled();
    expect(new TextDecoder().decode(kept.get("file:///document/new.json"))).toBe("new");
  });

  it("open empty, for this visit, where the store cannot be read", async () => {
    const page = await open(browser(), {
      depot: { ...depotOf(), all: () => Promise.reject(new Error("no store")) },
    });
    expect(page.store.readable).toBe(false);
    expect(pageFiles.exists(NOTE)).toBe(false);
  });

  it("open with the window's own store when none is given, and without one", async () => {
    const made = browser();
    Object.defineProperty(made.scope, "indexedDB", {
      get() {
        throw new Error("SecurityError");
      },
    });
    const page = await openPage({ apiUrl: API, headers: KEY, scope: made.scope });
    opened.push(page);
    expect(page.store.readable).toBe(false);
    expect(isPageOpen()).toBe(true);
  });

  it("follow what another page of the browser wrote", async () => {
    const kept = new Map<string, Uint8Array>();
    const depot = depotOf(kept);
    const BroadcastChannel = channels();
    const one = await open(browser({ BroadcastChannel }), { depot });
    const two = await open(browser({ BroadcastChannel }), { depot });

    one.store.files.write(NOTE, "from the first tab");
    await one.store.settled();
    await two.store.settled();
    expect(two.store.files.text(NOTE)).toBe("from the first tab");
  });

  it("are read again from the store when the page is shown again", async () => {
    const kept = new Map<string, Uint8Array>();
    const made = browser();
    const page = await open(made, { depot: depotOf(kept) });
    // Another page wrote while this one was set aside, and it heard nothing.
    kept.set(NOTE, bytes("written elsewhere"));
    made.hide();
    made.show();
    await settled();
    await page.store.settled();
    expect(pageFiles.text(NOTE)).toBe("written elsewhere");
  });
});

describe("the other pages of the browser", () => {
  it("are told on the files' channel, and heard", () => {
    const BroadcastChannel = channels();
    const one = channelPages({ BroadcastChannel });
    const two = channelPages({ BroadcastChannel });
    const heard: unknown[] = [];
    const stop = two?.listen((mark) => heard.push(mark));
    one?.tell("0a1b2c3d");
    expect(heard).toEqual(["0a1b2c3d"]);
    stop?.();
    one?.tell("ffffffff");
    expect(heard).toEqual(["0a1b2c3d"]);
    expect(FILES_CHANNEL).toBe("muw-files");
  });

  it("are nobody where the browser has no channel, or refuses one", () => {
    expect(channelPages({})).toBeNull();
    expect(
      channelPages({
        BroadcastChannel: class {
          constructor() {
            throw new Error("SecurityError");
          }
        } as unknown as Browser["BroadcastChannel"],
      }),
    ).toBeNull();
  });

  it("a channel that is closed stops no write", () => {
    const pages = channelPages({
      BroadcastChannel: class {
        postMessage(): void {
          throw new Error("InvalidStateError");
        }
        addEventListener(): void {}
        removeEventListener(): void {}
      } as unknown as Browser["BroadcastChannel"],
    });
    expect(() => pages?.tell("0a1b2c3d")).not.toThrow();
  });
});

describe("a page shown again", () => {
  it("is a page brought back from the cache, or a tab made visible", () => {
    const made = browser();
    const back = jest.fn();
    const stop = whenShownAgain(made.scope, back);
    made.win.fire("pageshow", { persisted: false });
    made.hide();
    expect(back).not.toHaveBeenCalled();
    made.win.fire("pageshow", { persisted: true });
    made.show();
    expect(back).toHaveBeenCalledTimes(2);
    stop();
    made.win.fire("pageshow", { persisted: true });
    made.show();
    expect(back).toHaveBeenCalledTimes(2);
    expect(made.listening()).toBe(0);
  });
});
