import { act, render, screen } from "@testing-library/react-native";

import { PilatesSessionHost, startPilatesSession } from "./PilatesSessionHost";
import { SESSIONS } from "./sessions";

// TASK-676 part D2: a session over the app, and what «Save» does with it.

const DONE = { routine: "pilates_core", exercises: 3 };
const mockSave = jest.fn();
let mockScreen: {
  session: { key: string };
  onSave: (done: unknown) => void;
  onLeave: () => void;
} | null = null;
jest.mock("./SessionScreen", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    SessionScreen: (props: NonNullable<typeof mockScreen>) => {
      mockScreen = props;
      return <Text>{props.session.key}</Text>;
    },
  };
});
jest.mock("../stretchSport/useStretchOutbox", () => ({
  useStretchOutbox: () => ({ save: mockSave }),
}));
jest.mock("../intro/SavedLogo", () => ({ showSavedLogo: jest.fn() }));
const { showSavedLogo } = jest.requireMock<{ showSavedLogo: jest.Mock }>(
  "../intro/SavedLogo",
);

beforeEach(() => {
  mockSave.mockReset();
  showSavedLogo.mockClear();
});

test("it opens the session asked for, one at a time, and goes when left", async () => {
  await render(<PilatesSessionHost />);
  expect(screen.queryByText(/pilates_/)).toBeNull();
  await act(async () => startPilatesSession(SESSIONS[1]));
  await act(async () => startPilatesSession(SESSIONS[2]));
  expect(screen.getByText(SESSIONS[1].key)).toBeOnTheScreen();
  await act(async () => mockScreen?.onLeave());
  expect(screen.queryByText(/pilates_/)).toBeNull();
});

test("«Save» keeps it as pilates, and the logo says so only when kept", async () => {
  await render(<PilatesSessionHost />);
  await act(async () => startPilatesSession(SESSIONS[1]));
  mockSave.mockReturnValue("signed_out");
  await act(async () => mockScreen?.onSave(DONE));
  expect(mockSave).toHaveBeenCalledWith(DONE, "pilates");
  expect(showSavedLogo).not.toHaveBeenCalled();
  mockSave.mockReturnValue("kept");
  await act(async () => mockScreen?.onSave(DONE));
  expect(showSavedLogo).toHaveBeenCalledTimes(1);
});
