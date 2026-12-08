import {
  adsShownOnWeb,
  isHiddenOnWeb,
  PHONE_ONLY,
  WEB_ADS_ON,
  WEB_SIGN_IN,
} from "./hiddenOnWeb";

describe("PHONE_ONLY", () => {
  it("is the list the user confirmed, each part once", () => {
    expect([...PHONE_ONLY].sort()).toEqual([
      "contacts",
      "deviceFeel",
      "health",
      "liveRecording",
      "offlineMaps",
      "push",
      "updates",
      "watch",
    ]);
    expect(new Set(PHONE_ONLY).size).toBe(PHONE_ONLY.length);
  });
});

describe("isHiddenOnWeb", () => {
  it("hides every phone-only part in the browser", () => {
    for (const part of PHONE_ONLY) {
      expect(isHiddenOnWeb(part, "web")).toBe(true);
    }
  });

  it("hides nothing on a phone", () => {
    for (const part of PHONE_ONLY) {
      expect(isHiddenOnWeb(part, "ios")).toBe(false);
      expect(isHiddenOnWeb(part, "android")).toBe(false);
    }
  });
});

describe("adverts in the browser", () => {
  it("are off", () => {
    expect(WEB_ADS_ON).toBe(false);
    expect(adsShownOnWeb("web")).toBe(false);
  });

  it("would follow the switch in the browser, and never speak for a phone", () => {
    expect(adsShownOnWeb("web", true)).toBe(true);
    expect(adsShownOnWeb("ios", true)).toBe(false);
    expect(adsShownOnWeb("android", true)).toBe(false);
  });
});

describe("signing in from the browser", () => {
  it("is by email and password only, for now", () => {
    expect(WEB_SIGN_IN).toEqual(["email"]);
  });
});
