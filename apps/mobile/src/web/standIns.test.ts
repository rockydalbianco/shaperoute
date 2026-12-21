/// <reference types="node" />

import { existsSync, readdirSync, readFileSync, statSync } from "fs";
import { dirname, join, relative, sep } from "path";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { standIns } = require("./standIns") as {
  standIns: Readonly<Record<string, string>>;
};
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { webResolver } = require("./webResolver") as {
  webResolver: (
    map: Readonly<Record<string, string>>,
  ) => (context: unknown, name: string, platform: string | null) => unknown;
};

const APP = join(__dirname, "..", "..");
const SHIMS = join(__dirname, "shims");

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      return sourceFiles(path);
    }
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

/** Every name a file imports or requires. */
function asked(path: string): string[] {
  const text = readFileSync(path, "utf8");
  return [
    ...text.matchAll(/\bfrom\s+"([^"]+)"/g),
    ...text.matchAll(/\bimport\s+"([^"]+)"/g),
    ...text.matchAll(/\b(?:require|import)\(\s*"([^"]+)"\s*\)/g),
  ].map((match) => match[1] ?? "");
}

/**
 * The app as a phone runs it: everything but the browser's own files,
 * which are `src/web` and the files Metro picks for the browser alone by
 * their name (`TabBar.web.tsx`).
 */
const PHONE_FILES = [
  join(APP, "App.tsx"),
  join(APP, "index.ts"),
  ...sourceFiles(join(APP, "src")).filter(
    (path) =>
      !relative(APP, path).startsWith(join("src", "web") + sep) &&
      !/\.web\.tsx?$/.test(path),
  ),
];

describe("the stand-ins of the packages only a phone has", () => {
  it("are files that exist, each in src/web/shims", () => {
    expect(Object.keys(standIns).length).toBeGreaterThan(0);
    for (const [name, file] of Object.entries(standIns)) {
      expect({ name, there: existsSync(file) }).toEqual({ name, there: true });
      expect(relative(SHIMS, file)).not.toMatch(/^\.\./);
    }
  });

  it("and every file of src/web/shims stands in for a package", () => {
    const used = new Set(Object.values(standIns).map((file) => relative(SHIMS, file)));
    const there = readdirSync(SHIMS).filter((name) => !/\.test\.tsx?$/.test(name));
    expect(there.filter((name) => !used.has(name))).toEqual([]);
  });

  it("are for packages the app does import", () => {
    const imported = new Set(PHONE_FILES.flatMap(asked));
    expect(Object.keys(standIns).filter((name) => !imported.has(name))).toEqual([]);
  });

  it("cover every path inside a package that has one (C4)", () => {
    // `expo-file-system/legacy` is not `expo-file-system`: a name is
    // matched whole, so each path the app imports wants a line of its own.
    const packages = Object.keys(standIns).filter(
      (name) => !Object.keys(standIns).some((other) => name.startsWith(`${other}/`)),
    );
    const inside = [...new Set(PHONE_FILES.flatMap(asked))].filter((name) =>
      packages.some((one) => name.startsWith(`${one}/`)),
    );
    expect(inside.filter((name) => !(name in standIns)).sort()).toEqual([]);
  });

  it("give the browser the stand-in, and a phone the package as it was", () => {
    const resolveRequest = webResolver(standIns);
    const onward = jest.fn(() => ({ type: "sourceFile", filePath: "/the/package.js" }));
    const context = { resolveRequest: onward };
    for (const [name, file] of Object.entries(standIns)) {
      expect(resolveRequest(context, name, "web")).toEqual({
        type: "sourceFile",
        filePath: file,
      });
      for (const platform of ["ios", "android", null]) {
        expect(resolveRequest(context, name, platform)).toEqual({
          type: "sourceFile",
          filePath: "/the/package.js",
        });
      }
    }
    expect(onward).toHaveBeenCalledTimes(Object.keys(standIns).length * 3);
  });
});

/**
 * The browser's files are for the browser. Until part A2b nothing loaded
 * them at all; now one file does, the browser's own entry, and Metro's
 * configuration reads the map above. A phone runs neither: its entry is
 * `index.ts`, and no file reached from there may ask for anything of
 * `src/web`, or for the browser's entry.
 */
describe("on the phone", () => {
  it("no file of the app loads anything of src/web, nor the browser's entry", () => {
    const WEB = join("src", "web");
    const isTheBrowsers = (where: string): boolean =>
      where === WEB || where.startsWith(WEB + sep) || /^index\.web(\.ts)?$/.test(where);
    const users = PHONE_FILES.filter((path) =>
      asked(path)
        .filter((name) => name.startsWith("."))
        .some((name) => isTheBrowsers(relative(APP, join(dirname(path), name)))),
    ).map((path) => relative(APP, path));
    expect(users).toEqual([]);
  });

  it("no file of the app asks by name for a file that is the browser's alone", () => {
    // `./TabBar` is the phone's bar on a phone; only `./TabBar.web`,
    // written out, would bring the browser's into its bundle.
    const users = PHONE_FILES.filter((path) =>
      asked(path).some((name) => /\.web(\.tsx?)?$/.test(name)),
    ).map((path) => relative(APP, path));
    expect(users).toEqual([]);
  });

  it("a file that is the browser's alone stands beside the phone's it takes the place of", () => {
    const browsers = sourceFiles(join(APP, "src")).filter((path) =>
      /\.web\.tsx?$/.test(path),
    );
    expect(browsers.map((path) => relative(APP, path))).toEqual([
      join("src", "tabs", "TabBar.web.tsx"),
    ]);
    for (const path of browsers) {
      expect(existsSync(path.replace(/\.web(\.tsx?)$/, "$1"))).toBe(true);
    }
  });

  it("the phone's entry is not the browser's", () => {
    const names = asked(join(APP, "index.ts"));
    expect(names.some((name) => /web/.test(name))).toBe(false);
  });

  it("the browser's entry is the one door to src/web", () => {
    const entry = join(APP, "index.web.ts");
    expect(existsSync(entry)).toBe(true);
    expect(asked(entry).filter((name) => name.startsWith("./src/web/"))).toEqual([
      "./src/web/openPage",
    ]);
  });
});
