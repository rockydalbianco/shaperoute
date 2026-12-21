import { act, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { createRef } from "react";

import { FRAME_CHANNEL, FRAME_SANDBOX, framePrelude } from "../frameBridge";

import { heardFromFrame, WebView, type WebViewHandle } from "./react-native-webview";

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

/** The name the bridge's lines give a page. */
const nameIn = (props: Props | undefined): string =>
  /var frame = "([^"]+)";/.exec(props?.srcDoc ?? "")?.[1] ?? "";

/** A window that hears, in the place of the browser's. */
function hearing() {
  const scope = globalThis as unknown as {
    addEventListener?: unknown;
    removeEventListener?: unknown;
  };
  const before = { add: scope.addEventListener, remove: scope.removeEventListener };
  const heard = new Set<(event: unknown) => void>();
  scope.addEventListener = (_type: string, one: (event: unknown) => void) =>
    void heard.add(one);
  scope.removeEventListener = (_type: string, one: (event: unknown) => void) =>
    void heard.delete(one);
  return {
    heard,
    post: (event: unknown) => [...heard].forEach((one) => one(event)),
    restore() {
      scope.addEventListener = before.add;
      scope.removeEventListener = before.remove;
    },
  };
}

describe("a message heard by the window", () => {
  const inside = { postMessage: jest.fn() };
  const frame = { contentWindow: inside };
  const from = (source: unknown, data: unknown = "ready") => ({
    source,
    data: { channel: FRAME_CHANNEL, frame: "page-1", data },
  });

  it("is the page's when its own window sent it, on its channel, with its name", () => {
    expect(heardFromFrame("page-1", frame, from(inside))).toBe("ready");
  });

  it("is nobody's from any other window, whatever it says", () => {
    expect(heardFromFrame("page-1", frame, from({}))).toBeNull();
    expect(heardFromFrame("page-1", frame, from(null))).toBeNull();
    expect(heardFromFrame("page-1", frame, from(undefined))).toBeNull();
  });

  it("is nobody's for another frame, another channel, or what is not text", () => {
    expect(heardFromFrame("page-2", frame, from(inside))).toBeNull();
    expect(
      heardFromFrame("page-1", frame, {
        source: inside,
        data: { channel: "other", frame: "page-1", data: "ready" },
      }),
    ).toBeNull();
    expect(heardFromFrame("page-1", frame, from(inside, { type: "ready" }))).toBeNull();
    expect(
      heardFromFrame("page-1", frame, { source: inside, data: "ready" }),
    ).toBeNull();
  });

  it("is nobody's while the frame is not there, or has no window", () => {
    expect(heardFromFrame("page-1", null, from(inside))).toBeNull();
    expect(heardFromFrame("page-1", { contentWindow: null }, from(null))).toBeNull();
    expect(
      heardFromFrame("page-1", { contentWindow: undefined }, from(undefined)),
    ).toBeNull();
  });

  it("is nobody's when it cannot even be looked at", () => {
    const closed = {
      get source(): unknown {
        throw new Error("SecurityError");
      },
    };
    expect(heardFromFrame("page-1", frame, closed)).toBeNull();
    expect(heardFromFrame("page-1", frame, null)).toBeNull();
  });
});

describe("a page in a frame", () => {
  let window: ReturnType<typeof hearing>;
  const inside = { postMessage: jest.fn() };

  /** Draws it, and gives the frame the window a browser would. */
  async function draw(element: ReactElement) {
    const made = await render(element);
    const hold = (): void => {
      frames(made.container).forEach((frame) => frame.ref({ contentWindow: inside }));
    };
    await act(async () => hold());
    return {
      ...made,
      hold,
      frame: () => frames(made.container)[0],
      name: () => nameIn(frames(made.container)[0]),
    };
  }

  beforeEach(() => {
    window = hearing();
    inside.postMessage.mockClear();
  });
  afterEach(() => window.restore());

  it("is drawn sandboxed, as text, with the bridge's lines first", async () => {
    const { frame, name } = await draw(
      <WebView source={{ html: PAGE }} accessibilityLabel="Map" testID="map" />,
    );
    expect(frame()?.sandbox).toBe(FRAME_SANDBOX);
    expect(frame()?.sandbox).toBe("allow-scripts");
    expect(frame()?.title).toBe("Map");
    expect(name()).toMatch(/^page-\d+$/);
    expect(frame()?.srcDoc).toContain(
      `<head><script>${framePrelude(name())}</script><title>Map`,
    );
    expect(screen.getByTestId("map")).toBeOnTheScreen();
  });

  it("gives two pages two names", async () => {
    const { container } = await draw(
      <>
        <WebView source={{ html: PAGE }} />
        <WebView source={{ html: PAGE }} />
      </>,
    );
    const [one, two] = frames(container).map(nameIn);
    expect(one).toMatch(/^page-\d+$/);
    expect(two).toMatch(/^page-\d+$/);
    expect(one).not.toBe(two);
  });

  it("runs in the page what the app injects, posted to the frame's own window", async () => {
    const ref = createRef<WebViewHandle>();
    const { name } = await draw(<WebView ref={ref} source={{ html: PAGE }} />);
    ref.current?.injectJavaScript("window.show(1)");
    expect(inside.postMessage).toHaveBeenCalledWith(
      { channel: FRAME_CHANNEL, frame: name(), run: "window.show(1)" },
      "*",
    );
  });

  it("gives the app what its page posts, and nothing of any other window", async () => {
    const onMessage = jest.fn();
    const { name } = await draw(
      <WebView source={{ html: PAGE }} onMessage={onMessage} />,
    );
    const said = { channel: FRAME_CHANNEL, frame: name(), data: '{"type":"ready"}' };

    await act(async () => window.post({ source: {}, data: said }));
    expect(onMessage).not.toHaveBeenCalled();
    await act(async () => window.post({ source: inside, data: said }));
    expect(onMessage).toHaveBeenCalledTimes(1);
    expect(onMessage).toHaveBeenCalledWith({
      nativeEvent: { data: '{"type":"ready"}' },
    });
  });

  it("calls the handlers as they are now, not as they were when it was drawn", async () => {
    const first = jest.fn();
    const second = jest.fn();
    const { rerender, name } = await draw(
      <WebView source={{ html: PAGE }} onMessage={first} />,
    );
    await rerender(<WebView source={{ html: PAGE }} onMessage={second} />);
    const said = { channel: FRAME_CHANNEL, frame: name(), data: "x" };
    await act(async () => window.post({ source: inside, data: said }));
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("says when a page starts to load and when it has loaded", async () => {
    const onLoadStart = jest.fn();
    const onLoad = jest.fn();
    const onLoadEnd = jest.fn();
    const { frame } = await draw(
      <WebView
        source={{ html: PAGE }}
        onLoadStart={onLoadStart}
        onLoad={onLoad}
        onLoadEnd={onLoadEnd}
      />,
    );
    expect(onLoadStart).toHaveBeenCalledTimes(1);
    expect(onLoadEnd).not.toHaveBeenCalled();
    await act(async () => frame()?.onLoad());
    expect(onLoad).toHaveBeenCalledTimes(1);
    expect(onLoadEnd).toHaveBeenCalledTimes(1);
  });

  it("loads the page again from the start on reload, with the same name", async () => {
    const ref = createRef<WebViewHandle>();
    const onLoadStart = jest.fn();
    const { container, name } = await draw(
      <WebView ref={ref} source={{ html: PAGE }} onLoadStart={onLoadStart} />,
    );
    const before = container.queryAll((one) => one.type === "iframe")[0];
    const named = name();
    await act(async () => ref.current?.reload());
    expect(onLoadStart).toHaveBeenCalledTimes(2);
    // A new frame, not the old one told to load: the old page is gone.
    expect(container.queryAll((one) => one.type === "iframe")[0]).not.toBe(before);
    expect(name()).toBe(named);
  });

  it("loads again when the app gives it another page", async () => {
    const onLoadStart = jest.fn();
    const { rerender, frame } = await draw(
      <WebView source={{ html: PAGE }} onLoadStart={onLoadStart} />,
    );
    await rerender(
      <WebView
        source={{ html: PAGE.replace("map", "carte") }}
        onLoadStart={onLoadStart}
      />,
    );
    expect(onLoadStart).toHaveBeenCalledTimes(2);
    expect(frame()?.srcDoc).toContain("carte");
  });

  it("stays empty for a page given by address: the phone's own files", async () => {
    const { frame } = await draw(
      <WebView source={{ uri: "file:///document/engine/index.html" }} />,
    );
    expect(frame()?.srcDoc).toBe("");
    expect(frame()?.sandbox).toBe(FRAME_SANDBOX);
    expect(frame()).not.toHaveProperty("src");
  });

  it("stops hearing the window when it goes", async () => {
    const { unmount } = await draw(<WebView source={{ html: PAGE }} />);
    expect(window.heard.size).toBe(1);
    await unmount();
    expect(window.heard.size).toBe(0);
  });

  it("is drawn where the window hears nothing at all", async () => {
    window.restore();
    const { frame } = await draw(<WebView source={{ html: PAGE }} />);
    expect(frame()?.sandbox).toBe(FRAME_SANDBOX);
  });
});
