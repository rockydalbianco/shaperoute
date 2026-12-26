import { act, render } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { createRef } from "react";

import { FRAME_CHANNEL, FRAME_SANDBOX, framePrelude } from "../frameBridge";

import {
  frameClock,
  heardFromFrame,
  LOADED_WORD_GRACE_MS,
  LOADED_WORD_MS,
  PAGE_TAKEN,
  PUT_BACK_LIMIT,
  WAITING_LIMIT,
  WebView,
  type WebViewHandle,
} from "./react-native-webview";

const PAGE = "<html><head><title>Map</title></head><body>map</body></html>";

type Props = {
  ref(made: unknown): void;
  sandbox: string;
  srcDoc: string;
  title: string;
  onLoad(): void;
};

type Container = Awaited<ReturnType<typeof render>>["container"];

/** The frames as they were drawn. */
function frames(container: Container): Props[] {
  return container
    .queryAll((one) => one.type === "iframe")
    .map((one) => one.props as Props);
}

/** The name and the key the bridge's lines give a page. */
const nameIn = (props: Props | undefined): string =>
  /var frame = "([^"]+)";/.exec(props?.srcDoc ?? "")?.[1] ?? "";
const keyIn = (props: Props | undefined): string =>
  /var key = "([^"]+)";/.exec(props?.srcDoc ?? "")?.[1] ?? "";

/** A page's port, as the app holds it. */
const port = () => ({ postMessage: jest.fn(), close: jest.fn() });

/** A window that hears and opens tabs, in the place of the browser's. */
function hearing() {
  const scope = globalThis as unknown as {
    addEventListener?: unknown;
    removeEventListener?: unknown;
    open?: unknown;
  };
  const before = {
    add: scope.addEventListener,
    remove: scope.removeEventListener,
    open: scope.open,
  };
  const heard = new Set<(event: unknown) => void>();
  const opened = jest.fn();
  scope.addEventListener = (_type: string, one: (event: unknown) => void) =>
    void heard.add(one);
  scope.removeEventListener = (_type: string, one: (event: unknown) => void) =>
    void heard.delete(one);
  scope.open = opened;
  return {
    heard,
    opened,
    post: (event: unknown) => [...heard].forEach((one) => one(event)),
    restore() {
      scope.addEventListener = before.add;
      scope.removeEventListener = before.remove;
      scope.open = before.open;
    },
  };
}

describe("a message heard by the window", () => {
  const inside = { postMessage: jest.fn() };
  const frame = { contentWindow: inside };
  const KEY = "0123456789abcdef0123456789abcdef";
  const from = (source: unknown, more: object = { data: "ready" }) => ({
    source,
    data: { channel: FRAME_CHANNEL, frame: "page-1", key: KEY, ...more },
  });

  it("is the page's when its own window sent it, with its name and its key", () => {
    expect(heardFromFrame("page-1", KEY, frame, from(inside))).toEqual({
      message: { kind: "data", data: "ready" },
      port: null,
    });
  });

  it("is nobody's from any other window, whatever it says", () => {
    expect(heardFromFrame("page-1", KEY, frame, from({}))).toBeNull();
    expect(heardFromFrame("page-1", KEY, frame, from(null))).toBeNull();
    expect(heardFromFrame("page-1", KEY, frame, from(undefined))).toBeNull();
  });

  it("is nobody's from the frame's own window without the page's key", () => {
    // A site the frame was taken to: the same window, and no key.
    const taken = (key: unknown) => ({
      source: inside,
      data: { channel: FRAME_CHANNEL, frame: "page-1", key, data: "ready" },
    });
    expect(heardFromFrame("page-1", KEY, frame, taken(undefined))).toBeNull();
    expect(heardFromFrame("page-1", KEY, frame, taken(""))).toBeNull();
    expect(heardFromFrame("page-1", KEY, frame, taken(`${KEY}0`))).toBeNull();
    expect(heardFromFrame("page-1", KEY, frame, taken(7))).toBeNull();
    expect(heardFromFrame("page-1", "", frame, taken(""))).toBeNull();
  });

  it("is nobody's for another frame, another channel, or what says nothing", () => {
    expect(heardFromFrame("page-2", KEY, frame, from(inside))).toBeNull();
    expect(
      heardFromFrame("page-1", KEY, frame, {
        source: inside,
        data: { channel: "other", frame: "page-1", key: KEY, data: "ready" },
      }),
    ).toBeNull();
    expect(heardFromFrame("page-1", KEY, frame, from(inside, { data: 7 }))).toBeNull();
    expect(heardFromFrame("page-1", KEY, frame, from(inside, {}))).toBeNull();
    expect(
      heardFromFrame("page-1", KEY, frame, { source: inside, data: "ready" }),
    ).toBeNull();
  });

  it("is nobody's while there is no frame, no window in it, or no page with a key", () => {
    expect(heardFromFrame("page-1", KEY, null, from(inside))).toBeNull();
    expect(
      heardFromFrame("page-1", KEY, { contentWindow: null }, from(null)),
    ).toBeNull();
    expect(
      heardFromFrame("page-1", KEY, { contentWindow: undefined }, from(undefined)),
    ).toBeNull();
    expect(heardFromFrame("page-1", null, frame, from(inside))).toBeNull();
  });

  it("is nobody's when it cannot even be looked at", () => {
    const closed = {
      get source(): unknown {
        throw new Error("gone");
      },
    };
    expect(heardFromFrame("page-1", KEY, frame, closed)).toBeNull();
    expect(heardFromFrame("page-1", KEY, frame, null)).toBeNull();
  });

  it("brings the page's port when the page opens, and none with anything else", () => {
    const one = port();
    expect(
      heardFromFrame("page-1", KEY, frame, {
        ...from(inside, { open: true }),
        ports: [one],
      }),
    ).toEqual({ message: { kind: "open" }, port: one });
    expect(
      heardFromFrame("page-1", KEY, frame, { ...from(inside), ports: [one] }),
    ).toEqual({ message: { kind: "data", data: "ready" }, port: null });
    expect(
      heardFromFrame("page-1", KEY, frame, {
        ...from(inside, { open: true }),
        ports: [{}],
      }),
    ).toEqual({ message: { kind: "open" }, port: null });
    expect(heardFromFrame("page-1", KEY, frame, from(inside, { open: true }))).toEqual({
      message: { kind: "open" },
      port: null,
    });
  });

  it("is the page's word that it has loaded, with its key and with no other", () => {
    expect(
      heardFromFrame("page-1", KEY, frame, from(inside, { loaded: true })),
    ).toEqual({ message: { kind: "loaded" }, port: null });
    expect(
      heardFromFrame("page-1", KEY, frame, {
        source: inside,
        data: { channel: FRAME_CHANNEL, frame: "page-1", key: "guess", loaded: true },
      }),
    ).toBeNull();
  });
});

describe("a page in a frame", () => {
  let window: ReturnType<typeof hearing>;
  const inside = { postMessage: jest.fn() };
  /** What the frame waits for, in the place of the clock. */
  let waits: { ms: number; run: () => void; off: boolean }[];
  const later = frameClock.later;

  /** Draws it, and gives the frame the window a browser would. */
  async function draw(element: ReactElement) {
    const made = await render(element);
    const hold = async (): Promise<void> => {
      await act(async () => {
        frames(made.container).forEach((frame) => frame.ref({ contentWindow: inside }));
      });
    };
    await hold();
    const frame = (): Props => frames(made.container)[0];
    /** What the page in the frame now says, from the frame's own window. */
    const says = async (more: object, ports: unknown[] = []): Promise<void> => {
      const data = {
        channel: FRAME_CHANNEL,
        frame: nameIn(frame()),
        key: keyIn(frame()),
        ...more,
      };
      await act(async () => window.post({ source: inside, data, ports }));
    };
    /** The page gives its port, as its first lines do. */
    const opens = async () => {
      const given = port();
      await says({ open: true }, [given]);
      return given;
    };
    /** The frame says something loaded in it: the app's page, or not. */
    const frameLoads = async (): Promise<void> => {
      await act(async () => frame().onLoad());
      await hold();
    };
    /** The time the frame waits for has passed. */
    const late = async (): Promise<void> => {
      await act(async () =>
        waits.splice(0).forEach((one) => {
          if (!one.off) {
            one.run();
          }
        }),
      );
      await hold();
    };
    return {
      ...made,
      hold,
      frame,
      says,
      opens,
      frameLoads,
      late,
      name: () => nameIn(frame()),
      key: () => keyIn(frame()),
    };
  }

  beforeEach(() => {
    window = hearing();
    inside.postMessage.mockClear();
    waits = [];
    frameClock.later = (ms, run) => {
      const one = { ms, run, off: false };
      waits.push(one);
      return () => {
        one.off = true;
      };
    };
  });
  afterEach(() => {
    window.restore();
    frameClock.later = later;
  });

  it("is drawn sandboxed, as text, with the bridge's lines first", async () => {
    const { frame, name, key } = await draw(
      <WebView source={{ html: PAGE }} accessibilityLabel="Map" />,
    );
    // Scripts, and nothing else: no origin of the app's, no new windows.
    expect(FRAME_SANDBOX).toBe("allow-scripts");
    expect(frame().sandbox).toBe("allow-scripts");
    expect(frame().title).toBe("Map");
    expect(key()).toMatch(/^[0-9a-f]{32}$/);
    expect(frame().srcDoc).toBe(
      `<html><head><base target="_blank"><script>${framePrelude(name(), key())}</script>` +
        "<title>Map</title></head><body>map</body></html>",
    );
  });

  it("gives two pages two names and two keys", async () => {
    const first = await draw(<WebView source={{ html: PAGE }} />);
    const second = await draw(<WebView source={{ html: PAGE }} />);
    expect(first.name()).not.toBe(second.name());
    expect(first.key()).not.toBe(second.key());
  });

  it("runs what the app injects through the port its page gave, in order", async () => {
    const ref = createRef<WebViewHandle>();
    const { opens } = await draw(<WebView ref={ref} source={{ html: PAGE }} />);
    // Before the page is there, a script waits for it.
    ref.current?.injectJavaScript("window.show(1)");
    const given = await opens();
    expect(given.postMessage.mock.calls).toEqual([
      [{ channel: FRAME_CHANNEL, run: "window.show(1)" }],
    ]);
    ref.current?.injectJavaScript("window.show(2)");
    expect(given.postMessage).toHaveBeenLastCalledWith({
      channel: FRAME_CHANNEL,
      run: "window.show(2)",
    });
    // Never through the frame's window, which may hold another site.
    expect(inside.postMessage).not.toHaveBeenCalled();
  });

  it("keeps only so many scripts for a page that does not open", async () => {
    const ref = createRef<WebViewHandle>();
    const { opens } = await draw(<WebView ref={ref} source={{ html: PAGE }} />);
    for (let index = 0; index < WAITING_LIMIT + 5; index += 1) {
      ref.current?.injectJavaScript(`window.show(${index})`);
    }
    const given = await opens();
    expect(given.postMessage).toHaveBeenCalledTimes(WAITING_LIMIT);
  });

  it("gives a site that took the frame no script, and takes no word of it", async () => {
    const ref = createRef<WebViewHandle>();
    const onMessage = jest.fn();
    const { name } = await draw(
      <WebView ref={ref} source={{ html: PAGE }} onMessage={onMessage} />,
    );
    // The frame's own window, as before: the page in it is another site's.
    const theirs = port();
    const said = { channel: FRAME_CHANNEL, frame: name() };
    await act(async () => {
      window.post({ source: inside, data: { ...said, open: true }, ports: [theirs] });
      window.post({
        source: inside,
        data: { ...said, key: "guess", open: true },
        ports: [theirs],
      });
      window.post({ source: inside, data: { ...said, data: '{"type":"ready"}' } });
    });
    ref.current?.injectJavaScript("window.show({ lat: 46.01, lon: 11.3 })");
    expect(theirs.postMessage).not.toHaveBeenCalled();
    expect(inside.postMessage).not.toHaveBeenCalled();
    expect(onMessage).not.toHaveBeenCalled();
  });

  it("takes one port a page: the first that came with its key", async () => {
    const ref = createRef<WebViewHandle>();
    const { opens } = await draw(<WebView ref={ref} source={{ html: PAGE }} />);
    const first = await opens();
    const second = await opens();
    ref.current?.injectJavaScript("window.show(1)");
    expect(first.postMessage).toHaveBeenCalledTimes(1);
    expect(second.postMessage).not.toHaveBeenCalled();
  });

  it("gives the app what its page posts, and nothing of any other window", async () => {
    const onMessage = jest.fn();
    const { name, key, says } = await draw(
      <WebView source={{ html: PAGE }} onMessage={onMessage} />,
    );
    const said = {
      channel: FRAME_CHANNEL,
      frame: name(),
      key: key(),
      data: '{"type":"ready"}',
    };
    await act(async () => window.post({ source: {}, data: said }));
    expect(onMessage).not.toHaveBeenCalled();
    await says({ data: '{"type":"ready"}' });
    expect(onMessage).toHaveBeenCalledTimes(1);
    expect(onMessage).toHaveBeenCalledWith({
      nativeEvent: { data: '{"type":"ready"}' },
    });
  });

  it("calls the handlers as they are now, not as they were when it was drawn", async () => {
    const before = jest.fn();
    const after = jest.fn();
    const { rerender, says } = await draw(
      <WebView source={{ html: PAGE }} onMessage={before} />,
    );
    await rerender(<WebView source={{ html: PAGE }} onMessage={after} />);
    await says({ data: "x" });
    expect(before).not.toHaveBeenCalled();
    expect(after).toHaveBeenCalledTimes(1);
  });

  it("says when a page starts to load and when it has loaded", async () => {
    const onLoadStart = jest.fn();
    const onLoad = jest.fn();
    const onLoadEnd = jest.fn();
    const { says, frameLoads, late, key } = await draw(
      <WebView
        source={{ html: PAGE }}
        onLoadStart={onLoadStart}
        onLoad={onLoad}
        onLoadEnd={onLoadEnd}
      />,
    );
    const keyed = key();
    expect(onLoadStart).toHaveBeenCalledTimes(1);
    expect(onLoad).not.toHaveBeenCalled();
    // The page's own word says it: the frame says «loaded» of any page.
    await says({ loaded: true });
    expect(onLoad).toHaveBeenCalledTimes(1);
    expect(onLoadEnd).toHaveBeenCalledTimes(1);
    await frameLoads();
    await says({ loaded: true });
    expect(onLoad).toHaveBeenCalledTimes(1);
    expect(onLoadEnd).toHaveBeenCalledTimes(1);
    // Nothing was waited for, and the page stays.
    expect(waits).toEqual([]);
    await late();
    expect(key()).toBe(keyed);
  });

  it("waits a moment for the page's word when the frame says it first", async () => {
    const onLoad = jest.fn();
    const { says, frameLoads, late, key } = await draw(
      <WebView source={{ html: PAGE }} onLoad={onLoad} />,
    );
    const keyed = key();
    await frameLoads();
    expect(onLoad).not.toHaveBeenCalled();
    expect(waits.map(({ ms }) => ms)).toEqual([LOADED_WORD_MS]);
    await says({ loaded: true });
    expect(onLoad).toHaveBeenCalledTimes(1);
    // The wait is called off: the page stays as it is.
    expect(waits[0].off).toBe(true);
    await late();
    expect(key()).toBe(keyed);
    expect(onLoad).toHaveBeenCalledTimes(1);
  });

  it("hears a word that comes right after the time is up: no page is loaded again", async () => {
    const onLoad = jest.fn();
    const onLoadStart = jest.fn();
    const { says, frameLoads, late, key } = await draw(
      <WebView source={{ html: PAGE }} onLoad={onLoad} onLoadStart={onLoadStart} />,
    );
    const keyed = key();
    await frameLoads();
    // The app was too busy to hear anything, and is given the timer first.
    await late();
    expect(key()).toBe(keyed);
    expect(waits.map(({ ms }) => ms)).toEqual([LOADED_WORD_GRACE_MS]);
    // The word that was waiting behind it.
    await says({ loaded: true });
    expect(onLoad).toHaveBeenCalledTimes(1);
    expect(waits[0].off).toBe(true);
    await late();
    await late();
    expect(key()).toBe(keyed);
    expect(onLoadStart).toHaveBeenCalledTimes(1);
    expect(onLoad).toHaveBeenCalledTimes(1);
  });

  it("takes a frame that loads without its page's word as taken elsewhere (N3)", async () => {
    const onLoad = jest.fn();
    const onError = jest.fn();
    const { says, frameLoads, late, key, name } = await draw(
      <WebView source={{ html: PAGE }} onLoad={onLoad} onError={onError} />,
    );
    const keyed = key();
    const old = await (async () => {
      const given = port();
      await says({ open: true }, [given]);
      return given;
    })();
    // A page that left before it had loaded: what loaded is another's,
    // and it cannot say the word, which wants the key.
    await frameLoads();
    await act(async () =>
      window.post({
        source: inside,
        data: { channel: FRAME_CHANNEL, frame: name(), loaded: true },
      }),
    );
    expect(onLoad).not.toHaveBeenCalled();
    expect(key()).toBe(keyed);
    // The time is up, and the short turn after it: still no word.
    await late();
    expect(key()).toBe(keyed);
    expect(old.close).not.toHaveBeenCalled();
    await late();
    // The app's page is put back, with a new key and a new door.
    expect(key()).toMatch(/^[0-9a-f]{32}$/);
    expect(key()).not.toBe(keyed);
    expect(old.close).toHaveBeenCalledTimes(1);
    expect(onLoad).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  });

  it("loads the page again from the start on reload: its name, a new key, a new door", async () => {
    const ref = createRef<WebViewHandle>();
    const onLoadStart = jest.fn();
    const { name, key, opens, hold } = await draw(
      <WebView ref={ref} source={{ html: PAGE }} onLoadStart={onLoadStart} />,
    );
    const [named, keyed] = [name(), key()];
    const old = await opens();
    await act(async () => ref.current?.reload());
    await hold();
    expect(name()).toBe(named);
    expect(key()).not.toBe(keyed);
    expect(onLoadStart).toHaveBeenCalledTimes(2);
    // The page before is gone, and its port with it.
    expect(old.close).toHaveBeenCalledTimes(1);
    ref.current?.injectJavaScript("window.show(1)");
    expect(old.postMessage).not.toHaveBeenCalled();
    const fresh = await opens();
    expect(fresh.postMessage).toHaveBeenCalledTimes(1);
  });

  it("loads again when the app gives it another page, with another key", async () => {
    const onLoadStart = jest.fn();
    const { rerender, frame, key, hold } = await draw(
      <WebView source={{ html: PAGE }} onLoadStart={onLoadStart} />,
    );
    const keyed = key();
    await rerender(
      <WebView source={{ html: "<p>other</p>" }} onLoadStart={onLoadStart} />,
    );
    await hold();
    expect(frame().srcDoc).toContain("<p>other</p>");
    expect(key()).not.toBe(keyed);
    expect(onLoadStart).toHaveBeenCalledTimes(2);
  });

  it("gives a frame that loads a second time its page back, a few times", async () => {
    const onLoad = jest.fn();
    const onError = jest.fn();
    const { key, opens, says, frameLoads } = await draw(
      <WebView source={{ html: PAGE }} onLoad={onLoad} onError={onError} />,
    );
    const keyed = key();
    const old = await opens();
    await says({ loaded: true });
    await frameLoads();
    expect(onLoad).toHaveBeenCalledTimes(1);

    // Loaded again, and not by the app: a link took the frame elsewhere.
    await frameLoads();
    expect(key()).not.toBe(keyed);
    expect(old.close).toHaveBeenCalledTimes(1);
    // What loaded there was not the app's page: the app is not told.
    expect(onLoad).toHaveBeenCalledTimes(1);

    // Taken again each time it is put back: so many times, and no more.
    const keys = new Set([keyed, key()]);
    for (let round = 1; round < PUT_BACK_LIMIT; round += 1) {
      await frameLoads();
      await frameLoads();
      keys.add(key());
    }
    expect(keys.size).toBe(PUT_BACK_LIMIT + 1);
    expect(key()).toMatch(/^[0-9a-f]{32}$/);
    expect(onError).not.toHaveBeenCalled();
  });

  /** A frame taken elsewhere each time its page is put back. */
  async function emptied(element: ReactElement) {
    const drawn = await draw(element);
    const last = { name: "", key: "", port: port() };
    for (let round = 0; round <= PUT_BACK_LIMIT; round += 1) {
      last.name = drawn.name();
      last.key = drawn.key();
      last.port = await drawn.opens();
      await drawn.frameLoads();
      await drawn.frameLoads();
    }
    return { ...drawn, last };
  }

  describe("a frame taken elsewhere too often (N2)", () => {
    it("is emptied, and the app told: nobody else's page stays inside the app", async () => {
      const ref = createRef<WebViewHandle>();
      const onLoad = jest.fn();
      const onError = jest.fn();
      const onMessage = jest.fn();
      const { frame, frameLoads, late, last } = await emptied(
        <WebView
          ref={ref}
          source={{ html: PAGE }}
          onLoad={onLoad}
          onError={onError}
          onMessage={onMessage}
        />,
      );
      expect(frame().srcDoc).toBe("");
      expect(frame().sandbox).toBe("allow-scripts");
      expect(onError).toHaveBeenCalledTimes(1);
      expect(onError).toHaveBeenCalledWith({
        nativeEvent: { description: PAGE_TAKEN },
      });

      // No door is left: not the last page's port, nor its key.
      expect(last.port.close).toHaveBeenCalledTimes(1);
      ref.current?.injectJavaScript("window.show({ lat: 46.01, lon: 11.3 })");
      expect(last.port.postMessage).not.toHaveBeenCalled();
      expect(inside.postMessage).not.toHaveBeenCalled();
      await act(async () =>
        window.post({
          source: inside,
          data: {
            channel: FRAME_CHANNEL,
            frame: last.name,
            key: last.key,
            data: '{"type":"ready"}',
          },
        }),
      );
      expect(onMessage).not.toHaveBeenCalled();

      // The empty frame loads, and loads: no page, no word, nothing more.
      await frameLoads();
      await frameLoads();
      await late();
      expect(frame().srcDoc).toBe("");
      expect(onLoad).not.toHaveBeenCalled();
      expect(onError).toHaveBeenCalledTimes(1);
    });

    it("shows the page again when the app loads it again", async () => {
      const ref = createRef<WebViewHandle>();
      const onLoad = jest.fn();
      const { frame, key, hold, opens, says, last } = await emptied(
        <WebView ref={ref} source={{ html: PAGE }} onLoad={onLoad} />,
      );
      await act(async () => ref.current?.reload());
      await hold();
      expect(frame().srcDoc).toContain("map");
      expect(key()).toMatch(/^[0-9a-f]{32}$/);
      expect(key()).not.toBe(last.key);
      const fresh = await opens();
      ref.current?.injectJavaScript("window.show(1)");
      expect(fresh.postMessage).toHaveBeenCalledTimes(1);
      await says({ loaded: true });
      expect(onLoad).toHaveBeenCalledTimes(1);
    });

    it("shows another page the app gives, with all its turns", async () => {
      const onError = jest.fn();
      const { rerender, frame, key, hold, frameLoads } = await emptied(
        <WebView source={{ html: PAGE }} onError={onError} />,
      );
      await rerender(<WebView source={{ html: "<p>other</p>" }} onError={onError} />);
      await hold();
      expect(frame().srcDoc).toContain("<p>other</p>");
      const keys = new Set([key()]);
      for (let round = 0; round < PUT_BACK_LIMIT; round += 1) {
        await frameLoads();
        await frameLoads();
        keys.add(key());
      }
      expect(keys.size).toBe(PUT_BACK_LIMIT + 1);
      expect(onError).toHaveBeenCalledTimes(1);
    });
  });

  describe("a link touched in the page", () => {
    it("is asked to the app, as on the phone, and opens nothing it refuses", async () => {
      const ask = jest.fn(() => false);
      const { says } = await draw(
        <WebView source={{ html: PAGE }} onShouldStartLoadWithRequest={ask} />,
      );
      await says({ link: "https://www.openstreetmap.org/copyright" });
      expect(ask).toHaveBeenCalledWith(
        expect.objectContaining({
          url: "https://www.openstreetmap.org/copyright",
          navigationType: "click",
        }),
      );
      expect(window.opened).not.toHaveBeenCalled();
    });

    it("opens in a new tab when the app allows it, or asks nothing", async () => {
      const allowed = await draw(
        <WebView source={{ html: PAGE }} onShouldStartLoadWithRequest={() => true} />,
      );
      await allowed.says({ link: "https://example.org/a" });
      const unasked = await draw(<WebView source={{ html: PAGE }} />);
      await unasked.says({ link: "http://example.org/b" });
      expect(window.opened.mock.calls).toEqual([
        ["https://example.org/a", "_blank", "noopener,noreferrer"],
        ["http://example.org/b", "_blank", "noopener,noreferrer"],
      ]);
    });

    it("opens nothing that is not a page of the web, and nothing when the app fails", async () => {
      const { says } = await draw(<WebView source={{ html: PAGE }} />);
      await says({ link: "javascript:alert(1)" });
      await says({ link: "data:text/html,<p>x</p>" });
      await says({ link: "about:srcdoc#top" });
      const failing = await draw(
        <WebView
          source={{ html: PAGE }}
          onShouldStartLoadWithRequest={() => {
            throw new Error("no");
          }}
        />,
      );
      await failing.says({ link: "https://example.org/a" });
      expect(window.opened).not.toHaveBeenCalled();
    });
  });

  it("stays empty for a page given by address: the phone's own files", async () => {
    const ref = createRef<WebViewHandle>();
    const onLoad = jest.fn();
    const onError = jest.fn();
    const { frame, frameLoads, late } = await draw(
      <WebView
        ref={ref}
        source={{ uri: "file:///engine/index.html" }}
        onLoad={onLoad}
        onError={onError}
      />,
    );
    expect(frame().srcDoc).toBe("");
    expect(frame().sandbox).toBe("allow-scripts");
    // Nothing to talk to: a script goes nowhere, and waits for nobody.
    ref.current?.injectJavaScript("window.show(1)");
    expect(inside.postMessage).not.toHaveBeenCalled();
    // And no page's word to wait for: what little it is has loaded.
    await frameLoads();
    await frameLoads();
    await late();
    expect(onLoad).toHaveBeenCalledTimes(1);
    expect(waits).toEqual([]);
    expect(onError).not.toHaveBeenCalled();
  });

  it("stops hearing the window when it goes, and closes its page's port", async () => {
    const { unmount, opens } = await draw(<WebView source={{ html: PAGE }} />);
    const given = await opens();
    expect(window.heard.size).toBe(1);
    await unmount();
    expect(window.heard.size).toBe(0);
    expect(given.close).toHaveBeenCalledTimes(1);
  });

  it("is drawn where the window hears nothing at all", async () => {
    window.restore();
    const { frame } = await draw(<WebView source={{ html: PAGE }} />);
    expect(frame().srcDoc).toContain("map");
  });
});
