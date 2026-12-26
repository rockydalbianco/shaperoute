/**
 * «Report video» (TASK-667 part B): the reasons of the app's report menu,
 * sent as the kind `live_video` with the share's id.
 */
import { REPORT_KINDS, REPORT_REASONS } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { answers } from "../account/testing";
import { REASON_TEXTS } from "../social/ReportMenu";
import { LiveVideoReport } from "./LiveVideoReport";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

const SHARE = "0f8e2c1a-7d3b-4c55-9a10-3b2f6e1d4c77";

async function show(fetchFn: ReturnType<typeof answers>) {
  await render(
    <LiveVideoReport
      apiUrl="http://api"
      token="tok"
      shareId={SHARE}
      fetchFn={fetchFn as unknown as typeof fetch}
      apiKey={null}
    />,
  );
}

test("the kind is one the API takes", () => {
  expect(REPORT_KINDS).toContain("live_video");
});

test("a reason sends the report of the share's video, then thanks", async () => {
  const fetchFn = answers({ status: 204 });
  await show(fetchFn);
  await fireEvent.press(screen.getByRole("button", { name: "Report video" }));
  expect(screen.getByText("Why are you reporting this?")).toBeOnTheScreen();
  const reason = REPORT_REASONS[0];
  await fireEvent.press(screen.getByRole("button", { name: REASON_TEXTS[reason] }));
  await act(async () => {});
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe("http://api/reports");
  expect(init?.method).toBe("POST");
  expect(JSON.parse(String(init?.body))).toEqual({
    kind: "live_video",
    id: SHARE,
    reason,
  });
  expect(
    screen.getByText("Thanks for telling us. We will look at it."),
  ).toBeOnTheScreen();
});

test("«Cancel» sends nothing", async () => {
  const fetchFn = answers();
  await show(fetchFn);
  await fireEvent.press(screen.getByRole("button", { name: "Report video" }));
  await fireEvent.press(screen.getByRole("button", { name: "Cancel" }));
  expect(fetchFn).not.toHaveBeenCalled();
});

test("a report that did not go says so, and not thanks", async () => {
  const fetchFn = answers({ status: 503 });
  await show(fetchFn);
  await fireEvent.press(screen.getByRole("button", { name: "Report video" }));
  await fireEvent.press(
    screen.getByRole("button", { name: REASON_TEXTS[REPORT_REASONS[0]] }),
  );
  await act(async () => {});
  expect(screen.queryByText("Thanks for telling us. We will look at it.")).toBeNull();
  expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
});

test("closed while it was sending, the sheet does not come back with the answer", async () => {
  let answer: (response: Response) => void = () => {};
  const fetchFn = jest.fn(
    () =>
      new Promise<Response>((resolve) => {
        answer = resolve;
      }),
  );
  await show(fetchFn as unknown as ReturnType<typeof answers>);
  await fireEvent.press(screen.getByRole("button", { name: "Report video" }));
  await fireEvent.press(
    screen.getByRole("button", { name: REASON_TEXTS[REPORT_REASONS[0]] }),
  );
  expect(screen.getByText("Sending…")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Cancel" }));
  await act(async () => answer(new Response(null, { status: 204 })));
  expect(screen.queryByText("Thanks for telling us. We will look at it.")).toBeNull();
  expect(screen.queryByText("Why are you reporting this?")).toBeNull();
});
