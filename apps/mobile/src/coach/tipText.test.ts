import { saveLanguageChoice } from "../i18n/language";
import { saveUnitsChoice } from "../units/units";
import type { RuleId, Tip } from "./rules";
import { tipText } from "./tipText";

function tip(rule: RuleId, more: Partial<Tip> = {}): Tip {
  return { rule, group: 1, values: {}, ...more };
}

const EVERY: RuleId[] = [
  "P1",
  "P1bw",
  "P2",
  "P3",
  "P4",
  "P4hi",
  "P5",
  "P6",
  "C1",
  "C2",
  "C3",
  "T1",
  "T3",
  "T4",
  "T5",
];

test.each(EVERY)("%s says something, with its study, and no mark left over", (rule) => {
  const text = tipText(
    tip(rule, {
      exercise: "bench_press",
      muscle: "chest",
      values: {
        kg: 62.5,
        old: 60,
        min: 8,
        min2: 5,
        max2: 7,
        n: 3,
        sets: 7,
        day: 1,
        hours: 30,
        km: 20,
        pct: 40,
        weeks: 6,
        score: 52,
        days: 21,
      },
    }),
    "en",
  );
  for (const line of [text.title, text.body, text.why]) {
    expect(line.length).toBeGreaterThan(0);
    expect(line).not.toMatch(/[{}]/);
  }
  expect(text.why).toMatch(/^Why: .+ (19|20)\d\d$/);
});

test("adding weight: the new load, the old one, where the reps start again", () => {
  const text = tipText(
    tip("P1", {
      exercise: "bench_press",
      values: { kg: 62.5, old: 60, min: 8 },
      change: { plan: "p", exercise: "bench_press", deltaKg: 2.5 },
    }),
    "en",
  );
  expect(text.title).toBe("Bench press: 62.5 kg");
  expect(text.body).toBe(
    "You did all your reps at 60 kg twice in a row. Add weight and start again from 8 reps.",
  );
  expect(text.why).toBe("Why: Double progression · ACSM 2009");
  expect(text.apply).toBe("Apply to plan");
});

test("sets for a muscle: a capital at the start, small letters after; the day on the button", () => {
  const text = tipText(
    tip("P4", {
      muscle: "chest",
      exercise: "bench_press",
      values: { n: 3, sets: 7, day: 3 },
      change: { plan: "p", exercise: "bench_press", deltaSets: 3 },
    }),
    "en",
  );
  expect(text.title).toBe("Add 3 sets for chest");
  expect(text.body).toBe(
    "Chest got 7 sets this week. Around 10 a week builds muscle better.",
  );
  expect(text.apply).toBe("Add to Wed");
});

test("a tip that does not change the plan has no «Apply»", () => {
  expect(tipText(tip("C2", { values: { pct: 60 } }), "en").apply).toBeNull();
  // P4 without an exercise of the plans to add the sets to.
  expect(
    tipText(tip("P4", { muscle: "lats", values: { n: 4, sets: 6 } }), "en").apply,
  ).toBeNull();
});

test("strength days: one and more", () => {
  expect(tipText(tip("T5", { values: { n: 1 } }), "en").body).toBe(
    "1 strength day this week. Two a week keep muscles and bones strong.",
  );
  expect(tipText(tip("T5", { values: { n: 0 } }), "en").body).toBe(
    "0 strength days this week. Two a week keep muscles and bones strong.",
  );
});

describe("in the units of «Settings» (TASK-571 part C)", () => {
  afterEach(() => {
    saveUnitsChoice("phone");
    saveLanguageChoice("phone");
  });

  const adding = tip("P1", {
    exercise: "bench_press",
    values: { kg: 62.5, old: 60, min: 8 },
  });

  test("with kilometres the loads and the week's running read as before", () => {
    saveUnitsChoice("km");
    expect(tipText(adding, "en").title).toBe("Bench press: 62.5 kg");
    expect(
      tipText(
        tip("P2", { exercise: "bench_press", values: { kg: 57.5, min: 8 } }),
        "en",
      ).title,
    ).toBe("Bench press: 57.5 kg");
    expect(tipText(tip("C1", { values: { km: 20, pct: 40 } }), "en").title).toBe(
      "Keep 20 km this week",
    );
  });

  test("with miles a load to add says pounds, the old one too", () => {
    saveUnitsChoice("mi");
    const text = tipText(adding, "en");
    expect(text.title).toBe("Bench press: 137.8 lb");
    expect(text.body).toBe(
      "You did all your reps at 132.3 lb twice in a row. Add weight and start again from 8 reps.",
    );
    expect(
      tipText(
        tip("P2", { exercise: "bench_press", values: { kg: 57.5, min: 8 } }),
        "en",
      ).title,
    ).toBe("Bench press: 126.8 lb");
  });

  test("with miles the week's running says miles", () => {
    saveUnitsChoice("mi");
    expect(tipText(tip("C1", { values: { km: 20, pct: 40 } }), "en").title).toBe(
      "Keep 12.4 mi this week",
    );
  });

  test("in Italian the pounds take a comma", () => {
    saveUnitsChoice("mi");
    saveLanguageChoice("it");
    expect(tipText(adding, "it").body).toBe(
      "Hai fatto tutte le ripetizioni con 132,3 lb due volte di fila. Aumenta il peso e riparti da 8 ripetizioni.",
    );
  });
});

test("one set is one set, and French says none as one too (TASK-590 A)", () => {
  const one = tipText(tip("P4", { muscle: "chest", values: { n: 1, sets: 1 } }), "en");
  expect(one.title).toBe("Add 1 set for chest");
  expect(one.body).toBe(
    "Chest got 1 set this week. Around 10 a week builds muscle better.",
  );
  saveLanguageChoice("fr");
  const none = tipText(
    tip("P4", { muscle: "chest", values: { n: 10, sets: 0 } }),
    "fr",
  );
  expect(none.body).toMatch(/^.+ : 0 série cette semaine\./);
  saveLanguageChoice("phone");
});
