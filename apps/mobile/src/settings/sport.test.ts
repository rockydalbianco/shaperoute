import {
  activityOf,
  activityOffered,
  ALL_SPORTS,
  canChoose,
  DEFAULT_SPORT,
  isRecordOnly,
  loadSport,
  runActivityOf,
  saveSport,
  shownSports,
  SPORT_FILE,
  SPORTS,
  type SportOption,
  subscribeSport,
  withoutRouteLabel,
} from "./sport";

// The phone's documents folder, in memory: what is written stays there for
// the next read, as after closing the app.
jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  const state = { failing: false };
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      if (state.failing) {
        throw new Error("No space left on device");
      }
      files.set(this.uri, "");
    }
    write(text: string): void {
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
  }
  return { File, Paths: { document: { uri: "file:///documents/" } }, files, state };
});

const disk = jest.requireMock<{
  files: Map<string, string>;
  state: { failing: boolean };
}>("expo-file-system");
const SPORT_URI = `file:///documents/${SPORT_FILE}`;

/** As before TASK-190: only run ready. */
const RUN_ONLY: SportOption[] = SPORTS.map((option) =>
  option.id === "run" ? option : { ...option, ready: false },
);

beforeEach(() => {
  disk.files.clear();
  disk.state.failing = false;
});

test("walk, run, bike, paddle, swim and the alpine ski can be chosen (TASK-190, TASK-191, TASK-323, TASK-371, TASK-375)", () => {
  // By family: on foot, on wheels, on the water, on the snow (TASK-371).
  expect(SPORTS.map((option) => option.name)).toEqual([
    "Walk",
    "Run",
    "Hike",
    "Bike",
    "Gravel",
    "E-bike",
    "MTB",
    "Roller",
    "Wheelchair & stroller",
    "Paddle",
    "Swim",
    // «Soon» since TASK-533 part B: the four water sports.
    "Sailing",
    "Windsurf",
    "Kitesurf",
    "Surf",
    // «Soon» since TASK-552 part B1: the six field sports.
    "Football@@sport",
    "Five-a-side",
    "Basketball",
    "Golf",
    "Tennis",
    "Padel",
    "Ski",
    "Cross-country ski",
    "Ski touring",
    "Snowshoes",
    // On since TASK-463 part C.
    "Mountaineering",
    "Gym",
    "Paragliding",
    // On since TASK-475 part C.
    "Stretching",
    // «Soon» since TASK-531 part B2, on since part B4.
    "Yoga",
    // «Soon» since TASK-676 part B.
    "Pilates",
  ]);
  expect(SPORTS.filter((option) => option.ready).map((option) => option.id)).toEqual([
    "walk",
    "run",
    "hike",
    "bike",
    "gravel",
    "mtb",
    "roller",
    "wheelchair",
    "paddle",
    "swim",
    // Under sail, on a windsurf, with a kite, surfing: on since TASK-533 B3.
    "sail",
    "windsurf",
    "kitesurf",
    "surf",
    // The field sports but golf, on since TASK-552 part K.
    "football",
    "futsal",
    "basketball",
    "tennis",
    "padel",
    "ski",
    "xc_ski",
    "skimo",
    "snowshoe",
    // A day of mountaineering, on since TASK-463 part C.
    "alpinism",
    "gym",
    "paragliding",
    // A stretching session, on since TASK-475 part C.
    "stretch",
    // A yoga session, on since TASK-531 part B4.
    "yoga",
  ]);
  expect(canChoose("run")).toBe(true);
  expect(canChoose("bike")).toBe(true);
  expect(canChoose("paddle")).toBe(true);
  expect(canChoose("swim")).toBe(true);
  expect(canChoose("ski")).toBe(true);
  // And a walk (TASK-371).
  expect(canChoose("walk")).toBe(true);
  // And a gravel and an MTB ride (TASK-378 part C).
  expect(canChoose("gravel")).toBe(true);
  expect(canChoose("mtb")).toBe(true);
  // And a skate, since the server has TASK-380 part A.
  expect(canChoose("roller")).toBe(true);
  // And a ski tour, with its phases and its VAM (TASK-415 part B).
  expect(canChoose("skimo")).toBe(true);
  // And a day of cross-country skiing (TASK-375, 2026-11-12).
  expect(canChoose("xc_ski")).toBe(true);
  // And a wheelchair or a stroller, since the server has TASK-414 part A.
  expect(canChoose("wheelchair")).toBe(true);
  // And snowshoes, since the server has #1266 (TASK-413, «Sì, accendi»).
  expect(canChoose("snowshoe")).toBe(true);
  // And a day of mountaineering (TASK-463 part C).
  expect(canChoose("alpinism")).toBe(true);
  // The field sports since part K of TASK-552 (the user's «Accendi senza
  // il golf», 2026-12-17): golf stays «Soon» until GOLF_ON.
  expect(canChoose("football")).toBe(true);
  expect(canChoose("futsal")).toBe(true);
  expect(canChoose("basketball")).toBe(true);
  expect(canChoose("tennis")).toBe(true);
  expect(canChoose("padel")).toBe(true);
  expect(canChoose("golf")).toBe(false);
  // Pilates is «Soon» until part E of TASK-676.
  expect(canChoose("pilates")).toBe(false);
});

test.each([
  ["preview", true],
  ["production", false],
  [null, false],
])("on the channel %s golf is on: %s (TASK-552 part C7)", (channel, on) => {
  jest.isolateModules(() => {
    jest.doMock("expo-updates", () => ({ channel }));
    const { GOLF_ON } =
      jest.requireActual<typeof import("../golf/golfOn")>("../golf/golfOn");
    const sport = jest.requireActual<typeof import("./sport")>("./sport");
    expect(GOLF_ON).toBe(on);
    expect(sport.canChoose("golf")).toBe(on);
    // The stores' build shows golf only when it is on, never as «Soon».
    const store = sport.shownSports(sport.ALL_SPORTS, true);
    expect(store.some((option) => option.id === "golf")).toBe(on);
    expect(sport.canChoose("tennis")).toBe(true);
  });
  jest.dontMock("expo-updates");
});

test("«Snowshoes» ❄️ on the snow: shapes on the open snow, and «Record your day» (TASK-413 B, C)", () => {
  const index = SPORTS.findIndex((option) => option.id === "snowshoe");
  expect(SPORTS[index - 1]?.id).toBe("skimo");
  // Not record-only: «Draw» has its shapes, and the day beside them.
  expect(SPORTS[index]).toEqual({
    id: "snowshoe",
    emoji: "❄️",
    name: "Snowshoes",
    ready: true,
  });
  expect(isRecordOnly("snowshoe")).toBe(false);
  expect(activityOf("snowshoe")).toBe("snowshoeing");
  expect(runActivityOf("snowshoe")).toBe("snowshoeing");
  expect(withoutRouteLabel("snowshoe")).toBe("Record your day");
  // Offered where a sport is chosen or looked for, now that it is ready; not
  // before.
  expect(activityOffered("snowshoeing")).toBe(true);
  expect(
    activityOffered(
      "snowshoeing",
      SPORTS.map((option) => ({ ...option, ready: false })),
    ),
  ).toBe(false);
});

test("«Paragliding» comes last, recorded without a shape since TASK-305 R2", () => {
  // Before «Stretching», since TASK-475 part C, «Yoga», since TASK-531 part
  // B2, and «Pilates», the last since TASK-676 part B.
  expect(SPORTS.at(-1)?.id).toBe("pilates");
  expect(SPORTS.at(-2)?.id).toBe("yoga");
  expect(SPORTS.at(-3)?.id).toBe("stretch");
  expect(SPORTS.at(-4)).toEqual({
    id: "paragliding",
    emoji: "🪂",
    name: "Paragliding",
    ready: true,
    recordOnly: true,
  });
  expect(canChoose("paragliding")).toBe(true);
  saveSport("paragliding");
  expect(loadSport()).toBe("paragliding");
  // Saved as a flight; no route is asked: «Draw» asks a run, never shown.
  expect(runActivityOf("paragliding")).toBe("paragliding");
  expect(activityOf("paragliding")).toBe("running");
  expect(withoutRouteLabel("paragliding")).toBe("Record your flight");
});

test("«Swim» 🏊 comes after «Paddle», on since the server swims (TASK-323)", () => {
  const index = SPORTS.findIndex((option) => option.id === "swim");
  expect(SPORTS[index - 1]?.id).toBe("paddle");
  expect(SPORTS[index]).toEqual({
    id: "swim",
    emoji: "🏊",
    name: "Swim",
    ready: true,
  });
  expect(canChoose("swim")).toBe(true);
  // Kept for the next opening, as any sport that is ready.
  saveSport("swim");
  expect(loadSport()).toBe("swim");
  expect(loadSport(RUN_ONLY)).toBe("run");
  // Asked as a swim since C2, in its own words.
  expect(activityOf("swim")).toBe("swimming");
  expect(withoutRouteLabel("swim")).toBe("Swim without a route");
});

test("«Walk» 🚶 comes first, on since the server walks (TASK-371)", () => {
  expect(SPORTS[0]).toEqual({
    id: "walk",
    emoji: "🚶",
    name: "Walk",
    ready: true,
  });
  expect(shownSports(ALL_SPORTS, true)[0]?.id).toBe("walk");
  expect(canChoose("walk")).toBe(true);
  saveSport("walk");
  expect(loadSport()).toBe("walk");
  // Asked as a walk, drawn as a run on the foot network (part A).
  expect(activityOf("walk")).toBe("walking");
  expect(withoutRouteLabel("walk")).toBe("Walk without a route");
});

test("«Gym» 🏋️ before «Paragliding», on in the store builds too (TASK-385 B)", () => {
  // The user's «ok accendi» (2026-11-05).
  expect(ALL_SPORTS.find((option) => option.id === "gym")).toEqual({
    id: "gym",
    emoji: "🏋️",
    name: "Gym",
    ready: true,
  });
  expect(shownSports(ALL_SPORTS, true).some((option) => option.id === "gym")).toBe(
    true,
  );
  const index = SPORTS.findIndex((option) => option.id === "gym");
  expect(SPORTS[index + 1]?.id).toBe("paragliding");
  expect(canChoose("gym")).toBe(true);
  saveSport("gym");
  expect(loadSport()).toBe("gym");
  // No route, no shape, no GPS: saved as "gym", started by «Start workout».
  expect(runActivityOf("gym")).toBe("gym");
  expect(isRecordOnly("gym")).toBe(false);
  expect(withoutRouteLabel("gym")).toBe("Start workout");
});

test("«Draw» asks for a bike route with «Bike», the water with «Paddle»", () => {
  expect(activityOf("run")).toBe("running");
  expect(activityOf("bike")).toBe("cycling");
  expect(activityOf("paddle")).toBe("paddling");
});

test("the way out with the track only says the sport", () => {
  expect(withoutRouteLabel("run")).toBe("Run without a route");
  expect(withoutRouteLabel("bike")).toBe("Ride without a route");
  expect(withoutRouteLabel("paddle")).toBe("Paddle without a route");
});

test("with nothing chosen, the sport is run", () => {
  expect(DEFAULT_SPORT).toBe("run");
  expect(loadSport()).toBe("run");
});

test("a sport that is ready is kept for the next opening", () => {
  saveSport("bike");
  expect(disk.files.get(SPORT_URI)).toBe('{"sport":"bike"}');
  expect(loadSport()).toBe("bike");
});

test("a saved sport that is not ready reads as run", () => {
  // «Paddle» kept since TASK-191, read by an app that has it and by one
  // without it.
  saveSport("paddle");
  expect(loadSport()).toBe("paddle");
  expect(loadSport(RUN_ONLY)).toBe("run");
  // As a phone that kept «Bike» reads in an app without it.
  saveSport("bike");
  expect(loadSport(RUN_ONLY)).toBe("run");
});

test("a file that does not read gives run", () => {
  for (const text of ["", "not json", "null", '"bike"', '{"sport":"curling"}', "{}"]) {
    disk.files.set(SPORT_URI, text);
    expect(loadSport()).toBe("run");
  }
});

test("a phone that refuses to write breaks nothing", () => {
  disk.state.failing = true;
  expect(() => saveSport("run")).not.toThrow();
  expect(loadSport()).toBe("run");
});

test("each sport saved is told to whoever listens, until they stop", () => {
  const heard: string[] = [];
  const stop = subscribeSport((sport) => heard.push(sport));
  saveSport("bike");
  saveSport("run");
  stop();
  saveSport("bike");
  expect(heard).toEqual(["bike", "run"]);
});

test("a choice the phone could not keep is still told: it holds while open", () => {
  disk.state.failing = true;
  const heard: string[] = [];
  const stop = subscribeSport((sport) => heard.push(sport));
  saveSport("bike");
  stop();
  expect(heard).toEqual(["bike"]);
  expect(loadSport()).toBe("run");
});
