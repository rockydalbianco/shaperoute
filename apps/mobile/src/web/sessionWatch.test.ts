/// <reference types="node" />

import { readFileSync } from "fs";
import { join } from "path";

import { type Kept, KEPT_PREFIX, keptSecrets } from "./keptSecrets";
import { OWED_KEY, owedSignOut } from "./owedSignOut";
import {
  afterHeard,
  afterOwn,
  mustStartAgain,
  noLongerShown,
  SESSION_KEY,
  type Shown,
  type StorageChange,
  watchSession,
  whatIsKept,
  whoIsKept,
} from "./sessionWatch";

const KEPT_SESSION = KEPT_PREFIX + SESSION_KEY;

const session = (id: number, username: string = "ada"): string =>
  JSON.stringify({ token: "kept-by-the-browser", user: { id, username } });

const wrote = (
  key: string | null,
  oldValue: string | null,
  newValue: string | null,
): StorageChange => ({ key, oldValue, newValue });

const shows = (who: number | null, owed: boolean = false): Shown => ({ who, owed });

function memory(): Kept & { all: Map<string, string> } {
  const all = new Map<string, string>();
  return {
    all,
    getItem: (key) => all.get(key) ?? null,
    setItem: (key, value) => void all.set(key, value),
    removeItem: (key) => void all.delete(key),
  };
}

function refusing(): Kept {
  const refuse = (): never => {
    throw new Error("SecurityError");
  };
  return { getItem: refuse, setItem: refuse, removeItem: refuse };
}

describe("whose session the browser keeps", () => {
  it("is the user's id", () => {
    expect(whoIsKept(session(7))).toBe(7);
  });

  it("is nobody's when nothing is kept, or it does not read", () => {
    for (const kept of [
      null,
      "",
      "{",
      "7",
      "null",
      "[]",
      '{"user":{}}',
      '{"user":{"id":"7"}}',
    ]) {
      expect(whoIsKept(kept)).toBeNull();
    }
  });
});

describe("what the browser keeps now", () => {
  it("is read where keptSecrets and owedSignOut write it", async () => {
    const kept = memory();
    expect(whatIsKept(kept)).toEqual({ who: null, owed: false });
    await keptSecrets(kept).setItemAsync(SESSION_KEY, session(7));
    expect(whatIsKept(kept)).toEqual({ who: 7, owed: false });
    owedSignOut(kept).owe();
    await keptSecrets(kept).deleteItemAsync(SESSION_KEY);
    expect(whatIsKept(kept)).toEqual({ who: null, owed: true });
  });

  it("is unknown without a store, or with one that throws", () => {
    expect(whatIsKept(null)).toBeNull();
    expect(whatIsKept(refusing())).toBeNull();
  });
});

describe("what another page wrote, against who this page shows", () => {
  it("starts this page again when the session kept is not of who it shows", () => {
    expect(mustStartAgain(wrote(KEPT_SESSION, session(7), session(8)), shows(7))).toBe(
      true,
    );
    expect(mustStartAgain(wrote(KEPT_SESSION, null, session(8)), shows(null))).toBe(
      true,
    );
  });

  it("looks at who the page shows, not at the event's «before»", () => {
    // C1: this page shows 7 and missed that 8 signed in; 8's session is
    // written again. Before and after are the same person: still wrong.
    expect(mustStartAgain(wrote(KEPT_SESSION, session(8), session(8)), shows(7))).toBe(
      true,
    );
    // And the other way: the event's «before» is somebody else, but what
    // is kept now is who the page shows.
    expect(mustStartAgain(wrote(KEPT_SESSION, session(8), session(7)), shows(7))).toBe(
      false,
    );
  });

  it("changes nothing when the session of who it shows is written again", () => {
    expect(
      mustStartAgain(wrote(KEPT_SESSION, session(7), session(7, "ada.l")), shows(7)),
    ).toBe(false);
  });

  it("starts it again whenever who is kept is not known for sure", () => {
    expect(mustStartAgain(wrote(KEPT_SESSION, session(7), null), shows(7))).toBe(true);
    expect(mustStartAgain(wrote(KEPT_SESSION, session(7), "{"), shows(7))).toBe(true);
    expect(mustStartAgain(wrote(KEPT_SESSION, "{", null), shows(null))).toBe(true);
    expect(mustStartAgain(wrote(KEPT_SESSION, null, null), shows(null))).toBe(true);
    // A page that could not read what it shows knows nothing.
    expect(mustStartAgain(wrote(KEPT_SESSION, session(7), session(7)), null)).toBe(
      true,
    );
  });

  it("starts it again when the mark of a sign-out owed is written where the page read none", () => {
    expect(mustStartAgain(wrote(OWED_KEY, null, "1"), shows(7))).toBe(true);
    expect(mustStartAgain(wrote(OWED_KEY, null, "1"), shows(null))).toBe(true);
    expect(mustStartAgain(wrote(OWED_KEY, null, "1"), null)).toBe(true);
    // As the page read it: written again, or back to what it was.
    expect(mustStartAgain(wrote(OWED_KEY, "1", "1"), shows(null, true))).toBe(false);
    expect(mustStartAgain(wrote(OWED_KEY, "1", null), shows(7))).toBe(false);
  });

  it("does not start it again when the mark goes: that sign-out was answered (C3)", () => {
    expect(mustStartAgain(wrote(OWED_KEY, "1", null), shows(null, true))).toBe(false);
    expect(mustStartAgain(wrote(OWED_KEY, "1", null), shows(7, true))).toBe(false);
    // A page that could not read what it shows knows nothing: again.
    expect(mustStartAgain(wrote(OWED_KEY, "1", null), null)).toBe(true);
  });

  it("after a mark went the page owes none: the next one is a new one", () => {
    const went = wrote(OWED_KEY, "1", null);
    expect(afterHeard(went, shows(null, true))).toEqual(shows(null));
    expect(afterHeard(went, shows(7, true))).toEqual(shows(7));
    expect(afterHeard(went, null)).toBeNull();
    // Anything else leaves what the page shows as it read it.
    expect(afterHeard(wrote(OWED_KEY, "1", "1"), shows(null, true))).toEqual(
      shows(null, true),
    );
    expect(afterHeard(wrote("theme", "dark", null), shows(7, true))).toEqual(
      shows(7, true),
    );
    expect(afterHeard(wrote(KEPT_SESSION, session(7), null), shows(7, true))).toEqual(
      shows(7, true),
    );
  });

  it("starts it again when everything kept was emptied", () => {
    expect(mustStartAgain(wrote(null, null, null), shows(7))).toBe(true);
    expect(mustStartAgain(wrote(null, null, null), shows(null))).toBe(true);
  });

  it("starts it again for an event that does not read", () => {
    const odd = (change: object): StorageChange => change as StorageChange;
    expect(mustStartAgain(odd({}), shows(7))).toBe(true);
    expect(
      mustStartAgain(odd({ key: 7, oldValue: null, newValue: null }), shows(7)),
    ).toBe(true);
    expect(
      mustStartAgain(odd({ key: "theme", oldValue: 1, newValue: "x" }), shows(7)),
    ).toBe(true);
    expect(mustStartAgain(odd({ key: "theme", oldValue: "x" }), shows(7))).toBe(true);
  });

  it("ignores every other key, the bare name of the session too", () => {
    for (const shown of [shows(7), shows(null), null]) {
      expect(
        mustStartAgain(wrote("muw.kept.shaperoute.push-token", "a", "b"), shown),
      ).toBe(false);
      expect(mustStartAgain(wrote(SESSION_KEY, session(7), session(8)), shown)).toBe(
        false,
      );
      expect(mustStartAgain(wrote("theme", "dark", "light"), shown)).toBe(false);
    }
  });
});

describe("a page shown again", () => {
  it("still shows what the browser keeps: nothing to do", () => {
    expect(noLongerShown(shows(7), shows(7))).toBe(false);
    expect(noLongerShown(shows(null), shows(null))).toBe(false);
    expect(noLongerShown(shows(null, true), shows(null, true))).toBe(false);
  });

  it("no longer does when somebody else is kept, or nobody, or somebody", () => {
    expect(noLongerShown(shows(7), shows(8))).toBe(true);
    expect(noLongerShown(shows(7), shows(null))).toBe(true);
    expect(noLongerShown(shows(null), shows(7))).toBe(true);
  });

  it("no longer does when a sign-out owed came", () => {
    expect(noLongerShown(shows(7), shows(7, true))).toBe(true);
    expect(noLongerShown(shows(null), shows(null, true))).toBe(true);
  });

  it("still does when a sign-out owed went: it was answered (C3)", () => {
    expect(noLongerShown(shows(null, true), shows(null))).toBe(false);
    expect(noLongerShown(shows(7, true), shows(7))).toBe(false);
    // Whoever is kept now still counts.
    expect(noLongerShown(shows(null, true), shows(8))).toBe(true);
  });

  it("no longer does when what is kept cannot be read any more, or can now", () => {
    expect(noLongerShown(shows(7), null)).toBe(true);
    expect(noLongerShown(null, shows(7))).toBe(true);
    expect(noLongerShown(null, shows(null))).toBe(true);
  });

  it("is not started again for ever where nothing could ever be read", () => {
    expect(noLongerShown(null, null)).toBe(false);
  });
});

describe("what this page wrote itself (A2b review, 5)", () => {
  it("is who it shows from now, whatever the browser keeps at that moment", () => {
    expect(
      afterOwn({ key: KEPT_SESSION, newValue: session(8) }, shows(7, true)),
    ).toEqual(shows(8, true));
    expect(afterOwn({ key: KEPT_SESSION, newValue: null }, shows(7))).toEqual(
      shows(null),
    );
    expect(afterOwn({ key: KEPT_SESSION, newValue: "{" }, shows(7))).toEqual(
      shows(null),
    );
  });

  it("is the sign-out it owes, or owes no more", () => {
    expect(afterOwn({ key: OWED_KEY, newValue: "1700000000000" }, shows(7))).toEqual(
      shows(7, true),
    );
    expect(afterOwn({ key: OWED_KEY, newValue: null }, shows(7, true))).toEqual(
      shows(7),
    );
  });

  it("changes nothing for any other key, nor where nothing could be read", () => {
    expect(afterOwn({ key: "theme", newValue: "dark" }, shows(7))).toEqual(shows(7));
    expect(afterOwn({ key: KEPT_SESSION, newValue: session(8) }, null)).toBeNull();
  });
});

describe("watchSession", () => {
  function page(kept: Kept | null = memory()) {
    let heard: ((change: StorageChange) => void) | null = null;
    let back: (() => void) | null = null;
    const startAgain = jest.fn();
    const watch = watchSession({
      kept,
      listen(handler) {
        heard = handler;
        return () => {
          heard = null;
        };
      },
      shownAgain(handler) {
        back = handler;
        return () => {
          back = null;
        };
      },
      startAgain,
    });
    return {
      ...watch,
      startAgain,
      watching: () => heard !== null || back !== null,
      tell: (change: StorageChange) => heard?.(change),
      comeBack: () => back?.(),
    };
  }

  function signedIn(id: number): Kept & { all: Map<string, string> } {
    const kept = memory();
    kept.setItem(KEPT_SESSION, session(id));
    return kept;
  }

  it("starts the page again once, and watches no more", () => {
    const { startAgain, tell, comeBack, watching } = page(signedIn(7));
    tell(wrote("theme", "dark", "light"));
    tell(wrote(KEPT_SESSION, session(7), session(7, "ada.l")));
    expect(startAgain).not.toHaveBeenCalled();
    expect(watching()).toBe(true);

    tell(wrote(KEPT_SESSION, session(7), session(8)));
    expect(startAgain).toHaveBeenCalledTimes(1);
    expect(watching()).toBe(false);
    tell(wrote(KEPT_SESSION, session(8), null));
    comeBack();
    expect(startAgain).toHaveBeenCalledTimes(1);
  });

  it("brought back by «Back», starts again when somebody else signed in meanwhile", () => {
    // C1: set aside, the page heard nothing of what the other tab did.
    const kept = signedIn(7);
    const { startAgain, comeBack } = page(kept);
    comeBack();
    expect(startAgain).not.toHaveBeenCalled();

    kept.removeItem(KEPT_SESSION);
    kept.setItem(KEPT_SESSION, session(8));
    comeBack();
    expect(startAgain).toHaveBeenCalledTimes(1);
  });

  it("brought back, starts again when the person signed out meanwhile, or owes it", () => {
    const out = signedIn(7);
    const first = page(out);
    out.removeItem(KEPT_SESSION);
    first.comeBack();
    expect(first.startAgain).toHaveBeenCalledTimes(1);

    const owing = signedIn(7);
    const second = page(owing);
    owing.setItem(OWED_KEY, "1");
    second.comeBack();
    expect(second.startAgain).toHaveBeenCalledTimes(1);
  });

  it("is not started again by a sign-out answered elsewhere, and hears the next one (C3)", () => {
    // Opened while another tab's sign-out was on its way: nobody shown,
    // one owed.
    const kept = memory();
    kept.setItem(OWED_KEY, "1");
    const { startAgain, tell, comeBack, watching } = page(kept);

    kept.removeItem(OWED_KEY);
    tell(wrote(OWED_KEY, "1", null));
    comeBack();
    expect(startAgain).not.toHaveBeenCalled();
    expect(watching()).toBe(true);

    // The page owes none now: a mark written after is a new sign-out.
    kept.setItem(OWED_KEY, "1");
    tell(wrote(OWED_KEY, null, "1"));
    expect(startAgain).toHaveBeenCalledTimes(1);
  });

  it("set aside while a sign-out was answered, comes back as it was, and sees the next one", () => {
    const kept = memory();
    kept.setItem(OWED_KEY, "1");
    const { startAgain, comeBack } = page(kept);

    kept.removeItem(OWED_KEY);
    comeBack();
    expect(startAgain).not.toHaveBeenCalled();

    kept.setItem(OWED_KEY, "1");
    comeBack();
    expect(startAgain).toHaveBeenCalledTimes(1);
  });

  it("a session opened since the sign-out still starts the page again", () => {
    const kept = memory();
    kept.setItem(OWED_KEY, "1");
    const { startAgain, tell } = page(kept);
    kept.removeItem(OWED_KEY);
    tell(wrote(OWED_KEY, "1", null));
    kept.setItem(KEPT_SESSION, session(8));
    tell(wrote(KEPT_SESSION, null, session(8)));
    expect(startAgain).toHaveBeenCalledTimes(1);
  });

  it("after missing a change, an event that says «the same as before» does not excuse it", () => {
    const kept = signedIn(7);
    const { startAgain, tell } = page(kept);
    kept.setItem(KEPT_SESSION, session(8));
    tell(wrote(KEPT_SESSION, session(8), session(8, "bob.b")));
    expect(startAgain).toHaveBeenCalledTimes(1);
  });

  it("does not take the page's own sign-in or sign-out for another's", () => {
    const kept = memory();
    const { startAgain, comeBack, ownChange, tell } = page(kept);
    // This page signs in: the browser sends it no event for its own write.
    kept.setItem(KEPT_SESSION, session(7));
    ownChange();
    comeBack();
    tell(wrote(KEPT_SESSION, session(7), session(7, "ada.l")));
    expect(startAgain).not.toHaveBeenCalled();
    // Told nothing, it would have started again: it showed nobody.
    const untold = page(memory());
    untold.tell(wrote(KEPT_SESSION, null, session(7)));
    expect(untold.startAgain).toHaveBeenCalledTimes(1);
  });

  it("starts the page again when the event cannot even be looked at", () => {
    const { startAgain, tell } = page();
    const throwing = {
      get key(): string {
        throw new Error("SecurityError");
      },
    } as StorageChange;
    tell(throwing);
    expect(startAgain).toHaveBeenCalledTimes(1);
  });

  it("where the browser keeps nothing readable, comes back without starting again", () => {
    for (const kept of [null, refusing()]) {
      const { startAgain, comeBack } = page(kept);
      comeBack();
      comeBack();
      expect(startAgain).not.toHaveBeenCalled();
    }
  });

  it("starts again when a store that read at opening throws on coming back", () => {
    let closed = false;
    const inner = signedIn(7);
    const kept: Kept = {
      ...inner,
      getItem(key) {
        if (closed) {
          throw new Error("SecurityError");
        }
        return inner.getItem(key);
      },
    };
    const { startAgain, comeBack } = page(kept);
    closed = true;
    comeBack();
    expect(startAgain).toHaveBeenCalledTimes(1);
  });

  it("stops when told to", () => {
    const kept = signedIn(7);
    const { startAgain, stop, tell, comeBack, watching } = page(kept);
    stop();
    expect(watching()).toBe(false);
    kept.removeItem(KEPT_SESSION);
    tell(wrote(null, null, null));
    comeBack();
    expect(startAgain).not.toHaveBeenCalled();
  });

  it("takes what the page says it wrote, not what the browser keeps by then (A2b review, 5)", () => {
    const kept = signedIn(7);
    const { ownChange, tell, comeBack, startAgain } = page(kept);
    // This page signs 8 in; before it says so another tab has signed 9 in.
    kept.setItem(KEPT_SESSION, session(9));
    ownChange({ key: KEPT_SESSION, newValue: session(8) });
    // The other tab's change still comes as another's.
    tell(wrote(KEPT_SESSION, session(8), session(9)));
    expect(startAgain).toHaveBeenCalledTimes(1);

    const again = page(signedIn(7));
    again.ownChange({ key: OWED_KEY, newValue: "1700000000000" });
    again.comeBack();
    expect(again.startAgain).not.toHaveBeenCalled();
    expect(comeBack).toBeDefined();
  });

  it("reads everything again when it is told nothing, or could read nothing before", () => {
    const kept = signedIn(7);
    const told = page(kept);
    kept.setItem(KEPT_SESSION, session(8));
    told.ownChange();
    told.comeBack();
    expect(told.startAgain).not.toHaveBeenCalled();

    // Nothing could be read at opening; now it can.
    let broken = true;
    const store = memory();
    const flaky: Kept = {
      getItem: (key) => {
        if (broken) {
          throw new Error("SecurityError");
        }
        return store.getItem(key);
      },
      setItem: store.setItem,
      removeItem: store.removeItem,
    };
    const late = page(flaky);
    broken = false;
    store.setItem(KEPT_SESSION, session(7));
    late.ownChange({ key: KEPT_SESSION, newValue: session(7) });
    late.comeBack();
    expect(late.startAgain).not.toHaveBeenCalled();
  });
});

it("writes nothing of a session anywhere: no log, no address", () => {
  const source = readFileSync(join(__dirname, "sessionWatch.ts"), "utf8");
  expect(source).not.toMatch(
    /console\.|location\.|history\.|fetch\(|setItem\(|document\./,
  );
});

it("names the session's key as account/sessionStore.ts does", () => {
  const store = readFileSync(
    join(__dirname, "..", "account", "sessionStore.ts"),
    "utf8",
  );
  expect(store).toContain(`const SESSION_KEY = "${SESSION_KEY}";`);
});
