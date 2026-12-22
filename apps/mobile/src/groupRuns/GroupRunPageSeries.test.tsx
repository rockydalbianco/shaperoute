/**
 * A date of a repeating outing on its page (TASK-610 part B2, the user's
 * choice D6): «Every Tuesday · 19:00» under the day; «Edit» and «Cancel»
 * ask «Which dates?»; «This and the next dates» cancelled stops the series
 * from this date. A series the page may not read (404) or the switch off:
 * the page as before.
 */
import outing from "@shaperoute/shared-types/fixtures/group-outing.json";
import series from "@shaperoute/shared-types/fixtures/group-run-series.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { GroupOutingDetail, Session } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Alert } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import type { AccountState } from "../account/useAccount";
import { FollowsContext } from "../social/followsDoor";
import { closeGroupRunPage } from "./groupRunDoor";
import { GroupRunPage } from "./GroupRunPage";
import { repeatLine } from "./groupSeries";

const mockOn = { value: true };
jest.mock("./groupSeriesOn", () => ({
  get GROUP_SERIES_ON() {
    return mockOn.value;
  },
}));
jest.mock("react-native-webview");

// Mine, upcoming, the second date of the series; the API says who cancels.
const DATE = {
  ...outing,
  may_cancel: true,
  series_id: series.id,
  series_n: 1,
  series_every_weeks: 1,
} as unknown as GroupOutingDetail;

type Call = { url: string; method: string };

/** The outing at its address, the series (or a 404) at its own. */
function api(found: unknown | null, run: GroupOutingDetail = DATE) {
  const calls: Call[] = [];
  const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    calls.push({ url: url.replace("http://api", ""), method });
    if (method !== "GET") {
      return new Response(null, { status: 204 });
    }
    if (url.includes("/group-run-series/")) {
      return found === null
        ? Response.json(
            { error: { code: "http_error", message: "No repeating outing." } },
            { status: 404 },
          )
        : Response.json(found, { status: 200 });
    }
    return Response.json(run, { status: 200 });
  });
  return { fetchFn: fetchFn as unknown as typeof fetch, calls };
}

async function shown(fetchFn: typeof fetch) {
  const state: AccountState = { status: "signedIn", session: session as Session };
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <FollowsContext.Provider
        value={{
          apiUrl: "http://api",
          account: { state, sessionEnded: () => {} },
          openProfile: () => {},
        }}
      >
        <GroupRunPage
          groupRunId={DATE.id}
          onBack={() => {}}
          fetchFn={fetchFn}
          apiKey={null}
        />
      </FollowsContext.Provider>
    </SafeAreaProvider>,
  );
}

let alert: jest.SpyInstance;
beforeEach(() => {
  alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
});
afterEach(() => {
  alert.mockRestore();
  mockOn.value = true;
  closeGroupRunPage();
});

const buttons = (call: number) =>
  alert.mock.calls[call][2] as { text: string; onPress?: () => void }[];

test("the page says how the outing repeats, and reads its series", async () => {
  const { fetchFn, calls } = api(series);
  await shown(fetchFn);
  expect(await screen.findByTestId("group-run-repeat")).toHaveTextContent(
    repeatLine(DATE, series)!,
  );
  expect(calls).toContainEqual({
    url: `/group-run-series/${series.id}`,
    method: "GET",
  });
});

test("«Cancel» asks which dates; only this one is cancelled as before", async () => {
  const { fetchFn, calls } = api(series);
  await shown(fetchFn);
  await screen.findByTestId("group-run-repeat");
  await fireEvent.press(screen.getByTestId("group-run-cancel"));
  expect(alert.mock.calls[0][0]).toBe("Which dates?");
  buttons(0)[0].onPress!();
  expect(alert.mock.calls[1][0]).toBe("Cancel group run");
  await buttons(1)[1].onPress!();
  expect(calls).toContainEqual({ url: `/group-runs/${DATE.id}`, method: "DELETE" });
});

test("this and the next dates cancelled: the series stops from this date", async () => {
  const { fetchFn, calls } = api(series);
  await shown(fetchFn);
  await screen.findByTestId("group-run-repeat");
  await fireEvent.press(screen.getByTestId("group-run-cancel"));
  buttons(0)[1].onPress!();
  expect(alert.mock.calls[1][0]).toBe("Stop repeating");
  expect(alert.mock.calls[1][1]).toContain(DATE.title);
  expect(calls.some((call) => call.method === "DELETE")).toBe(false);
  await buttons(1)[1].onPress!();
  expect(calls).toContainEqual({
    url: `/group-run-series/${series.id}?from_group_run_id=${DATE.id}`,
    method: "DELETE",
  });
});

test("«Edit» asks which dates, and opens the form for the series", async () => {
  const { fetchFn } = api(series);
  await shown(fetchFn);
  await screen.findByTestId("group-run-repeat");
  await fireEvent.press(screen.getByTestId("group-run-edit"));
  expect(alert.mock.calls[0][0]).toBe("Which dates?");
  expect(buttons(0).map((button) => button.text)).toEqual([
    "Only this date",
    "This and the next dates",
    "Not now",
  ]);
  expect(screen.queryByTestId("group-run-title")).toBeNull();
});

test("who may stop but not change it is asked only on «Cancel»", async () => {
  const { fetchFn } = api({ ...series, may_change: false });
  await shown(fetchFn);
  await screen.findByTestId("group-run-repeat");
  await fireEvent.press(screen.getByTestId("group-run-edit"));
  expect(alert).not.toHaveBeenCalled();
  expect(await screen.findByTestId("group-run-title")).toBeTruthy();
});

test("a series the page may not read (404): the date alone, as before", async () => {
  const { fetchFn, calls } = api(null);
  await shown(fetchFn);
  // The card's own rhythm still says how it repeats.
  expect(await screen.findByTestId("group-run-repeat")).toHaveTextContent(
    repeatLine(DATE)!,
  );
  await fireEvent.press(screen.getByTestId("group-run-cancel"));
  expect(alert.mock.calls[0][0]).toBe("Cancel group run");
  await buttons(0)[1].onPress!();
  expect(calls).toContainEqual({ url: `/group-runs/${DATE.id}`, method: "DELETE" });
});

test("a series stopped has no line any more", async () => {
  const { fetchFn } = api({
    ...series,
    stopped: true,
    may_change: false,
    may_stop: false,
  });
  await shown(fetchFn);
  await screen.findByTestId("group-run-cancel");
  await screen.findByText(DATE.title);
  expect(screen.queryByTestId("group-run-repeat")).toBeNull();
});

test("with the switch off the page asks nothing new", async () => {
  mockOn.value = false;
  const { fetchFn, calls } = api(series);
  await shown(fetchFn);
  await fireEvent.press(await screen.findByTestId("group-run-cancel"));
  expect(alert.mock.calls[0][0]).toBe("Cancel group run");
  expect(screen.queryByTestId("group-run-repeat")).toBeNull();
  expect(calls.some((call) => call.url.includes("group-run-series"))).toBe(false);
});
