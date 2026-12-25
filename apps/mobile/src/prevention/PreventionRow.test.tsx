import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { setCurrentOwner } from "../account/currentOwner";
import { forgetLastDone, saveDone } from "./lastDone";
import { PreventionPage } from "./PreventionPage";
import { PreventionRow } from "./PreventionRow";
import { ZONES } from "./zones";

// TASK-634 part B (ADR-0481): the row in «Workouts» and the page it opens.

jest.mock("expo-secure-store", () =>
  jest
    .requireActual<typeof import("../account/testing")>("../account/testing")
    .memorySecureStore(),
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

function press(testID: string) {
  return act(async () => {
    fireEvent.press(screen.getByTestId(testID));
  });
}

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

beforeEach(() => {
  files.clear();
  setCurrentOwner(null);
  forgetLastDone();
});

test("the row opens the page: five zones, six tips and the line of the doctor", async () => {
  await render(<PreventionRow />);
  expect(screen.queryByTestId("prevention-close")).toBeNull();
  await press("training-prevention");
  for (const zone of ZONES) {
    expect(screen.getByTestId(`prevention-zone-${zone}`)).toBeOnTheScreen();
  }
  expect(screen.getByText("Shoulder")).toBeOnTheScreen();
  expect(screen.getAllByText("Not done yet")).toHaveLength(5);
  expect(
    screen.getByText("Technique before weight: if your form slips, take weight off."),
  ).toBeOnTheScreen();
  expect(screen.getByTestId("prevention-note")).toHaveTextContent(
    "If you feel pain, see a doctor or a physiotherapist. MuW does not give medical advice.",
  );
  await press("prevention-close");
  expect(screen.queryByTestId("prevention-close")).toBeNull();
});

test("a zone done three days ago says so", async () => {
  const now = new Date(2026, 11, 24, 12, 0).getTime();
  saveDone("knee", new Date(2026, 11, 21, 23, 0).getTime());
  await render(<PreventionPage onClose={() => undefined} now={() => now} />);
  expect(screen.getByText("Done 3 days ago")).toBeOnTheScreen();
  expect(screen.getAllByText("Not done yet")).toHaveLength(4);
});
