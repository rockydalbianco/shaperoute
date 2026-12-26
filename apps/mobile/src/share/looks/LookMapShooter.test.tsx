/** The page that takes a look's map (TASK-699): one answer for each asking. */
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { NIGHT } from "../videoStyle";
import type { LookMapShot } from "./lookMap";
import { LOOK_MAP_WAIT_MS, LookMapShooter } from "./LookMapShooter";

jest.mock("expo-file-system");
jest.mock("react-native-webview");
const { injectJavaScript, reload } =
  jest.requireMock<typeof import("../../../__mocks__/react-native-webview")>(
    "react-native-webview",
  );

const PICTURE = "data:image/jpeg;base64,AAAA";
const shotOf = (key: string): LookMapShot => ({
  key,
  width: 300,
  height: 533,
  camera: { center: [11.12, 46.06], zoom: 13 },
  padding: { top: 100, bottom: 100, left: 20, right: 20 },
});
const A = shotOf("a");
const B = shotOf("b");

function page() {
  return screen.getByTestId("look-map-page", { includeHiddenElements: true });
}

function says(message: object) {
  return fireEvent(page(), "message", {
    nativeEvent: { data: JSON.stringify(message) },
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  injectJavaScript.mockClear();
  reload.mockClear();
});

afterEach(() => {
  jest.useRealTimers();
});

test("asks once the page is ready, and hands the picture over", async () => {
  const onPicture = jest.fn();
  await render(<LookMapShooter shot={A} palette={NIGHT} onPicture={onPicture} />);
  expect(injectJavaScript).not.toHaveBeenCalled();
  await says({ type: "ready" });
  expect(injectJavaScript).toHaveBeenCalledTimes(1);
  expect(injectJavaScript.mock.calls[0][0]).toContain('"key":"a"');
  await says({ type: "shot", key: "a", image: PICTURE });
  // The wait ends later: nothing more is said.
  await act(() => jest.advanceTimersByTime(LOOK_MAP_WAIT_MS));
  expect(onPicture.mock.calls).toEqual([["a", PICTURE]]);
});

test("another look asks again, and a late picture of the first is left", async () => {
  const onPicture = jest.fn();
  const { rerender } = await render(
    <LookMapShooter shot={A} palette={NIGHT} onPicture={onPicture} />,
  );
  await says({ type: "ready" });
  await rerender(<LookMapShooter shot={B} palette={NIGHT} onPicture={onPicture} />);
  expect(injectJavaScript).toHaveBeenCalledTimes(2);
  await says({ type: "shot", key: "a", image: PICTURE });
  expect(onPicture).not.toHaveBeenCalled();
  await says({ type: "shot", key: "b", image: PICTURE });
  expect(onPicture.mock.calls).toEqual([["b", PICTURE]]);
});

test.each([
  ["a tile is missing", { type: "miss", key: "a" }],
  ["the page has no map", { type: "error", message: "MapLibre GL JS did not load" }],
])("no picture when %s", async (_, message) => {
  const onPicture = jest.fn();
  await render(<LookMapShooter shot={A} palette={NIGHT} onPicture={onPicture} />);
  await says({ type: "ready" });
  await says(message);
  expect(onPicture.mock.calls).toEqual([["a", null]]);
});

test("a page that never answers is given up on", async () => {
  const onPicture = jest.fn();
  await render(<LookMapShooter shot={A} palette={NIGHT} onPicture={onPicture} />);
  await act(() => jest.advanceTimersByTime(LOOK_MAP_WAIT_MS - 1));
  expect(onPicture).not.toHaveBeenCalled();
  await act(() => jest.advanceTimersByTime(1));
  expect(onPicture.mock.calls).toEqual([["a", null]]);
});

test("a page the phone stopped is loaded again", async () => {
  await render(<LookMapShooter shot={A} palette={NIGHT} onPicture={jest.fn()} />);
  await fireEvent(page(), "contentProcessDidTerminate");
  expect(reload).toHaveBeenCalledTimes(1);
});
