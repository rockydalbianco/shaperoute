import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert } from "react-native";

import { answers, apiError } from "../account/testing";
import { forgetOwnGallery, RETRY_AFTER_MS } from "../feed/OwnPostMenu";
import {
  GALLERY_ADULT,
  GALLERY_EXPLAINED,
  GALLERY_NOTE,
  GALLERY_QUESTION,
  GallerySetting,
} from "./GallerySetting";

// «Public gallery» in «Settings» (TASK-596 part C, ADR-0462): off from the
// start, on only with «I'm 18 or older», asked every time; not there while
// the gallery is not online (GALLERY_ON) or on an API without it.

const URL = "http://api";
const TOKEN = (session as Session).token;
const NAME = "Public gallery";

afterEach(() => {
  forgetOwnGallery();
  jest.restoreAllMocks();
  jest.useRealTimers();
});

async function show(fetchFn: jest.Mock, enabled = true) {
  const sessionEnded = jest.fn();
  await render(
    <GallerySetting
      account={{
        state: { status: "signedIn", session: session as Session },
        sessionEnded,
      }}
      enabled={enabled}
      api={{ baseUrl: URL, fetchFn, key: null }}
    />,
  );
  return sessionEnded;
}

function checked() {
  return screen.getByRole("switch").props.accessibilityState.checked;
}

/** The alert's buttons, pressed by their text. */
function alertAnswers() {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
  return {
    alert,
    press(text: string) {
      const buttons = alert.mock.calls.at(-1)?.[2] ?? [];
      buttons.find((button) => button.text === text)?.onPress?.();
    },
  };
}

test("the approved words, off as the API keeps it", async () => {
  const fetchFn: jest.Mock = answers({ status: 200, body: { gallery: false } });
  await show(fetchFn);
  const row = await screen.findByRole("switch", { name: NAME });
  expect(row.props.accessibilityState).toMatchObject({ checked: false });
  expect(screen.getByText("Show my drawings on getmuw.app/gallery")).toBeOnTheScreen();
  expect([GALLERY_NOTE, GALLERY_QUESTION, GALLERY_ADULT]).toEqual([
    "Show my drawings on getmuw.app/gallery",
    "Show your drawings in the gallery?",
    "I'm 18 or older, turn on",
  ]);
  expect(GALLERY_EXPLAINED).toBe(
    "Your posts for Everyone that draw a shape, a word or a picture, old and new, can appear on getmuw.app/gallery, a public page that search engines can list. Only the line is shown, without a map and without its start and end, with your username, the sport and the distance.",
  );
  expect(fetchFn.mock.calls[0][0]).toBe(`${URL}/me/gallery`);
  expect(fetchFn.mock.calls[0][1]).toMatchObject({
    method: "GET",
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
});

test("on asks «I'm 18 or older» each time; Cancel changes nothing", async () => {
  const { alert, press } = alertAnswers();
  const fetchFn: jest.Mock = answers(
    { status: 200, body: { gallery: false } },
    { status: 200, body: { gallery: true } },
    { status: 200, body: { gallery: false } },
    { status: 200, body: { gallery: true } },
  );
  await show(fetchFn);
  await fireEvent.press(await screen.findByRole("switch"));
  expect(alert).toHaveBeenCalledWith(
    GALLERY_QUESTION,
    GALLERY_EXPLAINED,
    expect.any(Array),
  );
  press("Cancel");
  expect(fetchFn).toHaveBeenCalledTimes(1);
  expect(checked()).toBe(false);
  await fireEvent.press(screen.getByRole("switch"));
  press(GALLERY_ADULT);
  await waitFor(() => expect(checked()).toBe(true));
  // Off: no question.
  await fireEvent.press(screen.getByRole("switch"));
  await waitFor(() => expect(checked()).toBe(false));
  expect(alert).toHaveBeenCalledTimes(2);
  // On again: asked again.
  await fireEvent.press(screen.getByRole("switch"));
  expect(alert).toHaveBeenCalledTimes(3);
  press(GALLERY_ADULT);
  await waitFor(() => expect(checked()).toBe(true));
  expect(fetchFn.mock.calls.slice(1).map(([, init]) => JSON.parse(init.body))).toEqual([
    { gallery: true, adult: true },
    { gallery: false },
    { gallery: true, adult: true },
  ]);
});

test("not there while the gallery is not online: nothing asked", async () => {
  const fetchFn: jest.Mock = answers({ status: 200, body: { gallery: true } });
  await show(fetchFn, false);
  expect(screen.queryByRole("switch")).toBeNull();
  expect(fetchFn).not.toHaveBeenCalled();
});

test("not there on an API without the gallery, and not asked again", async () => {
  jest.useFakeTimers();
  const fetchFn: jest.Mock = answers({
    status: 404,
    body: apiError("http_error", "Not Found"),
  });
  await show(fetchFn);
  await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(1));
  await act(async () => {
    jest.advanceTimersByTime(RETRY_AFTER_MS);
  });
  expect(fetchFn).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("switch")).toBeNull();
});

test("a read that did not come is asked again a minute later", async () => {
  jest.useFakeTimers();
  const fetchFn: jest.Mock = answers(new Error("offline"), {
    status: 200,
    body: { gallery: false },
  });
  await show(fetchFn);
  await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(1));
  expect(screen.queryByRole("switch")).toBeNull();
  await act(async () => {
    jest.advanceTimersByTime(RETRY_AFTER_MS);
  });
  await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(2));
  expect(await screen.findByRole("switch")).toBeOnTheScreen();
});

test("a session that ended is told", async () => {
  const fetchFn: jest.Mock = answers({
    status: 401,
    body: apiError("not_signed_in", "Sign in again."),
  });
  const sessionEnded = await show(fetchFn);
  await waitFor(() => expect(sessionEnded).toHaveBeenCalledWith(TOKEN));
});
