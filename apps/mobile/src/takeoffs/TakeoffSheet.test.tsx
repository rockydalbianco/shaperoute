import history from "@shaperoute/shared-types/fixtures/flying-site-history.json";
import detail from "@shaperoute/shared-types/fixtures/flying-site.json";
import type { FlyingSite, FlyingSiteDetail } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { setCurrentOwner } from "../account/currentOwner";
import { answers } from "../account/testing";
import {
  barShares,
  compassLabel,
  nearLine,
  siteName,
  TakeoffSheet,
} from "./TakeoffSheet";
import { forgetMyTakeoffs, myTakeoffs, NO_FLYING_SITE, pressStar } from "./myTakeoffs";

jest.mock("expo-secure-store", () =>
  jest
    .requireActual<typeof import("../account/testing")>("../account/testing")
    .memorySecureStore(),
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

beforeEach(() => {
  files.clear();
  setCurrentOwner(null);
  forgetMyTakeoffs();
});

const API = "http://api";
const site = (detail as FlyingSiteDetail).site;
const near = (detail as FlyingSiteDetail).near;

test("the compass points in each language's letters", () => {
  expect(compassLabel("WSW", "en")).toBe("WSW");
  expect(compassLabel("WSW", "it")).toBe("OSO");
  expect(compassLabel("NW", "fr")).toBe("NO");
  expect(compassLabel("SE", "es")).toBe("SE");
  expect(compassLabel("ENE", "de")).toBe("ONO");
});

test("a site without a name says what it is", () => {
  expect(siteName(site)).toBe("Monte Prova");
  expect(siteName({ ...site, name: null })).toBe("Unnamed takeoff");
  expect(siteName({ ...near[0], name: null })).toBe("Unnamed landing");
});

test("a landing near: how far, and how much lower when both altitudes are known", () => {
  expect(nearLine(site, near[0], "km")).toBe("2.7 km away · 800 m lower");
  const noHeight: FlyingSite = { ...near[1], ele_m: null };
  expect(nearLine(site, noHeight, "km")).toBe("8.9 km");
});

test("the months as shares of the busiest", () => {
  expect(barShares([{ flights: 0 }, { flights: 3 }, { flights: 1 }])).toEqual([
    0,
    1,
    1 / 3,
  ]);
  expect(barShares([{ flights: 0 }])).toEqual([0]);
});

test("a takeoff's card: altitude, faces, its landings, flights, who flies now, records", async () => {
  const fetchFn = answers(
    { status: 200, body: detail },
    { status: 200, body: history },
  );
  await render(
    <TakeoffSheet
      siteId={101}
      baseUrl={API}
      onClose={jest.fn()}
      fetchFn={fetchFn as jest.Mock}
      windOn={false}
    />,
  );
  expect(await screen.findByText("Monte Prova")).toBeTruthy();
  expect(screen.getByText("Takeoff · 1,200 m · Official site")).toBeTruthy();
  expect(screen.getByTestId("takeoff-faces").props.children.join("")).toContain(
    "SE, S, SW",
  );
  expect(screen.getByText("Campo Prova")).toBeTruthy();
  expect(screen.getByText("14 flights by 6 pilots")).toBeTruthy();
  expect(screen.getByText("Today: 2")).toBeTruthy();
  expect(screen.getByText("In the air now: 2")).toBeTruthy();
  // One live share shared with everyone: one button.
  expect(screen.getAllByText("Watch live")).toHaveLength(1);
  expect(screen.getByTestId("takeoff-record-Longest flight")).toBeTruthy();
  expect(screen.queryByTestId("takeoff-record-Farthest")).toBeNull();
  expect(fetchFn.mock.calls[1][0]).toMatch(
    /\/flying-sites\/101\/history\?utc_offset_min=/,
  );
});

test("under three pilots, no numbers", async () => {
  const few = {
    ...history,
    few: true,
    flights: null,
    pilots: null,
    today: null,
    months: null,
  };
  const fetchFn = answers({ status: 200, body: detail }, { status: 200, body: few });
  await render(
    <TakeoffSheet
      siteId={101}
      baseUrl={API}
      onClose={jest.fn()}
      fetchFn={fetchFn as jest.Mock}
      windOn={false}
    />,
  );
  expect(await screen.findByText("Few flights from here yet.")).toBeTruthy();
  expect(screen.queryByTestId("takeoff-months")).toBeNull();
});

test("a landing has no history, only the takeoffs above it", async () => {
  const landing = {
    site: { ...near[0], away_m: null },
    near: [{ ...site, away_m: 2717 }],
    attribution: "©",
  };
  const fetchFn = answers({ status: 200, body: landing });
  await render(
    <TakeoffSheet
      siteId={102}
      baseUrl={API}
      onClose={jest.fn()}
      fetchFn={fetchFn as jest.Mock}
      windOn={false}
    />,
  );
  expect(await screen.findByText("Takeoffs above")).toBeTruthy();
  expect(screen.queryByTestId("takeoff-history")).toBeNull();
  expect(fetchFn).toHaveBeenCalledTimes(1);
});

test("a site that does not load can be asked again", async () => {
  const fetchFn = answers(
    { status: 500 },
    { status: 200, body: detail },
    { status: 200, body: history },
  );
  await render(
    <TakeoffSheet
      siteId={101}
      baseUrl={API}
      onClose={jest.fn()}
      fetchFn={fetchFn as jest.Mock}
      windOn={false}
    />,
  );
  await fireEvent.press(await screen.findByTestId("takeoff-retry"));
  expect(await screen.findByText("Monte Prova")).toBeTruthy();
});

// TASK-609: the forecast wind on a takeoff, behind its switch.
const WINDS = {
  source: "icon-d2",
  run: new Date().toISOString(),
  attribution: "DWD ICON-D2, CC BY 4.0",
  lat: site.lat,
  lon: site.lon,
  levels: [850, 700, 600, 500],
  hours: [],
};

test("with the wind's switch off, a takeoff asks no wind", async () => {
  const fetchFn = answers(
    { status: 200, body: detail },
    { status: 200, body: history },
  );
  await render(
    <TakeoffSheet
      siteId={101}
      baseUrl={API}
      onClose={jest.fn()}
      fetchFn={fetchFn as jest.Mock}
      windOn={false}
    />,
  );
  expect(await screen.findByText("Monte Prova")).toBeTruthy();
  expect(screen.queryByTestId("takeoff-wind")).toBeNull();
  expect(fetchFn).toHaveBeenCalledTimes(2);
});

test("with the switch on, a takeoff shows the forecast wind for its own point", async () => {
  const fetchFn = answers(
    { status: 200, body: detail },
    { status: 200, body: history },
    { status: 200, body: WINDS },
  );
  await render(
    <TakeoffSheet
      siteId={101}
      baseUrl={API}
      onClose={jest.fn()}
      fetchFn={fetchFn as jest.Mock}
      windOn
    />,
  );
  expect(await screen.findByText("Forecast wind aloft")).toBeTruthy();
  expect(await screen.findByTestId("takeoff-wind-none")).toBeTruthy();
  expect(fetchFn.mock.calls[2][0]).toMatch(/\/winds\?lat=/);
});

test("a landing shows no wind, even with the switch on", async () => {
  const landing = {
    site: { ...near[0], away_m: null },
    near: [{ ...site, away_m: 2717 }],
    attribution: "©",
  };
  const fetchFn = answers({ status: 200, body: landing });
  await render(
    <TakeoffSheet
      siteId={102}
      baseUrl={API}
      onClose={jest.fn()}
      fetchFn={fetchFn as jest.Mock}
      windOn
    />,
  );
  expect(await screen.findByText("Takeoffs above")).toBeTruthy();
  expect(screen.queryByTestId("takeoff-wind")).toBeNull();
  expect(fetchFn).toHaveBeenCalledTimes(1);
});

// TASK-639: the star of «My takeoffs», behind its switch.
const GONE = {
  error: {
    code: "http_error",
    message: NO_FLYING_SITE,
    suggested_distance_m: null,
  },
};
const LANDING = {
  site: { ...near[0], away_m: null },
  near: [{ ...site, away_m: 2717 }],
  attribution: "©",
};

function sheet(fetchFn: jest.Mock, siteId: number, starOn: boolean) {
  return render(
    <TakeoffSheet
      siteId={siteId}
      baseUrl={API}
      onClose={jest.fn()}
      onDismiss={jest.fn()}
      fetchFn={fetchFn}
      windOn={false}
      starOn={starOn}
    />,
  );
}

test("with the star's switch off, no star and nothing read or written", async () => {
  const fetchFn = answers(
    { status: 200, body: detail },
    { status: 200, body: history },
  );
  await sheet(fetchFn as jest.Mock, 101, false);
  expect(await screen.findByText("Monte Prova")).toBeTruthy();
  expect(screen.queryByTestId("my-takeoff-star")).toBeNull();
  expect(files.size).toBe(0);
});

test("with the switch on, a takeoff has the star, and it keeps the takeoff", async () => {
  const fetchFn = answers(
    { status: 200, body: detail },
    { status: 200, body: history },
  );
  await sheet(fetchFn as jest.Mock, 101, true);
  await fireEvent.press(await screen.findByTestId("my-takeoff-star"));
  expect(myTakeoffs()).toEqual([
    { id: site.id, name: "Monte Prova", lat: site.lat, lon: site.lon },
  ]);
  expect(screen.queryByTestId("my-takeoffs-full")).toBeNull();
});

test("a landing has no star, even with the switch on", async () => {
  const fetchFn = answers({ status: 200, body: LANDING });
  await sheet(fetchFn as jest.Mock, 102, true);
  expect(await screen.findByText("Takeoffs above")).toBeTruthy();
  expect(screen.queryByTestId("my-takeoff-star")).toBeNull();
});

test("with ten kept, the star says so under the title", async () => {
  for (let id = 1; id <= 10; id += 1) {
    pressStar({ id, name: `Site ${id}`, lat: 46, lon: 11 });
  }
  const fetchFn = answers(
    { status: 200, body: detail },
    { status: 200, body: history },
  );
  await sheet(fetchFn as jest.Mock, 101, true);
  await fireEvent.press(await screen.findByTestId("my-takeoff-star"));
  expect(screen.getByText("You can keep up to 10 takeoffs.")).toBeTruthy();
  expect(myTakeoffs()).toHaveLength(10);
});

test("a kept takeoff takes the name OpenStreetMap gives now", async () => {
  pressStar({ id: site.id, name: "Old name", lat: 45, lon: 10 });
  const fetchFn = answers(
    { status: 200, body: detail },
    { status: 200, body: history },
  );
  await sheet(fetchFn as jest.Mock, 101, true);
  expect(await screen.findByText("Monte Prova")).toBeTruthy();
  expect(myTakeoffs()).toEqual([
    { id: site.id, name: "Monte Prova", lat: site.lat, lon: site.lon },
  ]);
});

test("a kept takeoff no longer on OpenStreetMap: its name, the line, the star to take it out", async () => {
  pressStar({ id: 101, name: "Panarotta", lat: 46.04, lon: 11.31 });
  const fetchFn = answers({ status: 404, body: GONE });
  await sheet(fetchFn as jest.Mock, 101, true);
  expect(await screen.findByTestId("takeoff-sheet-gone")).toBeTruthy();
  expect(screen.getByText("Panarotta")).toBeTruthy();
  expect(screen.getByText("This takeoff is no longer on OpenStreetMap.")).toBeTruthy();
  expect(screen.queryByTestId("takeoff-retry")).toBeNull();
  await fireEvent.press(screen.getByTestId("my-takeoff-star"));
  expect(myTakeoffs()).toEqual([]);
});

test("a site that is gone but not kept, or a network error, is a plain failure", async () => {
  const fetchFn = answers({ status: 404, body: GONE });
  await sheet(fetchFn as jest.Mock, 101, true);
  expect(await screen.findByTestId("takeoff-retry")).toBeTruthy();
  expect(screen.queryByText("This takeoff is no longer on OpenStreetMap.")).toBeNull();
});

test("a kept takeoff that does not load for another reason is never called gone", async () => {
  pressStar({ id: 101, name: "Panarotta", lat: 46.04, lon: 11.31 });
  const fetchFn = answers({ status: 500 });
  await sheet(fetchFn as jest.Mock, 101, true);
  expect(await screen.findByTestId("takeoff-retry")).toBeTruthy();
  expect(screen.queryByTestId("takeoff-sheet-gone")).toBeNull();
});
