import skiSeason from "@shaperoute/shared-types/fixtures/ski-season.json";
import type { SkiSeasonResort } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { saveLanguageChoice } from "../i18n/language";
import { MAPLIBRE_SCRIPT_SLOT } from "../map/mapPage";
import { color } from "../theme/tokens";
import {
  ATTRIBUTION,
  buildSeasonMapPage,
  daysLine,
  parseSeasonMapMessage,
  resortsCollection,
  SeasonMap,
  seasonLine,
} from "./SeasonMap";

// «Where you skied» at the top of «Days» (TASK-549 part D, ADR-0433): a dot
// for each resort of the season, a touch that stops the list at it.

jest.mock("react-native-webview");
const { injectJavaScript } =
  jest.requireMock<typeof import("../../__mocks__/react-native-webview")>(
    "react-native-webview",
  );

const RESORTS = skiSeason.resorts as SkiSeasonResort[];

beforeEach(() => injectJavaScript.mockClear());

async function message(data: unknown) {
  await fireEvent(screen.getByTestId("season-map-view"), "message", {
    nativeEvent: { data: JSON.stringify(data) },
  });
}

test("the resorts as dots with their days", () => {
  expect(resortsCollection(RESORTS)).toMatchObject({
    type: "FeatureCollection",
    features: [
      {
        id: 0,
        properties: { id: "6a0f3b1c", days: "3" },
        geometry: { type: "Point", coordinates: [11.0398, 46.1557] },
      },
      { id: 1 },
      { id: 2 },
    ],
  });
});

test("the page: MapLibre, the dots in the snow's colour, the attribution", () => {
  const page = buildSeasonMapPage(color, "en", RESORTS);
  expect(page).toContain(MAPLIBRE_SCRIPT_SLOT);
  expect(page).toContain(JSON.stringify(color.sport.snow));
  expect(page).toContain(ATTRIBUTION);
  expect(page).toContain("fitBounds");
  expect(page).toContain('"id":"9c41e2d7"');
});

test("an id cannot close the page's script", () => {
  const odd = [{ ...RESORTS[0], id: "</script><b>" } as SkiSeasonResort];
  expect(buildSeasonMapPage(color, "en", odd)).not.toContain("</script><b>");
});

test("the messages of the page", () => {
  expect(parseSeasonMapMessage('{"type":"ready"}')).toEqual({ type: "ready" });
  expect(parseSeasonMapMessage('{"type":"resort","id":"x"}')).toEqual({
    type: "resort",
    id: "x",
  });
  expect(parseSeasonMapMessage('{"type":"resort","id":3}')).toBeNull();
  expect(parseSeasonMapMessage("not json")).toBeNull();
});

test("the lines of the totals", () => {
  expect(daysLine(1, 0)).toBe("1 day · 0 m");
  expect(seasonLine(3, 6, 18400)).toBe("3 resorts · 6 days · 18,400 m");
  expect(seasonLine(1, 2, 500)).toBe("1 resort · 2 days · 500 m");
});

test("the map with its line; a touch on a dot chooses the resort", async () => {
  const onChoose = jest.fn();
  await render(
    <SeasonMap
      resorts={RESORTS}
      days={6}
      verticalM={18400}
      chosen={null}
      onChoose={onChoose}
    />,
  );
  expect(screen.getByRole("header", { name: "Where you skied" })).toBeOnTheScreen();
  expect(
    screen.getByLabelText("Map of the resorts you skied this season"),
  ).toBeOnTheScreen();
  expect(screen.getByTestId("season-map-line")).toHaveTextContent(
    `3 resorts · 6 days · ${(18400).toLocaleString()} m`,
  );
  expect(screen.queryByTestId("season-map-all")).toBeNull();
  await message({ type: "resort", id: "9c41e2d7" });
  expect(onChoose).toHaveBeenCalledWith("9c41e2d7");
});

test("a resort chosen: its dot marked once the map is ready, «Show all resorts»", async () => {
  const onChoose = jest.fn();
  const props = { resorts: RESORTS, days: 6, verticalM: 18400, onChoose };
  const view = await render(<SeasonMap {...props} chosen={null} />);
  await message({ type: "ready" });
  await view.rerender(<SeasonMap {...props} chosen="9c41e2d7" />);
  expect(injectJavaScript).toHaveBeenLastCalledWith(
    expect.stringContaining("window.seasonMap.choose(1)"),
  );
  await fireEvent.press(screen.getByTestId("season-map-all"));
  expect(onChoose).toHaveBeenCalledWith(null);
});

test("no resort yet: the line that says how, no map", async () => {
  await render(
    <SeasonMap
      resorts={[]}
      days={2}
      verticalM={0}
      chosen={null}
      onChoose={jest.fn()}
    />,
  );
  expect(screen.getByTestId("season-map-none")).toHaveTextContent(
    "No resort yet: choose one at the end of a day to see it here.",
  );
  expect(screen.queryByTestId("season-map-view")).toBeNull();
});

test("the metres in the app's language, not the phone's (TASK-539 part B)", () => {
  saveLanguageChoice("it");
  try {
    expect(daysLine(8, 21400)).toBe("8 giornate · 21.400 m");
  } finally {
    saveLanguageChoice("phone");
  }
});
