import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react-native";

import { fakeHeadphones } from "../headphoneMotion/testSamples";
import type { HealthRoutes } from "../health/workoutRoutes";
import type { PickFile } from "../imports/pickActivityFile";
import { StravaContext, type StravaState } from "../strava/useStrava";
import { AppsDevicesPage, type AppsDevicesPageProps } from "./AppsDevicesPage";

// The page of «Apps and devices» (TASK-607, ADR-0472): what an iPhone and
// an Android phone show, and the two doors into «Add past activity».

jest.mock("expo-file-system");
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../settings/useSport", () => ({ useSport: () => "run" }));

const HEALTH =
  "MuW can save your activities there and, when you ask it to, read your workouts, heart rate and sleep.";
const HEALTH_NOTE = "Change what MuW can read in the iPhone's Settings.";
const WATCH = "Install MuW from the Watch app on your iPhone.";
const FILE_NOTE = "GPX, TCX, FIT or IGC from Strava, Garmin, Komoot…";

function reader(): HealthRoutes {
  return {
    ask: jest.fn(async () => {}),
    workouts: jest.fn(async () => []),
    track: jest.fn(async () => null),
  };
}

async function show(props: Partial<AppsDevicesPageProps>) {
  const onClose = jest.fn();
  await render(
    <AppsDevicesPage
      visible
      onClose={onClose}
      ios
      available
      routes={null}
      {...props}
    />,
  );
  return onClose;
}

test("on an iPhone: Apple Health, Apple Watch and the file, each with its words", async () => {
  await show({ routes: reader() });
  expect(screen.getByRole("header", { name: "Apps and devices" })).toBeOnTheScreen();
  expect(screen.getByRole("header", { name: "Apple Health" })).toBeOnTheScreen();
  expect(screen.getByText(HEALTH)).toBeOnTheScreen();
  expect(screen.getByText(HEALTH_NOTE)).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "From Apple Health" })).toBeOnTheScreen();
  expect(screen.getByRole("header", { name: "Apple Watch" })).toBeOnTheScreen();
  expect(screen.getByText(WATCH)).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "From a file" })).toBeOnTheScreen();
  expect(screen.getByText(FILE_NOTE)).toBeOnTheScreen();
  // Without Strava on the API, nothing of Strava.
  expect(screen.queryByTestId("apps-devices-strava")).toBeNull();
  expect(screen.queryByRole("header", { name: "Strava" })).toBeNull();
});

test("without the reader of Apple Health there is no «From Apple Health», the words stay", async () => {
  await show({ routes: null });
  expect(screen.getByText(HEALTH)).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "From Apple Health" })).toBeNull();
});

test("on Android: nothing of Apple, the file alone", async () => {
  await show({ ios: false });
  expect(screen.queryByTestId("apps-devices-health")).toBeNull();
  expect(screen.queryByTestId("apps-devices-watch")).toBeNull();
  expect(screen.getByRole("button", { name: "From a file" })).toBeOnTheScreen();
});

test("in an app built without the file picker there is no «From a file»", async () => {
  await show({ available: false });
  expect(screen.queryByTestId("apps-devices-file")).toBeNull();
});

test("«From a file» opens «Files»; «Back» returns to the entries, then closes the page", async () => {
  const pickFile: PickFile = jest.fn(async () => ({ kind: "canceled" as const }));
  const onClose = await show({ pickFile });
  await fireEvent.press(screen.getByRole("button", { name: "From a file" }));
  await waitFor(() => expect(pickFile).toHaveBeenCalledTimes(1));
  expect(screen.queryByTestId("apps-devices-watch")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Back" }));
  expect(screen.getByTestId("apps-devices-watch")).toBeOnTheScreen();
  expect(onClose).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole("button", { name: "Back" }));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("«From Apple Health» asks the phone and lists the workouts", async () => {
  const routes = reader();
  await show({ routes });
  expect(routes.ask).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole("button", { name: "From Apple Health" }));
  await waitFor(() => expect(routes.workouts).toHaveBeenCalledTimes(1));
  expect(routes.ask).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId("apps-devices-file")).toBeNull();
});

test("with Strava on the API: a title as the others', and its rows in a card", async () => {
  const strava: StravaState = {
    status: { available: true, connected: false, athlete: null },
    busy: null,
    problem: null,
    ensure: () => {},
    connect: () => {},
    disconnect: () => {},
    activityOf: async () => null,
    send: async () => null,
  };
  await render(
    <StravaContext.Provider value={strava}>
      <AppsDevicesPage visible onClose={() => {}} ios available routes={null} />
    </StravaContext.Provider>,
  );
  expect(screen.getByRole("header", { name: "Strava" })).toBeOnTheScreen();
  expect(screen.getByRole("header", { name: "Apple Health" })).toBeOnTheScreen();
  // In a card StravaSetting has no label of its own.
  expect(screen.queryByText("STRAVA")).toBeNull();
  expect(screen.getByTestId("apps-devices-strava")).toBeOnTheScreen();
});

test("the AirPods trial (TASK-627): no row without the testers' build and the module", async () => {
  await show({});
  expect(screen.queryByTestId("apps-devices-airpods-trial")).toBeNull();
});

test("the AirPods trial: its row opens the trial, «Back» returns to the entries", async () => {
  const { motion } = fakeHeadphones();
  await show({ headphones: motion });
  await fireEvent.press(screen.getByRole("button", { name: "AirPods motion (trial)" }));
  expect(screen.getByTestId("headphone-motion-trial")).toBeOnTheScreen();
  expect(screen.queryByTestId("apps-devices-watch")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Back" }));
  expect(screen.queryByTestId("headphone-motion-trial")).toBeNull();
  expect(screen.getByTestId("apps-devices-watch")).toBeOnTheScreen();
});

// The two steps «Strava → Apple Health» (TASK-607, texts of 2026-12-22).
const STEPS_TITLE = "Bring your Strava activities to MuW";
const STEP_1 = "1. In Strava, turn on Apple Health in the settings.";
const STEP_2 = "2. In MuW, open «Add past activity», then «From Apple Health».";

function withStrava(props: Partial<AppsDevicesPageProps>) {
  const strava: StravaState = {
    status: { available: true, connected: false, athlete: null },
    busy: null,
    problem: null,
    ensure: () => {},
    connect: () => {},
    disconnect: () => {},
    activityOf: async () => null,
    send: async () => null,
  };
  return render(
    <StravaContext.Provider value={strava}>
      <AppsDevicesPage
        visible
        onClose={() => {}}
        ios
        available
        routes={null}
        {...props}
      />
    </StravaContext.Provider>,
  );
}

test("on an iPhone with «From Apple Health»: the two steps under Strava's rows, nowhere else", async () => {
  await withStrava({ routes: reader() });
  const strava = within(screen.getByTestId("apps-devices-strava"));
  expect(strava.getByText(STEPS_TITLE)).toBeOnTheScreen();
  expect(strava.getByText(STEP_1)).toBeOnTheScreen();
  expect(strava.getByText(STEP_2)).toBeOnTheScreen();
  for (const id of ["apps-devices-health", "apps-devices-watch", "apps-devices-file"]) {
    expect(within(screen.getByTestId(id)).queryByText(STEPS_TITLE)).toBeNull();
  }
  expect(screen.getAllByText(STEPS_TITLE)).toHaveLength(1);
});

test("on Android: Strava's rows without the two steps", async () => {
  await withStrava({ ios: false, routes: reader() });
  expect(screen.getByTestId("apps-devices-strava")).toBeOnTheScreen();
  expect(screen.queryByTestId("apps-devices-strava-health")).toBeNull();
  expect(screen.queryByText(STEP_1)).toBeNull();
});

test("without «From Apple Health» the two steps are not there: step 2 would name a missing button", async () => {
  await withStrava({ routes: null });
  expect(screen.queryByTestId("apps-devices-strava-health")).toBeNull();
});

test("without Strava on the API: no steps", async () => {
  await show({ routes: reader() });
  expect(screen.queryByText(STEPS_TITLE)).toBeNull();
});
