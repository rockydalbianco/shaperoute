import { SHAPES } from "@shaperoute/shared-types";

import { TABLES } from "../i18n/translate";
import { seasonToday } from "./seasonClock";
import {
  type Day,
  dayNumber,
  dayOfNumber,
  easterSunday,
  localDay,
  MOST_FIGURES,
  type Season,
  SEASONS,
  SEASONS_ON,
  seasonOn,
  shownOn,
  spokenText,
  untilLabel,
  WEEK_SHAPES,
  weekShapeOn,
} from "./seasons";

const day = (year: number, month: number, d: number): Day => ({ year, month, day: d });
const TRENTO: [number, number] = [46.067, 11.1215];

function idOn(d: Day): string | null {
  return seasonOn(d, TRENTO)?.id ?? null;
}

describe("the calendar of TASK-595 (the user's choice C1)", () => {
  it.each([
    ["christmas", day(2026, 12, 1), day(2026, 12, 26), day(2026, 11, 30)],
    ["new_year", day(2026, 12, 27), day(2027, 1, 6), day(2027, 1, 7)],
    ["valentine", day(2027, 2, 7), day(2027, 2, 14), day(2027, 2, 15)],
    ["heart_day", day(2027, 9, 22), day(2027, 9, 29), day(2027, 9, 30)],
    ["halloween", day(2027, 10, 24), day(2027, 10, 31), day(2027, 11, 1)],
    ["spring", day(2026, 3, 20), day(2026, 3, 26), day(2026, 3, 27)],
    ["solstice", day(2027, 6, 18), day(2027, 6, 24), day(2027, 6, 25)],
  ])(
    "%s is on from its first day to its last, not the day after",
    (id, first, last, after) => {
      expect(idOn(first)).toBe(id);
      expect(idOn(last)).toBe(id);
      expect(idOn(after)).not.toBe(id);
      expect(idOn(dayOfNumber(dayNumber(first) - 1))).not.toBe(id);
      expect(seasonOn(first, TRENTO)?.until).toEqual(last);
    },
  );

  it("goes over the new year: the 1st of January is still New Year's", () => {
    expect(idOn(day(2027, 1, 1))).toBe("new_year");
    expect(seasonOn(day(2027, 1, 1), TRENTO)?.until).toEqual(day(2027, 1, 6));
    expect(seasonOn(day(2026, 12, 31), TRENTO)?.until).toEqual(day(2027, 1, 6));
  });

  it("knows Easter Sunday, Gregorian", () => {
    expect(easterSunday(2026)).toEqual(day(2026, 4, 5));
    expect(easterSunday(2027)).toEqual(day(2027, 3, 28));
    expect(easterSunday(2028)).toEqual(day(2028, 4, 16));
    expect(easterSunday(2029)).toEqual(day(2029, 4, 1));
    expect(easterSunday(2030)).toEqual(day(2030, 4, 21));
  });

  it("has Easter from the Monday before to Easter Monday", () => {
    expect(idOn(day(2026, 3, 30))).toBe("easter");
    expect(idOn(day(2026, 4, 6))).toBe("easter");
    expect(seasonOn(day(2026, 4, 6), TRENTO)?.until).toEqual(day(2026, 4, 6));
    expect(idOn(day(2026, 3, 29))).toBeNull();
    expect(idOn(day(2026, 4, 7))).toBeNull();
  });

  it("lets Easter win over Spring when they meet (2027)", () => {
    expect(idOn(day(2027, 3, 21))).toBe("spring");
    expect(idOn(day(2027, 3, 22))).toBe("easter");
    expect(idOn(day(2027, 3, 26))).toBe("easter");
  });

  it("never has two seasons on the same day, but Easter and Spring, 2026–2035", () => {
    const start = dayNumber(day(2026, 1, 1));
    const end = dayNumber(day(2035, 12, 31));
    for (let n = start; n <= end; n += 1) {
      const d = dayOfNumber(n);
      const on = SEASONS.filter((s) => seasonOn(d, TRENTO, [s]) !== null).map(
        (s) => s.id,
      );
      if (on.length > 1) {
        expect(on).toEqual(["easter", "spring"]);
      }
    }
  });

  it("has only shapes of the contract, none of those no longer proposed", () => {
    const hidden = ["fox_head", "medal", "bell"];
    for (const season of SEASONS) {
      for (const shape of season.shapes) {
        expect(SHAPES).toContain(shape);
        expect(hidden).not.toContain(shape);
      }
    }
    for (const shape of WEEK_SHAPES) {
      expect(SHAPES).toContain(shape);
    }
  });

  it("has short words in capitals and at most MOST_FIGURES figures a season", () => {
    // Every word below was in the seed of at least 19 cities on 2026-12-08
    // (NOEL 19, JOY 31, GO 28, YES 30, LOVE 27, KISS 33, XOXO 20).
    for (const season of SEASONS) {
      for (const word of season.words) {
        expect(word).toMatch(/^[A-Z]{2,5}$/);
      }
      expect(season.shapes.length + season.words.length).toBeLessThanOrEqual(
        MOST_FIGURES,
      );
      expect(season.shapes.length + season.words.length).toBeGreaterThan(0);
    }
    expect(new Set(SEASONS.map((s) => s.id)).size).toBe(SEASONS.length);
  });

  it("shows a local feast only near its place", () => {
    const local: Season = {
      id: "local",
      title: "LOCAL",
      days: { kind: "dates", from: { month: 6, day: 20 }, to: { month: 6, day: 26 } },
      shapes: ["star"],
      words: [],
      near: [{ centre: TRENTO, radiusM: 20_000 }],
    };
    const levico: [number, number] = [46.0115, 11.3034];
    const milano: [number, number] = [45.4642, 9.19];
    expect(seasonOn(day(2027, 6, 21), levico, [local])?.id).toBe("local");
    expect(seasonOn(day(2027, 6, 21), milano, [local])).toBeNull();
    expect(seasonOn(day(2027, 6, 21), null, [local])).toBeNull();
  });

  it("is on since part A3 (the user's yes of 2026-12-08)", () => {
    expect(SEASONS_ON).toBe(true);
  });
});

describe("the shape of the week (the user's choice C2)", () => {
  it("turns every Monday through WEEK_SHAPES, the same all week", () => {
    const monday = day(2026, 1, 5);
    const m = dayNumber(monday);
    for (let week = 0; week < WEEK_SHAPES.length * 2; week += 1) {
      const shape = WEEK_SHAPES[week % WEEK_SHAPES.length];
      for (let d = 0; d < 7; d += 1) {
        const shown = weekShapeOn(dayOfNumber(m + week * 7 + d));
        expect(shown.shapes).toEqual([shape]);
        expect(shown.until).toEqual(dayOfNumber(m + week * 7 + 6));
      }
    }
  });

  it("turns before the first Monday too", () => {
    const shown = weekShapeOn(day(2026, 1, 4));
    expect(shown.shapes).toEqual([WEEK_SHAPES[WEEK_SHAPES.length - 1]]);
    expect(shown.until).toEqual(day(2026, 1, 4));
  });

  it("is shown between seasons, the season when there is one", () => {
    expect(shownOn(day(2027, 5, 12), TRENTO).title).toBe("SHAPE OF THE WEEK");
    expect(shownOn(day(2027, 5, 12), TRENTO).line).toBe(
      "This week's shape, ready near you.",
    );
    const christmas = shownOn(day(2026, 12, 8), TRENTO);
    expect(christmas.title).toBe("CHRISTMAS");
    expect(christmas.line).toBe("A shape for the season, ready near you.");
  });
});

describe("the days", () => {
  it("reads the phone's own date", () => {
    expect(localDay(new Date(2026, 11, 8, 23, 59))).toEqual(day(2026, 12, 8));
  });

  it("counts days whatever the month", () => {
    expect(dayNumber(day(2027, 3, 1)) - dayNumber(day(2027, 2, 28))).toBe(1);
    expect(dayOfNumber(dayNumber(day(2028, 2, 29)))).toEqual(day(2028, 2, 29));
  });

  it("says until when in the app's language", () => {
    expect(untilLabel(day(2026, 12, 26), "en")).toMatch(/^until .*26/);
  });
});

describe("the texts (the user's choice C3)", () => {
  const texts = [
    ...SEASONS.map((s) => s.title),
    "SHAPE OF THE WEEK",
    "A shape for the season, ready near you.",
    "This week's shape, ready near you.",
    "until {date}",
  ];

  it("never speak of winning, prizes or rankings, in any language", () => {
    const race =
      /\b(win|wins|winner|prize|contest|ranking|leaderboard|vinc|premi|classific|gara|gewinn|preis|rangliste|ganador|premio|concurso|clasificaci|gagn|prix|concours|classement)/i;
    for (const text of texts) {
      expect(text).not.toMatch(race);
      for (const table of Object.values(TABLES)) {
        expect(table[text]).toBeDefined();
        expect(table[text]).not.toMatch(race);
      }
    }
  });
});

test("every test sees the same day, out of every season (jest.setup.ts)", () => {
  expect(seasonToday()).toEqual(day(2027, 5, 12));
  expect(seasonOn(seasonToday(), TRENTO)).toBeNull();
  expect(weekShapeOn(seasonToday()).shapes).toEqual(["fish"]);
});

describe("the names in capitals, as a screen reader says them (TASK-595 part C)", () => {
  const titles = [
    ...SEASONS.map((season) => season.title),
    weekShapeOn(day(2027, 5, 12)).title,
  ];
  const languages = [
    ["en", (text: string) => text],
    ...Object.entries(TABLES).map(
      ([language, table]) => [language, (text: string) => table[text] ?? text] as const,
    ),
  ] as const;

  it.each(languages)(
    "in %s: the same translated name, not in capitals",
    (language, of) => {
      for (const title of titles) {
        const shown = of(title);
        const spoken = spokenText(shown, language);
        // Only the case changes: the same words, nothing new to translate.
        expect(spoken.toLocaleUpperCase(language)).toBe(shown);
        expect(spoken).not.toBe(shown.toLocaleUpperCase(language));
      }
    },
  );

  it("reads as words", () => {
    expect(spokenText("CHRISTMAS", "en")).toBe("Christmas");
    expect(spokenText("VALENTINE'S DAY", "en")).toBe("Valentine's day");
    expect(spokenText("SOLSTIZIO D'ESTATE", "it")).toBe("Solstizio d'estate");
    expect(spokenText("SAN VALENTÍN", "es")).toBe("San valentín");
  });

  it("leaves a text not all in capitals as it is", () => {
    expect(spokenText("Weihnachten", "de")).toBe("Weihnachten");
    expect(spokenText("42", "en")).toBe("42");
  });
});
