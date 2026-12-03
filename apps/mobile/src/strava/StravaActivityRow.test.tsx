import activity from "@shaperoute/shared-types/fixtures/activity.json";
import { fireEvent, render, screen } from "@testing-library/react-native";

import type { ActivityDetail } from "../api/activities";
import type { StravaActivity } from "../api/strava";
import { saveLanguageChoice } from "../i18n/language";
import { StravaActivityRow } from "./StravaActivityRow";
import { StravaContext, type StravaState } from "./useStrava";

jest.mock("expo-file-system");

// Strava on a run of «My activities» (TASK-187), and the line on the poster
// once the run is there (TASK-547): Strava takes no picture from another
// app, so the row says how to add it by hand.

const RUN = activity as unknown as ActivityDetail;
const POSTER =
  "Strava takes no pictures from other apps: make your poster with «Share», keep it in Photos and add it there.";
const ON_STRAVA: StravaActivity = {
  status: "sent",
  url: "https://www.strava.com/activities/9",
};

type Fake = Partial<StravaState> & { activity?: StravaActivity };

function strava({ activity: has, ...state }: Fake = {}): StravaState {
  return {
    status: { available: true, connected: true, athlete: "Luca" },
    busy: null,
    problem: null,
    ensure: () => {},
    connect: jest.fn(),
    disconnect: () => {},
    activityOf: async () => ({
      kind: "ok",
      value: has ?? { status: "not_sent", url: null },
      http: 200,
    }),
    send: jest.fn(async () => ({ kind: "ok" as const, value: ON_STRAVA, http: 200 })),
    ...state,
  };
}

function shown(state: StravaState) {
  return render(
    <StravaContext.Provider value={state}>
      <StravaActivityRow activity={RUN} />
    </StravaContext.Provider>,
  );
}

afterEach(() => saveLanguageChoice("phone"));

test("a run already on Strava: «View on Strava», and how to add its poster", async () => {
  await shown(strava({ activity: ON_STRAVA }));

  expect(
    await screen.findByRole("button", { name: "View on Strava" }),
  ).toBeOnTheScreen();
  expect(screen.getByText(POSTER)).toBeOnTheScreen();
});

test("on Strava without its address: the line on the poster all the same", async () => {
  await shown(strava({ activity: { status: "sent", url: null } }));

  expect(await screen.findByText("This run is on Strava.")).toBeOnTheScreen();
  expect(screen.getByText(POSTER)).toBeOnTheScreen();
});

test("before the run is sent nothing is said of a poster; once sent, it is", async () => {
  const state = strava();
  await shown(state);

  const send = await screen.findByRole("button", { name: "Send to Strava" });
  expect(screen.queryByText(POSTER)).toBeNull();

  await fireEvent.press(send);

  expect(
    await screen.findByRole("button", { name: "View on Strava" }),
  ).toBeOnTheScreen();
  expect(state.send).toHaveBeenCalledWith(RUN.id, null);
  expect(screen.getByText(POSTER)).toBeOnTheScreen();
});

test("Strava still reading the run: no line on the poster yet", async () => {
  await shown(strava({ activity: { status: "processing", url: null } }));

  expect(
    await screen.findByText("Strava is still reading this run."),
  ).toBeOnTheScreen();
  expect(screen.queryByText(POSTER)).toBeNull();
});

test("without Strava on the API the row shows nothing", async () => {
  const off = await shown(
    strava({ status: { available: false, connected: false, athlete: null } }),
  );
  expect(off.toJSON()).toBeNull();
});

test("before the athlete is connected: «Connect with Strava», no line", async () => {
  await shown(strava({ status: { available: true, connected: false, athlete: null } }));
  expect(screen.getByRole("button", { name: "Connect with Strava" })).toBeOnTheScreen();
  expect(screen.queryByText(POSTER)).toBeNull();
});

test("in Italian the line names «Condividi», the card's button", async () => {
  saveLanguageChoice("it");
  await shown(strava({ activity: ON_STRAVA }));

  expect(
    await screen.findByText(
      "Strava non accetta immagini da altre app: crea il tuo poster con «Condividi», tienilo in Foto e aggiungilo lì.",
    ),
  ).toBeOnTheScreen();
});
