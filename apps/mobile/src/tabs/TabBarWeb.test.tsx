import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet, Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { RAIL_NARROW, RAIL_WIDE, RAIL_WORDS_FROM, WIDE_FROM } from "../web/wideFrame";

// With its extension: the phone's file, whoever reads this.
import * as Phone from "./TabBar.tsx";
import * as Web from "./TabBar.web";

// The bar a browser gets (TASK-594, «h»): the phone's in a narrow window,
// a rail of the same tabs at the left of a wide one.

const mockWindow = { width: 390, height: 844, scale: 2, fontScale: 1 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => mockWindow,
}));

const TABS: Phone.BarTab[] = [
  { title: "Feed", label: "Feed", icon: "house" },
  { title: "Draw", label: "Draw", icon: "pencil" },
  { title: "Messages", label: "Messages, 3 unread", icon: "send", count: 3 },
  {
    title: "Profile",
    label: "Profile",
    face: (selected) => <Text testID="face">{selected ? "me, here" : "me"}</Text>,
  },
];

async function draw(width: number, page: number = 0) {
  mockWindow.width = width;
  const onTab = jest.fn();
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <Web.TabBar tabs={TABS} page={page} onTab={onTab} />
    </SafeAreaProvider>,
  );
  return { onTab };
}

test("in a narrow window it is the phone's bar, as it is", async () => {
  await draw(WIDE_FROM - 1);
  expect(screen.getByTestId("tab-bar")).toBeOnTheScreen();
  expect(screen.queryByTestId("tab-rail")).toBeNull();
  expect(screen.getAllByRole("tab")).toHaveLength(TABS.length);
});

test("from the wide width on the tabs stand in a rail at the left", async () => {
  await draw(WIDE_FROM, 1);
  expect(screen.queryByTestId("tab-bar")).toBeNull();
  const rail = screen.getByTestId("tab-rail");
  expect(rail).toHaveProp("accessibilityRole", "tablist");
  expect(StyleSheet.flatten(rail.props.style)).toMatchObject({
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: RAIL_NARROW,
  });
  // The same tabs, with what the screen reader says of each.
  expect(screen.getAllByRole("tab")).toHaveLength(TABS.length);
  expect(screen.getByRole("tab", { name: "Draw" })).toBeSelected();
  expect(screen.getByRole("tab", { name: "Feed" })).not.toBeSelected();
  expect(screen.getByRole("tab", { name: "Messages, 3 unread" })).toBeOnTheScreen();
});

test("the rail is too narrow for words until there is room for them", async () => {
  await draw(RAIL_WORDS_FROM - 1);
  expect(screen.queryByTestId("tab-word-Feed")).toBeNull();
  expect(screen.queryByText("Feed")).toBeNull();
});

test("with room, each tab has its page's own name beside its icon", async () => {
  await draw(RAIL_WORDS_FROM);
  expect(StyleSheet.flatten(screen.getByTestId("tab-rail").props.style).width).toBe(
    RAIL_WIDE,
  );
  for (const tab of TABS) {
    expect(screen.getByTestId(`tab-word-${tab.title}`)).toHaveTextContent(tab.title);
  }
});

test("the tab on screen has the bolder icon in the text's colour, never another", async () => {
  await draw(WIDE_FROM, 1);
  expect(screen.getByTestId("tab-icon-on-Draw")).toHaveProp(
    "source",
    Phone.TAB_ICONS.pencil.on,
  );
  expect(screen.getByTestId("tab-icon-off-Feed")).toHaveProp(
    "source",
    Phone.TAB_ICONS.house.off,
  );
  expect(screen.queryByTestId("tab-icon-off-Draw")).toBeNull();
  expect(screen.queryByTestId("tab-icon-on-Feed")).toBeNull();
});

test("a tab with a face of its own draws it, told whether it is on screen", async () => {
  await draw(WIDE_FROM, 3);
  expect(screen.getByTestId("face")).toHaveTextContent("me, here");
});

test("a tab with something waiting shows how many", async () => {
  await draw(WIDE_FROM);
  expect(screen.getByText("3")).toBeOnTheScreen();
});

test("a tab touched asks for its page, the one on screen too", async () => {
  const { onTab } = await draw(RAIL_WORDS_FROM, 0);
  await fireEvent.press(screen.getByRole("tab", { name: "Draw" }));
  expect(onTab).toHaveBeenLastCalledWith(1);
  // Touched again, the page on screen goes back to its top (useTabReselect).
  await fireEvent.press(screen.getByRole("tab", { name: "Feed" }));
  expect(onTab).toHaveBeenLastCalledWith(0);
  expect(onTab).toHaveBeenCalledTimes(2);
});

test("everything else the bar's file gives is the phone's own", () => {
  const { TabBar: phoneBar, ...phoneRest } = Phone;
  const { TabBar: webBar, ...webRest } = Web;
  expect(webBar).not.toBe(phoneBar);
  expect(Object.keys(webRest).sort()).toEqual(Object.keys(phoneRest).sort());
  for (const name of Object.keys(phoneRest) as (keyof typeof phoneRest)[]) {
    expect(webRest[name]).toBe(phoneRest[name]);
  }
});
