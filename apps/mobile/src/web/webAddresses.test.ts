import {
  ADDRESSES,
  type AddressedScreen,
  addressOf,
  HOME,
  landingAt,
  NEEDS_BEFORE,
  NO_ADDRESS,
  pathToPush,
  plainPath,
} from "./webAddresses";

/** `Screen` of App.tsx as it is today, copied: the type is the app's own
 * and this file imports nothing of the app. A screen added there is added
 * here, with its path or among those without one. */
const APP_SCREENS = [
  "choose",
  "map",
  "navigate",
  "finish",
  "explore",
  "run",
  "runFinish",
  "feed",
  "profile",
  "messages",
  "canvas",
  "pickStart",
  "play",
  "skiDays",
  "skiResorts",
  "trainingWorkouts",
  "trainingFood",
  "outings",
  "takeoffs",
  "waterSpots",
  "yogaPractice",
  "matches",
  "stretchRoutines",
  "pilatesSessions",
];

const SCREENS = Object.keys(ADDRESSES) as AddressedScreen[];

describe("ADDRESSES", () => {
  it("gives every screen of the app a path, or names it as without one", () => {
    expect([...SCREENS, ...NO_ADDRESS].sort()).toEqual([...APP_SCREENS].sort());
  });

  it("has one path a screen, written plainly", () => {
    const paths = SCREENS.map((screen) => ADDRESSES[screen]);
    expect(new Set(paths).size).toBe(paths.length);
    for (const path of paths) {
      expect(path).toMatch(/^(\/[a-z]+)+$/);
      expect(plainPath(path)).toBe(path);
    }
  });

  it("names the tabs as the app does", () => {
    expect(ADDRESSES.feed).toBe("/feed");
    expect(ADDRESSES.choose).toBe("/draw");
    expect(ADDRESSES.messages).toBe("/messages");
    expect(ADDRESSES.explore).toBe("/explore");
    expect(ADDRESSES.profile).toBe("/profile");
  });
});

describe("addressOf", () => {
  it("gives a screen its path", () => {
    expect(addressOf("skiDays")).toBe("/ski/days");
    expect(addressOf("trainingWorkouts")).toBe("/training/workouts");
  });

  it("gives none to recording live, nor to what is no screen", () => {
    for (const screen of NO_ADDRESS) {
      expect(addressOf(screen)).toBeNull();
    }
    expect(addressOf("settings")).toBeNull();
    expect(addressOf("")).toBeNull();
    // A name every object has is not a screen.
    expect(addressOf("toString")).toBeNull();
    expect(addressOf("constructor")).toBeNull();
  });
});

describe("plainPath", () => {
  it("drops the query, the fragment and the last slash, in small letters", () => {
    expect(plainPath("/Feed/?from=mail#top")).toBe("/feed");
    expect(plainPath("/ski/days/")).toBe("/ski/days");
    expect(plainPath("/ski//days")).toBe("/ski/days");
    expect(plainPath("draw")).toBe("/draw");
    expect(plainPath(" /draw ")).toBe("/draw");
  });

  it("reads nothing, and a bare slash, as the root", () => {
    expect(plainPath("")).toBe("/");
    expect(plainPath("/")).toBe("/");
    expect(plainPath("///")).toBe("/");
    expect(plainPath("?x=1")).toBe("/");
  });
});

describe("landingAt", () => {
  it("opens home at the site's root", () => {
    expect(landingAt("/")).toEqual({ screen: HOME, path: "/feed", known: true });
    expect(landingAt("")).toEqual({ screen: HOME, path: "/feed", known: true });
  });

  it("opens each screen at its own path", () => {
    for (const screen of SCREENS) {
      if (NEEDS_BEFORE[screen] === undefined) {
        expect(landingAt(ADDRESSES[screen])).toEqual({
          screen,
          path: ADDRESSES[screen],
          known: true,
        });
      }
    }
  });

  it("puts right a path written another way", () => {
    expect(landingAt("/Explore/?city=trento")).toEqual({
      screen: "explore",
      path: "/explore",
      known: true,
    });
  });

  it("opens «Draw» for a screen that needs what came before", () => {
    for (const path of ["/draw/route", "/draw/canvas", "/draw/start"]) {
      expect(landingAt(path)).toEqual({ screen: "choose", path: "/draw", known: true });
    }
  });

  it("brings home a path that is no screen's, and says so", () => {
    for (const path of ["/run", "/navigate", "/settings", "/feed/123", "/dra"]) {
      expect(landingAt(path)).toEqual({ screen: HOME, path: "/feed", known: false });
    }
  });
});

// Until the user chooses what may be shared by a link, an address says
// which page, never whose: no person's id, no chat, nothing personal, in
// the path or after it.
describe("what an address never carries", () => {
  it("is made of fixed words only: no id, no number, no parameter", () => {
    for (const screen of SCREENS) {
      expect(ADDRESSES[screen]).toMatch(/^(\/[a-z]+)+$/);
      expect(ADDRESSES[screen]).not.toMatch(/[0-9:?#=&@%]/);
    }
  });

  it("opens no page for a path with someone's id in it", () => {
    for (const path of ["/profile/4812", "/messages/4812", "/profile/luca"]) {
      expect(landingAt(path)).toEqual({ screen: HOME, path: "/feed", known: false });
    }
  });

  it("writes back a path without what came after it", () => {
    const landing = landingAt("/messages?with=4812&name=Luca#last");
    expect(landing).toEqual({ screen: "messages", path: "/messages", known: true });
    expect(pathToPush("feed", "profile")).toBe("/profile");
  });
});

describe("NEEDS_BEFORE", () => {
  it("sends each screen to one that needs nothing itself", () => {
    for (const screen of Object.values(NEEDS_BEFORE)) {
      expect(NEEDS_BEFORE[screen]).toBeUndefined();
    }
  });
});

describe("pathToPush", () => {
  it("adds the new screen's path, so that back returns", () => {
    expect(pathToPush("feed", "explore")).toBe("/explore");
    expect(pathToPush("choose", "map")).toBe("/draw/route");
    expect(pathToPush("map", "feed")).toBe("/feed");
  });

  it("adds nothing for the same screen, or one without an address", () => {
    expect(pathToPush("feed", "feed")).toBeNull();
    expect(pathToPush("map", "navigate")).toBeNull();
    expect(pathToPush("feed", "settings")).toBeNull();
  });

  it("adds the path on coming back from a screen without an address", () => {
    expect(pathToPush("navigate", "map")).toBe("/draw/route");
  });
});
