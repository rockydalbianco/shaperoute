import type { Depot } from "./fileStore";
import { type Kept, KEPT_PREFIX } from "./keptSecrets";
import {
  type Browser,
  type Channel,
  channelPages,
  FILES_CHANNEL,
  FILES_OPEN_LIMIT_MS,
  openedWithNothing,
  openPage,
  whenShownAgain,
} from "./openPage";
import { type Clock, OTHERS_TRY_MS, OWED_KEY } from "./owedSignOut";
import { SESSION_KEY } from "./sessionWatch";
import { isPageOpen, NOT_OPEN, pageClosed, pageFiles } from "./thisPage";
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
    const time = clock();
    // Another tab signed out just now: the mark says when.
    kept.setItem(OWED_KEY, String(time.now()));
    const made = browser({ kept });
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
    expect(made.reload).not.toHaveBeenCalled();
  });

  it("leaves out its own sessionStorage, and no other storage it cannot tell (A2b review, 4)", async () => {
    const kept = signedIn(7);
    const made = browser({ kept });
    const sessionStorage = memory();
    made.scope.sessionStorage = sessionStorage;
    await open(made);
    const emptied = { key: null, oldValue: null, newValue: null };
    // The page's own sessionStorage emptied: not what the app keeps.
    made.win.fire("storage", { ...emptied, storageArea: sessionStorage });
    expect(made.reload).not.toHaveBeenCalled();
    // A storage that is not that one, whatever it is: when in doubt, again.
    made.win.fire("storage", { ...emptied, storageArea: memory() });
    expect(made.reload).toHaveBeenCalledTimes(1);
  });

  it("counts an event whose storage cannot be told", async () => {
    const made = browser({ kept: signedIn(7) });
    Object.defineProperty(made.scope, "sessionStorage", {
      get(): unknown {
        throw new Error("SecurityError");
      },
    });
    await open(made);
    made.win.fire("storage", {
      key: KEPT_SESSION,
      oldValue: session(7),
      newValue: session(8),
      storageArea: memory(),
    });
    expect(made.reload).toHaveBeenCalledTimes(1);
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

  /**
   * The opening and the stand-in of `expo-secure-store`, loaded together as
   * a browser loads them, over what it keeps: what the app really calls.
   */
  async function withKeychain(made: ReturnType<typeof browser>, kept: Kept) {
    const scope = globalThis as unknown as { localStorage?: Kept };
    const before = Object.getOwnPropertyDescriptor(scope, "localStorage");
    Object.defineProperty(scope, "localStorage", { value: kept, configurable: true });
    let loaded!: {
      opening: typeof import("./openPage");
      secrets: typeof import("./shims/expo-secure-store");
    };
    jest.isolateModules(() => {
      /* eslint-disable @typescript-eslint/no-require-imports */
      loaded = {
        opening: require("./openPage"),
        secrets: require("./shims/expo-secure-store"),
      };
      /* eslint-enable @typescript-eslint/no-require-imports */
    });
    if (before === undefined) {
      delete scope.localStorage;
    } else {
      Object.defineProperty(scope, "localStorage", before);
    }
    const page = await loaded.opening.openPage({
      apiUrl: API,
      headers: KEY,
      scope: made.scope,
      depot: depotOf(),
      clock: clock(),
    });
    opened.push(page);
    return loaded.secrets;
  }

  /** Away and back: when the page looks again at who it shows. */
  function awayAndBack(made: ReturnType<typeof browser>): void {
    made.hide();
    made.show();
  }

  it("does not take its own sign-in for another's (C1)", async () => {
    const kept = memory();
    const made = browser({ kept });
    const secrets = await withKeychain(made, kept);
    // As useAccount keeps a session: through the keychain's stand-in.
    await secrets.setItemAsync(SESSION_KEY, session(7));
    expect(kept.all.get(KEPT_SESSION)).toBe(session(7));
    awayAndBack(made);
    expect(made.reload).not.toHaveBeenCalled();
  });

  it("does not take its own sign-out for another's, in the app's order (C1)", async () => {
    const kept = signedIn(7);
    const made = browser({ kept });
    const secrets = await withKeychain(made, kept);
    // As useAccount signs out: the session is forgotten first, then the
    // API is told.
    await secrets.deleteItemAsync(SESSION_KEY);
    expect(kept.all.has(KEPT_SESSION)).toBe(false);
    awayAndBack(made);
    await made.scope.fetch(`${API}/session`, { method: "DELETE", headers: KEY });
    await settled();
    expect(kept.all.has(OWED_KEY)).toBe(false);
    awayAndBack(made);
    expect(made.reload).not.toHaveBeenCalled();
  });

  it("does not take for another's its own sign-out the API has not heard (C1)", async () => {
    const kept = signedIn(7);
    const made = browser({ kept, answer: () => new TypeError("Failed to fetch") });
    const secrets = await withKeychain(made, kept);
    await secrets.deleteItemAsync(SESSION_KEY);
    await made.scope
      .fetch(`${API}/session`, { method: "DELETE", headers: KEY })
      .catch(() => null);
    await settled();
    // Still owed: the mark is the page's own, and starts nothing again.
    expect(kept.all.has(OWED_KEY)).toBe(true);
    awayAndBack(made);
    expect(made.reload).not.toHaveBeenCalled();
  });

  it("still starts again for what another tab wrote right after its own (A2b review, 5)", async () => {
    const kept = memory();
    const made = browser({ kept });
    const secrets = await withKeychain(made, kept);
    await secrets.setItemAsync(SESSION_KEY, session(7));
    // Another tab signs somebody else in a moment later.
    kept.setItem(KEPT_SESSION, session(8));
    awayAndBack(made);
    expect(made.reload).toHaveBeenCalledTimes(1);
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

describe("a store that does not answer (A2b review, 6)", () => {
  it("is waited for a while, then the page opens with files for this visit only", async () => {
    const time = clock();
    const put = jest.fn(() => Promise.resolve());
    let wake: (kept: [string, Uint8Array][]) => void = () => {};
    const asleep: Depot = {
      ...depotOf(),
      all: () =>
        new Promise((resolve) => {
          wake = resolve;
        }),
      put,
    };
    let done = false;
    const opening = open(browser(), { depot: asleep, time }).then((page) => {
      done = true;
      return page;
    });
    await settled();
    time.pass(FILES_OPEN_LIMIT_MS - 1);
    await settled();
    expect(done).toBe(false);
    time.pass(1);
    const page = await opening;
    expect(page.store.readable).toBe(false);
    expect(isPageOpen()).toBe(true);

    // The app starts without what was kept, and writes its empty start.
    pageFiles.write(NOTE, "empty start");
    // The store wakes up: what it kept is never written over.
    wake([[NOTE, bytes("kept")]]);
    await settled();
    pageFiles.write(NOTE, "again");
    await settled();
    expect(put).not.toHaveBeenCalled();
    expect(pageFiles.text(NOTE)).toBe("again");
  });

  it("is not waited for longer than it takes", async () => {
    const time = clock();
    const page = await open(browser(), { time });
    expect(page.store.readable).toBe(true);
    // Nothing is left on the clock for the store.
    time.pass(FILES_OPEN_LIMIT_MS);
    expect(page.store.readable).toBe(true);
  });
});

describe("an opening that failed, which it never should", () => {
  it("leaves the app files for this visit, rather than a blank page", () => {
    expect(() => pageFiles.text(NOTE)).toThrow(NOT_OPEN);
    openedWithNothing();
    pageFiles.write(NOTE, "x");
    expect(pageFiles.text(NOTE)).toBe("x");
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
