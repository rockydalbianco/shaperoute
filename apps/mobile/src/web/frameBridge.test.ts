import {
  FRAME_CHANNEL,
  FRAME_SANDBOX,
  frameKey,
  framePrelude,
  pageMessage,
  runMessage,
  withPrelude,
} from "./frameBridge";

const KEY = "00112233445566778899aabbccddeeff";

type Posted = { message: Record<string, unknown>; target: string; ports: unknown[] };
type Click = (event: { target: unknown; preventDefault(): void }) => void;

/** A page's window, as far as the prelude uses it: a parent that records
 * what it is posted, the channels the page makes, and who listens. */
function fakePage(frame: string, key: string = KEY) {
  const posted: Posted[] = [];
  const listening: { type: string; listener: Click; capture: unknown }[] = [];
  const pipes: {
    port1: { onmessage?: (event: { data: unknown }) => void };
    port2: object;
  }[] = [];
  const parent = {
    postMessage: (
      message: Record<string, unknown>,
      target: string,
      ports: unknown[] = [],
    ) => posted.push({ message, target, ports }),
  };
  const removed = jest.fn();
  const window: Record<string, unknown> = {
    parent,
    document: { currentScript: { remove: removed } },
    MessageChannel: function MessageChannel() {
      const pipe = { port1: {}, port2: { of: pipes.length } };
      pipes.push(pipe);
      return pipe;
    },
    addEventListener: (type: string, listener: Click, capture: unknown) => {
      listening.push({ type, listener, capture });
    },
  };
  // The prelude names `window` only: it runs the same in a real page.
  new Function("window", framePrelude(frame, key))(window);
  const bridge = window.ReactNativeWebView as { postMessage(data: unknown): void };
  /** What the app writes to the page's port. */
  const written = (data: unknown) => pipes[0].port1.onmessage?.({ data });
  /** A touch on `link`, or on nothing. */
  const touch = (link: object | null, how: string = "click") => {
    const prevented = jest.fn();
    listening
      .filter(({ type }) => type === how)
      .forEach(({ listener }) =>
        listener({ target: { closest: () => link }, preventDefault: prevented }),
      );
    return prevented;
  };
  /** The page has loaded. */
  const load = () =>
    listening
      .filter(({ type }) => type === "load")
      .forEach(({ listener }) => listener({} as never));
  return {
    window,
    parent,
    posted,
    pipes,
    listening,
    bridge,
    written,
    touch,
    load,
    removed,
  };
}

const linkTo = (
  href: unknown,
  written: Record<string, string> = { href: String(href) },
) => {
  const set: Record<string, string> = {};
  return {
    href,
    getAttribute: (name: string) => written[name] ?? null,
    setAttribute: (name: string, value: string) => void (set[name] = value),
    set,
  };
};

const ran = globalThis as { muwFrameRan?: unknown };

afterEach(() => {
  delete ran.muwFrameRan;
});

describe("framePrelude", () => {
  it("opens the page's door first: its key, and the port the app writes to", () => {
    const page = fakePage("map-1");
    expect(page.pipes).toHaveLength(1);
    expect(page.posted).toEqual([
      {
        message: { channel: FRAME_CHANNEL, frame: "map-1", key: KEY, open: true },
        target: "*",
        ports: [page.pipes[0].port2],
      },
    ]);
    expect(pageMessage("map-1", KEY, page.posted[0].message)).toEqual({ kind: "open" });
  });

  it("gives the page the ReactNativeWebView it expects", () => {
    const page = fakePage("map-1");
    page.bridge.postMessage('{"type":"ready"}');
    expect(page.posted[1]).toEqual({
      message: {
        channel: FRAME_CHANNEL,
        frame: "map-1",
        key: KEY,
        data: '{"type":"ready"}',
      },
      target: "*",
      ports: [],
    });
    expect(pageMessage("map-1", KEY, page.posted[1].message)).toEqual({
      kind: "data",
      data: '{"type":"ready"}',
    });
  });

  it("posts text, whatever the page gave", () => {
    const page = fakePage("map-1");
    page.bridge.postMessage(42);
    expect(pageMessage("map-1", KEY, page.posted[1].message)).toEqual({
      kind: "data",
      data: "42",
    });
  });

  it("runs what the app writes to the page's port", () => {
    const page = fakePage("map-1");
    page.written(runMessage("globalThis.muwFrameRan = 1 + 1;"));
    expect(ran.muwFrameRan).toBe(2);
  });

  it("runs nothing that is not a script of its channel", () => {
    const page = fakePage("map-1");
    page.written({ channel: FRAME_CHANNEL, run: 7 });
    page.written({ channel: "other", run: "globalThis.muwFrameRan = true;" });
    page.written(null);
    page.written("globalThis.muwFrameRan = true;");
    expect(ran.muwFrameRan).toBeUndefined();
  });

  it("hears nothing posted to its window: the port is the only way in", () => {
    const page = fakePage("map-1");
    expect(page.listening.map(({ type }) => type)).toEqual([
      "load",
      "click",
      "auxclick",
    ]);
  });

  it("says itself when it has loaded: the frame's «load» comes for any page", () => {
    const page = fakePage("map-1");
    expect(page.posted).toHaveLength(1);
    page.load();
    expect(page.posted[1]).toEqual({
      message: { channel: FRAME_CHANNEL, frame: "map-1", key: KEY, loaded: true },
      target: "*",
      ports: [],
    });
    expect(pageMessage("map-1", KEY, page.posted[1].message)).toEqual({
      kind: "loaded",
    });
  });

  describe("keeps its key from the page's own scripts (N1)", () => {
    it("takes its lines out of the page as they start", () => {
      expect(fakePage("map-1").removed).toHaveBeenCalledTimes(1);
      // And runs where there is no document to be taken out of.
      const bare = { parent: { postMessage: jest.fn() }, addEventListener: jest.fn() };
      const pipe = { port1: {}, port2: {} };
      expect(() =>
        new Function("window", framePrelude("map-1", KEY))({
          ...bare,
          MessageChannel: function MessageChannel() {
            return pipe;
          },
        }),
      ).not.toThrow();
    });

    it("writes its messages so that no setter of the page sees them", () => {
      const seen: unknown[] = [];
      const names = ["key", "channel", "frame", "data", "link", "open", "loaded"];
      // What a script of the page could do, done here to see it gets nothing.
      names.forEach((name) =>
        // eslint-disable-next-line no-extend-native -- taken away again below
        Object.defineProperty(Object.prototype, name, {
          configurable: true,
          set(value: unknown) {
            seen.push(value);
          },
        }),
      );
      try {
        const page = fakePage("map-1");
        page.bridge.postMessage("ready");
        page.load();
        page.touch(linkTo("https://example.org"));
        expect(page.posted).toHaveLength(4);
        expect(page.posted[1].message.key).toBe(KEY);
      } finally {
        names.forEach(
          (name) => delete (Object.prototype as Record<string, unknown>)[name],
        );
      }
      expect(seen).toEqual([]);
    });

    it("leaves a bridge the page cannot change, nor put another in its place", () => {
      const page = fakePage("map-1");
      const posted = page.bridge.postMessage;
      expect(Object.isFrozen(page.bridge)).toBe(true);
      expect(() => {
        "use strict";
        (page.window as { ReactNativeWebView: unknown }).ReactNativeWebView = {};
      }).toThrow(TypeError);
      expect(page.window.ReactNativeWebView).toBe(page.bridge);
      expect(page.bridge.postMessage).toBe(posted);
    });
  });

  it("tells the app a link that was touched, and does not follow it", () => {
    const page = fakePage("map-1");
    const prevented = page.touch(linkTo("https://www.openstreetmap.org/copyright"));
    expect(prevented).toHaveBeenCalledTimes(1);
    expect(pageMessage("map-1", KEY, page.posted[1].message)).toEqual({
      kind: "link",
      url: "https://www.openstreetmap.org/copyright",
    });
    // Before the page's own listeners, which could not stop it after.
    expect(
      page.listening
        .filter(({ type }) => type !== "load")
        .map(({ capture }) => capture),
    ).toEqual([true, true]);
  });

  it("does the same for the middle button (N4)", () => {
    const page = fakePage("map-1");
    const prevented = page.touch(linkTo("https://example.org/a"), "auxclick");
    expect(prevented).toHaveBeenCalledTimes(1);
    expect(pageMessage("map-1", KEY, page.posted[1].message)).toEqual({
      kind: "link",
      url: "https://example.org/a",
    });
  });

  it("reads a link drawn in SVG as it is written (N4)", () => {
    const page = fakePage("map-1");
    // An SVG link's `href` is an object, and old ones are written `xlink:href`.
    const drawn = linkTo({ baseVal: "x" }, { "xlink:href": "https://example.org/svg" });
    expect(page.touch(drawn)).toHaveBeenCalledTimes(1);
    expect(pageMessage("map-1", KEY, page.posted[1].message)).toEqual({
      kind: "link",
      url: "https://example.org/svg",
    });
  });

  it("leaves an anchor that goes nowhere", () => {
    const page = fakePage("map-1");
    expect(page.touch(linkTo("", {}))).not.toHaveBeenCalled();
    expect(page.posted).toHaveLength(1);
  });

  it("leaves a link to a place in the same page, and keeps it in the frame", () => {
    const page = fakePage("map-1");
    const link = linkTo("about:srcdoc#legend", { href: "#legend" });
    expect(page.touch(link)).not.toHaveBeenCalled();
    expect(link.set).toEqual({ target: "_self" });
    expect(page.posted).toHaveLength(1);
  });

  it("does nothing for a touch that is on no link", () => {
    const page = fakePage("map-1");
    expect(page.touch(null)).not.toHaveBeenCalled();
    expect(page.posted).toHaveLength(1);
  });

  it("writes a frame's name and its key so that they cannot close the script tag", () => {
    const odd = 'a</script><script>alert("x")';
    const prelude = framePrelude(odd, odd);
    expect(prelude).not.toContain("</script>");
    const page = fakePage(odd, odd);
    page.bridge.postMessage("hi");
    expect(pageMessage(odd, odd, page.posted[1].message)).toEqual({
      kind: "data",
      data: "hi",
    });
  });
});

describe("pageMessage", () => {
  const said = (more: object) => ({
    channel: FRAME_CHANNEL,
    frame: "map-1",
    key: KEY,
    ...more,
  });

  it("reads what the page with the key said", () => {
    expect(pageMessage("map-1", KEY, said({ data: "ready" }))).toEqual({
      kind: "data",
      data: "ready",
    });
    expect(pageMessage("map-1", KEY, said({ link: "https://example.org" }))).toEqual({
      kind: "link",
      url: "https://example.org",
    });
    expect(pageMessage("map-1", KEY, said({ open: true }))).toEqual({ kind: "open" });
    expect(pageMessage("map-1", KEY, said({ loaded: true }))).toEqual({
      kind: "loaded",
    });
  });

  it("refuses a message without the page's key, whoever sent it", () => {
    const { key: _key, ...keyless } = said({ data: "ready" });
    expect(pageMessage("map-1", KEY, keyless)).toBeNull();
    expect(pageMessage("map-1", KEY, said({ key: "", data: "ready" }))).toBeNull();
    expect(
      pageMessage("map-1", KEY, said({ key: KEY.slice(1), data: "x" })),
    ).toBeNull();
    expect(pageMessage("map-1", KEY, said({ key: [KEY], data: "x" }))).toBeNull();
    // A page without a key has no door, not an open one.
    expect(pageMessage("map-1", "", said({ key: "", data: "ready" }))).toBeNull();
  });

  it("refuses another frame's message, another channel's, and what says nothing", () => {
    expect(pageMessage("map-2", KEY, said({ data: "ready" }))).toBeNull();
    expect(
      pageMessage("map-1", KEY, said({ channel: "other", data: "ready" })),
    ).toBeNull();
    expect(pageMessage("map-1", KEY, said({ data: 7 }))).toBeNull();
    expect(pageMessage("map-1", KEY, said({ open: "yes" }))).toBeNull();
    expect(pageMessage("map-1", KEY, said({}))).toBeNull();
  });

  it("refuses what is not a message at all", () => {
    expect(pageMessage("map-1", KEY, null)).toBeNull();
    expect(pageMessage("map-1", KEY, "ready")).toBeNull();
    expect(pageMessage("map-1", KEY, 7)).toBeNull();
  });
});

describe("frameKey", () => {
  it("is 128 bits of the browser's own random numbers, in hex", () => {
    let next = 0;
    const random = {
      getRandomValues: (into: Uint8Array) => {
        into.forEach((_, index) => {
          into[index] = (next + index * 17) % 256;
        });
        next += 1;
      },
    };
    const one = frameKey(random);
    const two = frameKey(random);
    expect(one).toMatch(/^[0-9a-f]{32}$/);
    expect(one?.startsWith("0011")).toBe(true);
    expect(two).not.toBe(one);
  });

  it("is the browser's by default", () => {
    expect(frameKey()).toMatch(/^[0-9a-f]{32}$/);
    expect(frameKey()).not.toBe(frameKey());
  });

  it("is none where there are no random numbers: never a key one could guess", () => {
    expect(frameKey({} as never)).toBeNull();
    expect(
      frameKey({
        getRandomValues: () => {
          throw new Error("no");
        },
      }),
    ).toBeNull();
  });
});

describe("withPrelude", () => {
  const first = `<base target="_blank"><script>${framePrelude("map-1", KEY)}</script>`;

  it("puts the bridge's lines first in the head, before the page's own scripts", () => {
    expect(
      withPrelude("<html><head><script>go()</script></head></html>", "map-1", KEY),
    ).toBe(`<html><head>${first}<script>go()</script></head></html>`);
  });

  it("finds a head written with attributes or in capitals", () => {
    expect(withPrelude('<HEAD lang="en"><title>x</title>', "map-1", KEY)).toBe(
      `<HEAD lang="en">${first}<title>x</title>`,
    );
  });

  it("goes before everything in a page without a head", () => {
    expect(withPrelude("<p>hi</p>", "map-1", KEY)).toBe(`${first}<p>hi</p>`);
  });

  it("sends whatever else would load a page to a new window", () => {
    expect(first.startsWith('<base target="_blank">')).toBe(true);
  });
});

describe("the sandbox", () => {
  it("lets the page run scripts, and nothing else", () => {
    // No origin of the app's, no new windows, no way out of the frame.
    expect(FRAME_SANDBOX).toBe("allow-scripts");
  });
});
