/**
 * The morning notification's layer (TASK-603 part B3): while «Ready
 * today?» is off it asks the phone nothing and schedules nothing.
 */
import { render } from "@testing-library/react-native";

import { MorningReadyLayer } from "./MorningReadyLayer";

const mockSync = jest.fn(async () => {});
jest.mock("./morningReady", () => ({
  phoneReminder: { load: () => ({ on: true, hour: 7, minute: 30, asked: true }) },
  syncReadyNotice: () => mockSync(),
}));
jest.mock("../activities/activitiesDoor", () => ({
  useActivitiesDoor: () => ({ owner: null }),
}));

let mockOn = false;
jest.mock("./readinessOn", () => ({
  get READINESS_ON() {
    return mockOn;
  },
}));

beforeEach(() => mockSync.mockClear());

describe("MorningReadyLayer", () => {
  it("does nothing while «Ready today?» is off", async () => {
    mockOn = false;
    const { toJSON } = await render(<MorningReadyLayer />);
    expect(toJSON()).toBeNull();
    expect(mockSync).not.toHaveBeenCalled();
  });

  it("sets the notification again as the app opens", async () => {
    mockOn = true;
    await render(<MorningReadyLayer />);
    expect(mockSync).toHaveBeenCalledTimes(1);
  });
});
