/// <reference types="node" />

import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { existsSync } from "fs";
import { join } from "path";
import { AccessibilityInfo, StyleSheet } from "react-native";

import { setCurrentOwner } from "../account/currentOwner";
import { selectionFeel } from "../haptics/haptics";
import { MIN_TAP_SIZE } from "../theme/tokens";
import { forgetMarksRead, marksNow } from "../watermarks/marksStore";
import { CatchButton, DOUBLE_TAP_MS, LINE_MS } from "./CatchButton";
import { type CatchPlace, FISHING_MARKS, markOf } from "./catches";
import { addCatch, catchesNow, forgetCatchesRead, removeCatch } from "./catchStore";

// «Catch» on the real store, over the phone's files in memory.

jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));
jest.mock("../haptics/haptics", () => ({ selectionFeel: jest.fn() }));
const mockWindow = { width: 390, height: 844, scale: 3, fontScale: 1 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => mockWindow,
}));

const { File, files } =
  jest.requireMock<typeof import("../match/memoryFiles.testing")>("expo-file-system");

const ME = 12;
const OTHER = 34;
const AT = 1_766_500_000_000;
const HERE: CatchPlace = { point: [46.0098, 11.2817], accuracyM: 6 };
const THERE: CatchPlace = { point: [46.0123, 11.2901], accuracyM: 9 };

const NOTICE = "Before your first catch";
const SAVED = "Catch saved";
const NO_PLACE = "No position yet: the catch is saved without a spot.";
const FULL = "You already have 1000 catches: delete one to add this.";
const NOT_KEPT = "This could not be kept on the phone. Try again.";
const WRONG = "Something went wrong.";

let said: jest.SpyInstance;

/** Lets `ms` go by, drawing what changes. */
async function pass(ms: number): Promise<void> {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

const press = (testID: string) => fireEvent.press(screen.getByTestId(testID));
const words = () => said.mock.calls.map(([text]) => text as string);

/** A catch already there, so that the notice has been seen; gives its id. */
function seen(): string {
  const result = addCatch(AT - 60_000, null);
  if (result.kind !== "caught") {
    throw new Error(`not caught: ${result.kind}`);
  }
  return result.caught.id;
}

/** The phone refuses to write the files whose name has `part`, once `after`
 * of those writes went well, and at most `times`. */
function refuse(part: string, after = 0, times = Number.POSITIVE_INFINITY): void {
  const write = File.prototype.write;
  let count = 0;
  jest.spyOn(File.prototype, "write").mockImplementation(function (
    this: InstanceType<typeof File>,
    text: string,
  ) {
    if (this.uri.includes(part)) {
      count += 1;
      if (count > after && count <= after + times) {
        throw new Error("full");
      }
    }
    write.call(this, text);
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(AT);
  files.clear();
  setCurrentOwner(ME);
  forgetCatchesRead();
  forgetMarksRead();
  mockWindow.fontScale = 1;
  jest.mocked(selectionFeel).mockClear();
  said = jest
    .spyOn(AccessibilityInfo, "announceForAccessibility")
    .mockImplementation(() => {});
  // React Native's own stand-in is there already, and keeps what the tests
  // before this one said.
  said.mockClear();
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

afterAll(() => {
  setCurrentOwner(null);
});

describe("the first catch", () => {
  it("is saved by «Got it», with the instant and the place of the tap", async () => {
    const { rerender } = await render(<CatchButton fix={HERE} />);
    await press("catch");
    expect(screen.getByText(NOTICE)).toBeTruthy();
    expect(screen.getByText(/^MuW is your fishing diary\./)).toBeTruthy();
    expect(screen.getByText(/^Your spots, catches and photos stay/)).toBeTruthy();
    expect(catchesNow()).toEqual([]);
    // Read with calm, the boat moving on.
    await pass(20_000);
    await rerender(<CatchButton fix={THERE} />);
    await press("first-catch-accept");
    await pass(1000);
    const [one] = catchesNow();
    expect(one.atMs).toBe(AT);
    expect(markOf(one, marksNow(FISHING_MARKS))).toMatchObject({ ...HERE, atMs: AT });
    expect(screen.queryByText(NOTICE)).toBeNull();
    expect(screen.getByText(SAVED)).toBeTruthy();
    expect(words()).toEqual([SAVED]);
  });

  it.each([
    ["the dark behind it", () => press("first-catch-backdrop")],
    [
      "a screen reader's escape",
      () => fireEvent(screen.getByTestId("first-catch-sheet"), "accessibilityEscape"),
    ],
  ])("is not saved when the notice is closed by %s", async (_, close) => {
    await render(<CatchButton fix={HERE} />);
    await press("catch");
    await pass(2000);
    await close();
    await pass(1000);
    expect(screen.queryByText(NOTICE)).toBeNull();
    expect(files.size).toBe(0);
    expect(words()).toEqual([]);
    // Nothing remembers it: the next tap asks again.
    await press("catch");
    expect(screen.getByText(NOTICE)).toBeTruthy();
  });

  it("shows no notice again, once there is a catch", async () => {
    seen();
    await render(<CatchButton fix={HERE} />);
    await press("catch");
    expect(screen.queryByText(NOTICE)).toBeNull();
    expect(catchesNow()).toHaveLength(2);
  });

  it("is one, and read, when the tap was a double one", async () => {
    await render(<CatchButton fix={HERE} />);
    await press("catch");
    await pass(150);
    // The second touch, wherever it lands.
    await press("catch");
    await press("first-catch-backdrop");
    await press("first-catch-accept");
    expect(catchesNow()).toEqual([]);
    expect(screen.getByText(NOTICE)).toBeTruthy();
    await pass(DOUBLE_TAP_MS);
    await press("first-catch-accept");
    await pass(1000);
    expect(catchesNow()).toHaveLength(1);
  });
});

it("has the fish on it, a file at three densities", async () => {
  await render(<CatchButton fix={HERE} />);
  const sign = require("../../assets/ui/sports/fish.png");
  const images = JSON.stringify(screen.toJSON());
  expect(images).toContain(JSON.stringify(sign));
  for (const density of ["", "@2x", "@3x"]) {
    const file = join(__dirname, `../../assets/ui/sports/fish${density}.png`);
    expect(existsSync(file)).toBe(true);
  }
});

describe("a tap", () => {
  it("saves the catch where it was, and the phone answers", async () => {
    seen();
    await render(<CatchButton fix={HERE} />);
    await press("catch");
    const one = catchesNow()[1];
    expect(one.atMs).toBe(AT);
    expect(markOf(one, marksNow(FISHING_MARKS))).toMatchObject(HERE);
    expect(screen.getByText(SAVED)).toBeTruthy();
    expect(words()).toEqual([SAVED]);
    expect(selectionFeel).toHaveBeenCalledTimes(1);
  });

  // Not found yet, or the permission denied: to the button both are a null
  // fix. It can ask the phone for nothing: `fishingPrivate.test.ts` lists
  // what it may import, and no location is there.
  it("without a position saves the catch without a place, and says so", async () => {
    seen();
    await render(<CatchButton fix={null} />);
    await press("catch");
    expect(catchesNow()).toHaveLength(2);
    expect(catchesNow()[1].markId).toBeNull();
    expect(marksNow(FISHING_MARKS)).toEqual([]);
    expect(screen.getByText(NO_PLACE)).toBeTruthy();
    expect(screen.queryByText(SAVED)).toBeNull();
    expect(words()).toEqual([NO_PLACE]);
    await press("catch-undo");
    expect(catchesNow()).toHaveLength(1);
  });

  it("done twice in a hurry makes one catch", async () => {
    seen();
    await render(<CatchButton fix={HERE} />);
    await press("catch");
    await press("catch");
    await pass(DOUBLE_TAP_MS - 1);
    await press("catch");
    expect(catchesNow()).toHaveLength(2);
    expect(marksNow(FISHING_MARKS)).toHaveLength(1);
  });

  it("seconds after another makes another catch", async () => {
    seen();
    const { rerender } = await render(<CatchButton fix={HERE} />);
    await press("catch");
    await pass(3000);
    await rerender(<CatchButton fix={THERE} />);
    await press("catch");
    expect(catchesNow().map((one) => one.atMs)).toEqual([AT - 60_000, AT, AT + 3000]);
    expect(marksNow(FISHING_MARKS).map((mark) => mark.point)).toEqual([
      HERE.point,
      THERE.point,
    ]);
  });

  it("works after the phone's clock is put back", async () => {
    seen();
    await render(<CatchButton fix={HERE} />);
    await press("catch");
    jest.setSystemTime(AT - 3_600_000);
    await press("catch");
    expect(catchesNow()).toHaveLength(3);
  });

  it("with 1000 catches saves nothing, says so and offers no «Undo»", async () => {
    const catches = Array.from({ length: 1000 }, (_, n) => ({
      id: `c${n}`,
      atMs: AT - n,
      markId: null,
    }));
    files.set("file:///documents/fishing-catches.12.json", JSON.stringify(catches));
    forgetCatchesRead();
    const before = new Map(files);
    await render(<CatchButton fix={HERE} />);
    await press("catch");
    expect(files).toEqual(before);
    expect(screen.getByText(FULL)).toBeTruthy();
    expect(screen.queryByTestId("catch-undo")).toBeNull();
    expect(words()).toEqual([FULL]);
    expect(selectionFeel).not.toHaveBeenCalled();
  });
});

describe("«Undo»", () => {
  it("deletes that very catch and its mark", async () => {
    const first = seen();
    await render(<CatchButton fix={HERE} />);
    await press("catch");
    const kept = catchesNow()[1].id;
    await pass(2000);
    await press("catch");
    await press("catch-undo");
    expect(catchesNow().map((one) => one.id)).toEqual([first, kept]);
    expect(marksNow(FISHING_MARKS)).toHaveLength(1);
    expect(screen.queryByTestId("catch-line")).toBeNull();
  });

  it("goes with its line after some seconds", async () => {
    seen();
    await render(<CatchButton fix={HERE} />);
    await press("catch");
    await pass(LINE_MS - 1);
    expect(screen.getByText(SAVED)).toBeTruthy();
    await pass(1);
    expect(screen.queryByTestId("catch-line")).toBeNull();
    expect(catchesNow()).toHaveLength(2);
  });

  it("has all its seconds again for a new catch", async () => {
    seen();
    await render(<CatchButton fix={HERE} />);
    await press("catch");
    await pass(LINE_MS - 1000);
    await press("catch");
    await pass(LINE_MS - 1000);
    expect(screen.getAllByText(SAVED)).toHaveLength(1);
    await pass(1000);
    expect(screen.queryByTestId("catch-line")).toBeNull();
  });

  it("leaves no timer when the page goes", async () => {
    seen();
    const clear = jest.spyOn(globalThis, "clearTimeout");
    const set = jest.spyOn(globalThis, "setTimeout");
    const { unmount } = await render(<CatchButton fix={HERE} />);
    await press("catch");
    const at = set.mock.calls.findIndex(([, ms]) => ms === LINE_MS);
    expect(at).toBeGreaterThanOrEqual(0);
    await unmount();
    expect(clear).toHaveBeenCalledWith(set.mock.results[at].value);
  });

  it("of a catch deleted elsewhere takes nothing else", async () => {
    const first = seen();
    await render(<CatchButton fix={HERE} />);
    await press("catch");
    await act(async () => {
      removeCatch(catchesNow()[1].id);
    });
    await press("catch-undo");
    expect(catchesNow().map((one) => one.id)).toEqual([first]);
  });
});

describe("a phone that refuses", () => {
  it.each(["map-marks", "fishing-catches"])(
    "to write %s: never said to be saved",
    async (part) => {
      seen();
      await render(<CatchButton fix={HERE} />);
      refuse(part);
      await press("catch");
      expect(words()).toEqual([NOT_KEPT]);
      expect(screen.getByText(NOT_KEPT)).toBeTruthy();
      expect(screen.queryByText(SAVED)).toBeNull();
      expect(screen.queryByTestId("catch-undo")).toBeNull();
      expect(selectionFeel).not.toHaveBeenCalled();
      expect(catchesNow()).toHaveLength(1);
      expect(marksNow(FISHING_MARKS)).toEqual([]);
    },
  );

  it("tries once more to take back a mark left without its catch", async () => {
    const other = addCatch(AT - 60_000, HERE);
    await render(<CatchButton fix={THERE} />);
    // The mark goes in its copy and its file; then the catch is refused, and
    // the mark's taking back; the next try goes well.
    refuse("", 2, 2);
    await press("catch");
    expect(words()).toEqual([NOT_KEPT]);
    expect(catchesNow()).toHaveLength(1);
    expect(marksNow(FISHING_MARKS).map((mark) => mark.id)).toEqual([
      other.kind === "caught" ? other.caught.markId : "",
    ]);
  });

  it("to undo: it says so, and «Undo» stays to try again", async () => {
    seen();
    await render(<CatchButton fix={HERE} />);
    await press("catch");
    refuse("fishing-catches", 0, 1);
    await press("catch-undo");
    expect(catchesNow()).toHaveLength(2);
    expect(screen.getByText(WRONG)).toBeTruthy();
    expect(screen.queryByText(SAVED)).toBeNull();
    expect(words()).toEqual([SAVED, WRONG]);
    await press("catch-undo");
    expect(catchesNow()).toHaveLength(1);
    expect(screen.queryByTestId("catch-line")).toBeNull();
  });
});

describe("another account signed in", () => {
  const signIn = (who: number | null) =>
    act(async () => {
      setCurrentOwner(who);
    });

  it("while the notice is up: nothing is saved to it, nor to the first", async () => {
    await render(<CatchButton fix={HERE} />);
    await press("catch");
    await pass(2000);
    const accept = screen.getByTestId("first-catch-accept");
    await signIn(OTHER);
    // A touch already on its way.
    await fireEvent.press(accept);
    await pass(1000);
    expect(screen.queryByText(NOTICE)).toBeNull();
    expect(catchesNow()).toEqual([]);
    await signIn(ME);
    expect(catchesNow()).toEqual([]);
    expect(screen.queryByText(NOTICE)).toBeNull();
    expect(files.size).toBe(0);
  });

  it("while «Undo» is up: nothing is undone, of either", async () => {
    // The two have a catch with the same id.
    setCurrentOwner(OTHER);
    addCatch(AT, THERE);
    setCurrentOwner(ME);
    seen();
    await render(<CatchButton fix={HERE} />);
    await press("catch");
    const undo = screen.getByTestId("catch-undo");
    const mine = catchesNow();
    await signIn(OTHER);
    expect(screen.queryByTestId("catch-line")).toBeNull();
    await fireEvent.press(undo);
    expect(catchesNow().map((one) => one.id)).toEqual([mine[1].id]);
    expect(marksNow(FISHING_MARKS)).toHaveLength(1);
    await signIn(ME);
    expect(catchesNow()).toEqual(mine);
    expect(screen.queryByTestId("catch-line")).toBeNull();
  });
});

type Node = {
  type: string;
  props: { style?: unknown; numberOfLines?: number; maxFontSizeMultiplier?: number };
  children: (Node | string)[] | null;
};

/** Everything drawn that holds words, the words themselves included. */
function holdingWords(node: Node | string | null): Node[] {
  if (node === null || typeof node === "string") {
    return [];
  }
  const inside = (node.children ?? []).flatMap(holdingWords);
  return node.type === "Text" || inside.length > 0 ? [node, ...inside] : [];
}

function drawn(): Node[] {
  const tree = screen.toJSON() as unknown as Node | Node[] | null;
  return (Array.isArray(tree) ? tree : [tree]).flatMap(holdingWords);
}

/** Nothing that holds words has a height that cuts them. */
function expectNothingCut(): void {
  const nodes = drawn();
  expect(nodes.length).toBeGreaterThan(0);
  for (const node of nodes) {
    const style = (StyleSheet.flatten(node.props.style as object) ?? {}) as {
      height?: number;
      maxHeight?: number;
    };
    expect(style.height).toBeUndefined();
    expect(style.maxHeight).toBeUndefined();
    expect(node.props.numberOfLines ?? 0).toBe(0);
    expect(node.props.maxFontSizeMultiplier).toBeUndefined();
  }
}

describe("with large text and a screen reader", () => {
  it("cuts no word, puts «Undo» under them, and says each thing", async () => {
    mockWindow.fontScale = 3;
    await render(<CatchButton fix={null} />);
    const button = screen.getByTestId("catch");
    expect(button.props.accessibilityRole).toBe("button");
    expect(button.props.accessibilityLabel).toBe("Catch");
    await press("catch");
    expect(screen.getByText(NOTICE).props.accessibilityRole).toBe("header");
    const accept = screen.getByTestId("first-catch-accept");
    expect(accept.props.accessibilityRole).toBe("button");
    expect(StyleSheet.flatten(accept.props.style).minHeight).toBeGreaterThanOrEqual(
      MIN_TAP_SIZE,
    );
    expectNothingCut();
    await pass(2000);
    await press("first-catch-accept");
    await pass(1000);
    expect(words()).toEqual([NO_PLACE]);
    expectNothingCut();
    const line = StyleSheet.flatten(screen.getByTestId("catch-line").props.style);
    expect(line.flexDirection).toBe("column");
    const undo = screen.getByTestId("catch-undo");
    expect(undo.props.accessibilityRole).toBe("button");
    expect(screen.getByText("Undo")).toBeTruthy();
    expect(StyleSheet.flatten(undo.props.style).minHeight).toBeGreaterThanOrEqual(
      MIN_TAP_SIZE,
    );
  });
});
