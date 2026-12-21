import type { Kept } from "../keptSecrets";
import { KEPT_PREFIX } from "../keptSecrets";
import { memoryFiles } from "../memoryFiles";
import { SESSION_KEY } from "../sessionWatch";

function memory(): Kept & { all: Map<string, string> } {
  const all = new Map<string, string>();
  return {
    all,
    getItem: (key) => all.get(key) ?? null,
    setItem: (key, value) => void all.set(key, value),
    removeItem: (key) => void all.delete(key),
  };
}

type Scope = { localStorage?: Kept };

/** The stand-ins as one page loads them, with what its browser keeps. */
function page(kept: Kept | null) {
  const scope = globalThis as unknown as Scope;
  const before = Object.getOwnPropertyDescriptor(scope, "localStorage");
  if (kept === null) {
    delete scope.localStorage;
  } else {
    Object.defineProperty(scope, "localStorage", { value: kept, configurable: true });
  }
  let loaded!: {
    secrets: typeof import("./expo-secure-store");
    files: typeof import("./expo-file-system");
    legacy: typeof import("./expo-file-system-legacy");
    thisPage: typeof import("../thisPage");
  };
  jest.isolateModules(() => {
    /* eslint-disable @typescript-eslint/no-require-imports */
    loaded = {
      secrets: require("./expo-secure-store"),
      files: require("./expo-file-system"),
      legacy: require("./expo-file-system-legacy"),
      thisPage: require("../thisPage"),
    };
    /* eslint-enable @typescript-eslint/no-require-imports */
  });
  if (before === undefined) {
    delete scope.localStorage;
  } else {
    Object.defineProperty(scope, "localStorage", before);
  }
  return loaded;
}

describe("expo-secure-store in the browser", () => {
  it("keeps what the app gives it in the browser, under the app's prefix", async () => {
    const kept = memory();
    const { secrets } = page(kept);
    expect(secrets.getItem("push.language")).toBeNull();
    await secrets.setItemAsync("push.language", "it");
    expect([...kept.all.entries()]).toEqual([[`${KEPT_PREFIX}push.language`, "it"]]);
    expect(secrets.getItem("push.language")).toBe("it");
    await secrets.deleteItemAsync("push.language");
    expect(kept.all.size).toBe(0);
  });

  it("tells the page after it wrote or removed the session, and for nothing else", async () => {
    const kept = memory();
    const { secrets, thisPage } = page(kept);
    const seen: (string | null)[] = [];
    thisPage.pageOpened({
      files: memoryFiles(),
      // Told after the write: what is kept is already the new.
      ownChange: () => seen.push(kept.getItem(KEPT_PREFIX + SESSION_KEY)),
    });

    await secrets.setItemAsync(SESSION_KEY, '{"user":{"id":7}}');
    expect(seen).toEqual(['{"user":{"id":7}}']);
    await secrets.setItemAsync("push.language", "it");
    await secrets.deleteItemAsync("push.language");
    expect(seen).toHaveLength(1);
    await secrets.deleteItemAsync(SESSION_KEY);
    expect(seen).toEqual(['{"user":{"id":7}}', null]);
  });

  it("tells the page what it wrote, so that nothing has to be read again", async () => {
    const { secrets, thisPage } = page(memory());
    const told = jest.fn();
    thisPage.pageOpened({ files: memoryFiles(), ownChange: told });
    await secrets.setItemAsync(SESSION_KEY, '{"user":{"id":7}}');
    await secrets.deleteItemAsync(SESSION_KEY);
    expect(told.mock.calls).toEqual([
      [{ key: KEPT_PREFIX + SESSION_KEY, newValue: '{"user":{"id":7}}' }],
      [{ key: KEPT_PREFIX + SESSION_KEY, newValue: null }],
    ]);
  });

  it("fails as the keychain does where the browser keeps nothing", async () => {
    const { secrets, thisPage } = page(null);
    const told = jest.fn();
    thisPage.pageOpened({ files: memoryFiles(), ownChange: told });
    expect(secrets.getItem(SESSION_KEY)).toBeNull();
    await expect(secrets.setItemAsync(SESSION_KEY, "x")).rejects.toThrow();
    // Nothing was written: nothing to tell.
    expect(told).not.toHaveBeenCalled();
    await expect(secrets.deleteItemAsync("push.language")).resolves.toBeUndefined();
  });
});

describe("expo-file-system in the browser", () => {
  it("is the page's files, once the page is opened", () => {
    const { files, thisPage } = page(memory());
    const { File, Directory, Paths, UploadType } = files;
    const note = new File(Paths.document, "note.json");
    // Before the opening nothing answers: the app is not loaded yet.
    expect(() => note.exists).toThrow(thisPage.NOT_OPEN);

    const kept = memoryFiles();
    kept.write("file:///document/note.json", "kept");
    thisPage.pageOpened({ files: kept, ownChange: () => {} });
    expect(note.exists).toBe(true);
    expect(note.textSync()).toBe("kept");
    new File(Paths.document, "new.json").write("new");
    expect(kept.text("file:///document/new.json")).toBe("new");
    expect(new Directory(Paths.document).exists).toBe(true);
    expect(UploadType.MULTIPART).toBe(1);
  });
});

describe("expo-file-system/legacy in the browser", () => {
  it("starts no download: the maps kept on a phone are the phone's", async () => {
    const { legacy } = page(memory());
    const download = legacy.createDownloadResumable();
    await expect(download.downloadAsync()).rejects.toThrow(legacy.NOT_IN_THE_BROWSER);
    await expect(download.resumeAsync()).rejects.toThrow(legacy.NOT_IN_THE_BROWSER);
    await expect(download.pauseAsync()).rejects.toThrow(legacy.NOT_IN_THE_BROWSER);
    await expect(download.cancelAsync()).resolves.toBeUndefined();
  });
});
