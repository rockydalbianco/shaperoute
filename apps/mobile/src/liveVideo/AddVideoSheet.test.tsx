/**
 * «Add a video» while sharing live (TASK-667 part B, the user's choices 9
 * and 10): a wrong link is never sent; the warning once; «I am 18 or older»
 * only of an account that never said it; «Remove video».
 */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Alert, type AlertButton } from "react-native";

import { answers } from "../account/testing";
import type { KeptValue } from "../storage/keptValue";
import { keyboardTone } from "../theme/keyboardTone";
import { AddVideoSheet } from "./AddVideoSheet";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

const API = "http://api";
const SHARE = "0f8e2c1a-7d3b-4c55-9a10-3b2f6e1d4c77";
const LINK = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
const VIDEO = { platform: "youtube", id: "dQw4w9WgXcQ", mine: true };
const NONE = { status: 200, body: { video: null, adult_confirmed: false } };
const NONE_ADULT = { status: 200, body: { video: null, adult_confirmed: true } };
const ON = { status: 200, body: { video: VIDEO, adult_confirmed: true } };

function memory(read: boolean): KeptValue {
  let value: unknown = read ? true : null;
  return {
    load: () => value,
    save: (next) => {
      value = next;
      return true;
    },
  };
}

let alert: jest.SpyInstance;
beforeEach(() => {
  alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
});
afterEach(() => {
  jest.restoreAllMocks();
});

async function show(
  fetchFn: ReturnType<typeof answers>,
  warning: KeptValue = memory(true),
  onClose: () => void = () => {},
) {
  const api = {
    baseUrl: API,
    token: "tok",
    fetchFn: fetchFn as unknown as typeof fetch,
    key: null,
  };
  await render(
    <AddVideoSheet api={api} shareId={SHARE} onClose={onClose} warning={warning} />,
  );
  // The sheet's first question has its answer.
  await act(async () => {});
}

async function paste(link: string) {
  await fireEvent.changeText(screen.getByTestId("add-video-link"), link);
  await fireEvent.press(screen.getByTestId("add-video-confirm"));
}

function buttons(call: number): AlertButton[] {
  return alert.mock.calls[call][2] as AlertButton[];
}

function sent(fetchFn: ReturnType<typeof answers>, call: number) {
  const [url, init] = fetchFn.mock.calls[call];
  return {
    url,
    method: init?.method,
    body: init?.body === undefined ? undefined : JSON.parse(String(init.body)),
  };
}

test("the sheet: the field's name, the line under it, the button", async () => {
  await show(answers(NONE));
  expect(screen.getByRole("header", { name: "Add a video" })).toBeOnTheScreen();
  expect(screen.getByText("Video link")).toBeOnTheScreen();
  expect(
    screen.getByText("Start a live on YouTube or Twitch, then paste its link here."),
  ).toBeOnTheScreen();
  expect(screen.queryByTestId("add-video-remove")).toBeNull();
});

test.each([
  "",
  "hello",
  "https://vimeo.com/123456789",
  "https://www.youtube.com/@muw/live",
  "https://www.youtube.com/embed/live_stream?channel=UC123",
  "https://www.youtube.com.evil.example/watch?v=dQw4w9WgXcQ",
])("a wrong link is said at once and never sent: %j", async (link) => {
  const fetchFn = answers(NONE);
  await show(fetchFn);
  await paste(link);
  expect(screen.getByTestId("add-video-problem")).toHaveTextContent(
    "Use a YouTube or Twitch link.",
  );
  expect(fetchFn).toHaveBeenCalledTimes(1);
  expect(alert).not.toHaveBeenCalled();
});

test("the first link of a phone: the warning, then «Got it» keeps it read", async () => {
  const fetchFn = answers(NONE_ADULT, ON);
  const warning = memory(false);
  const onClose = jest.fn();
  await show(fetchFn, warning, onClose);
  await paste(LINK);
  expect(alert).toHaveBeenCalledTimes(1);
  expect(alert.mock.calls[0][1]).toBe(
    "Your video shows where you are, right now. Ask the people you film first.",
  );
  expect(buttons(0).map((b) => b.text)).toEqual(["Got it"]);
  // Nothing goes before «Got it».
  expect(fetchFn).toHaveBeenCalledTimes(1);
  await act(async () => buttons(0)[0].onPress?.());
  expect(warning.load()).toBe(true);
  expect(sent(fetchFn, 1)).toEqual({
    url: `${API}/me/live-shares/${SHARE}/video`,
    method: "PUT",
    body: { url: LINK },
  });
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("the warning is not shown a second time", async () => {
  const fetchFn = answers(NONE_ADULT, ON);
  await show(fetchFn, memory(true));
  await paste(LINK);
  expect(alert).not.toHaveBeenCalled();
  expect(sent(fetchFn, 1).method).toBe("PUT");
});

test("an account that never said it is asked «I am 18 or older»", async () => {
  const fetchFn = answers(NONE, ON);
  const onClose = jest.fn();
  await show(fetchFn, memory(true), onClose);
  await paste(LINK);
  expect(alert).toHaveBeenCalledTimes(1);
  expect(alert.mock.calls[0][1]).toBe(
    "To add a video, confirm that you are 18 or older.",
  );
  expect(buttons(0).map((b) => b.text)).toEqual(["Not now", "I am 18 or older"]);
  expect(fetchFn).toHaveBeenCalledTimes(1);
  await act(async () => buttons(0)[1].onPress?.());
  expect(sent(fetchFn, 1).body).toEqual({ url: LINK, adult: true });
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("«Not now» sends nothing", async () => {
  const fetchFn = answers(NONE);
  const onClose = jest.fn();
  await show(fetchFn, memory(true), onClose);
  await paste(LINK);
  await act(async () => buttons(0)[0].onPress?.());
  expect(fetchFn).toHaveBeenCalledTimes(1);
  expect(onClose).not.toHaveBeenCalled();
});

test("the warning first, then the age", async () => {
  const fetchFn = answers(NONE, ON);
  await show(fetchFn, memory(false));
  await paste(LINK);
  await act(async () => buttons(0)[0].onPress?.());
  expect(alert).toHaveBeenCalledTimes(2);
  expect(buttons(1).map((b) => b.text)).toEqual(["Not now", "I am 18 or older"]);
  expect(fetchFn).toHaveBeenCalledTimes(1);
});

test("the blanks around a pasted link are not sent", async () => {
  const fetchFn = answers(NONE_ADULT, ON);
  await show(fetchFn);
  await paste(`  ${LINK}\n`);
  expect(sent(fetchFn, 1).body).toEqual({ url: LINK });
});

test("the age never known is asked of the API again, never guessed", async () => {
  const fetchFn = answers({ status: 503 }, NONE_ADULT, ON);
  await show(fetchFn);
  await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
  await paste(LINK);
  expect(sent(fetchFn, 1).method).toBe("GET");
  expect(sent(fetchFn, 2).body).toEqual({ url: LINK });
});

test("with no answer about the age nothing is sent", async () => {
  const fetchFn = answers({ status: 503 }, { status: 503 });
  await show(fetchFn);
  await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
  // Still unknown: «Add a video» is off, and sends nothing.
  expect(screen.getByTestId("add-video-confirm")).toBeDisabled();
  await paste(LINK);
  expect(fetchFn).toHaveBeenCalledTimes(2);
  expect(screen.getByTestId("add-video-problem")).toHaveTextContent(
    "Something went wrong on our side. Try again in a moment.",
  );
});

// --- What the independent reading of the sheet found (2026-12-26) ---

/** A fetch whose answers come when the test says. */
function held() {
  const waiting: ((response: Response) => void)[] = [];
  const fetchFn = jest.fn(
    (_url: string, _init?: RequestInit) =>
      new Promise<Response>((resolve) => {
        waiting.push(resolve);
      }),
  );
  const answer = (status: number, body?: unknown) =>
    act(async () => {
      waiting.shift()?.(
        body === undefined
          ? new Response(null, { status })
          : Response.json(body, { status }),
      );
    });
  return { fetchFn, answer };
}

async function showHeld(
  fetchFn: ReturnType<typeof held>["fetchFn"],
  warning: KeptValue = memory(true),
  onClose: () => void = () => {},
) {
  const api = {
    baseUrl: API,
    token: "tok",
    fetchFn: fetchFn as unknown as typeof fetch,
    key: null,
  };
  return render(
    <AddVideoSheet api={api} shareId={SHARE} onClose={onClose} warning={warning} />,
  );
}

test("the first reading failed: it is said, «Try again» reads again", async () => {
  const fetchFn = answers(new Error("offline"), ON);
  await show(fetchFn);
  expect(screen.getByTestId("add-video-problem")).toHaveTextContent(
    "No connection. Try again when you are online.",
  );
  await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
  expect(screen.queryByTestId("add-video-problem")).toBeNull();
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  expect(screen.getByTestId("add-video-on")).toHaveTextContent(/YouTube/);
});

test("while nobody knows whether a video is on, «Remove video» is there", async () => {
  const fetchFn = answers({ status: 503 }, { status: 204 }, NONE_ADULT);
  await show(fetchFn);
  await fireEvent.press(screen.getByRole("button", { name: "Remove video" }));
  expect(sent(fetchFn, 1).method).toBe("DELETE");
  // Taken off, and the state read: nothing more to take off.
  expect(sent(fetchFn, 2).method).toBe("GET");
  expect(screen.queryByRole("button", { name: "Remove video" })).toBeNull();
});

test("a link whose answer was lost: what the server has is read, and shown", async () => {
  const fetchFn = answers(NONE_ADULT, new Error("timeout"), ON);
  const onClose = jest.fn();
  await show(fetchFn, memory(true), onClose);
  await paste(LINK);
  expect(sent(fetchFn, 2).method).toBe("GET");
  expect(screen.getByTestId("add-video-problem")).toHaveTextContent(
    "No connection. Try again when you are online.",
  );
  // The server did take it: the video is in sight, with «Remove video».
  expect(screen.getByTestId("add-video-on")).toHaveTextContent(/YouTube/);
  expect(screen.getByRole("button", { name: "Remove video" })).toBeOnTheScreen();
  expect(onClose).not.toHaveBeenCalled();
});

test("closed before the answer about the age: no link leaves, nothing is asked", async () => {
  const { fetchFn, answer } = held();
  const shown = await showHeld(fetchFn);
  // The first reading has not answered yet: the link asks again.
  await paste(LINK);
  expect(fetchFn).toHaveBeenCalledTimes(2);
  // Both are on their way; the person gives up.
  await shown.unmount();
  await answer(200, NONE_ADULT.body);
  await answer(200, NONE_ADULT.body);
  expect(fetchFn).toHaveBeenCalledTimes(2);
  expect(alert).not.toHaveBeenCalled();
});

test("closed before the answer, an account not yet 18: no question over the screen", async () => {
  const { fetchFn, answer } = held();
  const shown = await showHeld(fetchFn);
  await paste(LINK);
  await shown.unmount();
  await answer(200, NONE.body);
  await answer(200, NONE.body);
  expect(alert).not.toHaveBeenCalled();
  expect(fetchFn).toHaveBeenCalledTimes(2);
});

test("a question left on screen by a closed sheet sends nothing", async () => {
  const fetchFn = answers(NONE);
  const api = {
    baseUrl: API,
    token: "tok",
    fetchFn: fetchFn as unknown as typeof fetch,
    key: null,
  };
  const warning = memory(false);
  const shown = await render(
    <AddVideoSheet api={api} shareId={SHARE} onClose={() => {}} warning={warning} />,
  );
  await act(async () => {});
  await paste(LINK);
  await shown.unmount();
  await act(async () => buttons(0)[0].onPress?.());
  expect(warning.load()).toBeNull();
  expect(alert).toHaveBeenCalledTimes(1);
  expect(fetchFn).toHaveBeenCalledTimes(1);
});

test("while the link is on its way the sheet cannot be closed", async () => {
  const { fetchFn, answer } = held();
  const onClose = jest.fn();
  await showHeld(fetchFn, memory(true), onClose);
  await answer(200, NONE_ADULT.body);
  await paste(LINK);
  expect(fetchFn).toHaveBeenCalledTimes(2);
  const close = screen.getByRole("button", { name: "Close" });
  expect(close).toBeDisabled();
  await fireEvent.press(close);
  // Android's back too.
  let modal = close.parent;
  while (modal !== null && modal.props.onRequestClose === undefined) {
    modal = modal.parent;
  }
  await act(async () => (modal?.props.onRequestClose as () => void)());
  expect(onClose).not.toHaveBeenCalled();
  await answer(200, ON.body);
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("the field follows the app's tone and the sheet scrolls", async () => {
  await show(answers(NONE));
  expect(screen.getByTestId("add-video-link").props.keyboardAppearance).toBe(
    keyboardTone,
  );
  expect(screen.getByTestId("add-video-content").props.keyboardShouldPersistTaps).toBe(
    "handled",
  );
});

test.each([
  [{ status: 422 }, "Use a YouTube or Twitch link."],
  [{ status: 410 }, "Live ended"],
  [{ status: 401 }, "Your session has ended. Log in again."],
  [
    { status: 429 },
    "Too many requests to the API in the last minute. Wait a minute, then try again.",
  ],
])("the server's no is said, the sheet stays: %j", async (answer, words) => {
  const fetchFn = answers(NONE_ADULT, answer);
  const onClose = jest.fn();
  await show(fetchFn, memory(true), onClose);
  await paste(LINK);
  expect(screen.getByTestId("add-video-problem")).toHaveTextContent(words);
  expect(onClose).not.toHaveBeenCalled();
});

test("with a video on: its platform and «Remove video»", async () => {
  const fetchFn = answers(ON, { status: 204 });
  await show(fetchFn);
  expect(screen.getByTestId("add-video-on")).toHaveTextContent(/YouTube/);
  await fireEvent.press(screen.getByRole("button", { name: "Remove video" }));
  expect(sent(fetchFn, 1)).toEqual({
    url: `${API}/me/live-shares/${SHARE}/video`,
    method: "DELETE",
    body: undefined,
  });
  expect(screen.queryByTestId("add-video-on")).toBeNull();
});

test.each([
  [{ status: 503 }, "Something went wrong on our side. Try again in a moment."],
  // The session is over: the server took nothing off.
  [{ status: 401 }, "Your session has ended. Log in again."],
  [{ status: 404 }, "Live ended"],
  [new Error("offline"), "No connection. Try again when you are online."],
])(
  "a video is off only when the server said so: %j keeps it in sight",
  async (answer, words) => {
    const fetchFn = answers(ON, answer);
    await show(fetchFn);
    await fireEvent.press(screen.getByRole("button", { name: "Remove video" }));
    expect(screen.getByTestId("add-video-on")).toHaveTextContent(/YouTube/);
    expect(screen.getByTestId("add-video-problem")).toHaveTextContent(words);
  },
);

test("«Close» closes", async () => {
  const onClose = jest.fn();
  await show(answers(NONE), memory(true), onClose);
  await fireEvent.press(screen.getByRole("button", { name: "Close" }));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("the link's answer lost and the reading after it too: «Try again» and «Remove video»", async () => {
  const fetchFn = answers(NONE_ADULT, new Error("timeout"), new Error("offline"), ON);
  await show(fetchFn);
  await paste(LINK);
  expect(screen.getByTestId("add-video-problem")).toHaveTextContent(
    "No connection. Try again when you are online.",
  );
  // Nobody knows whether the server took it.
  expect(screen.getByRole("button", { name: "Remove video" })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
  expect(screen.getByTestId("add-video-on")).toHaveTextContent(/YouTube/);
});

test("while the video is being taken off the sheet cannot be closed", async () => {
  const { fetchFn, answer } = held();
  const onClose = jest.fn();
  await showHeld(fetchFn, memory(true), onClose);
  await answer(200, ON.body);
  await fireEvent.press(screen.getByRole("button", { name: "Remove video" }));
  const close = screen.getByRole("button", { name: "Close" });
  expect(close).toBeDisabled();
  await fireEvent.press(close);
  let modal = close.parent;
  while (modal !== null && modal.props.onRequestClose === undefined) {
    modal = modal.parent;
  }
  await act(async () => (modal?.props.onRequestClose as () => void)());
  expect(onClose).not.toHaveBeenCalled();
  // It failed: said, with the video still in sight.
  await answer(503);
  expect(screen.getByTestId("add-video-problem")).toBeOnTheScreen();
  expect(screen.getByTestId("add-video-on")).toHaveTextContent(/YouTube/);
  expect(screen.getByRole("button", { name: "Close" })).not.toBeDisabled();
});

test("while nobody knows what the server has, «Try again» is the button and «Add a video» is off", async () => {
  await show(answers(new Error("offline"), NONE_ADULT));
  expect(screen.getByTestId("add-video-confirm")).toBeDisabled();
  expect(screen.getByTestId("add-video-again")).not.toBeDisabled();
  await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
  expect(screen.queryByTestId("add-video-again")).toBeNull();
  expect(screen.getByTestId("add-video-confirm")).not.toBeDisabled();
});
