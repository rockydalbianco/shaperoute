import { render } from "@testing-library/react-native";
import { Platform } from "react-native";

import { RecipeWizard } from "./RecipeWizard";

// The guide says when it is gone from the screen (TASK-564 part C2): the
// Feed's «+» opens the publishing only then, as iOS shows no sheet opened
// while another closes. Whoever does not ask has the sheet of before.

jest.mock("./userRecipesOn", () => ({ USER_RECIPES_ON: true }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () =>
  jest.requireActual("../photo/memoryDisk").memoryDisk(),
);
// What the guide asks of its sheet: the sheet itself has its own tests.
type SheetProps = {
  visible: boolean;
  onHidden?: () => void;
  onDismiss?: () => void;
};
const mockSheet: { props: SheetProps | null } = { props: null };
jest.mock("../../ui/SheetModal", () => ({
  SheetModal: (props: SheetProps) => {
    mockSheet.props = props;
    return null;
  },
}));

const realOS = Platform.OS;

beforeEach(() => {
  mockSheet.props = null;
});

afterEach(() => {
  Platform.OS = realOS;
});

async function sheetOf(onGone?: () => void): Promise<SheetProps> {
  await render(
    <RecipeWizard visible recipeId={null} onClose={jest.fn()} onGone={onGone} />,
  );
  if (mockSheet.props === null) {
    throw new Error("the guide drew no sheet");
  }
  return mockSheet.props;
}

test("on iOS «gone» is the sheet dismissed, never its way down", async () => {
  Platform.OS = "ios";
  const onGone = jest.fn();
  const sheet = await sheetOf(onGone);
  expect(sheet.onDismiss).toBe(onGone);
  expect(sheet.onHidden).toBeUndefined();
});

test("on Android «gone» is the sheet out of sight", async () => {
  Platform.OS = "android";
  const onGone = jest.fn();
  const sheet = await sheetOf(onGone);
  expect(sheet.onHidden).toBe(onGone);
  expect(sheet.onDismiss).toBeUndefined();
});

test.each(["ios", "android"] as const)(
  "without it the sheet is the one of before (%s)",
  async (os) => {
    Platform.OS = os;
    const sheet = await sheetOf();
    expect(sheet.visible).toBe(true);
    expect(sheet.onHidden).toBeUndefined();
    expect(sheet.onDismiss).toBeUndefined();
  },
);
