import reactions from "@shaperoute/shared-types/fixtures/comment-reactions.json";
import people from "@shaperoute/shared-types/fixtures/people.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { CommentReactions, Session } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet, type ViewStyle } from "react-native";

import type { AccountState } from "../account/useAccount";
import { color, glass } from "../theme/tokens";
import { useGlassMode } from "../ui/useGlassMode";
import { BlockedPeople } from "./BlockedPeople";
import { forgetBlocked } from "./blockedNow";
import { CommentActions } from "./CommentActions";
import { ReactionBar } from "./DrawingReactions";
import { FollowButton } from "./FollowButton";
import { FollowsContext } from "./followsDoor";
import { ReportMenu } from "./ReportMenu";
import { SuperLikeSheet } from "./SuperLikeSheet";

// The buttons of the social pages in the glass look (TASK-561 slice 5,
// ADR-0441, the user's direction B): «Following», «Unblock», the choices of
// «…» and «Cancel» of a super like are veiled glass with their rim, the
// light on top and a short shadow; «Follow», the strong one, keeps its fill
// and takes the light and the shadow; of the reactions only one's own is
// raised glass, its edge still the text's. With «Reduce Transparency» they
// stay as flat as before.

jest.mock("../ui/useGlassMode", () => ({
  ...jest.requireActual("../ui/useGlassMode"),
  useGlassMode: jest.fn(),
}));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

beforeEach(() => {
  jest.mocked(useGlassMode).mockReturnValue("glass");
  forgetBlocked();
});

const URL = "http://api";
const [ada] = people.people;
/** fire 3, wow 1; mine: fire. */
const MINE = reactions as CommentReactions;

const styleOf = (name: string) =>
  StyleSheet.flatten(screen.getByRole("button", { name }).props.style) as ViewStyle;

const shadows = (style: ViewStyle) =>
  Array.isArray(style.boxShadow) ? style.boxShadow : [];

const lit = expect.arrayContaining([
  expect.objectContaining({ inset: true, color: glass.rimTop }),
  expect.objectContaining({ offsetY: 2, color: glass.shadow }),
]);

function expectGlass(style: ViewStyle) {
  expect(style).toMatchObject({
    backgroundColor: glass.fill,
    borderWidth: 1,
    borderColor: color.borderStrong,
  });
  expect(shadows(style)).toEqual(lit);
}

function follow(state: "none" | "following") {
  return render(
    <FollowButton
      apiUrl={URL}
      token="the-token"
      publicId={ada.public_id}
      username={ada.username}
      follow={state}
      onFollow={jest.fn()}
      onSessionEnded={jest.fn()}
      fetchFn={jest.fn() as unknown as typeof fetch}
    />,
  );
}

test("«Following» is glass", async () => {
  await follow("following");
  expectGlass(styleOf("Following"));
});

test("«Follow» keeps its fill and takes the light and the shadow", async () => {
  await follow("none");
  const style = styleOf("Follow");
  expect(style.backgroundColor).toBe(color.text);
  expect(shadows(style)).toEqual(lit);
});

test("with «Reduce Transparency» «Following» stays flat", async () => {
  jest.mocked(useGlassMode).mockReturnValue("solid");
  await follow("following");
  const style = styleOf("Following");
  expect(style.backgroundColor).toBe(color.surfaceRaised);
  expect(shadows(style)).toEqual([]);
});

test("the choices of «…» are glass", async () => {
  await render(
    <ReportMenu
      apiUrl={URL}
      token="the-token"
      target={{ kind: "drawing", id: "5f0c2a9e-81d4-4b7a-9c3e-6d2f1a0b8e57" }}
      person={ada}
      onSessionEnded={jest.fn()}
      fetchFn={jest.fn() as unknown as typeof fetch}
      apiKey={null}
    />,
  );
  await fireEvent.press(screen.getByRole("button", { name: "More" }));
  expectGlass(styleOf("Report"));
  expectGlass(styleOf("Block Ada_runs"));
});

test("«Cancel» of a super like is glass", async () => {
  await render(
    <SuperLikeSheet
      visible
      sending={false}
      problem={null}
      onSend={jest.fn()}
      onCancel={jest.fn()}
    />,
  );
  expectGlass(styleOf("Cancel"));
});

test("«Unblock» is glass", async () => {
  const signedIn: AccountState = { status: "signedIn", session: session as Session };
  const fetchFn = jest.fn(async () =>
    Response.json({ people: [ada], next: null, total: 1 }),
  ) as unknown as typeof fetch;
  await render(
    <FollowsContext.Provider
      value={{
        apiUrl: URL,
        account: { state: signedIn, sessionEnded: jest.fn() },
        openProfile: jest.fn(),
      }}
    >
      <BlockedPeople fetchFn={fetchFn} apiKey={null} />
    </FollowsContext.Provider>,
  );
  await fireEvent.press(screen.getByRole("button", { name: "Blocked people" }));
  await screen.findByText("Ada_runs");
  expectGlass(styleOf("Unblock Ada_runs"));
});

test("of the reactions of a drawing, only one's own is raised glass", async () => {
  await render(<ReactionBar mine="fire" onChoose={jest.fn()} />);
  const mine = styleOf("Fire");
  expect(mine.borderRadius).toBeGreaterThan(0);
  expect(shadows(mine)).toEqual(lit);
  expect(mine.backgroundColor).toBe(glass.fill);
  // Its edge stays the text's, to be told apart from the others.
  expect(mine.borderColor).toBe(color.text);
  expect(shadows(styleOf("Wow"))).toEqual([]);
});

test("of the reactions of a comment, only one's own is raised glass", async () => {
  await render(
    <CommentActions reactions={MINE} onReply={jest.fn()} onReact={jest.fn()} />,
  );
  await fireEvent.press(screen.getByRole("button", { name: "Your reaction: Fire" }));
  expect(shadows(styleOf("Fire"))).toEqual(lit);
  expect(shadows(styleOf("Wow"))).toEqual([]);
});

test("with «Reduce Transparency» one's own reaction is flat as before", async () => {
  jest.mocked(useGlassMode).mockReturnValue("solid");
  await render(<ReactionBar mine="fire" onChoose={jest.fn()} />);
  const mine = styleOf("Fire");
  expect(shadows(mine)).toEqual([]);
  expect(mine.backgroundColor).toBe(color.surfaceRaised);
  expect(mine.borderColor).toBe(color.text);
});
