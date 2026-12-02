import { fireEvent, render, screen } from "@testing-library/react-native";

import { forgetTileGuideSeen, TILE_GUIDE_FILE } from "./tileGuideSteps";
import { TileGuide } from "./TileGuide";

// The guide of the tiles (TASK-528 part C): three tips the first time
// «Data» opens; skipped or seen to the end, never again.

const mockFiles = new Map<string, string>();
jest.mock("expo-file-system", () => {
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return mockFiles.has(this.uri);
    }
    create(): void {
      mockFiles.set(this.uri, "");
    }
    write(text: string): void {
      mockFiles.set(this.uri, text);
    }
    textSync(): string {
      return mockFiles.get(this.uri) ?? "";
    }
    delete(): void {
      mockFiles.delete(this.uri);
    }
  }
  return { File, Paths: { document: { uri: "file:///docs/" } } };
});

beforeEach(() => {
  mockFiles.clear();
  forgetTileGuideSeen();
});

test("the first time: three tips, then never again", async () => {
  const { unmount } = await render(<TileGuide />);
  expect(screen.getByText("1 of 3")).toBeOnTheScreen();
  expect(screen.getByText("Your page, your numbers")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("tile-guide-next"));
  expect(screen.getByText("Move and color")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("tile-guide-next"));
  expect(screen.getByText("Themes")).toBeOnTheScreen();
  // The last has no «Skip»: «Got it» ends it.
  expect(screen.queryByTestId("tile-guide-skip")).toBeNull();
  await fireEvent.press(screen.getByText("Got it"));
  expect(screen.queryByTestId("tile-guide")).toBeNull();
  expect(mockFiles.has(`file:///docs/${TILE_GUIDE_FILE}`)).toBe(true);
  await unmount();

  // The app opened again: the file says it was seen.
  forgetTileGuideSeen();
  await render(<TileGuide />);
  expect(screen.queryByTestId("tile-guide")).toBeNull();
});

test("skipped, it does not come back", async () => {
  const { unmount } = await render(<TileGuide />);
  await fireEvent.press(screen.getByTestId("tile-guide-skip"));
  expect(screen.queryByTestId("tile-guide")).toBeNull();
  await unmount();
  await render(<TileGuide />);
  expect(screen.queryByTestId("tile-guide")).toBeNull();
});
