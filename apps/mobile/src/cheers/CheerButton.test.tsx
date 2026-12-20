import sent from "@shaperoute/shared-types/fixtures/live-cheer-sent.json";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { answers, apiError } from "../account/testing";
import { CheerButton, cheerLabel, minutesLeft } from "./CheerButton";

// «Cheer» for somebody active (TASK-592 part E1): the four ready cheers,
// «Cheer sent» and when the next may go, and what a refusal shows.

const PERSON = "7d1c2a9e-1111-4c2b-9f00-2a3b4c5d6e7f";
// Two minutes and a bit before the example's again_at.
const NOW = Date.parse(sent.again_at) - 125_000;

async function show(fetchFn: jest.Mock) {
  await render(
    <CheerButton
      api={{
        baseUrl: "http://api",
        token: "t",
        fetchFn: fetchFn as unknown as typeof fetch,
        key: null,
      }}
      publicId={PERSON}
      now={() => NOW}
    />,
  );
}

async function cheer(which: string) {
  await fireEvent.press(screen.getByTestId("cheer"));
  await fireEvent.press(screen.getByTestId(`cheer-${which}`));
}

test("four ready cheers, never a text box", async () => {
  await show(answers());
  expect(screen.queryByTestId("cheer-choices")).toBeNull();
  await fireEvent.press(screen.getByTestId("cheer"));
  for (const label of ["Bravo!", "Go!", "👏", "🔥"]) {
    expect(screen.getByText(label)).toBeTruthy();
  }
  expect(screen.getAllByRole("button")).toHaveLength(4);
});

test("a cheer sent says so, and when the next may go", async () => {
  const fetchFn = answers({ status: 201, body: sent });
  await show(fetchFn);
  await cheer("fire");
  expect(JSON.parse(String(fetchFn.mock.calls[0][1]?.body))).toEqual({ cheer: "fire" });
  expect(await screen.findByText("Cheer sent")).toBeTruthy();
  expect(screen.getByText("You can cheer again in 3 min")).toBeTruthy();
  expect(screen.queryByTestId("cheer")).toBeNull();
});

test("too soon says when, without «Cheer sent»", async () => {
  await show(
    answers({
      status: 429,
      body: apiError("too_many_requests"),
      headers: { "Retry-After": "61" },
    }),
  );
  await cheer("go");
  expect(await screen.findByText("You can cheer again in 2 min")).toBeTruthy();
  expect(screen.queryByText("Cheer sent")).toBeNull();
});

test("nobody to cheer any more: the button goes, nothing is said", async () => {
  await show(answers({ status: 404, body: apiError("http_error") }));
  await cheer("bravo");
  await waitFor(() => expect(screen.queryByTestId("cheer-choices")).toBeNull());
  expect(screen.queryByTestId("cheer")).toBeNull();
  expect(screen.queryByTestId("cheer-problem")).toBeNull();
});

test("no network says so and the button stays for another try", async () => {
  await show(answers(new TypeError("Network request failed")));
  await cheer("clap");
  expect(
    await screen.findByText("No connection. Try again when you are online."),
  ).toBeTruthy();
  expect(screen.getByTestId("cheer")).toBeTruthy();
});

test("the words and the minutes", () => {
  expect(cheerLabel("bravo")).toBe("Bravo!");
  expect(cheerLabel("clap")).toBe("👏");
  expect(minutesLeft(NOW + 1, NOW)).toBe(1);
  expect(minutesLeft(NOW - 5_000, NOW)).toBe(1);
  expect(minutesLeft(NOW + 300_000, NOW)).toBe(5);
});
