/**
 * «Your highest flight» at the end of a flight (TASK-665): a line for each
 * of the pilot's records it beat, against what the phone read before the
 * take-off; nothing when it knows nothing, nor against the flight itself.
 */
import type { LatLon, Session } from "@shaperoute/shared-types";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, render, screen } from "@testing-library/react-native";
import { Alert, View } from "react-native";

import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import { activityKey } from "../activities/activityKey";
import { saveOutbox } from "../activities/outbox";
import { NOT_CHOSEN } from "../api/drawings";
import type { FlightBest, FlightBests } from "../api/flightBests";
import {
  addFix,
  emptyTrack,
  pauseTrack,
  type Track,
} from "../navigation/trackRecorder";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { saveUnitsChoice } from "../units/units";
import { forgetFlightBests, seeFlightBests } from "./flightBestsSeen";
import { FlightFinishCard } from "./FlightFinishCard";
import { useFlightData } from "./useFlightData";

// The switch: on in the testers' preview only, on here to test the lines.
let mockOn = true;
jest.mock("./flightRecordsOn", () => ({
  get FLIGHT_RECORDS_ON() {
    return mockOn;
  },
}));
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const signedIn = session as Session;
const OWNER = signedIn.user.id;
const START: LatLon = [45.73, 10.83];
const METRE = 1 / 111_195;

/** Five minutes north at 10 m/s, up 1 m/s from `fromM`, then two minutes
 * down at 1.5 m/s and 12 m/s: 7:00, 4.44 km, 43.2 km/h, 300 m over `fromM`. */
function flight(atMs = 0, fromM = 1500): Track {
  let track = emptyTrack();
  for (let s = 0; s <= 420; s += 2) {
    const down = Math.max(0, s - 300);
    track = addFix(track, {
      point: [START[0] + (10 * s + 2 * down) * METRE, START[1]],
      timeMs: atMs + s * 1000,
      accuracyM: 5,
      altitudeM: fromM + s - 2.5 * down,
    });
  }
  return track;
}

function best(value: number, id = "7c2e91a4b05d3f68"): FlightBest {
  return { id, started_at: "2026-11-08T09:12:04Z", value };
}

/** Records the flight beats, all four. */
const BEFORE: FlightBests = {
  highest: best(1700),
  longest: best(360),
  farthest: best(4000),
  fastest: best(11),
};

function door(more: Partial<ActivitiesDoor>): ActivitiesDoor {
  return {
    signedIn: true,
    owner: OWNER,
    waiting: 0,
    ...more,
  } as unknown as ActivitiesDoor;
}

function end(track: Track, more: Partial<ActivitiesDoor> = {}) {
  return (
    <ActivitiesContext.Provider value={door(more)}>
      <FlightFinishCard
        run={{ version: 1, route: [], track, status: "stopped" }}
        activity="paragliding"
        onDone={jest.fn()}
      />
    </ActivitiesContext.Provider>
  );
}

/** The lines on the screen, as they are read aloud. */
function lines(): string[] {
  return ["highest", "longest", "farthest", "fastest"].flatMap((kind) => {
    const line = screen.queryByTestId(`flight-record-${kind}`);
    return line === null ? [] : [line.props.accessibilityLabel as string];
  });
}

beforeEach(() => {
  mockOn = true;
  files.clear();
  forgetFlightBests();
  jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
});

afterEach(() => {
  saveUnitsChoice("km");
});

test("a line for each record beaten, between the distance and the numbers", async () => {
  seeFlightBests(OWNER, BEFORE);
  await render(end(flight()));
  expect(lines()).toEqual([
    "Your highest flight, 1800 m",
    "Your longest flight, 7:00",
    "Your farthest flight, 4.44 km",
    "Your fastest flight, 43.2 km/h",
  ]);
  const drawn = JSON.stringify(screen.toJSON());
  const at = drawn.indexOf('"flight-records"');
  expect(at).toBeGreaterThan(drawn.indexOf('"flight-hero"'));
  expect(at).toBeLessThan(drawn.indexOf("Max altitude: 1800 m"));
});

test("only those it beats, with the units of «Settings»", async () => {
  saveUnitsChoice("mi");
  seeFlightBests(OWNER, {
    highest: best(2341),
    longest: best(7512),
    farthest: best(4000),
    // No flight has a speed yet: a first one is no record.
    fastest: null,
  });
  await render(end(flight()));
  expect(lines()).toEqual(["Your farthest flight, 2.76 mi"]);
});

test("nothing when it beat none", async () => {
  seeFlightBests(OWNER, { ...BEFORE, highest: best(1800), longest: best(420) });
  await render(end(flight(0, 1400)));
  expect(lines()).toEqual([
    "Your farthest flight, 4.44 km",
    "Your fastest flight, 43.2 km/h",
  ]);
  seeFlightBests(OWNER, {
    highest: best(1800),
    longest: best(420),
    farthest: best(4440),
    fastest: best(12),
  });
  await render(end(flight(1_000)));
  expect(screen.queryByTestId("flight-records")).toBeNull();
});

test("nothing when the phone does not know the records: opened again, signed out, another account", async () => {
  await render(end(flight()));
  expect(lines()).toEqual([]);
  seeFlightBests(OWNER, BEFORE);
  await render(end(flight(), { signedIn: false, owner: null }));
  expect(lines()).toEqual([]);
  await render(end(flight(), { owner: OWNER + 1 }));
  expect(lines()).toEqual([]);
});

test("never against itself: once saved, the records are its own", async () => {
  seeFlightBests(OWNER, BEFORE);
  const track = flight();
  const own = activityKey(track.fixes[0]);
  const view = await render(end(track));
  // The API answers again, with this flight in it: the lines stay.
  const after: FlightBests = {
    ...BEFORE,
    highest: best(1800, own),
    farthest: best(4440, own),
  };
  await act(async () => seeFlightBests(OWNER, after));
  await view.rerender(end(track));
  expect(lines()).toHaveLength(4);
  // Shown anew, what it was before is not known any more: no line for those.
  await render(end(track));
  expect(screen.queryByTestId("flight-record-highest")).toBeNull();
  expect(screen.queryByTestId("flight-record-farthest")).toBeNull();
});

test("the second flight of a day is measured on the first, sent or not", async () => {
  seeFlightBests(OWNER, BEFORE);
  await render(end(flight(0, 1900)));
  expect(lines()[0]).toBe("Your highest flight, 2200 m");
  // The first may have left the phone since: it counts all the same.
  await render(end(flight(3_600_000)));
  expect(lines()).toEqual([]);
});

test("nothing with a flight on the phone from before the app was opened again", async () => {
  seeFlightBests(OWNER, BEFORE);
  const morning = flight(0, 1900);
  const noon = flight(3_600_000);
  saveOutbox([
    {
      id: activityKey(morning.fixes[0]),
      owner: OWNER,
      request: {
        track: [],
        pauses: [],
        points: null,
        similarity: null,
        shape: null,
        word: null,
        style: null,
        title: null,
      },
      drawing: { ...NOT_CHOSEN, activity: "paragliding" },
    },
  ]);
  await render(end(noon, { waiting: 1 }));
  expect(lines()).toEqual([]);
});

test("the card says one time, though «Pause» was touched later", async () => {
  seeFlightBests(OWNER, BEFORE);
  await render(end(pauseTrack(flight(), 465_000)));
  expect(lines()).toContain("Your longest flight, 7:00");
  expect(screen.getByLabelText("Flight time: 7:00")).toBeOnTheScreen();
});

test("no time and no distance that the API would count otherwise", async () => {
  seeFlightBests(OWNER, BEFORE);
  let track = flight();
  // A glide at 14 m/s to the end: the API does not believe it.
  for (let s = 422; s <= 480; s += 2) {
    track = addFix(track, {
      point: [START[0] + (4440 + 14 * (s - 420)) * METRE, START[1]],
      timeMs: s * 1000,
      accuracyM: 5,
      altitudeM: 1600,
    });
  }
  await render(end(track));
  expect(screen.getByTestId("flight-record-highest")).toBeOnTheScreen();
  expect(screen.queryByTestId("flight-record-longest")).toBeNull();
  expect(screen.queryByTestId("flight-record-farthest")).toBeNull();
});

test("a card that tells the walk from the flight says neither its time nor its distance", async () => {
  seeFlightBests(OWNER, BEFORE);
  let track = emptyTrack();
  // Five minutes on foot to the take-off, then the flight.
  for (let s = 0; s < 300; s += 2) {
    track = addFix(track, {
      point: [START[0] + (1.4 * s - 420) * METRE, START[1]],
      timeMs: s * 1000,
      accuracyM: 5,
      altitudeM: 1500,
    });
  }
  for (const fix of flight(300_000).fixes) {
    track = addFix(track, fix);
  }
  await render(end(track));
  expect(screen.getByTestId("flight-split")).toBeOnTheScreen();
  expect(lines()).toEqual([
    "Your highest flight, 1800 m",
    "Your fastest flight, 43.2 km/h",
  ]);
});

test("the records come from the page with «Record your flight»", async () => {
  const answers = jest.fn(async (url: string) =>
    url.includes("/me/flight-bests")
      ? Response.json(BEFORE, { status: 200 })
      : Response.json({ error: { code: "x", message: "x" } }, { status: 500 }),
  );
  function Page() {
    useFlightData(answers as unknown as typeof fetch);
    return <View />;
  }
  await render(
    <FollowsContext.Provider
      value={
        {
          apiUrl: "http://api",
          account: {
            state: { status: "signedIn", session: signedIn },
            sessionEnded: () => {},
          },
          openProfile: () => {},
        } as unknown as FollowsDoor
      }
    >
      <Page />
    </FollowsContext.Provider>,
  );
  await act(async () => {});
  await render(end(flight()));
  expect(lines()).toHaveLength(4);
  // At the end of the flight nothing more is asked.
  expect(
    answers.mock.calls.filter(([url]) => url.includes("/me/flight-bests")),
  ).toHaveLength(1);
});

test("off, the end of a flight is as it was", async () => {
  mockOn = false;
  seeFlightBests(OWNER, BEFORE);
  await render(end(flight()));
  expect(screen.getByTestId("flight-finish")).toBeOnTheScreen();
  expect(lines()).toEqual([]);
});
