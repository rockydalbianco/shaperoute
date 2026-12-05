import { act, fireEvent, render, screen, within } from "@testing-library/react-native";

import { t } from "../i18n";
import { profileOf } from "../sports";
import { color } from "../theme/tokens";
import { saveUnitsChoice } from "../units/units";
import { bodyweightSession } from "./bodyweight";
import {
  countsFor,
  DOOR_CHOSEN,
  MARK_OF,
  planSportWord,
  proposalKey,
  SportsDoor,
  sportsOf,
  spreadDays,
} from "./SportsDoor";

// TASK-461 A2 (ADR-0371): «Cosa vuoi allenare?», their days already
// spread out; one sport is enough, the gym chosen at first (TASK-506 B).

test("the door: seven sports to choose, those with a distance in blue", async () => {
  const onToggle = jest.fn();
  await render(<SportsDoor chosen={DOOR_CHOSEN} onToggle={onToggle} />);
  expect(screen.getByTestId("door-gym")).toBeChecked();
  expect(screen.getByTestId("door-body")).not.toBeChecked();
  expect(screen.getByTestId("door-run")).not.toBeChecked();
  expect(
    screen.getByText("Choose one or more. Then we guide you in 5 steps."),
  ).toBeOnTheScreen();
  expect(screen.getByTestId("door-mountain")).toHaveTextContent(/Mountains/);
  expect(screen.getByTestId("door-bike")).toHaveTextContent(/Road, gravel, MTB/);
  await fireEvent.press(screen.getByTestId("door-gym"));
  expect(onToggle).toHaveBeenCalledWith("gym");
});

test("the running door in miles with miles in «Settings» (TASK-560 B)", async () => {
  try {
    await act(async () => saveUnitsChoice("km"));
    await render(<SportsDoor chosen={DOOR_CHOSEN} onToggle={jest.fn()} />);
    expect(screen.getByTestId("door-run")).toHaveTextContent(
      /Toward 5, 10, 21 or 42 km/,
    );
    await act(async () => saveUnitsChoice("mi"));
    await render(<SportsDoor chosen={DOOR_CHOSEN} onToggle={jest.fn()} />);
    expect(screen.getByTestId("door-run")).toHaveTextContent(
      /Toward 3\.1 · 6\.2 · 13\.1 · 26\.2 mi/,
    );
    // Walking and cycling stay as they are.
    expect(screen.getByTestId("door-bike")).toHaveTextContent(/toward 30–150 km/);
  } finally {
    await act(async () => saveUnitsChoice("phone"));
  }
});

test("the days proposed: three of the gym alone, apart", () => {
  expect(countsFor(DOOR_CHOSEN)).toEqual({
    gym: 3,
    body: 0,
    run: 0,
    walk: 0,
    bike: 0,
    swim: 0,
    mountain: 0,
  });
  expect(spreadDays(DOOR_CHOSEN, countsFor(DOOR_CHOSEN))).toMatchObject({
    gym: [1, 3, 5],
    body: [],
    run: [],
  });
});

test("bodyweight and running, as the mockup E0: three and two", () => {
  const both = ["body", "run"] as const;
  expect(countsFor(both)).toMatchObject({ gym: 0, body: 3, run: 2 });
  expect(spreadDays(both, countsFor(both))).toMatchObject({
    body: [1, 3, 5],
    run: [2, 6],
  });
});

test("the gym and bodyweight: two each, apart; with running one run more", () => {
  const all = ["gym", "body", "run"] as const;
  expect(countsFor(all)).toMatchObject({ gym: 2, body: 2, run: 1 });
  expect(spreadDays(all, countsFor(all))).toMatchObject({
    gym: [1, 4],
    body: [2, 6],
    run: [7],
  });
  // Too many days: the week has seven.
  const full = spreadDays(all, {
    gym: 5,
    body: 4,
    run: 4,
    walk: 0,
    bike: 0,
    swim: 0,
    mountain: 0,
  });
  expect(new Set([...full.gym, ...full.body, ...full.run]).size).toBe(
    full.gym.length + full.body.length + full.run.length,
  );
});

test("the first sport with a distance gets two days, each other one", () => {
  const chosen = ["body", "bike", "run"] as const;
  expect(countsFor(chosen)).toMatchObject({ body: 3, bike: 2, run: 1 });
  const spread = spreadDays(chosen, countsFor(chosen));
  expect(spread.body).toEqual([1, 3, 5]);
  expect(spread.bike).toEqual([2, 6]);
  expect(spread.run).toEqual([4]);
});

test("a plan's sports from its days", () => {
  const naming = (text: string) => text;
  expect(
    sportsOf([
      bodyweightSession(0, 1, "tone", "none", naming),
      { day: 2, name: "Easy run", items: [], run: { kind: "easy", distance_m: 5000 } },
    ]),
  ).toEqual(["body", "run"]);
  expect(proposalKey("tone", "bar", ["body", "run"])).toBe("tone|bar|body,run");
});

test("a plan's day of a sport says its word, as «Run · Tue» (TASK-510)", () => {
  expect(planSportWord("run")).toBe(t(profileOf("running").name));
  expect(planSportWord("bike")).toBe(t(profileOf("cycling").name));
  expect(planSportWord("swim")).toBe(t(profileOf("swimming").name));
  expect(planSportWord("mountain")).toBe(t(profileOf("hiking").name));
  expect(MARK_OF.walk).toBe("walking");
  // No emoji left in a line of the plan.
  for (const sport of ["run", "walk", "bike", "swim", "mountain"] as const) {
    expect(planSportWord(sport)).toMatch(/^[\p{L} &]+$/u);
  }
});

test("one colour for every sport chosen: the yellow (TASK-506 D)", async () => {
  await render(<SportsDoor chosen={["gym", "run"]} onToggle={jest.fn()} />);
  for (const sport of ["door-gym", "door-run"]) {
    expect(screen.getByTestId(sport)).toHaveStyle({ borderColor: color.accent });
  }
  // Its square draws the run's line sign (TASK-510), not the emoji.
  expect(
    within(screen.getByTestId("door-run")).getByTestId("sport-icon-running", {
      includeHiddenElements: true,
    }),
  ).toBeOnTheScreen();
});
