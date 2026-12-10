/// <reference types="node" />

type Resolution = { type: string; filePath?: string };
type Context = {
  originModulePath: string;
  resolveRequest: jest.Mock<Resolution, [Context, string, string | null | undefined]>;
};
type Resolver = (
  context: Context,
  moduleName: string,
  platform: string | null | undefined,
) => Resolution;

// Metro's configuration is CommonJS, and so is what it calls.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { webResolver } = require("./webResolver.js") as {
  webResolver(standIns: Record<string, string>, next?: Resolver | null): Resolver;
};

const STAND_INS = {
  "expo-file-system": "/app/src/web/shims/expo-file-system.ts",
  "react-native-webview": "/app/src/web/shims/react-native-webview.tsx",
};

/** Metro's own resolver, played: it says what it was asked. */
function metro(): { context: Context; asked: unknown[][] } {
  const asked: unknown[][] = [];
  const context: Context = {
    originModulePath: "/app/src/gpx/saveGpx.ts",
    resolveRequest: jest.fn((given, moduleName, platform) => {
      asked.push([given, moduleName, platform]);
      return { type: "sourceFile", filePath: `/metro/${platform}/${moduleName}.js` };
    }),
  };
  return { context, asked };
}

describe("for iOS and Android", () => {
  it("hands every request to Metro's own resolver, exactly as it came", () => {
    const resolve = webResolver(STAND_INS);
    for (const platform of ["ios", "android", null, undefined, "WEB", "native"]) {
      for (const name of [
        "expo-file-system",
        "react-native-webview",
        "react",
        "./local",
      ]) {
        const { context, asked } = metro();
        const resolution = resolve(context, name, platform);
        expect(asked).toEqual([[context, name, platform]]);
        expect(asked[0]?.[0]).toBe(context);
        // And Metro's answer is given back untouched: the very object.
        expect(resolution).toBe(context.resolveRequest.mock.results[0]?.value);
      }
    }
  });
});

describe("for the browser", () => {
  it("answers a phone-only package with its stand-in, without asking Metro", () => {
    const resolve = webResolver(STAND_INS);
    const { context } = metro();
    expect(resolve(context, "expo-file-system", "web")).toEqual({
      type: "sourceFile",
      filePath: "/app/src/web/shims/expo-file-system.ts",
    });
    expect(context.resolveRequest).not.toHaveBeenCalled();
  });

  it("leaves everything else to Metro", () => {
    const resolve = webResolver(STAND_INS);
    for (const name of [
      "react",
      "expo-file-system/next",
      "./expo-file-system",
      "constructor",
      "__proto__",
      "toString",
      "hasOwnProperty",
    ]) {
      const { context, asked } = metro();
      expect(resolve(context, name, "web")).toEqual({
        type: "sourceFile",
        filePath: `/metro/web/${name}.js`,
      });
      expect(asked).toEqual([[context, name, "web"]]);
    }
  });

  it("with no stand-ins changes nothing at all", () => {
    const { context, asked } = metro();
    webResolver({})(context, "expo-file-system", "web");
    expect(asked).toEqual([[context, "expo-file-system", "web"]]);
  });
});

describe("a configuration that already had a resolver", () => {
  it("goes on to that one, not past it", () => {
    const before = jest.fn<Resolution, Parameters<Resolver>>(() => ({ type: "empty" }));
    const resolve = webResolver(STAND_INS, before);
    const { context } = metro();
    expect(resolve(context, "expo-file-system", "ios")).toEqual({ type: "empty" });
    expect(resolve(context, "react", "web")).toEqual({ type: "empty" });
    expect(before.mock.calls).toEqual([
      [context, "expo-file-system", "ios"],
      [context, "react", "web"],
    ]);
    expect(context.resolveRequest).not.toHaveBeenCalled();
    // Its own stand-ins still come first in the browser.
    expect(resolve(context, "react-native-webview", "web").filePath).toBe(
      "/app/src/web/shims/react-native-webview.tsx",
    );
  });
});
