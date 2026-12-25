import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session } from "@shaperoute/shared-types";
import { render, screen, within } from "@testing-library/react-native";

import { setCurrentOwner } from "../account/currentOwner";
import type { Account } from "../account/useAccount";
import { SettingsPage } from "./SettingsPage";

// Where the row of «My cycle» is once CYCLE_ON goes on (TASK-673 part A2):
// in «PREFERENCES», for the account signed in. Here the switch is turned on
// for the test alone.

jest.mock("expo-notifications");
jest.mock("expo-file-system", () => jest.requireActual("../cycle/memoryDisk.testing"));
jest.mock("../cycle/cycleSwitch", () => ({ CYCLE_ON: true, FERTILE_DAYS_ON: false }));

const signedIn = session as Session;

afterAll(() => {
  setCurrentOwner(null);
});

test("with the switch on, the row is among the preferences", async () => {
  setCurrentOwner(signedIn.user.id);
  const account: Account = {
    state: { status: "signedIn", session: signedIn },
    busy: null,
    problem: null,
    signUp: jest.fn(),
    signIn: jest.fn(),
    signOut: jest.fn(),
    deleteAccount: jest.fn(),
    editProfile: jest.fn(),
    changeEmail: jest.fn(),
    changePhone: jest.fn(),
    changeNotifications: jest.fn(),
    clearProblem: jest.fn(),
    sessionEnded: jest.fn(),
  };
  await render(
    <SettingsPage user={signedIn.user} account={account} onAbout={jest.fn()} />,
  );
  const preferences = within(screen.getByTestId("settings-card-preferences"));
  expect(preferences.getByRole("button", { name: "My cycle" })).toBeOnTheScreen();
  expect(
    preferences.getByText("Log your period and see it next to your training."),
  ).toBeOnTheScreen();
});
