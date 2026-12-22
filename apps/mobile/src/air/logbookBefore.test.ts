import session from "@shaperoute/shared-types/fixtures/session.json";

import { setCurrentOwner } from "../account/currentOwner";
import { NO_SUMS } from "./logbook";
import {
  type BeforeMuw,
  LOGBOOK_BEFORE_FILE,
  MAX_BEFORE_FLIGHTS,
  MAX_BEFORE_HOURS,
  beforeCsvFields,
  beforeFromFields,
  fieldsOf,
  isBeforeMuw,
  phoneBeforeShelf,
  totalWithBefore,
} from "./logbookBefore";
import { BEFORE_MUW_ON } from "./logbookBeforeSwitch";

jest.mock("expo-secure-store", () =>
  jest
    .requireActual<typeof import("../account/testing")>("../account/testing")
    .memorySecureStore(),
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

const HOUR = 3600;

describe("the switch", () => {
  it("is off until the user's yes", () => {
    expect(BEFORE_MUW_ON).toBe(false);
  });
});

describe("isBeforeMuw", () => {
  it("takes whole flights and whole minutes", () => {
    expect(isBeforeMuw({ flights: 340, durationS: 212 * HOUR })).toBe(true);
    expect(isBeforeMuw({ flights: 0, durationS: 60 })).toBe(true);
    expect(isBeforeMuw({ flights: 3, durationS: 0 })).toBe(true);
  });

  it("refuses nothing at all, broken or out-of-bound values", () => {
    expect(isBeforeMuw({ flights: 0, durationS: 0 })).toBe(false);
    expect(isBeforeMuw({ flights: -1, durationS: 60 })).toBe(false);
    expect(isBeforeMuw({ flights: 1.5, durationS: 60 })).toBe(false);
    expect(isBeforeMuw({ flights: 1, durationS: 61 })).toBe(false);
    expect(isBeforeMuw({ flights: MAX_BEFORE_FLIGHTS + 1, durationS: 0 })).toBe(false);
    expect(isBeforeMuw({ flights: 1, durationS: (MAX_BEFORE_HOURS + 1) * HOUR })).toBe(
      false,
    );
    expect(isBeforeMuw({ flights: "3", durationS: 60 })).toBe(false);
    expect(isBeforeMuw({ flights: 3 })).toBe(false);
    expect(isBeforeMuw(null)).toBe(false);
    expect(isBeforeMuw([3, 60])).toBe(false);
    expect(isBeforeMuw(Number.NaN)).toBe(false);
  });
});

describe("beforeFromFields", () => {
  it("reads flights, hours and minutes", () => {
    expect(beforeFromFields("340", "212", "30")).toEqual({
      kind: "some",
      before: { flights: 340, durationS: 212 * HOUR + 30 * 60 },
    });
    expect(beforeFromFields(" 12 ", "", "")).toEqual({
      kind: "some",
      before: { flights: 12, durationS: 0 },
    });
  });

  it("gives none for empty fields or only zeros", () => {
    expect(beforeFromFields("", "", "")).toEqual({ kind: "none" });
    expect(beforeFromFields("0", "0", "00")).toEqual({ kind: "none" });
  });

  it("refuses what is not a whole number within its bound", () => {
    for (const [flights, hours, minutes] of [
      ["-3", "1", "0"],
      ["3.5", "1", "0"],
      ["3,5", "1", "0"],
      ["1e3", "1", "0"],
      ["abc", "1", "0"],
      ["3", "1", "60"],
      [String(MAX_BEFORE_FLIGHTS + 1), "1", "0"],
      ["3", String(MAX_BEFORE_HOURS + 1), "0"],
    ]) {
      expect(beforeFromFields(flights, hours, minutes)).toEqual({ kind: "invalid" });
    }
  });

  it("takes the bounds themselves, and what it gives reads back from the file", () => {
    const form = beforeFromFields(
      String(MAX_BEFORE_FLIGHTS),
      String(MAX_BEFORE_HOURS),
      "59",
    );
    expect(form.kind).toBe("some");
    if (form.kind === "some") {
      expect(isBeforeMuw(form.before)).toBe(true);
    }
  });
});

describe("fieldsOf", () => {
  it("fills the form back with what was written", () => {
    expect(fieldsOf({ flights: 340, durationS: 212 * HOUR + 5 * 60 })).toEqual({
      flights: "340",
      hours: "212",
      minutes: "5",
    });
    expect(fieldsOf(null)).toEqual({ flights: "", hours: "", minutes: "" });
  });

  it("goes round through the form unchanged", () => {
    const before: BeforeMuw = { flights: 7, durationS: 3 * HOUR + 45 * 60 };
    const { flights, hours, minutes } = fieldsOf(before);
    expect(beforeFromFields(flights, hours, minutes)).toEqual({ kind: "some", before });
  });
});

describe("totalWithBefore", () => {
  const total = { flights: 12, durationS: 18 * HOUR, distanceM: 240_500 };

  it("adds flights and time, never distance", () => {
    expect(totalWithBefore(total, { flights: 340, durationS: 212 * HOUR })).toEqual({
      flights: 352,
      durationS: 230 * HOUR,
      distanceM: 240_500,
    });
  });

  it("is the total itself with nothing written", () => {
    expect(totalWithBefore(total, null)).toBe(total);
  });

  it("counts the flights before MuW in an empty logbook too", () => {
    expect(totalWithBefore(NO_SUMS, { flights: 2, durationS: HOUR })).toEqual({
      flights: 2,
      durationS: HOUR,
      distanceM: 0,
    });
  });
});

describe("beforeCsvFields", () => {
  it("fills the date, duration and takeoff columns of the seven", () => {
    expect(
      beforeCsvFields(
        { flights: 340, durationS: 212 * HOUR + 5 * 60 },
        { beforeMuw: "Before MuW", flights: "340 flights" },
      ),
    ).toEqual(["Before MuW", "", "212:05", "", "340 flights", "", ""]);
  });
});

describe("the phone's file", () => {
  const ME = session.user.id;
  const OTHER = ME + 1;

  beforeEach(() => {
    files.clear();
    setCurrentOwner(null);
  });

  afterAll(() => {
    setCurrentOwner(null);
  });

  it("is the account's own: another account never reads it", () => {
    expect(LOGBOOK_BEFORE_FILE).toBe("logbook-before.json");
    setCurrentOwner(ME);
    expect(phoneBeforeShelf.save({ flights: 340, durationS: 212 * HOUR })).toBe(true);
    expect(phoneBeforeShelf.load()).toEqual({ flights: 340, durationS: 212 * HOUR });
    setCurrentOwner(OTHER);
    expect(phoneBeforeShelf.load()).toBeNull();
    setCurrentOwner(ME);
    expect(phoneBeforeShelf.load()).toEqual({ flights: 340, durationS: 212 * HOUR });
  });

  it("forgets it on null", () => {
    setCurrentOwner(ME);
    phoneBeforeShelf.save({ flights: 1, durationS: 60 });
    expect(phoneBeforeShelf.save(null)).toBe(true);
    expect(phoneBeforeShelf.load()).toBeNull();
  });

  it("reads a file that is not one as nothing", () => {
    setCurrentOwner(ME);
    phoneBeforeShelf.save({ flights: 1, durationS: 60 });
    for (const name of [...files.keys()]) {
      files.set(name, JSON.stringify({ flights: -4, durationS: 60 }));
    }
    expect(phoneBeforeShelf.load()).toBeNull();
  });
});
