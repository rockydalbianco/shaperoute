import session from "@shaperoute/shared-types/fixtures/session.json";
import type { PeoplePage, Session } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import type { AccountState } from "../account/useAccount";
import { color } from "../theme/tokens";
import { contrastOf, inkOn, tintOver } from "../ui/tint";
import { FollowLists, LIST_COLOUR } from "./FollowLists";
import { FollowsContext } from "./followsDoor";

// The three counts of «Profile» with a colour each, as the icons of the
// iPhone's «Settings» (TASK-523 part E, ADR-0417; the user's «Sì, rosso
// arancio blu», 2026-12-01): the requests orange, the followers blue, those
// it follows green.

const URL = "http://api";
const signedIn: AccountState = { status: "signedIn", session: session as Session };
const PAGE: PeoplePage = { people: [], next: null, total: 3 };

async function show() {
  const fetchFn = jest.fn(async () => Response.json(PAGE)) as unknown as jest.Mock;
  await render(
    <FollowsContext.Provider
      value={{
        apiUrl: URL,
        account: { state: signedIn, sessionEnded: jest.fn() },
        openProfile: jest.fn(),
      }}
    >
      <FollowLists fetchFn={fetchFn} apiKey={null} />
    </FollowsContext.Provider>,
  );
  await screen.findByRole("button", { name: "Followers, 3" });
}

const LISTS = ["requests", "followers", "following"] as const;
const NAME = { requests: "Requests", followers: "Followers", following: "Following" };

test("orange, blue and green, each count on the veil of its colour", async () => {
  expect(LIST_COLOUR).toEqual({
    requests: color.hue.orange,
    followers: color.hue.blue,
    following: color.section.messages,
  });
  await show();
  for (const list of LISTS) {
    const tile = screen.getByRole("button", { name: new RegExp(`^${NAME[list]}`) });
    expect(tile).toHaveStyle({
      backgroundColor: tintOver(LIST_COLOUR[list], color.surface),
    });
  }
});

test("the number is in its colour where the tone holds it as words, and always reads", async () => {
  await show();
  for (const list of LISTS) {
    const ink = inkOn(LIST_COLOUR[list], color.text);
    expect(screen.getByTestId(`follow-count-number-${list}`)).toHaveStyle({
      color: ink,
    });
    // AA on its veil, in whichever tone the tests run.
    expect(
      contrastOf(ink, tintOver(LIST_COLOUR[list], color.surface)),
    ).toBeGreaterThanOrEqual(4.5);
  }
});

test("the open count is told by its edge in its colour, not by the tint alone", async () => {
  await show();
  const followers = screen.getByRole("button", { name: "Followers, 3" });
  await fireEvent.press(followers);
  const open = screen.getByRole("button", { name: "Followers, 3" });
  expect(open).toHaveStyle({ borderColor: color.hue.blue });
  expect(open).toBeExpanded();
  expect(screen.getByRole("button", { name: "Following, 3" })).not.toHaveStyle({
    borderColor: color.section.messages,
  });
});
