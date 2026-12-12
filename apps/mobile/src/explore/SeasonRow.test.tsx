import list from "@shaperoute/shared-types/fixtures/recommended-routes.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AppState, type AppStateStatus, Text } from "react-native";

import type { DrawAgainDoor } from "../feed/drawAgainDoor";
import { saveLanguageChoice } from "../i18n/language";
import type { RecommendedRoute } from "./recommendedRoutes";
import type * as seasonClock from "./seasonClock";
import { AFTER_MIDNIGHT_MS, SEASON_DRAW_M, SeasonRow } from "./SeasonRow";
import type { Day } from "./seasons";

const routes = list.routes as RecommendedRoute[];
const TRENTO: [number, number] = [46.067, 11.1215];
const CHRISTMAS_DAY: Day = { year: 2026, month: 12, day: 8 };
const MAY_DAY: Day = { year: 2027, month: 5, day: 12 };

const card = (route: RecommendedRoute) => (
  <Text key={route.id}>{`card ${route.id}`}</Text>
);

/** One route for each figure asked, named after it. */
function byFigure() {
  return jest.fn((url: RequestInfo | URL) => {
    const figure = new URL(String(url)).searchParams.get("shape");
    const own =
      figure !== null && /^[A-Z]+$/.test(figure)
        ? { shape: null, word: figure, style: "round" }
        : { shape: figure, word: null, style: null };
    return Promise.resolve(
      Response.json({ routes: [{ ...routes[0], ...own, id: figure }] }),
    );
  });
}

test("on a day of Christmas: its name, its last day, its shapes, «Draw it near me»", async () => {
  const fetchFn = byFigure();
  const action = jest.fn();
  const door = jest.fn<ReturnType<DrawAgainDoor>, Parameters<DrawAgainDoor>>(
    () => action,
  );
  await render(
    <SeasonRow
      drawAgainDoor={door}
      apiUrl="http://api"
      near={TRENTO}
      width={300}
      card={card}
      today={CHRISTMAS_DAY}
      fetchFn={fetchFn}
      apiKeyValue={null}
    />,
  );
  expect(await screen.findByText("card christmas_tree")).toBeOnTheScreen();
  expect(screen.getByText("CHRISTMAS")).toBeOnTheScreen();
  expect(screen.getByText(/^until .*26/)).toBeOnTheScreen();
  expect(screen.getByText("A shape for the season, ready near you.")).toBeOnTheScreen();
  const shown = screen
    .getAllByText(/^card /)
    .map((node) => String(node.props.children));
  expect(shown).toEqual([
    "card christmas_tree",
    "card candy_cane",
    "card stocking",
    "card santa_hat",
    "card NOEL",
    "card JOY",
  ]);
  expect(fetchFn).toHaveBeenCalledTimes(6);
  expect(door).toHaveBeenCalledWith({
    shape: "christmas_tree",
    word: null,
    style: null,
    distance_m: SEASON_DRAW_M,
  });
  fireEvent.press(screen.getByTestId("season-draw"));
  expect(action).toHaveBeenCalledTimes(1);
});

test("between seasons: the shape of the week", async () => {
  await render(
    <SeasonRow
      apiUrl="http://api"
      near={TRENTO}
      width={300}
      card={card}
      today={MAY_DAY}
      fetchFn={byFigure()}
      apiKeyValue={null}
    />,
  );
  expect(await screen.findByText("SHAPE OF THE WEEK")).toBeOnTheScreen();
  expect(screen.getByText("This week's shape, ready near you.")).toBeOnTheScreen();
  expect(screen.getAllByText(/^card /)).toHaveLength(1);
});

test("offline: only «Draw it near me»", async () => {
  const fetchFn = jest.fn(() => Promise.reject(new Error("offline")));
  await render(
    <SeasonRow
      drawAgainDoor={() => () => undefined}
      apiUrl="http://api"
      near={TRENTO}
      width={300}
      card={card}
      today={CHRISTMAS_DAY}
      fetchFn={fetchFn}
      apiKeyValue={null}
    />,
  );
  expect(await screen.findByTestId("season-draw")).toBeOnTheScreen();
  expect(screen.queryAllByText(/^card /)).toHaveLength(0);
});

test("no row with nothing to show: offline and «Draw» cannot draw it", async () => {
  const fetchFn = jest.fn(() => Promise.reject(new Error("offline")));
  await render(
    <SeasonRow
      apiUrl="http://api"
      near={TRENTO}
      width={300}
      card={card}
      today={CHRISTMAS_DAY}
      fetchFn={fetchFn}
      apiKeyValue={null}
    />,
  );
  expect(screen.queryByTestId("season-row")).toBeNull();
});

test("no point: no row, and the API is not asked", async () => {
  const fetchFn = byFigure();
  await render(
    <SeasonRow
      drawAgainDoor={() => () => undefined}
      apiUrl="http://api"
      near={null}
      width={300}
      card={card}
      today={CHRISTMAS_DAY}
      fetchFn={fetchFn}
    />,
  );
  expect(screen.queryByTestId("season-row")).toBeNull();
  expect(fetchFn).not.toHaveBeenCalled();
});

describe("the day moves on with the phone's clock (TASK-595 part C)", () => {
  // The phone's clock is the fake timers' own, set in its local time: the
  // test reads the same days in any time zone. `jest.setup.ts` fixes the
  // day of every other test; here the row reads the (fake) clock.
  let listeners: ((next: AppStateStatus) => void)[] = [];
  let looked: jest.SpyInstance;

  beforeEach(() => {
    listeners = [];
    const actual = jest.requireActual<typeof seasonClock>("./seasonClock");
    looked = jest
      .spyOn(jest.requireMock<typeof seasonClock>("./seasonClock"), "seasonToday")
      .mockImplementation(actual.seasonToday);
    jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
      listeners.push(listener as (next: AppStateStatus) => void);
      return {
        remove: () => {
          listeners = listeners.filter((other) => other !== listener);
        },
      } as ReturnType<typeof AppState.addEventListener>;
    });
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  function row() {
    return (
      <SeasonRow
        drawAgainDoor={() => () => undefined}
        apiUrl="http://api"
        near={TRENTO}
        width={300}
        card={card}
        fetchFn={byFigure()}
        apiKeyValue={null}
      />
    );
  }

  test("open past midnight: Christmas ends, the new year begins", async () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 26, 23, 59, 0) });
    await render(row());
    expect(await screen.findByText("CHRISTMAS")).toBeOnTheScreen();
    await act(async () => {
      jest.advanceTimersByTime(60_000 + AFTER_MIDNIGHT_MS);
    });
    expect(await screen.findByText("NEW YEAR")).toBeOnTheScreen();
    expect(screen.queryByText("CHRISTMAS")).toBeNull();
    expect(await screen.findByText("card star")).toBeOnTheScreen();
  });

  test("on Monday the shape of the week changes", async () => {
    // Sunday 2027-05-16, then Monday 2027-05-17: fish, then donut.
    jest.useFakeTimers({ now: new Date(2027, 4, 16, 23, 0, 0) });
    await render(row());
    expect(await screen.findByText("card fish")).toBeOnTheScreen();
    await act(async () => {
      jest.advanceTimersByTime(3_600_000 + AFTER_MIDNIGHT_MS);
    });
    expect(await screen.findByText("card donut")).toBeOnTheScreen();
    expect(screen.queryByText("card fish")).toBeNull();
  });

  test("back in front after midnight, the new day at once", async () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 26, 22, 0, 0) });
    await render(row());
    expect(await screen.findByText("CHRISTMAS")).toBeOnTheScreen();
    // The phone slept: its clock moved, no timer ran.
    jest.setSystemTime(new Date(2026, 11, 27, 8, 0, 0));
    await act(async () => listeners.forEach((listener) => listener("background")));
    expect(screen.getByText("CHRISTMAS")).toBeOnTheScreen();
    await act(async () => listeners.forEach((listener) => listener("active")));
    expect(await screen.findByText("NEW YEAR")).toBeOnTheScreen();
  });

  test("no timer and no listener outlive the row", async () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 26, 23, 59, 0) });
    const { unmount } = await render(row());
    expect(await screen.findByText("CHRISTMAS")).toBeOnTheScreen();
    expect(listeners).toHaveLength(1);
    await unmount();
    expect(listeners).toHaveLength(0);
    // Past midnight, nothing looks at the clock again.
    looked.mockClear();
    await act(async () => {
      jest.advanceTimersByTime(2 * 86_400_000);
    });
    expect(looked).not.toHaveBeenCalled();
  });

  test("a day given by its page sets no timer", async () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 26, 23, 59, 0) });
    await render(
      <SeasonRow
        drawAgainDoor={() => () => undefined}
        apiUrl="http://api"
        near={TRENTO}
        width={300}
        card={card}
        today={MAY_DAY}
        fetchFn={byFigure()}
        apiKeyValue={null}
      />,
    );
    expect(await screen.findByText("SHAPE OF THE WEEK")).toBeOnTheScreen();
    expect(listeners).toHaveLength(0);
    looked.mockClear();
    await act(async () => {
      jest.advanceTimersByTime(2 * 86_400_000);
    });
    expect(looked).not.toHaveBeenCalled();
    expect(screen.getByText("SHAPE OF THE WEEK")).toBeOnTheScreen();
  });
});

describe("the name in capitals is heard as words (TASK-595 part C)", () => {
  afterEach(() => saveLanguageChoice("phone"));

  function christmasRow() {
    return (
      <SeasonRow
        drawAgainDoor={() => () => undefined}
        apiUrl="http://api"
        near={TRENTO}
        width={300}
        card={card}
        today={CHRISTMAS_DAY}
        fetchFn={byFigure()}
        apiKeyValue={null}
      />
    );
  }

  test("in English: «Christmas», its last day", async () => {
    await render(christmasRow());
    expect(await screen.findByText("CHRISTMAS")).toBeOnTheScreen();
    const label = String(screen.getByTestId("season-title").props.accessibilityLabel);
    expect(label).toMatch(/^Christmas, until .*26/);
    expect(label).not.toBe(label.toUpperCase());
    expect(screen.getByRole("header", { name: label })).toBeOnTheScreen();
  });

  test("in Italian: from the same translated name", async () => {
    saveLanguageChoice("it");
    await render(christmasRow());
    expect(await screen.findByText("NATALE")).toBeOnTheScreen();
    const label = String(screen.getByTestId("season-title").props.accessibilityLabel);
    expect(label).toMatch(/^Natale, /);
    expect(label).not.toBe(label.toUpperCase());
  });
});
