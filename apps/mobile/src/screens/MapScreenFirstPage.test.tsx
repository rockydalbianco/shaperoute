import { act, render, screen } from "@testing-library/react-native";
import { useEffect } from "react";
import { Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { forgetFirstPage, introStarts, markFirstPage } from "../intro/firstPage";
import { MapScreen } from "./MapScreen";

// The map behind another page waits for the end of the launch animation
// (TASK-536): under the animation, building it held the app for most of a
// second. On the map's own page it is there at once, and once built it
// stays, so it never reloads. Without the animation (the app's own tests)
// nothing waits.

const INSETS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

let mounts = 0;
function Map() {
  useEffect(() => {
    mounts += 1;
  }, []);
  return <Text testID="map">map</Text>;
}

function page(active: boolean) {
  return (
    <SafeAreaProvider initialMetrics={INSETS}>
      <MapScreen map={<Map />} active={active} onBack={jest.fn()} mapError={null}>
        <Text>card</Text>
      </MapScreen>
    </SafeAreaProvider>
  );
}

beforeEach(() => {
  mounts = 0;
  forgetFirstPage();
  introStarts();
});

afterAll(() => {
  forgetFirstPage();
});

test("behind another page, the map is not built during the launch animation", async () => {
  await render(page(false));
  expect(screen.queryByTestId("map")).toBeNull();
  expect(mounts).toBe(0);
});

test("the map is built as soon as the animation ends", async () => {
  await render(page(false));
  await act(() => {
    markFirstPage();
  });
  expect(screen.getByTestId("map")).toBeTruthy();
  expect(mounts).toBe(1);
});

test("on the map's own page, the map is there at once", async () => {
  await render(page(true));
  expect(screen.getByTestId("map")).toBeTruthy();
  expect(mounts).toBe(1);
});

test("once built, the map stays when its page goes behind another", async () => {
  const view = await render(page(true));
  await view.rerender(page(false));
  expect(screen.getByTestId("map")).toBeTruthy();
  await act(() => {
    markFirstPage();
  });
  expect(mounts).toBe(1);
});

test("opened after the animation, the map is built at once", async () => {
  markFirstPage();
  await render(page(false));
  expect(screen.getByTestId("map")).toBeTruthy();
  expect(mounts).toBe(1);
});

test("without the launch animation, the map is built at once", async () => {
  forgetFirstPage();
  await render(page(false));
  expect(screen.getByTestId("map")).toBeTruthy();
  expect(mounts).toBe(1);
});
