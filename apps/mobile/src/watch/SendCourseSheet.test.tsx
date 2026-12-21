import type { LatLon } from "@shaperoute/shared-types";
import directionsBody from "@shaperoute/shared-types/fixtures/route-directions.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import type { Keepable } from "../favorites/favoriteRoute";
import levico from "../navigation/fixtures/levico-dead-end-u-turn.json";
import { SendToWatchButton } from "./SendToWatchButton";
import { shareCourse } from "./shareCourse";
import type { WatchLink } from "./watchLink";
import type { WatchMessage } from "./watchMessages";

// «Send to watch» for every watch (TASK-599 part A3, ADR-0465): the sheet
// with the paired watch, Garmin, COROS, Suunto and «Other watch (GPX)».

const mockGone: { current: (() => void) | undefined } = { current: undefined };

jest.mock("react-native/Libraries/Modal/Modal", () => ({
  __esModule: true,
  default: ({
    visible,
    onDismiss,
    children,
  }: {
    visible?: boolean;
    onDismiss?: () => void;
    children?: unknown;
  }) => {
    mockGone.current = onDismiss;
    return visible === true ? children : null;
  },
}));

jest.mock("./shareCourse", () => ({
  shareCourse: jest.fn(() => Promise.resolve("shared")),
}));

const share = jest.mocked(shareCourse);
const POINTS = levico.points as LatLon[];
const FIT = new Uint8Array([
  14, 16, 0, 0, 0, 0, 0, 0, 0x2e, 0x46, 0x49, 0x54, 0, 0, 1, 2,
]);
const FILE_NAME = "muw-Star-1km-2026-12-09.fit";
const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};
const realOS = Platform.OS;

function keepable(): Keepable {
  return {
    id: "k1",
    request: {
      city: "",
      shape: "star",
      word: null,
      style: null,
      title: null,
      distance_m: 1000,
      route_m: 1015.1,
      similarity: 0.9,
      points: POINTS,
      walks: [[1, 2]],
    },
  };
}

function fakeLink() {
  const transferred: WatchMessage[] = [];
  const link: WatchLink = {
    send: () => {},
    transfer: (message) => transferred.push(message),
    listen: () => () => {},
    ready: () => Promise.resolve(true),
  };
  return { link, transferred };
}

/** The API: directions as JSON, the course as bytes, or a failure. */
function api(
  course: { ok: boolean; status: number; data?: Uint8Array },
  directionsOk = true,
) {
  return jest.fn((input: RequestInfo | URL, _init?: RequestInit) =>
    Promise.resolve(
      String(input).endsWith("/route-directions")
        ? ({
            ok: directionsOk,
            status: directionsOk ? 200 : 422,
            json: () => Promise.resolve(directionsOk ? directionsBody : {}),
          } as Response)
        : ({
            ok: course.ok,
            status: course.status,
            json: () => Promise.resolve({}),
            arrayBuffer: () => Promise.resolve((course.data ?? FIT).buffer),
            headers: { get: () => `attachment; filename="${FILE_NAME}"` },
          } as unknown as Response),
    ),
  );
}

async function shown(props: Partial<Parameters<typeof SendToWatchButton>[0]>) {
  await render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <SendToWatchButton
        route={keepable()}
        link={null}
        baseUrl="http://api"
        {...props}
      />
    </SafeAreaProvider>,
  );
  // The watch says it is ready after a promise.
  await act(async () => {});
}

async function tap(testID: string) {
  await fireEvent.press(screen.getByTestId(testID));
  await act(async () => {});
}

const gone = () => act(async () => mockGone.current?.());

beforeEach(() => {
  Platform.OS = "ios";
  share.mockClear();
  mockGone.current = undefined;
});

afterEach(() => {
  Platform.OS = realOS;
});

test("switched off, without a watch paired there is no button, as before", async () => {
  await shown({ courseFileOn: false });
  expect(screen.queryByLabelText("Send to watch")).toBeNull();
});

test("switched off, a tap sends to the paired watch with no sheet, as before", async () => {
  const { link, transferred } = fakeLink();
  await shown({ courseFileOn: false, link, fetchFn: api({ ok: true, status: 200 }) });
  await fireEvent.press(screen.getByLabelText("Send to watch"));
  await act(async () => {});
  expect(transferred).toHaveLength(1);
  expect(screen.queryByTestId("course-garmin")).toBeNull();
});

test("on, the button is there without a watch and opens the brands", async () => {
  await shown({ courseFileOn: true });
  await fireEvent.press(screen.getByLabelText("Send to watch"));
  expect(screen.queryByTestId("course-paired")).toBeNull();
  for (const id of ["course-garmin", "course-coros", "course-suunto", "course-gpx"]) {
    expect(screen.getByTestId(id)).toBeTruthy();
  }
  expect(screen.getByText("Other watch (GPX)")).toBeTruthy();
  expect(screen.getByTestId("course-note")).toHaveTextContent(
    "Open the file in your watch's app: the route reaches your watch at the next sync.",
  );
});

test("Garmin asks for the FIT course and shares it once the sheet has gone", async () => {
  const fetchFn = api({ ok: true, status: 200 });
  await shown({ courseFileOn: true, fetchFn });
  await fireEvent.press(screen.getByLabelText("Send to watch"));
  await tap("course-garmin");
  const call = fetchFn.mock.calls.find(
    ([input]) => String(input) === "http://api/course",
  );
  expect(call).toBeDefined();
  const sent = JSON.parse(String(call?.[1]?.body));
  expect(sent).toMatchObject({
    format: "fit",
    name: "Star",
    distance_m: 1000,
    walks: [[1, 2]],
  });
  expect(sent.activity).toBeUndefined();
  expect(sent.points).toHaveLength(POINTS.length);
  expect(sent.directions.length).toBeGreaterThan(0);
  expect(Object.keys(sent.directions[0]).sort()).toEqual([
    "distance_m",
    "point",
    "street",
    "turn",
  ]);
  // iOS shows one sheet at a time: the share sheet waits for this one.
  expect(share).not.toHaveBeenCalled();
  await gone();
  expect(share).toHaveBeenCalledTimes(1);
  expect(share).toHaveBeenCalledWith(FIT, FILE_NAME, "fit");
  await gone();
  expect(share).toHaveBeenCalledTimes(1);
});

test("«Other watch (GPX)» asks for a GPX", async () => {
  const gpx = new TextEncoder().encode('<?xml version="1.0"?><gpx version="1.1"/>');
  const fetchFn = api({ ok: true, status: 200, data: gpx });
  await shown({ courseFileOn: true, fetchFn });
  await fireEvent.press(screen.getByLabelText("Send to watch"));
  await tap("course-gpx");
  const call = fetchFn.mock.calls.find(
    ([input]) => String(input) === "http://api/course",
  );
  const sent = JSON.parse(String(call?.[1]?.body));
  expect(sent.format).toBe("gpx");
  await gone();
  expect(share).toHaveBeenCalledWith(gpx, "muw.gpx", "gpx");
});

test.each([
  ["a 404 (no /course on the server yet)", { ok: false, status: 404 }],
  ["a 500", { ok: false, status: 500 }],
  ["an empty file", { ok: true, status: 200, data: new Uint8Array() }],
])("%s is said in the sheet and nothing is shared", async (_, course) => {
  await shown({ courseFileOn: true, fetchFn: api(course) });
  await fireEvent.press(screen.getByLabelText("Send to watch"));
  await tap("course-suunto");
  expect(screen.getByTestId("course-note")).toHaveTextContent(
    "The file didn't come. Try again.",
  );
  expect(screen.getByTestId("course-coros")).toBeTruthy();
  await tap("course-cancel");
  await gone();
  expect(share).not.toHaveBeenCalled();
});

test("no network is said in the sheet", async () => {
  const fetchFn = jest.fn(() => Promise.reject(new Error("offline")));
  await shown({ courseFileOn: true, fetchFn });
  await fireEvent.press(screen.getByLabelText("Send to watch"));
  await tap("course-garmin");
  expect(screen.getByText("The file didn't come. Try again.")).toBeTruthy();
});

test("without the API's address nothing is asked", async () => {
  const fetchFn = api({ ok: true, status: 200 });
  await shown({ courseFileOn: true, baseUrl: null, fetchFn });
  await fireEvent.press(screen.getByLabelText("Send to watch"));
  await tap("course-coros");
  expect(fetchFn).not.toHaveBeenCalled();
  expect(screen.getByText("The file didn't come. Try again.")).toBeTruthy();
});

test("a file that comes after «Cancel» is not shared", async () => {
  let answer: (value: Response) => void = () => {};
  const fetchFn = jest.fn(
    (input: RequestInfo | URL, _init?: RequestInit) =>
      new Promise<Response>((resolve) => {
        if (String(input).endsWith("/route-directions")) {
          resolve({
            ok: true,
            json: () => Promise.resolve(directionsBody),
          } as Response);
        } else {
          answer = resolve;
        }
      }),
  );
  await shown({ courseFileOn: true, fetchFn });
  await fireEvent.press(screen.getByLabelText("Send to watch"));
  await tap("course-garmin");
  expect(screen.getByText("Preparing the file…")).toBeTruthy();
  await tap("course-cancel");
  await gone();
  await act(async () =>
    answer({
      ok: true,
      status: 200,
      arrayBuffer: () => Promise.resolve(FIT.buffer),
      headers: { get: () => null },
    } as unknown as Response),
  );
  await gone();
  expect(share).not.toHaveBeenCalled();
});

test("the paired watch comes first and gets the route as before", async () => {
  const { link, transferred } = fakeLink();
  await shown({ courseFileOn: true, link, fetchFn: api({ ok: true, status: 200 }) });
  await fireEvent.press(screen.getByLabelText("Send to watch"));
  expect(screen.getByTestId("course-paired")).toHaveTextContent("Apple Watch");
  await tap("course-paired");
  expect(transferred).toHaveLength(1);
  expect(transferred[0]).toMatchObject({ type: "route" });
});

test("on Android the paired watch is a Wear OS watch", async () => {
  Platform.OS = "android";
  const { link } = fakeLink();
  await shown({ courseFileOn: true, link });
  await fireEvent.press(screen.getByLabelText("Send to watch"));
  expect(screen.getByTestId("course-paired")).toHaveTextContent("Wear OS watch");
});

// TASK-599 F1 (code scan of 2026-12-10, points 1 and 6).

/** The body the app sent to POST /course. */
function courseBody(fetchFn: ReturnType<typeof api>) {
  const call = fetchFn.mock.calls.find(
    ([input]) => String(input) === "http://api/course",
  );
  return JSON.parse(String(call?.[1]?.body));
}

test("directions that do not come still give a FIT course, without turns", async () => {
  const fetchFn = api({ ok: true, status: 200 }, false);
  await shown({ courseFileOn: true, fetchFn });
  await fireEvent.press(screen.getByLabelText("Send to watch"));
  await tap("course-garmin");
  expect(courseBody(fetchFn).directions).toEqual([]);
  await gone();
  expect(share).toHaveBeenCalledWith(FIT, FILE_NAME, "fit");
});

test("a GPX does not ask for the directions at all", async () => {
  const gpx = new TextEncoder().encode('<?xml version="1.0"?><gpx version="1.1"/>');
  const fetchFn = api({ ok: true, status: 200, data: gpx }, false);
  await shown({ courseFileOn: true, fetchFn });
  await fireEvent.press(screen.getByLabelText("Send to watch"));
  await tap("course-gpx");
  const asked = fetchFn.mock.calls.map(([input]) => String(input));
  expect(asked).toEqual(["http://api/course"]);
  expect(courseBody(fetchFn).directions).toEqual([]);
  await gone();
  expect(share).toHaveBeenCalledWith(gpx, "muw.gpx", "gpx");
});

test("a file of an earlier opening neither closes the sheet nor is shared", async () => {
  let answer: (value: Response) => void = () => {};
  const fetchFn = jest.fn(
    (input: RequestInfo | URL, _init?: RequestInit) =>
      new Promise<Response>((resolve) => {
        if (String(input).endsWith("/route-directions")) {
          resolve({
            ok: true,
            json: () => Promise.resolve(directionsBody),
          } as Response);
        } else {
          answer = resolve;
        }
      }),
  );
  await shown({ courseFileOn: true, fetchFn });
  await fireEvent.press(screen.getByLabelText("Send to watch"));
  await tap("course-garmin");
  await tap("course-cancel");
  await gone();
  await fireEvent.press(screen.getByLabelText("Send to watch"));
  await act(async () =>
    answer({
      ok: true,
      status: 200,
      arrayBuffer: () => Promise.resolve(FIT.buffer),
      headers: { get: () => null },
    } as unknown as Response),
  );
  expect(screen.getByTestId("course-coros")).toBeTruthy();
  await gone();
  expect(share).not.toHaveBeenCalled();
});

test.each([
  ["no share sheet", () => share.mockResolvedValueOnce("no_sharing")],
  ["a share that fails", () => share.mockRejectedValueOnce(new Error("closed"))],
])("%s is said under the watch", async (_, arrange) => {
  arrange();
  await shown({ courseFileOn: true, fetchFn: api({ ok: true, status: 200 }) });
  await fireEvent.press(screen.getByLabelText("Send to watch"));
  await tap("course-suunto");
  await gone();
  await act(async () => {});
  expect(screen.getByText("The file didn't come. Try again.")).toBeTruthy();
});
