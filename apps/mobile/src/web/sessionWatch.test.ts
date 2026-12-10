/// <reference types="node" />

import { readFileSync } from "fs";
import { join } from "path";

import { KEPT_PREFIX } from "./keptSecrets";
import { OWED_KEY } from "./owedSignOut";
import {
  mustStartAgain,
  SESSION_KEY,
  type StorageChange,
  watchSession,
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

describe("what another page wrote", () => {
  it("starts this page again when the session is another person's", () => {
    expect(mustStartAgain(wrote(KEPT_SESSION, session(7), session(8)))).toBe(true);
  });

  it("starts it again when the person signed out, or somebody signed in", () => {
    expect(mustStartAgain(wrote(KEPT_SESSION, session(7), null))).toBe(true);
    expect(mustStartAgain(wrote(KEPT_SESSION, null, session(7)))).toBe(true);
  });

  it("changes nothing when the same person's session is written again", () => {
    expect(mustStartAgain(wrote(KEPT_SESSION, session(7), session(7, "ada.l")))).toBe(
      false,
    );
  });

  it("starts it again whenever who is kept is not known for sure", () => {
    // A session that does not read is nobody known, before or after.
    expect(mustStartAgain(wrote(KEPT_SESSION, "{", session(7)))).toBe(true);
    expect(mustStartAgain(wrote(KEPT_SESSION, session(7), "{"))).toBe(true);
    expect(mustStartAgain(wrote(KEPT_SESSION, "{", "{"))).toBe(true);
    expect(mustStartAgain(wrote(KEPT_SESSION, "{", null))).toBe(true);
    expect(mustStartAgain(wrote(KEPT_SESSION, null, null))).toBe(true);
  });

  it("starts it again when the mark of a sign-out owed appears, or goes", () => {
    expect(mustStartAgain(wrote(OWED_KEY, null, "1"))).toBe(true);
    // Taken away: paid by another page, or removed by hand. Either way
    // this page reads again what the browser keeps.
    expect(mustStartAgain(wrote(OWED_KEY, "1", null))).toBe(true);
    expect(mustStartAgain(wrote(OWED_KEY, "1", "2"))).toBe(true);
    expect(mustStartAgain(wrote(OWED_KEY, "1", "1"))).toBe(false);
  });

  it("starts it again for an event that does not read", () => {
    const odd = (change: object): StorageChange => change as StorageChange;
    expect(mustStartAgain(odd({}))).toBe(true);
    expect(mustStartAgain(odd({ key: 7, oldValue: null, newValue: null }))).toBe(true);
    expect(mustStartAgain(odd({ key: "theme", oldValue: 1, newValue: "x" }))).toBe(
      true,
    );
    expect(mustStartAgain(odd({ key: "theme", oldValue: "x" }))).toBe(true);
  });

  it("starts it again when everything kept was emptied", () => {
    expect(mustStartAgain(wrote(null, null, null))).toBe(true);
  });

  it("ignores every other key, the bare name of the session too", () => {
    expect(mustStartAgain(wrote("muw.kept.shaperoute.push-token", "a", "b"))).toBe(
      false,
    );
    expect(mustStartAgain(wrote(SESSION_KEY, session(7), session(8)))).toBe(false);
    expect(mustStartAgain(wrote("theme", "dark", "light"))).toBe(false);
  });
});

describe("watchSession", () => {
  function page() {
    let heard: ((change: StorageChange) => void) | null = null;
    const startAgain = jest.fn();
    const stop = watchSession({
      listen(handler) {
        heard = handler;
        return () => {
          heard = null;
        };
      },
      startAgain,
    });
    return {
      startAgain,
      stop,
      listening: () => heard !== null,
      tell: (change: StorageChange) => heard?.(change),
    };
  }

  it("starts the page again once, and listens no more", () => {
    const { startAgain, tell, listening } = page();
    tell(wrote("theme", "dark", "light"));
    expect(startAgain).not.toHaveBeenCalled();
    expect(listening()).toBe(true);

    tell(wrote(KEPT_SESSION, session(7), session(8)));
    expect(startAgain).toHaveBeenCalledTimes(1);
    expect(listening()).toBe(false);
    tell(wrote(KEPT_SESSION, session(8), null));
    expect(startAgain).toHaveBeenCalledTimes(1);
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

  it("stops when told to", () => {
    const { startAgain, stop, tell, listening } = page();
    stop();
    expect(listening()).toBe(false);
    tell(wrote(null, null, null));
    expect(startAgain).not.toHaveBeenCalled();
  });
});

it("writes nothing of a session anywhere: no log, no address", () => {
  const source = readFileSync(join(__dirname, "sessionWatch.ts"), "utf8");
  expect(source).not.toMatch(/console\.|location|history\.|fetch\(|setItem|document\./);
});

it("names the session's key as account/sessionStore.ts does", () => {
  const store = readFileSync(
    join(__dirname, "..", "account", "sessionStore.ts"),
    "utf8",
  );
  expect(store).toContain(`const SESSION_KEY = "${SESSION_KEY}";`);
});
