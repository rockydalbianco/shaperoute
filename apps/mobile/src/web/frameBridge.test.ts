import {
  FRAME_CHANNEL,
  FRAME_SANDBOX,
  framePrelude,
  pageMessageData,
  runMessage,
  withPrelude,
} from "./frameBridge";

type Listener = (event: { source: unknown; data: unknown }) => void;

/** A page's window, as far as the prelude uses it: a parent that records
 * what it is posted, and the listeners of `message`. */
function fakePage(frame: string) {
  const posted: { message: unknown; target: string }[] = [];
  const listeners: Listener[] = [];
  const parent = {
    postMessage: (message: unknown, target: string) => posted.push({ message, target }),
  };
  const window: Record<string, unknown> = {
    parent,
    addEventListener: (type: string, listener: Listener) => {
      if (type === "message") {
        listeners.push(listener);
      }
    },
  };
  // The prelude names `window` only: it runs the same in a real page.
  new Function("window", framePrelude(frame))(window);
  const hear = (source: unknown, data: unknown) =>
    listeners.forEach((listener) => listener({ source, data }));
  return { window, parent, posted, hear };
}

const ran = globalThis as { muwFrameRan?: unknown };

afterEach(() => {
  delete ran.muwFrameRan;
});

describe("framePrelude", () => {
  it("gives the page the ReactNativeWebView it expects", () => {
    const page = fakePage("map-1");
    const bridge = page.window.ReactNativeWebView as {
      postMessage(data: unknown): void;
    };
    bridge.postMessage('{"type":"ready"}');
    expect(page.posted).toEqual([
      {
        message: { channel: FRAME_CHANNEL, frame: "map-1", data: '{"type":"ready"}' },
        target: "*",
      },
    ]);
    expect(pageMessageData("map-1", page.posted[0].message)).toBe('{"type":"ready"}');
  });

  it("posts text, whatever the page gave", () => {
    const page = fakePage("map-1");
    const bridge = page.window.ReactNativeWebView as {
      postMessage(data: unknown): void;
    };
    bridge.postMessage(42);
    expect(pageMessageData("map-1", page.posted[0].message)).toBe("42");
  });

  it("runs what the app sends to this frame", () => {
    const page = fakePage("map-1");
    page.hear(page.parent, runMessage("map-1", "globalThis.muwFrameRan = 1 + 1;"));
    expect(ran.muwFrameRan).toBe(2);
  });

  it("runs nothing sent by a window that is not the app's", () => {
    const page = fakePage("map-1");
    page.hear({}, runMessage("map-1", "globalThis.muwFrameRan = true;"));
    expect(ran.muwFrameRan).toBeUndefined();
  });

  it("runs nothing meant for another frame, or not a script", () => {
    const page = fakePage("map-1");
    page.hear(page.parent, runMessage("map-2", "globalThis.muwFrameRan = true;"));
    page.hear(page.parent, { channel: FRAME_CHANNEL, frame: "map-1", run: 7 });
    page.hear(page.parent, { channel: "other", frame: "map-1", run: "0" });
    page.hear(page.parent, null);
    page.hear(page.parent, "globalThis.muwFrameRan = true;");
    expect(ran.muwFrameRan).toBeUndefined();
  });

  it("writes a frame's name so that it cannot close the script tag", () => {
    const prelude = framePrelude('a</script><script>alert("x")');
    expect(prelude).not.toContain("</script>");
    const page = fakePage('a</script><script>alert("x")');
    const bridge = page.window.ReactNativeWebView as {
      postMessage(data: unknown): void;
    };
    bridge.postMessage("hi");
    expect(
      pageMessageData('a</script><script>alert("x")', page.posted[0].message),
    ).toBe("hi");
  });
});

describe("pageMessageData", () => {
  const message = { channel: FRAME_CHANNEL, frame: "map-1", data: "hi" };

  it("reads the text this frame's page sent", () => {
    expect(pageMessageData("map-1", message)).toBe("hi");
  });

  it("refuses another frame's message, another channel's, and what is not text", () => {
    expect(pageMessageData("map-2", message)).toBeNull();
    expect(pageMessageData("map-1", { ...message, channel: "ads" })).toBeNull();
    expect(
      pageMessageData("map-1", { ...message, data: { type: "ready" } }),
    ).toBeNull();
    expect(pageMessageData("map-1", { frame: "map-1", data: "hi" })).toBeNull();
  });

  it("refuses what is not a message at all", () => {
    expect(pageMessageData("map-1", null)).toBeNull();
    expect(pageMessageData("map-1", "hi")).toBeNull();
    expect(pageMessageData("map-1", undefined)).toBeNull();
    expect(pageMessageData("map-1", 3)).toBeNull();
  });
});

describe("withPrelude", () => {
  const script = `<script>${framePrelude("map-1")}</script>`;

  it("puts the prelude first in the head, before the page's own scripts", () => {
    const html =
      '<!doctype html><html><head><script src="map.js"></script></head></html>';
    expect(withPrelude(html, "map-1")).toBe(
      `<!doctype html><html><head>${script}<script src="map.js"></script></head></html>`,
    );
  });

  it("finds a head written with attributes or in capitals", () => {
    expect(withPrelude('<HEAD lang="en"><title>x</title></HEAD>', "map-1")).toBe(
      `<HEAD lang="en">${script}<title>x</title></HEAD>`,
    );
  });

  it("goes before everything in a page without a head", () => {
    expect(withPrelude("<div id='map'></div>", "map-1")).toBe(
      `${script}<div id='map'></div>`,
    );
    // `<header>` is not a head.
    expect(withPrelude("<header>MuW</header>", "map-1")).toBe(
      `${script}<header>MuW</header>`,
    );
  });
});

describe("the sandbox", () => {
  it("lets the page run scripts and keeps it out of the app's origin", () => {
    expect(FRAME_SANDBOX.split(" ")).toEqual(["allow-scripts"]);
    expect(FRAME_SANDBOX).not.toContain("allow-same-origin");
  });
});
