import type { Session } from "@shaperoute/shared-types";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, renderHook } from "@testing-library/react-native";

import { answers } from "../account/testing";
import type { AccountState } from "../account/useAccount";
import { heldAgain, useMessagesOf } from "./messagesDoor";

// The unread numbers asked every minute (TASK-557 part B): the same numbers
// keep the same door, so its readers are not drawn again for nothing.

const URL = "http://api";
const signedIn: AccountState = { status: "signedIn", session: session as Session };
const account = { state: signedIn, sessionEnded: jest.fn() };
const EVERY_MS = 1_000;

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test("the same numbers of the same account keep their object", () => {
  const was = { token: "a", unread: { unread: 2, requests: 1, groups: 0 } };
  expect(
    heldAgain(was, { token: "a", unread: { unread: 2, requests: 1, groups: 0 } }),
  ).toBe(was);
  const more = { token: "a", unread: { unread: 3, requests: 1, groups: 0 } };
  expect(heldAgain(was, more)).toBe(more);
  const other = { token: "b", unread: { unread: 2, requests: 1, groups: 0 } };
  expect(heldAgain(was, other)).toBe(other);
  const groups = { token: "a", unread: { unread: 2, requests: 1, groups: 1 } };
  expect(heldAgain(was, groups)).toBe(groups);
  expect(heldAgain(null, was)).toBe(was);
});

test("an answer that changes nothing leaves the door as it was", async () => {
  const fetchFn: jest.Mock = answers(
    { status: 200, body: { unread: 2, requests: 1 } },
    { status: 200, body: { unread: 2, requests: 1 } },
    { status: 200, body: { unread: 3, requests: 1 } },
  );
  const { result } = await renderHook(() =>
    useMessagesOf(URL, account, { fetchFn, key: null, everyMs: EVERY_MS }),
  );
  await act(async () => {});
  expect(result.current.unread).toEqual({ unread: 2, requests: 1 });
  const first = result.current;
  await act(async () => {
    await jest.advanceTimersByTimeAsync(EVERY_MS);
  });
  expect(fetchFn).toHaveBeenCalledTimes(2);
  expect(result.current).toBe(first);
  await act(async () => {
    await jest.advanceTimersByTimeAsync(EVERY_MS);
  });
  expect(fetchFn).toHaveBeenCalledTimes(3);
  expect(result.current).not.toBe(first);
  expect(result.current.unread).toEqual({ unread: 3, requests: 1 });
});
