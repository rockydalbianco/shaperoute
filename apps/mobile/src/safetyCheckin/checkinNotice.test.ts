import data from "@shaperoute/shared-types/fixtures/safety-push-data.json";

import { saveLanguageChoice } from "../i18n/language";
import { answerCheck, declareCheckButtons, touchedCheck } from "./checkinNotice";
import { checkinShown, resetCheckin } from "./checkinStore";
import {
  alerts,
  ALERTED,
  type Answer,
  API,
  ARMED,
  ASKING,
  ENDED,
  sent,
  server,
  settle,
  SHARE,
} from "./testing";

// «Are you OK?», the notification with its two buttons (TASK-597 part C2).

jest.mock("expo-notifications", () =>
  jest.requireActual("../../__mocks__/expo-notifications"),
);
type Phone = typeof import("../../__mocks__/expo-notifications");
const phone = jest.requireMock<Phone>("expo-notifications");

const CHECKIN = `/me/live-shares/${SHARE}/checkin`;

function world(routes: Record<string, Answer | Answer[]>) {
  const fetchFn = server(routes);
  const api = {
    baseUrl: API,
    token: "tok",
    fetchFn: fetchFn as unknown as typeof fetch,
    key: null,
  };
  return { api, fetchFn };
}

beforeEach(() => {
  phone.resetPhone();
  resetCheckin();
});

afterEach(() => {
  resetCheckin();
  saveLanguageChoice("phone");
  jest.restoreAllMocks();
});

test("the phone is told the two buttons, in the app's language, each opening the app", async () => {
  saveLanguageChoice("it");
  await declareCheckButtons();
  expect(phone.setNotificationCategoryAsync).toHaveBeenCalledWith("safety_check", [
    expect.objectContaining({
      buttonTitle: "Sto bene",
      options: { opensAppToForeground: true },
    }),
    expect.objectContaining({
      buttonTitle: "Sono arrivato",
      options: { opensAppToForeground: true },
    }),
  ]);
});

test("only «Are you OK?» is a check, with the button touched", () => {
  const check = { kind: "safety_check", share_id: SHARE };
  expect(touchedCheck(check, null)).toEqual({ shareId: SHARE, answer: null });
  expect(touchedCheck(check, "safety_ok")?.answer).toBe("ok");
  expect(touchedCheck(check, "safety_arrived")?.answer).toBe("arrived");
  // The warning is for the contacts: it opens the live, as before.
  expect(touchedCheck(data, null)).toBeNull();
  expect(touchedCheck({ kind: "safety_check" }, null)).toBeNull();
  expect(touchedCheck(null, null)).toBeNull();
});

test("«I'm OK» goes to the API, and the check-in is watched again", async () => {
  const { api, fetchFn } = world({
    [`POST ${CHECKIN}/ok`]: { status: 200, body: ARMED },
  });
  await answerCheck(api, { shareId: SHARE, answer: "ok" });
  expect(sent(fetchFn)).toEqual([`POST ${CHECKIN}/ok`]);
  expect(checkinShown()?.checkin).toEqual(ARMED);
});

test("«I've arrived» closes the check-in", async () => {
  const { api, fetchFn } = world({ [`DELETE ${CHECKIN}`]: { status: 204 } });
  await answerCheck(api, { shareId: SHARE, answer: "arrived" });
  expect(sent(fetchFn)).toEqual([`DELETE ${CHECKIN}`]);
});

test("an answer that does not go says so, and goes again", async () => {
  const said = alerts();
  const { api, fetchFn } = world({
    [`POST ${CHECKIN}/ok`]: ["offline", { status: 200, body: ARMED }],
  });
  void answerCheck(api, { shareId: SHARE, answer: "ok" });
  await settle();
  expect(said.said()[0]).toMatch(/^No connection/);
  await said.press("Try again");
  expect(sent(fetchFn)).toHaveLength(2);
  expect(said.said()).toHaveLength(1);
});

test("the notification itself asks in the app; after the warning, only «I'm OK»", async () => {
  const said = alerts();
  const { api, fetchFn } = world({
    [`GET ${CHECKIN}`]: [
      { status: 200, body: ASKING },
      { status: 200, body: ALERTED },
      { status: 200, body: ENDED },
    ],
    [`DELETE ${CHECKIN}`]: { status: 204 },
  });
  const touched = { shareId: SHARE, answer: null };
  await answerCheck(api, touched);
  expect(said.said().at(-1)).toMatch(/^Check-in on · back by /);
  await said.press("I've arrived");
  expect(sent(fetchFn).at(-1)).toBe(`DELETE ${CHECKIN}`);
  await answerCheck(api, touched);
  expect(said.said().at(-1)).toMatch(/^Your contacts have been warned/);
  await expect(said.press("I've arrived")).rejects.toThrow();
  // Over meanwhile: nothing to ask.
  await answerCheck(api, touched);
  expect(said.said()).toHaveLength(2);
});
