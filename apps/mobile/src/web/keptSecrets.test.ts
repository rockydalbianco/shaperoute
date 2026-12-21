import { browserKept, type Kept, KEPT_PREFIX, keptSecrets } from "./keptSecrets";

function memory(): Kept & { all: Map<string, string> } {
  const all = new Map<string, string>();
  return {
    all,
    getItem: (key) => all.get(key) ?? null,
    setItem: (key, value) => void all.set(key, value),
    removeItem: (key) => void all.delete(key),
  };
}

describe("keptSecrets", () => {
  it("keeps, reads at once and forgets, as the keychain's calls do", async () => {
    const kept = memory();
    const store = keptSecrets(kept);
    expect(store.getItem("shaperoute.session")).toBeNull();
    await store.setItemAsync("shaperoute.session", '{"user":1}');
    expect(store.getItem("shaperoute.session")).toBe('{"user":1}');
    // Under the app's own prefix, beside whatever else the page keeps.
    expect(KEPT_PREFIX).toBe("muw.kept.");
    expect([...kept.all.keys()]).toEqual(["muw.kept.shaperoute.session"]);
    await store.deleteItemAsync("shaperoute.session");
    expect(store.getItem("shaperoute.session")).toBeNull();
    // Forgetting what is not there is no failure.
    await expect(store.deleteItemAsync("shaperoute.session")).resolves.toBeUndefined();
  });

  it("neither reads nor removes what the page keeps under the bare name", async () => {
    const kept = memory();
    kept.setItem("shaperoute.session", "somebody else's");
    const store = keptSecrets(kept);
    expect(store.getItem("shaperoute.session")).toBeNull();
    await store.setItemAsync("shaperoute.session", "ours");
    await store.deleteItemAsync("shaperoute.session");
    expect([...kept.all.entries()]).toEqual([
      ["shaperoute.session", "somebody else's"],
    ]);
  });

  it("keeps each key apart", async () => {
    const store = keptSecrets(memory());
    await store.setItemAsync("a", "1");
    await store.setItemAsync("b", "2");
    await store.deleteItemAsync("a");
    expect([store.getItem("a"), store.getItem("b")]).toEqual([null, "2"]);
  });

  it("rejects what the browser has no room for, as a keychain that refuses", async () => {
    const full: Kept = {
      ...memory(),
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    await expect(keptSecrets(full).setItemAsync("a", "1")).rejects.toThrow(
      "QuotaExceededError",
    );
  });

  it("where the page may keep nothing, reads nothing and says it kept nothing", async () => {
    const store = keptSecrets(null);
    expect(store.getItem("a")).toBeNull();
    await expect(store.setItemAsync("a", "1")).rejects.toThrow();
    await expect(store.deleteItemAsync("a")).resolves.toBeUndefined();
  });
});

describe("browserKept", () => {
  it("is the browser's localStorage", () => {
    const kept = memory();
    expect(browserKept({ localStorage: kept })).toBe(kept);
  });

  it("is null without one, and where touching it throws", () => {
    expect(browserKept({})).toBeNull();
    const closed = {
      get localStorage(): Kept {
        throw new Error("SecurityError");
      },
    };
    expect(browserKept(closed)).toBeNull();
  });
});
