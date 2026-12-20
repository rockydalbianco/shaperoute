import one from "@shaperoute/shared-types/fixtures/gear.json";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { answers, apiError } from "../account/testing";
import { boughtOn, GearEditor } from "./GearEditor";

// «Save» on a new item whose photo then fails (TASK-571 part A): a second
// «Save» changes the item made by the first instead of adding another, and
// leaving the editor shows it in the list. The month it was bought is read
// on the phone's own calendar, not in UTC.

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

const URL = "http://api";
const ID = one.id;

async function show(fetchFn: jest.Mock) {
  const onSaved = jest.fn();
  const onClose = jest.fn();
  await render(
    <GearEditor
      visible
      item={null}
      onClose={onClose}
      onSaved={onSaved}
      token="t"
      api={{ baseUrl: URL, fetchFn, key: null }}
      onSessionEnded={jest.fn()}
      pick={async () => ({ kind: "picked", base64: "AAAA", width: 10, height: 10 })}
    />,
  );
  await fireEvent.changeText(screen.getByLabelText("Brand"), "Hoka");
  await fireEvent.press(screen.getByText("Choose a picture"));
  return { onSaved, onClose };
}

function call(fetchFn: jest.Mock, index: number): [string, string | undefined] {
  const [url, init] = fetchFn.mock.calls[index] as [string, RequestInit | undefined];
  return [url, init?.method];
}

test("a second Save after the photo failed changes the item made by the first", async () => {
  const fetchFn = answers(
    { status: 201, body: one },
    { status: 500, body: apiError("internal_error") },
    { status: 200, body: one },
    { status: 200, body: one },
  );
  const { onSaved } = await show(fetchFn);

  await fireEvent.press(screen.getByText("Save"));
  await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(2));
  expect(call(fetchFn, 0)).toEqual([`${URL}/me/gear`, "POST"]);
  expect(call(fetchFn, 1)).toEqual([`${URL}/me/gear/${ID}/photo`, "PUT"]);
  expect(onSaved).not.toHaveBeenCalled();

  await fireEvent.press(await screen.findByText("Save"));
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(fetchFn).toHaveBeenCalledTimes(4);
  expect(call(fetchFn, 2)).toEqual([`${URL}/me/gear/${ID}`, "PUT"]);
  expect(call(fetchFn, 3)).toEqual([`${URL}/me/gear/${ID}/photo`, "PUT"]);
});

test("leaving after the photo failed shows the item made in the list", async () => {
  const fetchFn = answers(
    { status: 201, body: one },
    { status: 500, body: apiError("internal_error") },
  );
  const { onSaved, onClose } = await show(fetchFn);

  await fireEvent.press(screen.getByText("Save"));
  await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(2));
  await fireEvent.press(await screen.findByText("Cancel"));

  expect(onSaved).toHaveBeenCalledTimes(1);
  expect(onClose).not.toHaveBeenCalled();
});

test("leaving before any Save only closes", async () => {
  const fetchFn = answers();
  const { onSaved, onClose } = await show(fetchFn);

  await fireEvent.press(screen.getByText("Cancel"));

  expect(onClose).toHaveBeenCalledTimes(1);
  expect(onSaved).not.toHaveBeenCalled();
  expect(fetchFn).not.toHaveBeenCalled();
});

describe("the month it was bought, on the phone's calendar", () => {
  const zone = process.env.TZ;
  afterEach(() => {
    process.env.TZ = zone;
  });

  test("in Rome, half past midnight on the 1st takes this month", () => {
    process.env.TZ = "Europe/Rome";
    const today = new Date(2026, 11, 1, 0, 30);
    expect(boughtOn("12", "2026", undefined, today)).toBe("2026-12-01");
  });

  test("in Los Angeles, the last evening of a month refuses the next one", () => {
    process.env.TZ = "America/Los_Angeles";
    const today = new Date(2026, 10, 30, 21, 0);
    expect(boughtOn("12", "2026", undefined, today)).toBeUndefined();
    expect(boughtOn("11", "2026", undefined, today)).toBe("2026-11-01");
  });
});
