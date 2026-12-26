/** The ready looks as pictures (TASK-699, ADR-0508). */
import type { LatLon } from "@shaperoute/shared-types";
import { render, screen } from "@testing-library/react-native";

import { fitLines } from "../../activities/fitLines";
import type { PostRun } from "../postRun";
import { MAP_CREDIT } from "../videoMap";
import { LOOK_COLOURS, lookFrame } from "./lookModel";
import { laid, LookPicture } from "./LookPicture";

jest.mock("expo-file-system");

const TRACK: LatLon[] = Array.from({ length: 21 }, (_, i): LatLon => [
  46.06 + (i * 50) / 111_195,
  11.12,
]);
const RUN: PostRun = {
  key: "run-1",
  title: "A heart over Trento",
  startedAt: "2026-12-25T09:00:00Z",
  track: TRACK,
  distanceM: 1000,
  durationMs: (5 * 60 + 30) * 1000,
};
const MAP = "data:image/jpeg;base64,AAAA";
const PHOTO = { uri: "data:image/jpeg;base64,BBBB" };

/** The picture is one element for a screen reader: its parts are asked for
 * with the hidden ones. */
const all = { includeHiddenElements: true };

test("«Night map»: the map, the whole line, the words and the credit", async () => {
  await render(
    <LookPicture
      run={RUN}
      look="night"
      format="story"
      width={300}
      username="cleo"
      map={MAP}
    />,
  );
  const { drawing, pad, height } = lookFrame("night", "story", 300);
  expect(screen.getByTestId("look-picture")).toHaveStyle({
    width: 300,
    height,
    backgroundColor: LOOK_COLOURS.night.ground,
  });
  const [whole] = fitLines([TRACK], drawing.width, drawing.height, pad);
  expect(screen.getAllByTestId("look-line", all)).toHaveLength(whole.length);
  expect(screen.getByTestId("look-map", all)).toHaveProp("source", { uri: MAP });
  expect(screen.getByTestId("look-title", all)).toHaveTextContent(
    "A heart over Trento",
  );
  expect(screen.getByTestId("look-name", all)).toHaveTextContent("@cleo");
  expect(screen.getAllByTestId("look-number", all)).toHaveLength(3);
  expect(screen.getByTestId("look-credit", all)).toHaveTextContent(MAP_CREDIT);
  expect(screen.queryByTestId("look-wash", all)).toBeNull();
});

test.each(["night", "print"] as const)(
  "«%s» without its map is on its plain ground, with no credit",
  async (look) => {
    await render(<LookPicture run={RUN} look={look} format="post" width={300} />);
    expect(screen.queryByTestId("look-map", all)).toBeNull();
    expect(screen.queryByTestId("look-credit", all)).toBeNull();
    expect(screen.queryAllByTestId("look-veil", all)).toHaveLength(0);
    expect(screen.getAllByTestId("look-line", all).length).toBeGreaterThan(0);
  },
);

test("«Print»: black on a washed map, with the numbers and the day", async () => {
  await render(
    <LookPicture run={RUN} look="print" format="post" width={300} map={MAP} />,
  );
  expect(screen.getAllByTestId("look-line", all)[0]).toHaveStyle({
    backgroundColor: LOOK_COLOURS.print.line,
  });
  expect(screen.getByTestId("look-wash", all)).toBeTruthy();
  expect(screen.getByText(/1\.00 km · 5:30/, all)).toBeTruthy();
  expect(screen.getByText(/2026/, all)).toBeTruthy();
  expect(screen.getByTestId("look-credit", all)).toBeTruthy();
});

test("«Photo»: the photo, the distance large, the rest beside, no map", async () => {
  await render(
    <LookPicture
      run={RUN}
      look="photo"
      format="story"
      width={300}
      username="cleo"
      map={MAP}
      photo={PHOTO}
    />,
  );
  expect(screen.getByTestId("look-photo", all)).toHaveProp("source", PHOTO);
  expect(screen.getByTestId("look-large", all)).toHaveTextContent("1.00 km");
  expect(screen.getAllByTestId("look-beside", all)).toHaveLength(2);
  expect(screen.queryByTestId("look-title", all)).toBeNull();
  expect(screen.queryByTestId("look-map", all)).toBeNull();
  expect(screen.queryByTestId("look-credit", all)).toBeNull();
});

test("the numbers taken off are gone, and a run with no title has none", async () => {
  await render(
    <LookPicture
      run={{ ...RUN, title: null }}
      look="night"
      format="story"
      width={300}
      shown={["time"]}
    />,
  );
  expect(screen.getAllByTestId("look-number", all)).toHaveLength(1);
  expect(screen.queryByTestId("look-title", all)).toBeNull();
  expect(screen.queryByTestId("look-name", all)).toBeNull();
});

test("a segment turns about its middle, with a round end on each point", () => {
  // From (10, 20) to (10, 60): as fitLines lays it, before it is turned.
  const segment = { left: -10, top: 40, length: 40, angle: 90 };
  const { left, top, width, height, borderRadius } = laid(segment, 8);
  expect([left + width / 2, top + height / 2]).toEqual([10, 40]);
  expect(width).toBe(40 + 2 * borderRadius);
});

test("the edge and each veil are see-through as a whole", async () => {
  await render(
    <LookPicture run={RUN} look="photo" format="post" width={300} photo={PHOTO} />,
  );
  expect(screen.getByTestId("look-edge", all)).toHaveStyle({ opacity: 0.6 });
  const veils = screen.getAllByTestId("look-veil", all);
  expect(veils).toHaveLength(2);
  for (const veil of veils) {
    expect(veil).toHaveStyle({ opacity: LOOK_COLOURS.photo.veil });
  }
});

test("a screen reader hears one picture", async () => {
  await render(
    <LookPicture
      run={RUN}
      look="night"
      format="story"
      width={300}
      username="cleo"
      shown={["distance", "time"]}
    />,
  );
  const label: unknown = screen.getByRole("image").props.accessibilityLabel;
  expect(label).toMatch(/^A heart over Trento, @cleo, 1\.00 km · 5:30, /);
});
