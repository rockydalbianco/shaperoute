import basket from "@shaperoute/shared-types/fixtures/court-match-request-basketball.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session } from "@shaperoute/shared-types";
import { render, waitFor } from "@testing-library/react-native";
import { Text } from "react-native";

import type { Account } from "../account/useAccount";
import { FollowsContext } from "../social/followsDoor";
import { isCourtMatchSport, useActivityCourtMatch } from "./useActivityCourtMatch";

// The match of a basketball, tennis or padel activity for its card
// (TASK-552 part D3/H3): asked only for those sports, signed in and on.

const URL = "http://api";
const KEY = "run-1";
const SAVED = {
  format: null,
  sets: null,
  ...basket,
  id: KEY,
  activity: "basketball",
  updated_at: "2026-12-16T19:10:00Z",
};

function account(signedIn: boolean): Account {
  return {
    state: signedIn
      ? { status: "signedIn", session: session as Session }
      : { status: "signedOut" },
  } as unknown as Account;
}

function Probe(props: { sport: string | null; fetchFn: jest.Mock; on: boolean }) {
  const match = useActivityCourtMatch(KEY, props.sport, props.fetchFn, props.on);
  return <Text testID="probe">{match === null ? "none" : match.team}</Text>;
}

async function probe(
  sport: string | null,
  answer: Response,
  { on = true, signedIn = true } = {},
) {
  const fetchFn = jest.fn(async (_url: string) => answer.clone());
  const view = await render(
    <FollowsContext.Provider
      value={{ apiUrl: URL, account: account(signedIn), openProfile: jest.fn() }}
    >
      <Probe sport={sport} fetchFn={fetchFn} on={on} />
    </FollowsContext.Provider>,
  );
  return { fetchFn, view };
}

const notFound = () =>
  Response.json({ error: { code: "http_error", message: "No." } }, { status: 404 });

test("the three sports only", () => {
  expect(["basketball", "tennis", "padel"].every(isCourtMatchSport)).toBe(true);
  expect([null, undefined, "football", "run"].some(isCourtMatchSport)).toBe(false);
});

test("a match of basketball: asked at its key, given", async () => {
  const { fetchFn, view } = await probe("basketball", Response.json(SAVED));
  await waitFor(() => expect(view.getByTestId("probe")).toHaveTextContent("Bar Sport"));
  expect(String(fetchFn.mock.calls[0][0])).toBe(`${URL}/me/court-matches/${KEY}`);
});

test("404: none", async () => {
  const { fetchFn, view } = await probe("tennis", notFound());
  await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(1));
  expect(view.getByTestId("probe")).toHaveTextContent("none");
});

test("off, signed out or another sport: never asked", async () => {
  for (const [sport, options] of [
    ["basketball", { on: false }],
    ["padel", { signedIn: false }],
    ["football", {}],
  ] as const) {
    const { fetchFn, view } = await probe(sport, Response.json(SAVED), options);
    expect(fetchFn).not.toHaveBeenCalled();
    expect(view.getByTestId("probe")).toHaveTextContent("none");
  }
});
