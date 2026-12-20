import { render, screen } from "@testing-library/react-native";

import { ReadyToFly } from "./ReadyToFly";

/**
 * TASK-622 part A: the sunset row of «Ready to fly» shows, and the phone's
 * position is read for it, only with the switch on and a GPS fix.
 */

const mockSwitch = { on: false };
const mockPositionReads = jest.fn();

jest.mock("./sunsetSwitch", () => ({
  get SUNSET_ON() {
    return mockSwitch.on;
  },
}));

jest.mock("./WindCard", () => ({ WindCard: () => null }));

jest.mock("../location/useCurrentPosition", () => ({
  useCurrentPosition: () => {
    mockPositionReads();
    return { position: { status: "ok", point: [46.0128, 11.3016] }, refresh: () => {} };
  },
}));

beforeEach(() => {
  mockPositionReads.mockClear();
});

it("shows no row and reads no position with the switch off", async () => {
  mockSwitch.on = false;
  await render(<ReadyToFly gps={{ kind: "fix", accuracyM: 5 }} signedIn={false} />);
  expect(screen.queryByTestId("ready-sunset")).toBeNull();
  expect(mockPositionReads).not.toHaveBeenCalled();
});

it("shows the row with the switch on and a fix", async () => {
  mockSwitch.on = true;
  await render(<ReadyToFly gps={{ kind: "fix", accuracyM: 5 }} signedIn={false} />);
  expect(screen.getByTestId("ready-sunset")).toBeTruthy();
});

it("reads no position before the GPS has a fix", async () => {
  mockSwitch.on = true;
  await render(<ReadyToFly gps={{ kind: "waiting" }} signedIn={false} />);
  expect(screen.queryByTestId("ready-sunset")).toBeNull();
  expect(mockPositionReads).not.toHaveBeenCalled();
});
