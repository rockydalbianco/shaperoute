/**
 * «Per side» under the weight (TASK-623 part A, the user's choices and
 * texts of 2026-12-18): only on a barbell exercise and with the switch on;
 * touching it opens «Bar and plates», whose bar and plates are kept on the
 * phone, for every exercise, one setup for kg and one for lb.
 */
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";

import {
  BAR_SETUP_FILE,
  barSetup,
  DEFAULT_SETUP,
  platesOn,
  rememberSetup,
  resetBarSetupForTests,
  setupOf,
} from "./barSetup";
import { loadText, plateText, PlatesLine } from "./PlatesLine";
import { SetFields } from "./SetFields";

jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      files.set(this.uri, "");
    }
    write(text: string): void {
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
  }
  return { File, files, Paths: { document: { uri: "file:///documents/" } } };
});
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../ui/SheetModal", () => ({
  SheetModal: ({
    visible,
    testID,
    children,
  }: {
    visible: boolean;
    testID?: string;
    children: ReactNode;
  }) => {
    const { View: MockView } =
      jest.requireActual<typeof import("react-native")>("react-native");
    return visible ? <MockView testID={testID}>{children}</MockView> : null;
  },
}));
// The switch: off in the app until the user's yes, on here to test the line.
let mockOn = true;
jest.mock("./platesOn", () => ({
  get PLATES_ON() {
    return mockOn;
  },
}));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const PATH = `file:///documents/${BAR_SETUP_FILE}`;

beforeEach(() => {
  files.clear();
  resetBarSetupForTests();
  mockOn = true;
});

describe("the text of the line", () => {
  it("writes the plates of a side largest first, «≈» when not exact", async () => {
    expect(loadText({ kind: "plates", plates: [20, 10, 2.5], exact: true })).toBe(
      "Per side: 20 + 10 + 2.5",
    );
    expect(loadText({ kind: "plates", plates: [20], exact: false })).toBe(
      "≈ Per side: 20",
    );
    expect(loadText({ kind: "bar", exact: true })).toBe("Just the bar");
    expect(loadText({ kind: "bar", exact: false })).toBe("≈ Just the bar");
  });

  it("writes a plate as short as it can", async () => {
    expect(plateText(20)).toBe("20");
    expect(plateText(2.5)).toBe("2.5");
    expect(plateText(1.25)).toBe("1.25");
  });
});

describe("the bar and the plates kept on the phone", () => {
  it("start at a 20 kg bar, a 45 lb bar, every plate on", async () => {
    expect(barSetup()).toEqual(DEFAULT_SETUP);
    expect(platesOn(barSetup().kg, "kg")).toEqual([25, 20, 15, 10, 5, 2.5, 1.25]);
    expect(files.has(PATH)).toBe(false);
  });

  it("are kept for kg and lb apart, and read back at the next opening", async () => {
    rememberSetup("kg", { bar: 15, off: [25, 1.25] });
    resetBarSetupForTests();
    expect(barSetup().kg).toEqual({ bar: 15, off: [25, 1.25] });
    expect(barSetup().lb).toEqual(DEFAULT_SETUP.lb);
    expect(platesOn(barSetup().kg, "kg")).toEqual([20, 15, 10, 5, 2.5]);
  });

  it("leave out what is not a bar or a plate of the unit", async () => {
    expect(setupOf({ kg: { bar: 17, off: [25, 3, "x"] }, lb: null })).toEqual({
      kg: { bar: 20, off: [25] },
      lb: DEFAULT_SETUP.lb,
    });
    expect(setupOf("broken")).toEqual(DEFAULT_SETUP);
  });
});

describe("the line under the weight", () => {
  const bench = { exercise: "bench_press", kind: "load" as const };

  it("shows the plates per side of a barbell exercise", async () => {
    await render(
      <SetFields
        entry={bench}
        texts={{ load_kg: "60" }}
        units="km"
        onChange={jest.fn()}
      />,
    );
    expect(screen.getByTestId("set-plates")).toHaveTextContent("Per side: 20");
  });

  it("follows the weight in lb with «Miles»", async () => {
    await render(
      <SetFields
        entry={bench}
        texts={{ load_kg: "135" }}
        units="mi"
        onChange={jest.fn()}
      />,
    );
    expect(screen.getByTestId("set-plates")).toHaveTextContent("Per side: 45");
  });

  it("is not there for another exercise, a machine, or under the bar", async () => {
    const { rerender } = await render(
      <SetFields
        entry={{ exercise: "dumbbell_curl", kind: "load" }}
        texts={{ load_kg: "60" }}
        units="km"
        onChange={jest.fn()}
      />,
    );
    expect(screen.queryByTestId("set-plates")).toBeNull();
    await rerender(
      <SetFields
        entry={{ name: "My bar", kind: "load" }}
        texts={{ load_kg: "60" }}
        units="km"
        onChange={jest.fn()}
      />,
    );
    expect(screen.queryByTestId("set-plates")).toBeNull();
    await rerender(
      <SetFields
        entry={bench}
        texts={{ load_kg: "15" }}
        units="km"
        onChange={jest.fn()}
      />,
    );
    expect(screen.queryByTestId("set-plates")).toBeNull();
    await rerender(
      <SetFields
        entry={bench}
        texts={{ load_kg: "" }}
        units="km"
        onChange={jest.fn()}
      />,
    );
    expect(screen.queryByTestId("set-plates")).toBeNull();
  });

  it("is not there with the switch off: the boxes as they were", async () => {
    mockOn = false;
    await render(
      <SetFields
        entry={bench}
        texts={{ load_kg: "60" }}
        units="km"
        onChange={jest.fn()}
      />,
    );
    expect(screen.queryByTestId("set-plates")).toBeNull();
    expect(screen.getByTestId("set-load_kg")).toBeTruthy();
  });

  it("opens «Bar and plates», where a new bar and a plate off change the line at once", async () => {
    await render(<PlatesLine text="80" units="km" />);
    expect(screen.getByTestId("set-plates")).toHaveTextContent("Per side: 25 + 5");
    await fireEvent.press(screen.getByTestId("set-plates"));
    expect(screen.getByTestId("bar-sheet")).toBeTruthy();
    expect(screen.getByText("Bar and plates")).toBeTruthy();
    expect(screen.getByTestId("bar-20")).toHaveProp("accessibilityState", {
      checked: true,
    });

    await fireEvent.press(screen.getByTestId("plate-25"));
    expect(screen.getByTestId("plate-25")).toHaveProp("accessibilityState", {
      checked: false,
    });
    expect(screen.getByTestId("set-plates")).toHaveTextContent("Per side: 20 + 10");

    await fireEvent.press(screen.getByTestId("bar-15"));
    expect(screen.getByTestId("set-plates")).toHaveTextContent(
      "Per side: 20 + 10 + 2.5",
    );
    expect(JSON.parse(files.get(PATH) as string).kg).toEqual({ bar: 15, off: [25] });

    await fireEvent.press(screen.getByTestId("bar-sheet-close"));
    expect(screen.queryByTestId("bar-sheet")).toBeNull();
  });
});
