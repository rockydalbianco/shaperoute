import lines from "@shaperoute/shared-types/fixtures/ski-resort-lines.json";
import type { SkiResortLine, SkiResortLines } from "@shaperoute/shared-types";
import { act, render, screen } from "@testing-library/react-native";

import { translate } from "../i18n/translate";
import { MAPLIBRE_SCRIPT_SLOT } from "../map/mapPage";
import { ATTRIBUTION } from "../skimode/SeasonMap";
import { DrawingsContext, type DrawingsDoor } from "../social/drawingsDoor";
import { color } from "../theme/tokens";
import { boxOf, buildPistesPage, linesCollection, ResortPistes } from "./ResortPistes";

// «Pistes and lifts» on a resort's page (TASK-549 part F3, ADR-0433): its
// map, with what one's days used in the snow's colour.

jest.mock("react-native-webview");

const LINES = lines as SkiResortLines;
const [LIFT, PISTE, AREA] = LINES.lines as [
  SkiResortLine,
  SkiResortLine,
  SkiResortLine,
];

async function shown(answer: SkiResortLines | null) {
  const skiResortLinesOf = jest.fn(async () => answer);
  await render(
    <DrawingsContext.Provider value={{ skiResortLinesOf } as unknown as DrawingsDoor}>
      <ResortPistes resortId="6a0f3b1c" />
    </DrawingsContext.Provider>,
  );
  await act(async () => {});
  return skiResortLinesOf;
}

test("lines as [lon, lat]; an area as a closed polygon", () => {
  const collection = linesCollection([LIFT, AREA]) as {
    features: {
      properties: unknown;
      geometry: { type: string; coordinates: unknown };
    }[];
  };
  const [lift, area] = collection.features;
  expect(lift!.properties).toEqual({ kind: "lift", done: true });
  expect(lift!.geometry).toEqual({
    type: "LineString",
    coordinates: LIFT.points.map(([lat, lon]) => [lon, lat]),
  });
  expect(area!.geometry.type).toBe("Polygon");
  const ring = (area!.geometry.coordinates as number[][][])[0]!;
  expect(ring[0]).toEqual(ring[ring.length - 1]);
});

test("the box of every point; none without lines", () => {
  const [west, south, east, north] = boxOf(LINES.lines)!;
  expect(west).toBeLessThan(east!);
  expect(south).toBeLessThan(north!);
  expect(boxOf([])).toBeNull();
});

test("the page: MapLibre, done in the snow's colour, the rest faint, the attribution", () => {
  const page = buildPistesPage(color, "en", [LIFT, PISTE]);
  expect(page).toContain(MAPLIBRE_SCRIPT_SLOT);
  expect(page).toContain(JSON.stringify(color.sport.snow));
  expect(page).toContain(JSON.stringify(color.textFaint));
  expect(page).toContain(ATTRIBUTION);
  expect(page).toContain("line-dasharray");
});

test("a name cannot close the page's script", () => {
  // The names are not in the page; the kind is, and the JSON of it is safe.
  const page = buildPistesPage(color, "en", [{ ...PISTE, name: "</script>" }]);
  expect(page).not.toContain("</script><");
});

test("asks for the resort's lines and shows the map with its legend", async () => {
  const asked = await shown(LINES);
  expect(asked).toHaveBeenCalledWith("6a0f3b1c");
  expect(screen.getByRole("header", { name: "Pistes and lifts" })).toBeOnTheScreen();
  expect(
    screen.getByLabelText("Map of the resort's pistes and lifts"),
  ).toBeOnTheScreen();
  expect(screen.getByText("Skied", { includeHiddenElements: true })).toBeTruthy();
  expect(screen.getByText("Not yet", { includeHiddenElements: true })).toBeTruthy();
});

test("a resort whose map MuW does not know, no line, no answer: nothing", async () => {
  await shown({ ...LINES, covered: false });
  expect(screen.queryByTestId("resort-pistes")).toBeNull();
  await shown({ ...LINES, lines: [] });
  expect(screen.queryByTestId("resort-pistes")).toBeNull();
  await shown(null);
  expect(screen.queryByTestId("resort-pistes")).toBeNull();
});

test("«Skied» of the legend is not «Skied» of the end of a day", () => {
  expect(translate("it", "Skied@@pistes")).toBe("Già fatte");
  expect(translate("it", "Skied")).toBe("Sciati");
  expect(translate("fr", "Skied@@pistes")).toBe("Déjà skiées");
});
