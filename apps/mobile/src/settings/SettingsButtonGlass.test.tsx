import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session, User } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet, type ViewStyle } from "react-native";

import type { AccountEmail } from "../account/accountEmail";
import { NO_BODY, saveBody } from "../body/bodyProfile";
import { color, glass } from "../theme/tokens";
import { useGlassMode } from "../ui/useGlassMode";
import { BodyPage } from "./BodyPage";
import { EmailSetting } from "./EmailSetting";
import { FeedbackSetting } from "./FeedbackSetting";
import { PhoneSetting } from "./PhoneSetting";
import { ToneSetting } from "./ToneSetting";

// The buttons of «Settings» in the glass look (TASK-561 slice 3, ADR-0441,
// the user's direction B): «Save», «Send», the buttons of the email to
// confirm, «Apply» of the tone and the chosen «Sex» are veiled glass with
// their rim, the light on top and a short shadow. With «Reduce
// Transparency» or «Increase Contrast» they stay as flat as before.

jest.mock("../ui/useGlassMode", () => ({
  ...jest.requireActual("../ui/useGlassMode"),
  useGlassMode: jest.fn(),
}));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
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
    delete(): void {
      files.delete(this.uri);
    }
  }
  return { File, Paths: { document: { uri: "file:///documents/" } } };
});
jest.mock("../units/phoneUnits", () => ({ phoneUnits: jest.fn(() => "km") }));
jest.mock("expo", () => ({
  ...jest.requireActual<typeof import("expo")>("expo"),
  reloadAppAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock("../theme/tone", () => {
  const actual = jest.requireActual<typeof import("../theme/tone")>("../theme/tone");
  return { ...actual, saveToneChoice: jest.fn(() => true) };
});

beforeEach(() => jest.mocked(useGlassMode).mockReturnValue("glass"));
afterEach(async () => {
  await act(async () => saveBody(NO_BODY));
});

const user = session.user as User;

function emails(): AccountEmail {
  return {
    on: true,
    check: jest.fn(),
    askReset: jest.fn(async () => null),
    sendAgain: jest.fn(async () => null),
    cancelChange: jest.fn(async () => null),
  };
}

const styleOf = (name: string | RegExp, role: "button" | "radio" = "button") =>
  StyleSheet.flatten(screen.getByRole(role, { name }).props.style) as ViewStyle;

const shadows = (style: ViewStyle) =>
  Array.isArray(style.boxShadow) ? style.boxShadow : [];

function expectGlass(style: ViewStyle) {
  expect(style).toMatchObject({
    backgroundColor: glass.fill,
    borderWidth: 1,
    borderColor: color.borderStrong,
  });
  expect(shadows(style)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ inset: true, color: glass.rimTop }),
      expect.objectContaining({ offsetY: 2, color: glass.shadow }),
    ]),
  );
}

function expectFlat(style: ViewStyle) {
  expect(style.backgroundColor).toBe(color.surfaceRaised);
  expect(shadows(style)).toEqual([]);
}

async function emailSave() {
  await render(<EmailSetting user={user} account={{ changeEmail: jest.fn() }} />);
  await fireEvent.press(screen.getByRole("button", { name: "Change email" }));
  return styleOf(/^Sav/);
}

async function phoneSave() {
  await render(<PhoneSetting user={user} account={{ changePhone: jest.fn() }} />);
  await fireEvent.press(screen.getByRole("button", { name: "Phone number, Add" }));
  return styleOf(/^Sav/);
}

async function feedbackSend() {
  const account = {
    state: { status: "signedIn" as const, session: session as Session },
    sessionEnded: jest.fn(),
  };
  await render(
    <FeedbackSetting account={account} send={jest.fn()} baseUrl="https://api.test" />,
  );
  await fireEvent.press(screen.getByRole("button", { name: "Send feedback" }));
  return styleOf(/^Send$/);
}

async function confirmAgain() {
  const notConfirmed = { ...user, email_confirmed: false } as User;
  await render(
    <EmailSetting
      user={notConfirmed}
      account={{ changeEmail: jest.fn(), email: emails() }}
    />,
  );
  return styleOf("Send the link again");
}

async function toneApply() {
  await render(<ToneSetting />);
  await fireEvent.press(screen.getByRole("button", { name: "Tone, Dark" }));
  await fireEvent.press(screen.getByRole("radio", { name: "Light" }));
  return styleOf("Apply");
}

test.each([
  ["«Save» of the email", emailSave],
  ["«Save» of the phone number", phoneSave],
  ["«Send» of the feedback", feedbackSend],
  ["«Send the link again» of the email to confirm", confirmAgain],
  ["«Apply» of the tone", toneApply],
])("%s is veiled glass", async (_name, shown) => {
  expectGlass(await shown());
});

test.each([
  ["«Save» of the email", emailSave],
  ["«Send» of the feedback", feedbackSend],
  ["«Apply» of the tone", toneApply],
])("%s stays flat with «Increase Contrast»", async (_name, shown) => {
  jest.mocked(useGlassMode).mockReturnValue("contrast");
  expectFlat(await shown());
});

test("only the chosen «Sex» is raised glass, the others stay as they were", async () => {
  await render(<BodyPage visible onClose={jest.fn()} />);
  expect(shadows(styleOf("Female", "radio"))).toEqual([]);
  await fireEvent.press(screen.getByRole("radio", { name: "Female" }));
  expectGlass(styleOf("Female", "radio"));
  const other = styleOf("Male", "radio");
  expect(shadows(other)).toEqual([]);
  expect(other.backgroundColor).toBe(color.surface);
});

test("with «Reduce Transparency» the chosen «Sex» is flat as before", async () => {
  jest.mocked(useGlassMode).mockReturnValue("solid");
  await render(<BodyPage visible onClose={jest.fn()} />);
  await fireEvent.press(screen.getByRole("radio", { name: "Female" }));
  expectFlat(styleOf("Female", "radio"));
});
