import page from "@shaperoute/shared-types/fixtures/drawings.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import skiSeasonDays from "@shaperoute/shared-types/fixtures/ski-season-days.json";
import skiSeason from "@shaperoute/shared-types/fixtures/ski-season.json";
import type {
  Drawing,
  DrawingsPage,
  SkiSeason as Season,
  SkiSeasonDay,
  SkiSeasonDays,
  Session,
} from "@shaperoute/shared-types";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { StyleSheet } from "react-native";

import { dayLabel } from "../activities/activityText";
import * as seasonDays from "../api/skiSeasonDays";
import {
  forgetNotes,
  loadNotes,
  saveNotes,
  sendShares,
  shareNotes,
} from "../ski/dayNotesStore";
import {
  DrawingsContext,
  type DrawingsDoor,
  useDrawingsDoor,
} from "../social/drawingsDoor";
import { FollowsContext } from "../social/followsDoor";
import { color } from "../theme/tokens";
import { saveUnitsChoice } from "../units/units";
import { keepSkiDay } from "./openedSkiDay";
import { daysAt, SkiDaysPage } from "./SkiDaysPage";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

// «Days», the second page of the ski mode (TASK-429 part A; since TASK-549
// part D, ADR-0433): the season, the map of where one skied, every day of
// the season as a list, a month or by resort, a touch that opens one with
// a post, and the page without an account.

const TODAY = new Date(2026, 11, 14);
const DAYS = skiSeasonDays.days as SkiSeasonDay[];
const [paganella, kronplatz, noResort] = DAYS as [
  SkiSeasonDay,
  SkiSeasonDay,
  SkiSeasonDay,
];
const run = (page as DrawingsPage).drawings[0] as Drawing;
const drawing: Drawing = {
  ...run,
  id: paganella.post?.id ?? "",
  place: "Andalo",
  started_at: paganella.started_at,
  activity: "skiing",
};

type Door = {
  skiDaysOf?: DrawingsDoor["skiDaysOf"];
  skiDayDrawingOf?: DrawingsDoor["skiDayDrawingOf"];
  skiSeasonOf?: DrawingsDoor["skiSeasonOf"];
  shareSkiNotesOf?: DrawingsDoor["shareSkiNotesOf"];
  unshareSkiNotesOf?: DrawingsDoor["unshareSkiNotesOf"];
  skiEveningsBoardOf?: DrawingsDoor["skiEveningsBoardOf"];
};

function DoorWith({ children, ...given }: Door & { children: ReactNode }) {
  const door = useDrawingsDoor();
  return (
    <DrawingsContext.Provider value={{ ...door, ...given }}>
      {children}
    </DrawingsContext.Provider>
  );
}

function wrap(children: ReactNode, door: Door, signedIn = true) {
  return (
    <FollowsContext.Provider
      value={{
        apiUrl: "http://api",
        account: {
          state: signedIn
            ? { status: "signedIn", session: session as Session }
            : { status: "signedOut", notice: null },
          sessionEnded: jest.fn(),
        },
        openProfile: jest.fn(),
      }}
    >
      <DoorWith {...door}>{children}</DoorWith>
    </FollowsContext.Provider>
  );
}

const answer = (days: SkiSeasonDay[]): SkiSeasonDays => ({
  from: "2026-07-01",
  to: "2027-06-30",
  days,
});

async function shown(door: Door, signedIn = true) {
  await render(wrap(<SkiDaysPage onLogIn={jest.fn()} today={TODAY} />, door, signedIn));
  await act(async () => {});
}

beforeEach(() => {
  saveUnitsChoice("km");
  keepSkiDay(null);
  forgetNotes();
});

test("the days of a resort, or all of them", () => {
  expect(daysAt(DAYS, null)).toEqual(DAYS);
  expect(daysAt(DAYS, "9c41e2d7")).toEqual([kronplatz]);
});

test("asks for the season's days and lists them all, published or not", async () => {
  const skiDaysOf = jest.fn(async () => answer(DAYS));
  await shown({ skiDaysOf });
  expect(skiDaysOf).toHaveBeenCalledWith("2026-07-01", "2027-06-30");
  expect(screen.getByRole("header", { name: "Days" })).toBeOnTheScreen();
  expect(screen.getByText("Your days")).toBeOnTheScreen();
  const card = screen.getByTestId("ski-days-card");
  for (const day of DAYS) {
    expect(card).toContainElement(screen.getByTestId(`ski-day-${day.key}`));
  }
  expect(
    screen.getByText(`${dayLabel(noResort.started_at)} · No resort`),
  ).toBeOnTheScreen();
  expect(screen.getByTestId("ski-day-b8v2n6c4z1x5-notes")).toHaveTextContent(
    "Not published",
  );
});

test("the map of the season from its resorts, a touch stops the list at one", async () => {
  await shown({
    skiDaysOf: async () => answer(DAYS),
    skiSeasonOf: async () => skiSeason as Season,
  });
  expect(screen.getByTestId("season-map-line")).toHaveTextContent(
    `3 resorts · 6 days · ${(18400).toLocaleString()} m`,
  );
  await fireEvent(screen.getByTestId("season-map-view"), "message", {
    nativeEvent: { data: JSON.stringify({ type: "resort", id: "9c41e2d7" }) },
  });
  expect(screen.getByText("Kronplatz - Plan de Corones")).toBeOnTheScreen();
  expect(screen.getByTestId("ski-day-b8v2n6c4z1x5")).toBeOnTheScreen();
  expect(screen.queryByTestId("ski-day-m3k9x2p4q7r1")).toBeNull();
  await fireEvent.press(screen.getByTestId("season-map-all"));
  expect(screen.getByTestId("ski-day-m3k9x2p4q7r1")).toBeOnTheScreen();
});

test("a touch builds the map's resorts again only with a new season", async () => {
  // TASK-557 part D: the map's page is not built again at every touch.
  const resortsOf = jest.spyOn(seasonDays, "seasonResortsOf");
  try {
    await shown({
      skiDaysOf: async () => answer(DAYS),
      skiSeasonOf: async () => skiSeason as Season,
    });
    const built = resortsOf.mock.calls.length;
    await fireEvent(screen.getByTestId("season-map-view"), "message", {
      nativeEvent: { data: JSON.stringify({ type: "resort", id: "9c41e2d7" }) },
    });
    await fireEvent.press(screen.getByTestId("season-map-all"));
    expect(resortsOf.mock.calls.length).toBe(built);
  } finally {
    resortsOf.mockRestore();
  }
});

test("an API before the resorts: the map says how one gets there", async () => {
  await shown({ skiDaysOf: async () => answer(DAYS) });
  expect(screen.getByTestId("season-map-none")).toBeOnTheScreen();
});

test("a day with a post opens its page, and «Back» comes back", async () => {
  const skiDayDrawingOf = jest.fn(async () => drawing);
  await shown({ skiDaysOf: async () => answer(DAYS), skiDayDrawingOf });
  await fireEvent.press(screen.getByTestId("ski-day-m3k9x2p4q7r1"));
  await act(async () => {});
  expect(skiDayDrawingOf).toHaveBeenCalledWith(paganella.post?.id);
  expect(screen.getByTestId("ski-day-page")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("ski-day-back"));
  expect(screen.queryByTestId("ski-day-page")).toBeNull();
});

test("a day without a post does not open", async () => {
  const skiDayDrawingOf = jest.fn(async () => drawing);
  await shown({ skiDaysOf: async () => answer(DAYS), skiDayDrawingOf });
  await fireEvent.press(screen.getByTestId("ski-day-b8v2n6c4z1x5"));
  await act(async () => {});
  expect(skiDayDrawingOf).not.toHaveBeenCalled();
  expect(screen.queryByTestId("ski-day-page")).toBeNull();
});

test("«Month»: the grid of the latest day's month", async () => {
  await shown({ skiDaysOf: async () => answer(DAYS) });
  await fireEvent.press(screen.getByTestId("ski-days-month"));
  expect(screen.getByTestId("ski-month-name")).toHaveTextContent("Nov 2026");
  expect(screen.queryByTestId("ski-days-card")).toBeNull();
});

test("«Resorts»: the days by resort, the days without one last", async () => {
  const second = { ...kronplatz, key: "k2" };
  await shown({
    skiDaysOf: async () => answer([paganella, kronplatz, second, noResort]),
  });
  await fireEvent.press(screen.getByTestId("ski-days-resorts"));
  const kron = screen.getByTestId("ski-days-resort-9c41e2d7");
  expect(within(kron).getByTestId("ski-day-k2")).toBeOnTheScreen();
  expect(screen.getByText(`2 days · ${(8200).toLocaleString()} m`)).toBeOnTheScreen();
  expect(screen.getByTestId("ski-days-resort-none")).toBeOnTheScreen();
  expect(screen.getByText("No resort")).toBeOnTheScreen();
});

test("no days at all: the line that says so", async () => {
  await shown({ skiDaysOf: async () => answer([]) });
  expect(screen.getByText("No days on the snow yet.")).toBeOnTheScreen();
});

test("the days do not load: «Try again» asks again", async () => {
  const skiDaysOf = jest
    .fn<Promise<SkiSeasonDays | null>, [string, string]>()
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce(answer([paganella]));
  await shown({ skiDaysOf });
  expect(screen.getByText("Your days could not load.")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("ski-days-again"));
  await act(async () => {});
  expect(skiDaysOf).toHaveBeenCalledTimes(2);
  expect(screen.getByTestId("ski-day-m3k9x2p4q7r1")).toBeOnTheScreen();
});

test("without an account: «Log in», and nothing asked", async () => {
  const skiDaysOf = jest.fn(async () => answer(DAYS));
  const onLogIn = jest.fn();
  await render(
    wrap(<SkiDaysPage onLogIn={onLogIn} today={TODAY} />, { skiDaysOf }, false),
  );
  await act(async () => {});
  expect(skiDaysOf).not.toHaveBeenCalled();
  expect(screen.getByText("Log in to see your days.")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("ski-days-log-in"));
  expect(onLogIn).toHaveBeenCalledTimes(1);
});

// TASK-523 part G5 (ADR-0417): the days in one card, as a group of
// «Settings», each row with the sign of skiing in an ice-blue square.

test("the rows have no face of their own: the card's shows through", async () => {
  await shown({ skiDaysOf: async () => answer(DAYS) });
  expect(
    StyleSheet.flatten(screen.getByTestId("ski-day-m3k9x2p4q7r1").props.style),
  ).toMatchObject({ backgroundColor: "transparent" });
  expect(
    StyleSheet.flatten(
      screen.getByTestId("ski-day-m3k9x2p4q7r1-square", { includeHiddenElements: true })
        .props.style,
    ),
  ).toMatchObject({ backgroundColor: color.sport.snow });
});

test("the shared notes waiting go once the days come, then the evenings' board", async () => {
  // Shared at the end of the day, before it was saved (TASK-549 part G).
  saveNotes(paganella.key, { rating: 4, apres: true });
  shareNotes(paganella.key, true);
  saveNotes("never-saved", { rating: 2, apres: null });
  shareNotes("never-saved", true);
  const shareSkiNotesOf = jest.fn(async () => "sent" as const);
  const skiEveningsBoardOf = jest.fn(async (from: string, to: string) => ({
    from,
    to,
    rows: [],
  }));
  await shown({
    skiDaysOf: async () => answer(DAYS),
    shareSkiNotesOf,
    unshareSkiNotesOf: async () => "sent",
    skiEveningsBoardOf,
  });
  expect(shareSkiNotesOf).toHaveBeenCalledTimes(1);
  expect(shareSkiNotesOf).toHaveBeenCalledWith(paganella.key, {
    rating: 4,
    apres: true,
  });
  expect(loadNotes(paganella.key).sharing).toBe("sent");
  expect(loadNotes("never-saved").sharing).toBe("put");
  expect(skiEveningsBoardOf).toHaveBeenLastCalledWith("2026-07-01", "2027-06-30");
  expect(
    screen.getByRole("header", { name: "Evenings leaderboard" }),
  ).toBeOnTheScreen();
  expect(screen.getByText("No shared evenings yet.")).toBeOnTheScreen();
});

test("a day shared on its own page while «Days» stays: the board asks again", async () => {
  // The day's page sends the share itself (SkiDayNotes): the board under
  // the days hears of it when it lands, not at the next start.
  const share = jest.fn(async () => "sent" as const);
  const skiEveningsBoardOf = jest.fn(async (from: string, to: string) => ({
    from,
    to,
    rows: [],
  }));
  await shown({
    skiDaysOf: async () => answer(DAYS),
    shareSkiNotesOf: share,
    unshareSkiNotesOf: async () => "sent",
    skiEveningsBoardOf,
  });
  expect(skiEveningsBoardOf).toHaveBeenCalledTimes(1);
  await act(async () => {
    saveNotes(kronplatz.key, { rating: 5, apres: true });
    shareNotes(kronplatz.key, true);
  });
  expect(skiEveningsBoardOf).toHaveBeenCalledTimes(1);
  await act(async () => {
    await sendShares({ share, unshare: async () => "sent" });
  });
  expect(loadNotes(kronplatz.key).sharing).toBe("sent");
  expect(skiEveningsBoardOf).toHaveBeenCalledTimes(2);
  await act(async () => {
    shareNotes(kronplatz.key, false);
    await sendShares({ share, unshare: async () => "sent" });
  });
  expect(skiEveningsBoardOf).toHaveBeenCalledTimes(3);
});
