import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";

import {
  ActivitiesContext,
  type ActivitiesDoor,
  useActivitiesDoor,
} from "../activities/activitiesDoor";
import { AddPastActivity } from "./AddPastActivity";
import { ImportSeveralFlights, summaryLine } from "./ImportSeveralFlights";
import type { Picked } from "./pickActivityFile";
import type { FlightFile, PickedFlights } from "./pickFlightFiles";

// «Import several flights» (TASK-642): the entry behind its switch, the
// files one at a time with «Importing … of …» and «Stop», every flight
// «Only me» (no drawing), and the summary with the files not read.

jest.mock("expo-file-system");
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../settings/useSport", () => ({ useSport: () => "run" }));
jest.mock("../air/flightArchive", () => ({
  ...jest.requireActual("../air/flightArchive"),
  keepFlight: jest.fn(() => true),
}));
jest.mock("../activities/outbox", () => ({
  ...jest.requireActual("../activities/outbox"),
  loadOutbox: jest.fn(() => []),
}));
let mockSwitch = true;
jest.mock("./severalFlightsSwitch", () => ({
  get SEVERAL_FLIGHTS_ON() {
    return mockSwitch;
  },
}));

const { keepFlight } = jest.requireMock<{ keepFlight: jest.Mock }>(
  "../air/flightArchive",
);

beforeEach(() => {
  keepFlight.mockClear();
  mockSwitch = true;
});

/** An invented flight at 10:MM on 31 May 2026. */
function igc(minute: number): Picked {
  const mm = String(minute).padStart(2, "0");
  const text = [
    "AXXXabc Test Vario",
    "HFDTEDATE:310526,01",
    `B10${mm}004543200N01050400EA0000001700`,
    `B10${mm}014543300N01050500EA0000001705`,
  ].join("\r\n");
  return { kind: "picked", bytes: new Uint8Array(Buffer.from(text, "utf8")) };
}

function file(name: string, read: Picked | (() => Promise<Picked>)): FlightFile {
  return {
    name,
    read: typeof read === "function" ? read : async () => read,
    drop: jest.fn(),
  };
}

function spies() {
  return {
    owner: 7,
    toDrawing: jest.fn(),
    toPhotos: jest.fn(),
    toOrder: jest.fn(),
    toStrava: jest.fn(),
    toGear: jest.fn(),
    recordImported: jest.fn(() => true),
    alreadyKept: jest.fn(async () => false),
  };
}

function withDoor(door: Partial<ActivitiesDoor>, child: ReactNode) {
  function WithDoor() {
    const nothing = useActivitiesDoor();
    return (
      <ActivitiesContext.Provider value={{ ...nothing, signedIn: true, ...door }}>
        {child}
      </ActivitiesContext.Provider>
    );
  }
  return <WithDoor />;
}

test("the entry is there only with the switch on", async () => {
  mockSwitch = false;
  const { unmount } = await render(
    withDoor(spies(), <AddPastActivity available routes={null} />),
  );
  await fireEvent.press(screen.getByRole("button", { name: "Add past activity" }));
  expect(screen.getByText("From a file")).toBeTruthy();
  expect(screen.queryByText("Import several flights")).toBeNull();
  await unmount();
  mockSwitch = true;
  await render(withDoor(spies(), <AddPastActivity available routes={null} />));
  await fireEvent.press(screen.getByRole("button", { name: "Add past activity" }));
  expect(screen.getByText("Import several flights")).toBeTruthy();
  expect(
    screen.getByText(
      "Up to 100 IGC files at once. They are added as Only me and stay out of the Feed.",
    ),
  ).toBeTruthy();
});

test("the flights go without a drawing, and the summary counts them", async () => {
  const door = spies();
  door.alreadyKept.mockImplementation(
    async () => door.alreadyKept.mock.calls.length === 2,
  );
  const picked: PickedFlights = {
    kind: "picked",
    files: [
      file("a.igc", igc(1)),
      file("b.igc", igc(2)),
      file("c.igc", igc(3)),
      file("notes.txt", { kind: "picked", bytes: new Uint8Array([104, 105]) }),
    ],
  };
  const onClose = jest.fn();
  await render(
    withDoor(
      door,
      <ImportSeveralFlights onClose={onClose} pickFiles={async () => picked} />,
    ),
  );
  expect(
    await screen.findByText(
      "2 flights added · 1 already in My activities · 1 file not read",
    ),
  ).toBeTruthy();
  expect(screen.getByText("Files not read")).toBeTruthy();
  expect(
    screen.getByText("notes.txt: This file is not GPX, TCX, FIT or IGC."),
  ).toBeTruthy();
  // No drawing: «Only me», never in the Feed.
  expect(door.toDrawing).toHaveBeenCalledTimes(2);
  for (const [choice] of door.toDrawing.mock.calls as unknown as [unknown][]) {
    expect(choice).toBeNull();
  }
  expect(door.recordImported).toHaveBeenCalledTimes(2);
  const [run] = door.recordImported.mock.calls[0] as unknown as [
    { request: { activity: string; source: string } },
  ];
  expect(run.request).toMatchObject({ activity: "paragliding", source: "file" });
  // Each whole flight kept for its analysis.
  expect(keepFlight).toHaveBeenCalledTimes(2);
  await fireEvent.press(screen.getByRole("button", { name: "OK" }));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("«Importing … of …» while it goes, and «Stop» ends it", async () => {
  const door = spies();
  let release: () => void = () => {};
  const second = new Promise<Picked>((resolve) => {
    release = () => resolve(igc(2));
  });
  const picked: PickedFlights = {
    kind: "picked",
    files: [file("a.igc", igc(1)), file("b.igc", () => second), file("c.igc", igc(3))],
  };
  await render(
    withDoor(
      door,
      <ImportSeveralFlights onClose={jest.fn()} pickFiles={async () => picked} />,
    ),
  );
  expect(await screen.findByText("Importing 2 of 3…")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Stop" }));
  release();
  expect(await screen.findByText("Import stopped")).toBeTruthy();
  expect(screen.getByText("2 flights added")).toBeTruthy();
  expect(picked.files[2].drop).toHaveBeenCalledTimes(1);
});

test("more than 100 files: it says so, and nothing is added", async () => {
  const door = spies();
  const onClose = jest.fn();
  await render(
    withDoor(
      door,
      <ImportSeveralFlights
        onClose={onClose}
        pickFiles={async () => ({ kind: "too_many" })}
      />,
    ),
  );
  expect(await screen.findByText("Choose up to 100 files at once.")).toBeTruthy();
  expect(door.recordImported).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole("button", { name: "OK" }));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("nothing chosen in «Files»: back to the choices", async () => {
  const onClose = jest.fn();
  await render(
    withDoor(
      spies(),
      <ImportSeveralFlights
        onClose={onClose}
        pickFiles={async () => ({ kind: "canceled" })}
      />,
    ),
  );
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
});

test("the summary line: the flights added always, the rest when there are some", () => {
  expect(summaryLine({ added: 1, same: 0, notRead: [] })).toBe("1 flight added");
  expect(summaryLine({ added: 0, same: 3, notRead: [] })).toBe(
    "0 flights added · 3 already in My activities",
  );
  expect(
    summaryLine({
      added: 34,
      same: 3,
      notRead: [{ name: "x.igc", reason: "igc_no_points" }],
    }),
  ).toBe("34 flights added · 3 already in My activities · 1 file not read");
});
