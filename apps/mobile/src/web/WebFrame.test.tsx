import { render, screen } from "@testing-library/react-native";
import { StyleSheet, Text } from "react-native";

import { useWideLayout, WebFrame } from "./WebFrame";
import {
  RAIL_NARROW,
  RAIL_WIDE,
  RAIL_WORDS_FROM,
  READING_WIDTH,
  WIDE_FROM,
  wideLayout,
} from "./wideFrame";

const mockWindow = { width: 390, height: 844, scale: 2, fontScale: 1 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => mockWindow,
}));

const placeOf = (testID: string): { left: number; width: number } => {
  const { left, width } = StyleSheet.flatten(screen.getByTestId(testID).props.style);
  return { left, width };
};

async function draw(width: number, frame: React.ReactElement) {
  mockWindow.width = width;
  await render(frame);
}

test("in a narrow window it is nothing: the page as the phone draws it", async () => {
  await draw(
    WIDE_FROM - 1,
    <WebFrame shape="list" side={<Text>Open post</Text>}>
      <Text>Feed</Text>
    </WebFrame>,
  );
  expect(screen.getByText("Feed")).toBeOnTheScreen();
  expect(screen.queryByTestId("web-frame")).toBeNull();
  // What would stand beside it is the page's own to show there.
  expect(screen.queryByText("Open post")).toBeNull();
});

test("a list is a column of reading width in the middle, clear of the rail", async () => {
  await draw(
    WIDE_FROM,
    <WebFrame shape="list">
      <Text>Feed</Text>
    </WebFrame>,
  );
  const main = placeOf("web-frame-main");
  expect(main).toEqual(wideLayout("list", WIDE_FROM).main);
  expect(main.left).toBeGreaterThanOrEqual(RAIL_NARROW);
  expect(main.width).toBe(READING_WIDTH);
  expect(screen.queryByTestId("web-frame-side")).toBeNull();
});

test("with something beside it, the column and the panel stand side by side", async () => {
  const width = 1400;
  await draw(
    width,
    <WebFrame shape="list" side={<Text>Open post</Text>}>
      <Text>Feed</Text>
    </WebFrame>,
  );
  const layout = wideLayout("list", width, true);
  expect(placeOf("web-frame-main")).toEqual(layout.main);
  expect(placeOf("web-frame-side")).toEqual(layout.side);
  expect(screen.getByText("Open post")).toBeOnTheScreen();
  // The panel starts where the column ends.
  expect(layout.side?.left).toBe(layout.main.left + layout.main.width);
});

test("a map has the window, and its controls a panel at the side", async () => {
  const width = RAIL_WORDS_FROM;
  await draw(
    width,
    <WebFrame shape="map" side={<Text>Controls</Text>}>
      <Text>Map</Text>
    </WebFrame>,
  );
  const main = placeOf("web-frame-main");
  const side = placeOf("web-frame-side");
  expect(main.left).toBe(RAIL_WIDE);
  expect(main.left + main.width).toBe(side.left);
  expect(side.left + side.width).toBe(width);
});

test("a map with no controls to show has all the room the rail leaves", async () => {
  const width = RAIL_WORDS_FROM;
  await draw(
    width,
    <WebFrame shape="map">
      <Text>Map</Text>
    </WebFrame>,
  );
  expect(placeOf("web-frame-main")).toEqual({
    left: RAIL_WIDE,
    width: width - RAIL_WIDE,
  });
  expect(screen.queryByTestId("web-frame-side")).toBeNull();
});

test("a card is content in the middle, and nothing beside it", async () => {
  const width = 1600;
  await draw(
    width,
    <WebFrame shape="card" side={<Text>Never</Text>}>
      <Text>Profile</Text>
    </WebFrame>,
  );
  expect(placeOf("web-frame-main")).toEqual(wideLayout("card", width).main);
  expect(screen.queryByTestId("web-frame-side")).toBeNull();
});

test("a page reads where its parts go, as many columns as fit", async () => {
  function Columns() {
    const { columns, wide } = useWideLayout("card");
    return <Text>{`${wide ? "wide" : "narrow"} ${columns}`}</Text>;
  }
  await draw(1600, <Columns />);
  expect(
    screen.getByText(`wide ${wideLayout("card", 1600).columns}`),
  ).toBeOnTheScreen();
});
