import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { useContext, useState } from "react";
import { Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { OnScreenContext } from "../ui/backLayers";
import { HeaderScrollContext, type HeaderScrollReport } from "./headerScroll";
import { type ShellPage, TabShell } from "./TabShell";

/** How many times each page's body was drawn, by title (TASK-503). */
let drawn: Record<string, number> = {};
const reports = new Map<string, HeaderScrollReport>();

function Body({ name, note }: { name: string; note: string }) {
  drawn[name] = (drawn[name] ?? 0) + 1;
  const report = useContext(HeaderScrollContext);
  if (report !== null) {
    reports.set(name, report);
  }
  const onScreen = useContext(OnScreenContext);
  return <Text>{`${name} ${note}${onScreen ? " on screen" : ""}`}</Text>;
}

const TITLES = ["Feed", "Draw", "Explore", "Profile"];

function pagesOf(note: string): ShellPage[] {
  return TITLES.map((title) => ({
    title,
    label: title,
    icon: "house",
    render: () => <Body name={title} note={note} />,
  }));
}

/** The pages as the app gives them: the same ones until `note` changes. */
let setNote: (note: string) => void = () => {};

function Shell() {
  const [page, setPage] = useState(0);
  const [note, changeNote] = useState("first");
  setNote = changeNote;
  // Kept while `note` stays: the app's own render does not change them.
  const [kept, setKept] = useState(() => ({ note, pages: pagesOf(note) }));
  if (kept.note !== note) {
    setKept({ note, pages: pagesOf(note) });
  }
  return (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, left: 0, right: 0, bottom: 34 },
      }}
    >
      <TabShell pages={kept.pages} page={page} onPage={setPage} />
    </SafeAreaProvider>
  );
}

async function shown() {
  await render(<Shell />);
  // Every page built, as after a visit to each.
  for (const title of [...TITLES.slice(1), "Feed"]) {
    await fireEvent.press(screen.getByRole("tab", { name: title }));
  }
  drawn = {};
}

beforeEach(() => {
  drawn = {};
  reports.clear();
});

test("a page leaving its top, or coming back, draws no page again", async () => {
  await shown();
  await act(async () => reports.get("Feed")?.(true));
  expect(drawn).toEqual({});
  await act(async () => reports.get("Feed")?.(false));
  expect(drawn).toEqual({});
});

test("a tab touched draws again only the page left and the page reached", async () => {
  await shown();
  await fireEvent.press(screen.getByRole("tab", { name: "Explore" }));
  expect(drawn).toEqual({ Feed: 1, Explore: 1 });
  expect(
    screen.getByText("Explore first on screen", { includeHiddenElements: true }),
  ).toBeTruthy();
  expect(screen.getByText("Feed first", { includeHiddenElements: true })).toBeTruthy();
});

test("pages the app builds anew are drawn again, out of sight too", async () => {
  await shown();
  await act(async () => setNote("second"));
  expect(drawn).toEqual({ Feed: 1, Draw: 1, Explore: 1, Profile: 1 });
  expect(
    screen.getByText("Profile second", { includeHiddenElements: true }),
  ).toBeTruthy();
});
