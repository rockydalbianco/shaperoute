import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { useState } from "react";
import { Dimensions, StatusBar, StyleSheet, Text } from "react-native";

import { space } from "../theme/tokens";

import { pageAt, PostViewer, type PostViewerPage } from "./PostViewer";
import { POST_VIEWER_ON } from "./postViewerOn";
import { DOUBLE_TAP_MS } from "./useDoubleTap";

jest.mock("expo-file-system");
// A phone with a clock at the top and a home bar at the foot, as a Modal
// has them: the edges are there only under a provider of the Modal's own
// (the app's do not reach inside it), and are none outside one.
jest.mock("react-native-safe-area-context", () => {
  const { createContext, createElement, useContext } = jest.requireActual("react");
  const Inside = createContext(false);
  const edges = { top: 59, bottom: 34, left: 0, right: 0 };
  const none = { top: 0, bottom: 0, left: 0, right: 0 };
  return {
    initialWindowMetrics: {
      insets: edges,
      frame: { x: 0, y: 0, width: 390, height: 844 },
    },
    SafeAreaProvider: ({ children }: { children: unknown }) =>
      createElement(Inside.Provider, { value: true }, children),
    useSafeAreaInsets: () => (useContext(Inside) ? edges : none),
  };
});

// A post on the whole screen (TASK-671 part A): its pages in a row, opened
// on the one asked for; a swipe moves the counter and the dots; «Save» on a
// photo only; «Close» closes; two taps on a photo are the super like.

const WIDTH = 390;
const photo = (n: number): PostViewerPage => ({
  kind: "photo",
  n,
  source: {
    uri: `http://api/drawings/d1/photos/${n}`,
    headers: { Authorization: "Bearer tok" },
  },
});
/** As «Feed» orders them: a photo, the activity, two more photos. */
const PAGES: PostViewerPage[] = [
  photo(1),
  { kind: "activity", node: <Text>Sunday heart by the river</Text> },
  photo(2),
  photo(3),
];
const hidden = { includeHiddenElements: true };

type Extra = Partial<React.ComponentProps<typeof PostViewer>>;

async function show(start: number, extra: Extra = {}) {
  const onClose = jest.fn();
  const download = jest.fn().mockResolvedValue(undefined);
  const share = jest.fn().mockResolvedValue(undefined);
  await render(
    <PostViewer
      pages={PAGES}
      start={start}
      drawingId="d1"
      title="Sunday heart"
      onClose={onClose}
      download={download}
      share={share}
      {...extra}
    />,
  );
  return { onClose, download, share };
}

/** A swipe that ended on page `to`. */
async function swipeTo(to: number) {
  await fireEvent(screen.getByTestId("post-viewer-pages"), "momentumScrollEnd", {
    nativeEvent: {
      contentOffset: { x: to * WIDTH, y: 0 },
      layoutMeasurement: { width: WIDTH, height: 800 },
    },
  });
}

/** Which dot is lit, by its place. */
function litDot(): number {
  const lit = screen.getByTestId("post-viewer-dot-on", hidden);
  const all = screen.getByTestId("post-viewer-dots", hidden).children;
  return all.indexOf(lit);
}

const afterTheWait = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, DOUBLE_TAP_MS + 50)));

test("the switch is off: «Feed» is as before", () => {
  expect(POST_VIEWER_ON).toBe(false);
});

test("opens on the page asked for", async () => {
  await show(2);
  expect(screen.getByText("3/4")).toBeOnTheScreen();
  expect(litDot()).toBe(2);
  expect(screen.getAllByTestId("post-viewer-dot", hidden)).toHaveLength(3);
  const pager = screen.getByTestId("post-viewer-pages");
  expect(pager.props.pagingEnabled).toBe(true);
  // Two pages in: each is as wide as the screen.
  expect(pager.props.contentOffset.x).toBe(2 * Dimensions.get("window").width);
});

test("a start past the ends opens on the nearest page", async () => {
  await show(9);
  expect(screen.getByText("4/4")).toBeOnTheScreen();
});

test("a photo is whole, not cut, with its name for a screen reader", async () => {
  await show(0);
  const image = screen.getByLabelText("Photo 1");
  expect(image.props.resizeMode).toBe("contain");
  expect(image.props.source).toEqual((PAGES[0] as { source: unknown }).source);
});

test("the activity is the page its opener drew", async () => {
  await show(1);
  expect(screen.getByText("Sunday heart by the river")).toBeOnTheScreen();
});

test("a swipe moves the counter and the dots", async () => {
  await show(0);
  expect(screen.getByText("1/4")).toBeOnTheScreen();
  await swipeTo(1);
  expect(screen.getByText("2/4")).toBeOnTheScreen();
  expect(litDot()).toBe(1);
  await swipeTo(3);
  expect(screen.getByText("4/4")).toBeOnTheScreen();
  expect(litDot()).toBe(3);
});

test("«Save» is on a photo only", async () => {
  await show(0);
  expect(screen.getByTestId("post-viewer-save")).toBeOnTheScreen();
  await swipeTo(1);
  expect(screen.queryByTestId("post-viewer-save")).toBeNull();
  await swipeTo(2);
  expect(screen.getByRole("button", { name: "Save" })).toBeOnTheScreen();
});

test("«Save» downloads the photo shown with its headers and opens the sheet", async () => {
  const { download, share } = await show(0);
  await swipeTo(2);
  await act(async () => {
    fireEvent.press(screen.getByTestId("post-viewer-save"));
  });
  expect(download).toHaveBeenCalledTimes(1);
  const [url, fileUri, headers] = download.mock.calls[0];
  expect(url).toBe("http://api/drawings/d1/photos/2");
  expect(fileUri).toMatch(/feed-photo-d1-2\.jpg$/);
  expect(headers).toEqual({ Authorization: "Bearer tok" });
  expect(share).toHaveBeenCalledWith(fileUri);
});

test("without a connection it says so and opens no sheet", async () => {
  const { share } = await show(0, {
    download: jest.fn().mockRejectedValue(new Error("offline")),
  });
  await act(async () => {
    fireEvent.press(screen.getByTestId("post-viewer-save"));
  });
  expect(share).not.toHaveBeenCalled();
  expect(screen.getByRole("alert")).toBeOnTheScreen();
  // The next page has nothing to say of it.
  await swipeTo(1);
  expect(screen.queryByRole("alert")).toBeNull();
});

test("«Close» closes it, and so does Android's back", async () => {
  const { onClose } = await show(0);
  await fireEvent.press(screen.getByRole("button", { name: "Close" }));
  expect(onClose).toHaveBeenCalledTimes(1);
  // The modal itself: the nearest one above the screen that takes the back.
  let modal = screen.getByTestId("post-viewer").parent;
  while (modal !== null && modal.props.onRequestClose === undefined) {
    modal = modal.parent;
  }
  expect(modal).not.toBeNull();
  await act(async () => {
    modal?.props.onRequestClose();
  });
  expect(onClose).toHaveBeenCalledTimes(2);
});

test("two taps on a photo are the super like", async () => {
  const onSuperLike = jest.fn();
  await show(0, { onSuperLike });
  const taps = screen.getByTestId("post-viewer-photo-taps", hidden);
  // Not a button: a screen reader finds the photo, not a control.
  expect(taps.props.accessible).toBe(false);
  await fireEvent.press(taps);
  await fireEvent.press(taps);
  expect(onSuperLike).toHaveBeenCalledTimes(1);
});

test("one tap on a photo does nothing", async () => {
  const onSuperLike = jest.fn();
  const { onClose } = await show(0, { onSuperLike });
  await fireEvent.press(screen.getByTestId("post-viewer-photo-taps", hidden));
  await afterTheWait();
  expect(onSuperLike).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();
});

test("the title is a header, and the counter is read", async () => {
  await show(0);
  expect(screen.getByRole("header", { name: "Sunday heart" })).toBeOnTheScreen();
  expect(screen.getByTestId("post-viewer-counter").props.accessible).toBe(true);
});

test("the page a swipe ended on stays among the pages", () => {
  expect(pageAt(780, 390, 4)).toBe(2);
  expect(pageAt(-40, 390, 4)).toBe(0);
  expect(pageAt(5000, 390, 4)).toBe(3);
  expect(pageAt(100, 0, 4)).toBe(0);
});

test("the capsules stay clear of the clock and of the home bar", async () => {
  // Rendered with no provider around it, as under the app's Modal: the
  // viewer brings its own edges.
  await show(0);
  expect(
    StyleSheet.flatten(screen.getByTestId("post-viewer-top").props.style).top,
  ).toBe(59 + space.sm);
  expect(
    StyleSheet.flatten(screen.getByTestId("post-viewer-bottom").props.style).bottom,
  ).toBe(34 + space.lg);
});

test("the activity's page keeps the same edges", async () => {
  await show(1);
  const page = StyleSheet.flatten(
    screen.getByTestId("post-viewer-activity").props.style,
  );
  expect(page.paddingTop).toBe(59);
  expect(page.paddingBottom).toBe(34);
});

// The clock over a photo (TASK-671 part C, seen in the light tone): light on
// the dark a photo lies on; off a photo and once closed, the app's own.

// The bar's own stack says which is up: an entry pushed while a photo is
// shown, popped when it is not.
const pushed = jest.spyOn(StatusBar, "pushStackEntry");
const popped = jest.spyOn(StatusBar, "popStackEntry");
beforeEach(() => {
  pushed.mockClear();
  popped.mockClear();
});
const up = () => pushed.mock.calls.length - popped.mock.calls.length;

test("the clock is light over a photo, the app's own over the activity", async () => {
  await show(1);
  expect(up()).toBe(0);
  await swipeTo(0);
  expect(up()).toBe(1);
  expect(pushed.mock.calls[0][0]).toMatchObject({ barStyle: "light-content" });
  await swipeTo(1);
  expect(up()).toBe(0);
});

/** The viewer as its opener holds it: closed, it is gone. */
function Held() {
  const [open, setOpen] = useState(true);
  return open ? (
    <PostViewer
      pages={PAGES}
      start={0}
      drawingId="d1"
      title="Sunday heart"
      onClose={() => setOpen(false)}
    />
  ) : null;
}

test("closed from a photo by «Close», the app's clock is back", async () => {
  await render(<Held />);
  expect(up()).toBe(1);
  await fireEvent.press(screen.getByTestId("post-viewer-close"));
  expect(screen.queryByTestId("post-viewer")).toBeNull();
  expect(up()).toBe(0);
});

test("closed from a photo by the phone's own way, the app's clock is back", async () => {
  await render(<Held />);
  expect(up()).toBe(1);
  let modal = screen.getByTestId("post-viewer").parent;
  while (modal !== null && modal.props.onRequestClose === undefined) {
    modal = modal.parent;
  }
  await act(async () => {
    modal?.props.onRequestClose();
  });
  expect(screen.queryByTestId("post-viewer")).toBeNull();
  expect(up()).toBe(0);
});
