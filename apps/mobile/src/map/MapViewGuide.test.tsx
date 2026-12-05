import type { LatLon } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { type GuideOnMap, type MapCanvas, MapView } from "./MapView";

// The photo to trace on «Draw on the map» (TASK-347 part E3): the page is
// told of it with the canvas, of each change, and of none when it goes; the
// fingers' moves come back through `onCanvas`.

jest.mock("react-native-webview");
const { injectJavaScript } =
  jest.requireMock<typeof import("../../__mocks__/react-native-webview")>(
    "react-native-webview",
  );

const CORNERS: LatLon[] = [
  [46.005, 10.995],
  [46.005, 11.005],
  [45.995, 11.005],
  [45.995, 10.995],
];
const GUIDE: GuideOnMap = {
  url: "data:image/jpeg;base64,AAAA",
  corners: CORNERS,
  opacity: 0.5,
  adjusting: true,
};

function canvas(guide: GuideOnMap | null = null): MapCanvas {
  return {
    mode: "draw",
    lines: [],
    links: [],
    bendable: [],
    marks: [],
    centre: null,
    shrink: 1,
    grow: 1,
    framing: 0,
    ...(guide === null ? {} : { guide }),
  };
}

function pagePosts(data: string) {
  return fireEvent(screen.getByTestId("map"), "message", { nativeEvent: { data } });
}

function sent(type: string): string[] {
  return injectJavaScript.mock.calls
    .map(([script]) => script as string)
    .filter((script) => script.includes(`"type":"${type}"`));
}

beforeEach(() => injectJavaScript.mockClear());

test("without a photo the page is told nothing of it", async () => {
  await render(
    <MapView start={null} route={null} canvas={canvas()} onError={jest.fn()} />,
  );
  await pagePosts('{"type":"ready"}');
  expect(sent("setGuide")).toEqual([]);
});

test("the photo is told after the canvas, its corners in MapLibre order", async () => {
  await render(
    <MapView start={null} route={null} canvas={canvas(GUIDE)} onError={jest.fn()} />,
  );
  expect(sent("setGuide")).toEqual([]);
  await pagePosts('{"type":"ready"}');
  const scripts = injectJavaScript.mock.calls.map(([script]) => script as string);
  const canvasAt = scripts.findIndex((s) => s.includes('"type":"setCanvas"'));
  const guideAt = scripts.findIndex((s) => s.includes('"type":"setGuide"'));
  expect(canvasAt).toBeGreaterThanOrEqual(0);
  expect(guideAt).toBeGreaterThan(canvasAt);
  expect(sent("setGuide")[0]).toContain('"corners":[[10.995,46.005],[11.005,46.005]');
  expect(sent("setGuide")[0]).toContain('"opacity":0.5,"adjusting":true');
});

test("a change is told again, the same photo is not, and none takes it away", async () => {
  const { rerender } = await render(
    <MapView start={null} route={null} canvas={canvas(GUIDE)} onError={jest.fn()} />,
  );
  await pagePosts('{"type":"ready"}');
  const sameGuideCanvas = { ...canvas(GUIDE), marks: [] };
  await rerender(
    <MapView start={null} route={null} canvas={sameGuideCanvas} onError={jest.fn()} />,
  );
  expect(sent("setGuide")).toHaveLength(1);
  const faint = { ...GUIDE, opacity: 0.3 };
  await rerender(
    <MapView start={null} route={null} canvas={canvas(faint)} onError={jest.fn()} />,
  );
  expect(sent("setGuide")).toHaveLength(2);
  await rerender(
    <MapView start={null} route={null} canvas={canvas()} onError={jest.fn()} />,
  );
  expect(sent("setGuide")[2]).toContain('"guide":null');
});

test("the photo moved by the fingers comes back as degrees of lat and lon", async () => {
  const onCanvas = jest.fn();
  await render(
    <MapView
      start={null}
      route={null}
      canvas={canvas(GUIDE)}
      onCanvas={onCanvas}
      onError={jest.fn()}
    />,
  );
  await pagePosts('{"type":"ready"}');
  await pagePosts('{"type":"guide","by":[0.002,0.001],"factor":1.5}');
  expect(onCanvas).toHaveBeenCalledWith({
    type: "guide",
    by: [0.001, 0.002],
    factor: 1.5,
  });
  await pagePosts('{"type":"guide","by":[0.002,0.001],"factor":0}');
  expect(onCanvas).toHaveBeenCalledTimes(1);
});
