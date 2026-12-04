import type {
  SkiResort,
  SkiResortBoard,
  SkiResortLines,
  SkiResortMine,
} from "@shaperoute/shared-types";
import board from "@shaperoute/shared-types/fixtures/ski-resort-board.json";
import lines from "@shaperoute/shared-types/fixtures/ski-resort-lines.json";
import mine from "@shaperoute/shared-types/fixtures/ski-resort-mine.json";
import resorts from "@shaperoute/shared-types/fixtures/ski-resorts.json";
import weather from "@shaperoute/shared-types/fixtures/ski-resort-weather.json";
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { Linking } from "react-native";

import { answers } from "../account/testing";
import { DrawingsContext, type DrawingsDoor } from "../social/drawingsDoor";
import { elevationsLabel, ResortPage, websiteOf } from "./ResortPage";

jest.mock("react-native-webview");
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

const API = "http://api";
const FULL = resorts.resorts[0] as SkiResort;
const BARE = resorts.resorts[1] as SkiResort;

function page(resort: SkiResort, onBack = jest.fn()) {
  // The next 24 hours and the next 7 days (TASK-549 part F2) ask each.
  const fetchFn: jest.Mock = answers(
    { status: 200, body: weather },
    { status: 200, body: weather },
  );
  return (
    <ResortPage
      resort={resort}
      apiUrl={API}
      onBack={onBack}
      fetchFn={fetchFn}
      apiKey={null}
    />
  );
}

test("the altitudes once with their unit, one, or none", () => {
  expect(elevationsLabel(FULL, "km")).toBe("1,200–2,500 m");
  expect(elevationsLabel({ ...FULL, max_elevation_m: 1200 }, "km")).toBe("1,200 m");
  expect(elevationsLabel({ ...FULL, min_elevation_m: null }, "km")).toBe("2,500 m");
  expect(elevationsLabel(BARE, "km")).toBeNull();
});

test("only a web address opens as the website", () => {
  expect(websiteOf(FULL)).toBe("https://alpebianca.example/");
  expect(websiteOf({ ...FULL, website: "javascript:alert(1)" })).toBeNull();
  expect(websiteOf(BARE)).toBeNull();
});

test("the page has the lifts, the pistes by difficulty, the weather and the credits", async () => {
  await render(page(FULL));
  expect(screen.getByText("Alpe Bianca")).toBeOnTheScreen();
  expect(screen.getByText("Trentino-Alto Adige")).toBeOnTheScreen();
  expect(screen.getByTestId("lifts")).toHaveTextContent("24Lifts");
  expect(screen.getByTestId("pistes")).toHaveTextContent("117.8 kmPistes");
  expect(screen.getByTestId("elevations")).toHaveTextContent("1,200–2,500 m");
  const difficulties = within(screen.getByTestId("difficulties"));
  // From the easiest, only those the resort has.
  expect(
    difficulties.getAllByText(/^[A-Z]/).map((text) => text.props.children),
  ).toEqual(["Easy", "Intermediate", "Advanced", "Freeride"]);
  expect(difficulties.getByText("35.9 km")).toBeOnTheScreen();
  expect(await screen.findByTestId("weather-base")).toBeOnTheScreen();
  expect(
    screen.getByText(
      "Weather: MET Norway (CC BY 4.0) · Resorts: OpenSkiMap.org, © OpenStreetMap contributors",
    ),
  ).toBeOnTheScreen();
});

test("the website opens in the browser; «Back» goes back", async () => {
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  const onBack = jest.fn();
  await render(page(FULL, onBack));
  await fireEvent.press(screen.getByTestId("resort-website"));
  expect(open).toHaveBeenCalledWith("https://alpebianca.example/");
  await fireEvent.press(screen.getByTestId("resort-back"));
  expect(onBack).toHaveBeenCalled();
  open.mockRestore();
});

test("a resort with little known shows what there is", async () => {
  await render(page(BARE));
  expect(screen.getByTestId("lifts")).toHaveTextContent("3Lifts");
  expect(screen.queryByTestId("difficulties")).toBeNull();
  expect(screen.queryByTestId("elevations")).toBeNull();
  expect(screen.queryByTestId("resort-website")).toBeNull();
  expect(await screen.findByTestId("resort-weather")).toBeOnTheScreen();
});

test("beside the name, its icon from MuW's server; without one, MuW's sign", async () => {
  const { rerender } = await render(page(FULL));
  expect(screen.getByTestId(`resort-icon-${FULL.id}`).props.source.uri).toBe(
    `${API}${FULL.icon_url}`,
  );
  await rerender(page(BARE));
  expect(
    screen.getByTestId(`resort-sign-${BARE.id}`, { includeHiddenElements: true }),
  ).toBeTruthy();
});

test("under the next 24 hours, the next 7 days; then one's own days there", async () => {
  const skiResortMineOf = jest.fn(async () => mine as SkiResortMine);
  await render(
    <DrawingsContext.Provider value={{ skiResortMineOf } as unknown as DrawingsDoor}>
      {page(FULL)}
    </DrawingsContext.Provider>,
  );
  expect(await screen.findByTestId("resort-days")).toBeOnTheScreen();
  expect(await screen.findByTestId("resort-mine")).toBeOnTheScreen();
  expect(skiResortMineOf).toHaveBeenCalledWith(FULL.id);
});

test("then the map of its pistes and lifts, and the season's leaderboard", async () => {
  const skiResortLinesOf = jest.fn(async () => lines as SkiResortLines);
  const skiResortBoardOf = jest.fn(async () => board as SkiResortBoard);
  await render(
    <DrawingsContext.Provider
      value={{ skiResortLinesOf, skiResortBoardOf } as unknown as DrawingsDoor}
    >
      {page(FULL)}
    </DrawingsContext.Provider>,
  );
  expect(await screen.findByTestId("resort-pistes")).toBeOnTheScreen();
  expect(await screen.findByTestId("resort-board")).toBeOnTheScreen();
  expect(skiResortLinesOf).toHaveBeenCalledWith(FULL.id);
  expect(skiResortBoardOf).toHaveBeenCalledWith(
    FULL.id,
    expect.any(String),
    expect.any(String),
  );
});
