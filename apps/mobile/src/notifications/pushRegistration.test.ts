import type { PushTokenRequest } from "@shaperoute/shared-types";

import type { AccountOutcome } from "../api/accounts";
import type { PushPermission } from "./pushDevice";
import { type PushDeps, sendPushToken, takeBackPushToken } from "./pushRegistration";
import { type PushSent, sessionMark } from "./pushSent";

const PHONE = "ExponentPushToken[this-phone]";
const OK: AccountOutcome<null> = { kind: "ok", value: null };
const OFFLINE: AccountOutcome<null> = { kind: "unreachable", url: "http://api" };

/** A phone, an API and a keychain, faked; `kept` is the keychain. */
function fakes(permission: PushPermission = "granted", token: string | null = PHONE) {
  let kept: PushSent | null = null;
  const keep = jest.fn(async (_request: PushTokenRequest) => OK);
  const forget = jest.fn(async (_token: string) => OK);
  const deps: PushDeps = {
    permission: jest.fn(async () => permission),
    deviceToken: jest.fn(async () => token),
    platform: "ios",
    session: "0000beef",
    keep,
    forget,
    sent: () => kept,
    save: async (sent) => {
      kept = sent;
    },
    clear: async () => {
      kept = null;
    },
  };
  return { deps, keep, forget, kept: () => kept };
}

test("allowed, the token goes once, with the platform and the language", async () => {
  const { deps, keep, kept } = fakes();
  expect(await sendPushToken(7, "it", deps)).toEqual({ kind: "sent" });
  expect(keep).toHaveBeenCalledWith({ token: PHONE, platform: "ios", language: "it" });
  expect(kept()).toEqual({
    userId: 7,
    token: PHONE,
    language: "it",
    session: "0000beef",
  });
  // At the next opening: nothing new to say.
  expect(await sendPushToken(7, "it", deps)).toEqual({ kind: "already" });
  expect(keep).toHaveBeenCalledTimes(1);
});

test("another language, account or token sends it again", async () => {
  const { deps, keep } = fakes();
  await sendPushToken(7, "it", deps);
  await sendPushToken(7, "en", deps);
  await sendPushToken(8, "en", deps);
  expect(keep).toHaveBeenCalledTimes(3);
  deps.deviceToken = async () => "ExponentPushToken[new-one]";
  expect(await sendPushToken(8, "en", deps)).toEqual({ kind: "sent" });
  expect(keep).toHaveBeenCalledTimes(4);
});

test("a new session sends it again, the same one does not (TASK-567)", async () => {
  const { deps, keep } = fakes();
  await sendPushToken(7, "it", deps);
  // Signed in again after a password reset: the API forgot the token.
  deps.session = "1234abcd";
  expect(await sendPushToken(7, "it", deps)).toEqual({ kind: "sent" });
  expect(await sendPushToken(7, "it", deps)).toEqual({ kind: "already" });
  expect(keep).toHaveBeenCalledTimes(2);
});

test("a record kept before the sessions were marked sends it once more", async () => {
  const { deps, keep, kept } = fakes();
  await deps.save({ userId: 7, token: PHONE, language: "it" });
  expect(await sendPushToken(7, "it", deps)).toEqual({ kind: "sent" });
  expect(kept()?.session).toBe("0000beef");
  expect(await sendPushToken(7, "it", deps)).toEqual({ kind: "already" });
  expect(keep).toHaveBeenCalledTimes(1);
});

test("the mark tells sessions apart and holds nothing of the token", () => {
  const token = "x7Kq9mZp2Lw4Rt8Vb1Nc6Hd3Fg5Js0Ya";
  const mark = sessionMark(token);
  expect(mark).toMatch(/^[0-9a-f]{8}$/);
  expect(sessionMark(token)).toBe(mark);
  expect(sessionMark(`${token}b`)).not.toBe(mark);
  expect(token).not.toContain(mark);
  expect(sessionMark("")).toBe("811c9dc5");
});

test("without the phone's permission, or a token, nothing goes", async () => {
  for (const permission of ["denied", "undetermined"] as const) {
    const { deps, keep } = fakes(permission);
    expect(await sendPushToken(7, "en", deps)).toEqual({ kind: "not_allowed" });
    expect(deps.deviceToken).not.toHaveBeenCalled();
    expect(keep).not.toHaveBeenCalled();
  }
  // Expo Go, or Expo out of reach.
  const { deps, keep } = fakes("granted", null);
  expect(await sendPushToken(7, "en", deps)).toEqual({ kind: "no_token" });
  expect(keep).not.toHaveBeenCalled();
});

test("a token the API did not take is sent again next time", async () => {
  const { deps, keep, kept } = fakes();
  keep.mockResolvedValueOnce(OFFLINE);
  expect(await sendPushToken(7, "en", deps)).toEqual({
    kind: "failed",
    outcome: OFFLINE,
  });
  expect(kept()).toBeNull();
  expect(await sendPushToken(7, "en", deps)).toEqual({ kind: "sent" });
});

test("switched off, the token comes back from the API and is forgotten", async () => {
  const { deps, forget, kept } = fakes();
  await sendPushToken(7, "en", deps);
  expect(await takeBackPushToken(7, deps)).toBe(true);
  expect(forget).toHaveBeenCalledWith(PHONE);
  expect(kept()).toBeNull();
  // Nothing left: nothing asked.
  expect(await takeBackPushToken(7, deps)).toBe(true);
  expect(forget).toHaveBeenCalledTimes(1);
});

test("offline the token is taken back later; an API of before never had it", async () => {
  const { deps, forget, kept } = fakes();
  await sendPushToken(7, "en", deps);
  forget.mockResolvedValueOnce(OFFLINE);
  expect(await takeBackPushToken(7, deps)).toBe(false);
  expect(kept()).not.toBeNull();
  const notFound: AccountOutcome<null> = {
    kind: "api_error",
    code: "http_error",
    message: "Not Found",
    suggested_distance_m: null,
    retryAfterS: null,
  };
  forget.mockResolvedValueOnce(notFound);
  expect(await takeBackPushToken(7, deps)).toBe(true);
  expect(kept()).toBeNull();
});

test("another account's token is not taken back", async () => {
  const { deps, forget } = fakes();
  await sendPushToken(7, "en", deps);
  expect(await takeBackPushToken(8, deps)).toBe(true);
  expect(forget).not.toHaveBeenCalled();
});
