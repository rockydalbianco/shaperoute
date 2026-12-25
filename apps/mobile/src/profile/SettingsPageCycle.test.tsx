import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session } from "@shaperoute/shared-types";
import { render, screen } from "@testing-library/react-native";

import { setCurrentOwner } from "../account/currentOwner";
import type { Account } from "../account/useAccount";
import { CYCLE_ON } from "../cycle/cycleOn";
import { SettingsPage } from "./SettingsPage";

// «My cycle» in «Settings» as the stores' app has it (TASK-673 part A2):
// with CYCLE_ON off, as it is everywhere but the testers' preview, the row
// is not there, for an account signed in too, and nothing of the section is
// read from the phone.

jest.mock("expo-notifications");
jest.mock("expo-file-system", () => jest.requireActual("../cycle/memoryDisk.testing"));

const disk =
  jest.requireMock<typeof import("../cycle/memoryDisk.testing")>("expo-file-system");

const signedIn = session as Session;

afterAll(() => {
  setCurrentOwner(null);
});

test("the switch is off", () => {
  expect(CYCLE_ON).toBe(false);
});

test("«Settings» has no «My cycle» row, and reads no file of the section", async () => {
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
  // The page is there, with the row «My cycle» would follow.
  expect(screen.getByText("PREFERENCES")).toBeOnTheScreen();
  expect(screen.getByText("Body")).toBeOnTheScreen();
  expect(screen.queryByText("My cycle")).toBeNull();
  expect(screen.queryByLabelText("My cycle")).toBeNull();
  expect(screen.queryByTestId("cycle-setting")).toBeNull();
  expect(
    screen.queryByText("Log your period and see it next to your training."),
  ).toBeNull();
  // No file of the section's folder was looked for.
  expect([...disk.files.keys(), ...disk.folders].join(" ")).not.toMatch(/phone-only/);
});
