import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { StravaContext, type StravaState } from "../strava/useStrava";
import { StravaSetting } from "../strava/StravaSetting";
import { APPS_DEVICES_ON, AppsDevicesSetting } from "./AppsDevicesSetting";
import { InSettingsGroup } from "./settingsGroup";

// «Apps and devices» in the SPORT group of «Settings» (TASK-607, ADR-0472):
// off, it is the row of Strava as before; on, one row that opens its page.

jest.mock("expo-file-system");
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../settings/useSport", () => ({ useSport: () => "run" }));

const CONNECTED: StravaState = {
  status: { available: true, connected: true, athlete: "Ada" },
  busy: null,
  problem: null,
  ensure: () => {},
  connect: () => {},
  disconnect: () => {},
  activityOf: async () => null,
  send: async () => null,
};

/** As in the SPORT card of «Settings», with Strava connected. */
function InCard({ children }: { children: ReactNode }) {
  return (
    <StravaContext.Provider value={CONNECTED}>
      <InSettingsGroup.Provider value={true}>{children}</InSettingsGroup.Provider>
    </StravaContext.Provider>
  );
}

test("the switch is off", () => {
  expect(APPS_DEVICES_ON).toBe(false);
});

test("off, it is the row of Strava, the same to the last prop", async () => {
  const off = await render(
    <InCard>
      <AppsDevicesSetting />
    </InCard>,
  );
  const shown = JSON.stringify(off.toJSON());
  await off.unmount();
  const strava = await render(
    <InCard>
      <StravaSetting />
    </InCard>,
  );
  expect(shown).toBe(JSON.stringify(strava.toJSON()));
  expect(screen.getByText("Connected as Ada")).toBeOnTheScreen();
  expect(screen.queryByText("Apps and devices")).toBeNull();
});

test("on, on an iPhone: one row with its line, and no row of Strava beside it", async () => {
  await render(
    <InCard>
      <AppsDevicesSetting enabled ios />
    </InCard>,
  );
  expect(
    screen.getByRole("button", {
      name: "Apps and devices, Connect Strava, Apple Health, your watch or a file",
    }),
  ).toBeOnTheScreen();
  expect(screen.queryByText("Connected as Ada")).toBeNull();
});

test("on, on Android: the row without the line that names Apple Health", async () => {
  await render(
    <InCard>
      <AppsDevicesSetting enabled ios={false} />
    </InCard>,
  );
  expect(screen.getByRole("button", { name: "Apps and devices" })).toBeOnTheScreen();
  expect(
    screen.queryByText("Connect Strava, Apple Health, your watch or a file"),
  ).toBeNull();
});

test("the row opens the page, with Strava inside as a group of its own", async () => {
  await render(
    <InCard>
      <AppsDevicesSetting enabled ios routes={null} available={false} />
    </InCard>,
  );
  await fireEvent.press(screen.getByRole("button", { name: /^Apps and devices/ }));
  expect(screen.getByRole("header", { name: "Apps and devices" })).toBeOnTheScreen();
  // Out of the card: Strava says its own name, as before TASK-523.
  expect(screen.getByText("STRAVA")).toBeOnTheScreen();
  expect(screen.getByText("Connected as Ada")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Back" }));
  expect(screen.queryByRole("header", { name: "Apps and devices" })).toBeNull();
});
