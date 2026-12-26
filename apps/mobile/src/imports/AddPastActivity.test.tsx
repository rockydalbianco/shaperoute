import { readFileSync } from "fs";
import { join } from "path";

import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import {
  ActivitiesContext,
  type ActivitiesDoor,
  useActivitiesDoor,
} from "../activities/activitiesDoor";
import { cardMapsCredit } from "../explore/RouteCard";
import { FeedMapShooter, forgetFeedMaps } from "../feed/FeedMaps";
import type { HealthRoutes } from "../health/workoutRoutes";
import { AddPastActivity } from "./AddPastActivity";
import type { PickFile, Picked } from "./pickActivityFile";

// «Add past activity» in «My activities» (TASK-312): «From a file», the
// file read on the phone, its errors in words, then the form of the end of
// a run marked «Imported», and «Save».

jest.mock("expo-file-system");
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../settings/useSport", () => ({ useSport: () => "run" }));
// The map under the form's track (TASK-668): off as on the stores' build,
// on for the tests that say so.
let mockFormMapOn = false;
jest.mock("./importFormMapOn", () => ({
  get IMPORT_FORM_MAP_ON() {
    return mockFormMapOn;
  },
}));
jest.mock("../air/flightArchive", () => ({
  ...jest.requireActual("../air/flightArchive"),
  keepFlight: jest.fn(() => true),
}));

const { keepFlight } = jest.requireMock<{ keepFlight: jest.Mock }>(
  "../air/flightArchive",
);

beforeEach(() => {
  keepFlight.mockClear();
  forgetFeedMaps();
  mockFormMapOn = false;
});

const FOLDER = join(__dirname, "../../__tests__/fixtures/imports");

function file(name: string): Picked {
  return { kind: "picked", bytes: new Uint8Array(readFileSync(join(FOLDER, name))) };
}

function spies() {
  return {
    toDrawing: jest.fn(),
    toPhotos: jest.fn(),
    toStrava: jest.fn(),
    recordImported: jest.fn(() => true),
    alreadyKept: jest.fn(async () => false),
  };
}

async function show(
  door: Partial<ActivitiesDoor>,
  picked: Picked | (() => Promise<Picked>),
  available = true,
  routes: HealthRoutes | null = null,
) {
  const pickFile: PickFile =
    typeof picked === "function" ? picked : jest.fn(async () => picked);
  function WithDoor() {
    const nothing = useActivitiesDoor();
    return (
      <ActivitiesContext.Provider value={{ ...nothing, signedIn: true, ...door }}>
        <AddPastActivity available={available} pickFile={pickFile} routes={routes} />
      </ActivitiesContext.Provider>
    );
  }
  await render(<WithDoor />);
  return pickFile;
}

async function fromFile() {
  await fireEvent.press(screen.getByRole("button", { name: "Add past activity" }));
  await fireEvent.press(screen.getByText("From a file"));
}

test("without the file picker in the app there is «Photos only» alone", async () => {
  await show(spies(), file("strava-run.gpx"), false);
  await fireEvent.press(screen.getByRole("button", { name: "Add past activity" }));
  expect(screen.queryByText("From a file")).toBeNull();
  expect(screen.getByText("Photos only")).toBeTruthy();
});

test("«Photos only» opens the form of a post of photos, «Cancel» goes back", async () => {
  await show(spies(), file("strava-run.gpx"));
  await fireEvent.press(screen.getByRole("button", { name: "Add past activity" }));
  await fireEvent.press(screen.getByText("Photos only"));
  expect(screen.getByTestId("photo-post-form")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByTestId("photo-post-form")).toBeNull();
  expect(screen.getByText("From a file")).toBeTruthy();
});

test("the button opens «From a file», with what to pick and how", async () => {
  await show(spies(), file("strava-run.gpx"));
  expect(screen.queryByText("From a file")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Add past activity" }));
  expect(screen.getByText("From a file")).toBeTruthy();
  expect(
    screen.getByText("GPX, TCX, FIT or IGC from Strava, Garmin, Komoot…"),
  ).toBeTruthy();
  expect(
    screen.getByText(
      "Export the activity as a file from the other app or its website, save it in Files, then pick it here.",
    ),
  ).toBeTruthy();
  // Tapped again, it closes.
  await fireEvent.press(screen.getByRole("button", { name: "Add past activity" }));
  expect(screen.queryByText("From a file")).toBeNull();
});

test("a Strava GPX becomes the form, «Imported», and «Save» keeps it", async () => {
  const door = spies();
  await show(door, file("strava-run.gpx"));
  await fromFile();
  expect(await screen.findByTestId("imported-form")).toBeTruthy();
  expect(screen.getByText("Imported")).toBeTruthy();
  expect(screen.getByText("Imported activities don't count for Play.")).toBeTruthy();
  // The run of the file: the sport it says, and no «Send to Strava».
  expect(screen.getByRole("radio", { name: "Run", checked: true })).toBeTruthy();
  expect(screen.queryByText("Send to Strava")).toBeNull();
  await fireEvent.changeText(screen.getByLabelText("Title"), "Old 10k");
  await fireEvent.press(screen.getByRole("button", { name: "Save to My activities" }));
  expect(door.toStrava).toHaveBeenCalledWith(null);
  expect(door.toDrawing).toHaveBeenCalledWith(
    expect.objectContaining({ title: "Old 10k", visibility: "only_me" }),
  );
  expect(door.recordImported).toHaveBeenCalledTimes(1);
  const [run] = door.recordImported.mock.calls[0] as unknown as [
    { id: string; request: { source: string; track: unknown[] } },
  ];
  expect(run.request.source).toBe("file");
  expect(run.request.track).toHaveLength(40);
  expect(door.alreadyKept).toHaveBeenCalledWith(run.id);
  // Kept: back to the button.
  expect(screen.queryByTestId("imported-form")).toBeNull();
  expect(screen.getByRole("button", { name: "Add past activity" })).toBeTruthy();
});

test("an IGC is a flight, kept whole on the phone with «Save» (TASK-479 F1)", async () => {
  const door = spies();
  const igc = [
    "AXXXabc Test Vario",
    "HFDTEDATE:140726,01",
    "HFPLTPILOTINCHARGE:Test Pilot",
    "B1000004543200N01050400EA0000001700",
    "B1000014543300N01050400EA0000001705",
  ].join("\r\n");
  await show(door, { kind: "picked", bytes: new Uint8Array(Buffer.from(igc, "utf8")) });
  await fromFile();
  expect(await screen.findByTestId("imported-form")).toBeTruthy();
  expect(
    screen.getByRole("radio", { name: "Paragliding", checked: true }),
  ).toBeTruthy();
  expect(screen.queryByText(/Test Pilot/)).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Save to My activities" }));
  expect(door.recordImported).toHaveBeenCalledTimes(1);
  expect(keepFlight).toHaveBeenCalledTimes(1);
  const [source, fixes] = keepFlight.mock.calls[0] as [string, { altM: number }[]];
  expect(source).toBe("igc");
  expect(fixes.map((fix) => fix.altM)).toEqual([1700, 1705]);
});

test("a GPX keeps no flight on the phone", async () => {
  await show(spies(), file("strava-run.gpx"));
  await fromFile();
  await screen.findByTestId("imported-form");
  await fireEvent.press(screen.getByRole("button", { name: "Save to My activities" }));
  expect(keepFlight).not.toHaveBeenCalled();
});

test("a Garmin TCX starts as a ride, the sport the file says", async () => {
  await show(spies(), file("garmin-ride.tcx"));
  await fromFile();
  expect(await screen.findByTestId("imported-form")).toBeTruthy();
  expect(screen.getByRole("radio", { name: "Bike", checked: true })).toBeTruthy();
});

test("a FIT from a Garmin watch becomes the form too", async () => {
  await show(spies(), file("garmin-run.fit"));
  await fromFile();
  expect(await screen.findByTestId("imported-form")).toBeTruthy();
});

test("«Discard» after a yes goes back to the button, saving nothing", async () => {
  const door = spies();
  await show(door, file("strava-run.gpx"));
  await fromFile();
  await screen.findByTestId("imported-form");
  await fireEvent.press(screen.getByRole("button", { name: "Discard" }));
  await fireEvent.press(screen.getByRole("button", { name: "Discard run" }));
  expect(screen.queryByTestId("imported-form")).toBeNull();
  expect(door.recordImported).not.toHaveBeenCalled();
});

test("a phone too full to keep it leaves the form there", async () => {
  const door = { ...spies(), recordImported: jest.fn(() => false) };
  await show(door, file("strava-run.gpx"));
  await fromFile();
  await screen.findByTestId("imported-form");
  await fireEvent.press(screen.getByRole("button", { name: "Save to My activities" }));
  expect(screen.getByTestId("imported-form")).toBeTruthy();
  expect(screen.getByRole("alert")).toBeTruthy();
});

test.each([
  ["komoot-route.gpx", "This file has no times: it is a route, not an activity."],
  ["treadmill.tcx", "This file has no positions."],
])("%s says why it is not an activity", async (name, words) => {
  await show(spies(), file(name));
  await fromFile();
  expect(await screen.findByRole("alert")).toHaveTextContent(words);
  // «From a file» stays, for another file.
  expect(screen.getByText("From a file")).toBeTruthy();
});

test("a file of another kind, too big, or unreadable says so", async () => {
  const answers: Picked[] = [
    { kind: "picked", bytes: new Uint8Array(Buffer.from("hello")) },
    { kind: "too_big" },
    { kind: "unreadable" },
  ];
  await show(spies(), async () => answers.shift()!);
  await fromFile();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "This file is not GPX, TCX, FIT or IGC.",
  );
  await fireEvent.press(screen.getByText("From a file"));
  await waitFor(() =>
    expect(screen.getByRole("alert")).toHaveTextContent(
      "This file is too big (over 25 MB).",
    ),
  );
  await fireEvent.press(screen.getByText("From a file"));
  await waitFor(() =>
    expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong."),
  );
});

test("a file kept already says so, with no form", async () => {
  const door = { ...spies(), alreadyKept: jest.fn(async () => true) };
  await show(door, file("strava-run.gpx"));
  await fromFile();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Already in My activities.",
  );
  expect(screen.queryByTestId("imported-form")).toBeNull();
});

test("no file chosen: back to the choices, without a word", async () => {
  await show(spies(), { kind: "canceled" });
  await fromFile();
  await waitFor(() => expect(screen.getByText("From a file")).toBeTruthy());
  expect(screen.queryByRole("alert")).toBeNull();
});

// «From Apple Health» (TASK-598 part A, ex TASK-312 D): the workouts of
// other apps with their routes, to the same form as a file.

const HEALTH_START = Date.UTC(2026, 11, 6, 7, 0);

function healthRoutes(): HealthRoutes {
  return {
    ask: jest.fn(async () => undefined),
    workouts: jest.fn(async () => [
      {
        id: "coros",
        startMs: HEALTH_START,
        endMs: HEALTH_START + 60_000,
        metres: 250,
        sourceName: "COROS",
        sport: "cycling" as const,
        hasRoute: true,
      },
    ]),
    track: jest.fn(async () => ({
      points: Array.from({ length: 6 }, (_, i) => ({
        point: [46.01 + i * 0.0005, 11.3] as [number, number],
        timeMs: HEALTH_START + i * 10_000,
      })),
      sport: "cycling" as const,
    })),
  };
}

test("without a reader of Apple Health there is no «From Apple Health»", async () => {
  await show(spies(), file("strava-run.gpx"));
  await fireEvent.press(screen.getByRole("button", { name: "Add past activity" }));
  expect(screen.queryByText("From Apple Health")).toBeNull();
});

test("a workout of Apple Health becomes the form, «Imported», and «Save» keeps it", async () => {
  const door = spies();
  await show(door, file("strava-run.gpx"), true, healthRoutes());
  await fireEvent.press(screen.getByRole("button", { name: "Add past activity" }));
  expect(
    screen.getByText("Workouts with a route from your watch and other apps"),
  ).toBeTruthy();
  await fireEvent.press(screen.getByText("From Apple Health"));
  await fireEvent.press(await screen.findByTestId("health-workout-coros"));
  expect(await screen.findByTestId("imported-form")).toBeTruthy();
  expect(screen.getByText("Imported")).toBeTruthy();
  expect(screen.getByRole("radio", { name: "Bike", checked: true })).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Save to My activities" }));
  const [run] = door.recordImported.mock.calls[0] as unknown as [
    { id: string; request: { source: string; track: unknown[] } },
  ];
  expect(run.request.source).toBe("file");
  expect(run.request.track).toHaveLength(6);
  expect(door.alreadyKept).toHaveBeenCalledWith(run.id);
});

test("a workout of Apple Health kept already says so, and «Back to the list» goes back", async () => {
  const door = { ...spies(), alreadyKept: jest.fn(async () => true) };
  await show(door, file("strava-run.gpx"), true, healthRoutes());
  await fireEvent.press(screen.getByRole("button", { name: "Add past activity" }));
  await fireEvent.press(screen.getByText("From Apple Health"));
  await fireEvent.press(await screen.findByTestId("health-workout-coros"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Already in My activities.",
  );
  expect(screen.queryByTestId("imported-form")).toBeNull();
  await fireEvent.press(screen.getByText("From Apple Health"));
  expect(await screen.findByTestId("health-workouts")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Back to the list" }));
  expect(screen.queryByTestId("health-workouts")).toBeNull();
  expect(screen.getByText("From a file")).toBeTruthy();
});

test("the track over the form lies on the map of where it was run (TASK-668)", async () => {
  mockFormMapOn = true;
  const recordImported = jest.fn((_run: { id: string }) => true);
  const pickFile: PickFile = jest.fn(async () => file("strava-run.gpx"));
  function WithDoor() {
    const nothing = useActivitiesDoor();
    return (
      <ActivitiesContext.Provider
        value={{ ...nothing, signedIn: true, ...spies(), recordImported }}
      >
        <FeedMapShooter width={358} height={222} />
        <AddPastActivity available pickFile={pickFile} routes={null} />
      </ActivitiesContext.Provider>
    );
  }
  await render(<WithDoor />);
  await fromFile();
  await screen.findByTestId("imported-form");
  // Until the picture comes, the line on the dark, and no credit.
  const hidden = { includeHiddenElements: true };
  expect(screen.queryByTestId("run-drawing-map", hidden)).toBeNull();
  expect(screen.queryByText(cardMapsCredit())).toBeNull();
  expect(screen.getAllByTestId("run-drawing-track", hidden).length).toBeGreaterThan(0);

  // The key of the picture is the run's own: «Save» tells it.
  await fireEvent.press(screen.getByRole("button", { name: "Save to My activities" }));
  const id = recordImported.mock.calls[0][0].id;
  expect(screen.queryByTestId("imported-form")).toBeNull();

  // The same file again: its picture comes, under the line.
  await fromFile();
  await screen.findByTestId("imported-form");
  const shooter = screen.getByTestId("feed-map-page", hidden);
  await fireEvent(shooter, "message", { nativeEvent: { data: '{"type":"ready"}' } });
  const picture = "data:image/jpeg;base64,AAAA";
  await fireEvent(shooter, "message", {
    nativeEvent: {
      data: JSON.stringify({
        type: "shot",
        key: `import:${id}:160x160`,
        image: picture,
      }),
    },
  });
  const map = screen.getByTestId("run-drawing-map", hidden);
  expect(map).toHaveProp("source", { uri: picture });
  expect(map.parent?.children[0]).toBe(map);
  expect(map.parent?.children.length).toBeGreaterThan(1);
  expect(screen.getByText(cardMapsCredit())).toBeOnTheScreen();
});

test("with the switch off no picture of the map is asked for (TASK-668)", async () => {
  const pickFile: PickFile = jest.fn(async () => file("strava-run.gpx"));
  function WithDoor() {
    const nothing = useActivitiesDoor();
    return (
      <ActivitiesContext.Provider value={{ ...nothing, signedIn: true, ...spies() }}>
        <FeedMapShooter width={358} height={222} />
        <AddPastActivity available pickFile={pickFile} routes={null} />
      </ActivitiesContext.Provider>
    );
  }
  await render(<WithDoor />);
  await fromFile();
  await screen.findByTestId("imported-form");
  const hidden = { includeHiddenElements: true };
  // The line on the dark, as ever, and the page that takes pictures not there.
  expect(screen.getAllByTestId("run-drawing-track", hidden).length).toBeGreaterThan(0);
  expect(screen.queryByTestId("feed-map-page", hidden)).toBeNull();
  expect(screen.queryByTestId("run-drawing-map", hidden)).toBeNull();
  expect(screen.queryByText(cardMapsCredit())).toBeNull();
});
