import list from "@shaperoute/shared-types/fixtures/recommended-routes.json";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import type { DrawAgainDoor } from "../feed/drawAgainDoor";
import type { RecommendedRoute } from "./recommendedRoutes";
import { SEASON_DRAW_M, SeasonRow } from "./SeasonRow";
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
