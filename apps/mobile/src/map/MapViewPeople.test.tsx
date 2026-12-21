import type { LatLon } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { MapView } from "./MapView";
import type { PersonLine } from "./messages";

// Who was there at a group outing (TASK-612 part B): the page is told of
// the lines once it is ready, framed with the route and the start; of none
// when they go; of nothing when there never were any.

jest.mock("react-native-webview");
const { injectJavaScript } =
  jest.requireMock<typeof import("../../__mocks__/react-native-webview")>(
    "react-native-webview",
  );

const TRENTO: LatLon = [46.0671, 11.1214];
const LEVICO: LatLon = [46.0122, 11.2986];
const PERGINE: LatLon = [46.0636, 11.2379];

function pagePosts(data: string) {
  return fireEvent(screen.getByTestId("map"), "message", { nativeEvent: { data } });
}

/** The messages of one type sent to the page, in order. */
function sent(type: string): string[] {
  return injectJavaScript.mock.calls
    .map(([script]) => script as string)
    .filter((script) => script.includes(`"type":"${type}"`));
}

const PEOPLE: PersonLine[] = [
  { line: [TRENTO, LEVICO], colour: "#111111" },
  { line: [TRENTO, PERGINE], colour: "#222222" },
];

beforeEach(() => {
  injectJavaScript.mockClear();
});

test("without anybody the page is told nothing", async () => {
  await render(<MapView start={TRENTO} route={null} onError={jest.fn()} />);
  await pagePosts('{"type":"ready"}');
  expect(sent("showPeople")).toEqual([]);
});

test("the lines wait for the page, then come after the route, framed with it", async () => {
  const route: LatLon[] = [TRENTO, LEVICO];
  await render(
    <MapView start={TRENTO} route={route} people={PEOPLE} onError={jest.fn()} />,
  );
  expect(sent("showPeople")).toEqual([]);
  await pagePosts('{"type":"ready"}');
  const scripts = injectJavaScript.mock.calls.map(([script]) => script as string);
  const people = scripts.findIndex((one) => one.includes('"type":"showPeople"'));
  const shownRoute = scripts.findIndex((one) => one.includes('"type":"showRoute"'));
  expect(people).toBeGreaterThan(shownRoute);
  expect(sent("showPeople")[0]).toContain('"colour":"#222222"');
  // Framed on the two lines, the route and the start: [lng, lat].
  expect(sent("showPeople")[0]).toContain(`"frame":[[[${TRENTO[1]},${TRENTO[0]}],`);
});

test("none after some clears them", async () => {
  const { rerender } = await render(
    <MapView start={TRENTO} route={null} people={PEOPLE} onError={jest.fn()} />,
  );
  await pagePosts('{"type":"ready"}');
  await rerender(
    <MapView start={TRENTO} route={null} people={[]} onError={jest.fn()} />,
  );
  expect(sent("showPeople")).toHaveLength(2);
  expect(sent("showPeople")[1]).toContain('"lines":[]');
});
