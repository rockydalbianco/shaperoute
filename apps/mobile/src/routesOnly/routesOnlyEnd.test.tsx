/**
 * The end of an activity as the public app has it, for routes only: who sees
 * it starts from what a list of this app would show.
 */
import type { RunActivity } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import {
  ActivitiesContext,
  type ActivitiesDoor,
  useActivitiesDoor,
} from "../activities/activitiesDoor";
import { RunEnd } from "../activities/RunEnd";
import { clearRun, saveRun, type SavedRun } from "../navigation/trackStore";
import { loadVisibility, saveVisibility } from "../social/visibilityChoice";

jest.mock("./routesOnly", () => ({ ROUTES_ONLY: true }));
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
let mockSport: "run" | "bike" = "run";
jest.mock("../settings/useSport", () => ({ useSport: () => mockSport }));

const OWNER = 7;
const NOT_SHOWN =
  "The Feed shows runs and drawings only. Other activities stay in My activities.";
const T0 = Date.UTC(2026, 11, 28, 9);

function recorded(route: [number, number][]): SavedRun {
  return {
    version: 1,
    route,
    status: "stopped",
    track: {
      fixes: [0, 1, 2].map((i) => ({
        point: [46 + i / 1000, 11],
        timeMs: T0 + i * 60_000,
        accuracyM: 5,
      })),
      distanceM: 200,
      pauses: [],
    },
  };
}

function End({
  toDrawing,
  imported,
  sport,
}: {
  toDrawing: ActivitiesDoor["toDrawing"];
  imported?: { sport: RunActivity | null; visibility?: "everyone" };
  sport?: RunActivity;
}) {
  const nothing = useActivitiesDoor();
  return (
    <ActivitiesContext.Provider
      value={{ ...nothing, signedIn: true, owner: OWNER, toDrawing }}
    >
      <RunEnd
        onSave={() => true}
        onDiscard={jest.fn()}
        imported={imported}
        sport={sport}
      />
    </ActivitiesContext.Provider>
  );
}

/** Saves what the form starts from; the choice that goes, null for none. */
async function saved(props: Omit<Parameters<typeof End>[0], "toDrawing"> = {}) {
  const toDrawing = jest.fn();
  await render(<End toDrawing={toDrawing} {...props} />);
  const said = screen.queryByText(NOT_SHOWN) !== null;
  await fireEvent.press(screen.getByRole("button", { name: "Save to My activities" }));
  return { visibility: toDrawing.mock.calls[0][0]?.visibility ?? "only_me", said };
}

beforeEach(() => {
  mockSport = "run";
  clearRun();
  saveVisibility(OWNER, "everyone");
});

test("a run starts from who saw the last one", async () => {
  saveRun(recorded([]));
  expect(await saved()).toEqual({ visibility: "everyone", said: false });
  expect(loadVisibility(OWNER)).toBe("everyone");
});

test("a ride without a route is for its owner, and the next run is not", async () => {
  mockSport = "bike";
  saveRun(recorded([]));
  expect(await saved()).toEqual({ visibility: "only_me", said: true });
  // What was remembered for the runs stays.
  expect(loadVisibility(OWNER)).toBe("everyone");
});

test("a ride along a drawn route is a drawing, for everyone as before", async () => {
  saveRun(
    recorded([
      [46, 11],
      [46.002, 11],
    ]),
  );
  expect(await saved({ sport: "cycling" })).toEqual({
    visibility: "everyone",
    said: false,
  });
});

test("a day of skiing of before the update is for its owner", async () => {
  saveRun(recorded([]));
  expect(await saved({ sport: "skiing" })).toEqual({
    visibility: "only_me",
    said: true,
  });
});

test("a file without a sport never starts public, whatever «Settings» has", async () => {
  mockSport = "bike";
  expect(
    await saved({ imported: { sport: null, visibility: "everyone" } }),
  ).toMatchObject({ visibility: "only_me" });
});
