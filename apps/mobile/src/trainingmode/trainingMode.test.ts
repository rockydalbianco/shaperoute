import { NUTRITION_ON } from "../nutrition/nutritionOn";
import { APP_PAGES, SKI_PAGES } from "../skimode/skiMode";
import {
  barPagesOf,
  FLIGHT_PAGES,
  isFlightMode,
  isMatchesMode,
  isOutingsMode,
  isStretchMode,
  MATCHES_PAGES,
  isTrainingMode,
  isYogaMode,
  OUTINGS_PAGES,
  modeOf,
  pageAfterModeChange,
  pagesOfMode,
  shellPagesOf,
  STRETCH_PAGES,
  TRAINING_PAGES,
  trainingPagesOf,
  WATER_PAGES,
  waterPagesOf,
  YOGA_PAGES,
} from "./trainingMode";

describe("the training mode (TASK-490)", () => {
  it("is on with «Gym» only, not with «Stretching»", () => {
    expect(isTrainingMode("gym")).toBe(true);
    expect(isTrainingMode("stretch")).toBe(false);
    expect(isTrainingMode("run")).toBe(false);
    expect(isTrainingMode("ski")).toBe(false);
  });

  it("tells the modes apart", () => {
    expect(modeOf("gym")).toBe("training");
    expect(modeOf("ski")).toBe("ski");
    expect(modeOf("run")).toBe("app");
    // Stretching has its own mode since TASK-526 part B3, not the gym's.
    expect(modeOf("stretch")).toBe("stretch");
  });

  it("gives Feed, Today, Workouts and Profile with «Gym»", () => {
    // «Feed» first and «Profile» last, as in every mode (part E).
    expect(trainingPagesOf(false)).toEqual([
      "feed",
      "choose",
      "trainingWorkouts",
      "profile",
    ]);
    expect(barPagesOf("gym")).toEqual(trainingPagesOf(NUTRITION_ON));
    expect(TRAINING_PAGES).not.toContain("messages");
    expect(TRAINING_PAGES).not.toContain("explore");
  });

  it("leaves the ski mode and the app as they were", () => {
    expect(barPagesOf("ski")).toBe(SKI_PAGES);
    expect(barPagesOf("run")).toBe(APP_PAGES);
  });

  it("opens «Today» when a mode comes on", () => {
    expect(pageAfterModeChange("feed", "app", "training")).toBe("choose");
    expect(pageAfterModeChange("explore", "app", "training")).toBe("choose");
    expect(pageAfterModeChange("choose", "app", "training")).toBeNull();
    expect(pageAfterModeChange("skiDays", "ski", "training")).toBe("choose");
    expect(pageAfterModeChange("trainingWorkouts", "training", "ski")).toBe("choose");
  });

  it("puts «Food» after «Workouts» only while «Nutrition» is on (part D)", () => {
    expect(trainingPagesOf(true)).toEqual([
      "feed",
      "choose",
      "trainingWorkouts",
      "trainingFood",
      "profile",
    ]);
    expect(trainingPagesOf(false)).not.toContain("trainingFood");
    expect(TRAINING_PAGES).toEqual(trainingPagesOf(NUTRITION_ON));
  });

  it("sends the pages the app has no more to «Draw» when it goes off", () => {
    expect(pageAfterModeChange("trainingFood", "training", "app")).toBe("choose");
    expect(pageAfterModeChange("trainingWorkouts", "training", "app")).toBe("choose");
    expect(pageAfterModeChange("skiResorts", "ski", "app")).toBe("choose");
    expect(pageAfterModeChange("feed", "training", "app")).toBeNull();
    expect(pageAfterModeChange("profile", "training", "app")).toBeNull();
    expect(pageAfterModeChange("choose", "training", "app")).toBeNull();
  });

  it("does nothing while the mode stays", () => {
    expect(pageAfterModeChange("trainingWorkouts", "training", "training")).toBeNull();
    expect(pageAfterModeChange("feed", "app", "app")).toBeNull();
  });

  it("builds the bar from the mode's pages and the app's Feed and Profile", () => {
    const app = ["Feed", "Draw", "Messages", "Explore", "Profile"];
    const own = {
      ski: { choose: "Today ski", skiDays: "Days", skiResorts: "Resorts" },
      training: {
        choose: "Today gym",
        trainingWorkouts: "Workouts",
        trainingFood: "Food",
      },
    };
    expect(shellPagesOf("gym", app, own)).toEqual([
      "Feed",
      "Today gym",
      "Workouts",
      "Food",
      "Profile",
    ]);
    expect(shellPagesOf("ski", app, own)).toEqual([
      "Feed",
      "Today ski",
      "Days",
      "Resorts",
      "Profile",
    ]);
    expect(shellPagesOf("run", app, own)).toBe(app);
  });
});

test("the pages of each mode's bar, whatever the sport", () => {
  expect(pagesOfMode("training")).toBe(TRAINING_PAGES);
  expect(pagesOfMode("ski")).toBe(SKI_PAGES);
  expect(pagesOfMode("app")).toBe(APP_PAGES);
});

test("with «Nutrition» on, the bar of «Gym» has «Food» drawn by the mode", () => {
  jest.isolateModules(() => {
    jest.doMock("../nutrition/nutritionOn", () => ({ NUTRITION_ON: true }));
    const mode = jest.requireActual<typeof import("./trainingMode")>("./trainingMode");
    const app = ["Feed", "Draw", "Messages", "Explore", "Profile"];
    expect(mode.barPagesOf("gym")).toContain("trainingFood");
    expect(
      mode.shellPagesOf("gym", app, {
        ski: { choose: "Today ski", skiDays: "Days", skiResorts: "Resorts" },
        training: {
          choose: "Today gym",
          trainingWorkouts: "Workouts",
          trainingFood: "Food",
        },
      }),
    ).toEqual(["Feed", "Today gym", "Workouts", "Food", "Profile"]);
  });
});

describe("the «Outings» mode (TASK-526 part A)", () => {
  const app = ["Feed", "Draw", "Messages", "Explore", "Profile"];
  const own = {
    ski: { choose: "Today ski", skiDays: "Days", skiResorts: "Resorts" },
    training: { choose: "Today gym", trainingWorkouts: "Workouts" },
    outings: { choose: "Today out", outings: "Outings" },
  };

  it("is on since the server gives the outings: the three sports enter it", () => {
    for (const sport of ["xc_ski", "skimo", "alpinism"] as const) {
      expect(isOutingsMode(sport)).toBe(true);
      expect(modeOf(sport)).toBe("outings");
      expect(barPagesOf(sport)).toBe(OUTINGS_PAGES);
    }
  });

  it("off, the three sports stay in the app", () => {
    for (const sport of ["xc_ski", "skimo", "alpinism"] as const) {
      expect(isOutingsMode(sport, false)).toBe(false);
      expect(modeOf(sport, false)).toBe("app");
      expect(shellPagesOf(sport, app, own, false)).toBe(app);
    }
  });

  it("on, takes cross-country skiing, ski touring and mountaineering only", () => {
    expect(modeOf("xc_ski", true)).toBe("outings");
    expect(modeOf("skimo", true)).toBe("outings");
    expect(modeOf("alpinism", true)).toBe("outings");
    expect(modeOf("stretch", true, true, true, true, false)).toBe("app");
    // Paragliding has its own mode (TASK-526 part C3); off, it stays in the app.
    expect(modeOf("paragliding", true, true, false)).toBe("app");
    expect(modeOf("ski", true)).toBe("ski");
    expect(modeOf("gym", true)).toBe("training");
  });

  it("keeps Explore: Feed, Today, Outings, Explore, Profile", () => {
    expect(OUTINGS_PAGES).toEqual(["feed", "choose", "outings", "explore", "profile"]);
    expect(pagesOfMode("outings")).toBe(OUTINGS_PAGES);
    expect(OUTINGS_PAGES).not.toContain("messages");
  });

  it("builds its bar from its two pages and the app's Feed, Explore and Profile", () => {
    expect(shellPagesOf("skimo", app, own, true)).toEqual([
      "Feed",
      "Today out",
      "Outings",
      "Explore",
      "Profile",
    ]);
    // Without its pages given, the app's bar as always.
    const { outings: _, ...withoutOutings } = own;
    expect(shellPagesOf("skimo", app, withoutOutings, true)).toBe(app);
  });

  it("opens «Today» coming on, sends «Outings» to «Draw» going off", () => {
    expect(pageAfterModeChange("explore", "app", "outings")).toBe("choose");
    expect(pageAfterModeChange("outings", "outings", "app")).toBe("choose");
    expect(pageAfterModeChange("explore", "outings", "app")).toBeNull();
    expect(pageAfterModeChange("outings", "outings", "training")).toBe("choose");
  });
});

describe("the four on the water (TASK-533 part C)", () => {
  const app = ["Feed", "Draw", "Messages", "Explore", "Profile"];
  const own = {
    ski: { choose: "Today ski", skiDays: "Days", skiResorts: "Resorts" },
    training: { choose: "Today gym", trainingWorkouts: "Workouts" },
    outings: { choose: "Today out", outings: "Outings" },
  };
  const WATER = ["sail", "windsurf", "kitesurf", "surf"] as const;

  it("are in the «Outings» mode, with a mode of their own for the app", () => {
    for (const sport of WATER) {
      expect(isOutingsMode(sport)).toBe(true);
      expect(modeOf(sport)).toBe("water");
      expect(barPagesOf(sport)).toBe(WATER_PAGES);
    }
    expect(modeOf("paddle")).toBe("app");
    expect(modeOf("swim")).toBe("app");
  });

  it("off with the «Outings» mode, they stay in the app", () => {
    for (const sport of WATER) {
      expect(modeOf(sport, false)).toBe("app");
      expect(shellPagesOf(sport, app, own, false)).toBe(app);
    }
  });

  it("have Feed, Today, Explore, Profile until «Spots» (the user, 2026-12-04)", () => {
    expect(WATER_PAGES).toEqual(["feed", "choose", "explore", "profile"]);
    expect(pagesOfMode("water")).toBe(WATER_PAGES);
    // «Today» is the «Outings» mode's; no «Outings» page.
    expect(shellPagesOf("windsurf", app, own, true)).toEqual([
      "Feed",
      "Today out",
      "Explore",
      "Profile",
    ]);
    const { outings: _, ...withoutOutings } = own;
    expect(shellPagesOf("windsurf", app, withoutOutings, true)).toBe(app);
  });

  it("open «Today» from mountaineering's «Outings», a page their bar has not", () => {
    expect(pageAfterModeChange("outings", "outings", "water")).toBe("choose");
    expect(pageAfterModeChange("explore", "water", "outings")).toBe("choose");
    expect(pageAfterModeChange("explore", "water", "app")).toBeNull();
    expect(pageAfterModeChange("choose", "app", "water")).toBeNull();
  });
});

describe("«Spots» on the water (TASK-533 part E)", () => {
  const app = ["Feed", "Draw", "Messages", "Explore", "Profile"];
  const own = {
    ski: { choose: "Today ski", skiDays: "Days", skiResorts: "Resorts" },
    training: { choose: "Today gym", trainingWorkouts: "Workouts" },
    outings: { choose: "Today out", outings: "Outings", waterSpots: "Spots" },
  };

  it("is the third tab with SPOTS_ON, none without", () => {
    expect(waterPagesOf(true)).toEqual([
      "feed",
      "choose",
      "waterSpots",
      "explore",
      "profile",
    ]);
    expect(waterPagesOf(false)).toEqual(["feed", "choose", "explore", "profile"]);
    // Off until part E3: the page App.tsx gives is not in the bar.
    expect(WATER_PAGES).toEqual(waterPagesOf(false));
    expect(shellPagesOf("kitesurf", app, own, true)).toEqual([
      "Feed",
      "Today out",
      "Explore",
      "Profile",
    ]);
  });

  it("switched on, the bar shows the page App.tsx gives", () => {
    jest.isolateModules(() => {
      jest.doMock("../spots/spotsOn", () => ({ SPOTS_ON: true }));
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const on = require("./trainingMode") as typeof import("./trainingMode");
      expect(on.barPagesOf("sail")).toEqual(waterPagesOf(true));
      expect(on.shellPagesOf("sail", app, own, true)).toEqual([
        "Feed",
        "Today out",
        "Spots",
        "Explore",
        "Profile",
      ]);
    });
  });

  it("leaving the water, «Spots» goes to «Draw» as «Takeoffs» does", () => {
    expect(pageAfterModeChange("waterSpots", "water", "app")).toBe("choose");
    expect(pageAfterModeChange("waterSpots", "water", "outings")).toBe("choose");
    expect(pageAfterModeChange("explore", "water", "app")).toBeNull();
  });
});

describe("the Yoga mode (TASK-531 part B3)", () => {
  const app = ["Feed", "Draw", "Messages", "Explore", "Profile"];
  const own = {
    ski: { choose: "Today ski", skiDays: "Days", skiResorts: "Resorts" },
    training: { choose: "Today gym", trainingWorkouts: "Workouts" },
    outings: { choose: "Today out", outings: "Outings" },
    yoga: { choose: "Today yoga", yogaPractice: "Practice" },
  };

  it("off, yoga stays in the app as always", () => {
    expect(isYogaMode("yoga", false)).toBe(false);
    expect(modeOf("yoga", false, false)).toBe("app");
    expect(shellPagesOf("yoga", app, own, false, false)).toBe(app);
  });

  it("is on since part B4", () => {
    expect(isYogaMode("yoga")).toBe(true);
    expect(modeOf("yoga")).toBe("yoga");
    expect(barPagesOf("yoga")).toBe(YOGA_PAGES);
  });

  it("on, takes yoga only", () => {
    expect(isYogaMode("yoga", true)).toBe(true);
    expect(modeOf("yoga", true, true)).toBe("yoga");
    expect(modeOf("yoga", false, true)).toBe("yoga");
    expect(modeOf("stretch", true, true, true, true, false)).toBe("app");
    expect(modeOf("gym", true, true)).toBe("training");
    expect(modeOf("ski", true, true)).toBe("ski");
    expect(modeOf("skimo", true, true)).toBe("outings");
  });

  it("keeps Explore: Feed, Today, Practice, Explore, Profile", () => {
    expect(YOGA_PAGES).toEqual([
      "feed",
      "choose",
      "yogaPractice",
      "explore",
      "profile",
    ]);
    expect(pagesOfMode("yoga")).toBe(YOGA_PAGES);
    expect(YOGA_PAGES).not.toContain("messages");
  });

  it("builds its bar from its two pages and the app's Feed, Explore and Profile", () => {
    expect(shellPagesOf("yoga", app, own, true, true)).toEqual([
      "Feed",
      "Today yoga",
      "Practice",
      "Explore",
      "Profile",
    ]);
    // Without its pages given, the app's bar as always.
    const { yoga: _, ...withoutYoga } = own;
    expect(shellPagesOf("yoga", app, withoutYoga, true, true)).toBe(app);
  });

  it("opens «Today» coming on, sends «Practice» to «Draw» going off", () => {
    expect(pageAfterModeChange("explore", "app", "yoga")).toBe("choose");
    expect(pageAfterModeChange("yogaPractice", "yoga", "app")).toBe("choose");
    expect(pageAfterModeChange("explore", "yoga", "app")).toBeNull();
    expect(pageAfterModeChange("yogaPractice", "yoga", "training")).toBe("choose");
  });
});

describe("the paragliding mode (TASK-526 part C)", () => {
  const app = ["Feed", "Draw", "Messages", "Explore", "Profile"];
  const own = {
    ski: { choose: "Today ski", skiDays: "Days", skiResorts: "Resorts" },
    training: { choose: "Today gym", trainingWorkouts: "Workouts" },
    outings: { choose: "Today out", outings: "Outings" },
    flight: { choose: "Today flight", takeoffs: "Takeoffs" },
  };

  it("on since part C3: paragliding has its own bar", () => {
    expect(isFlightMode("paragliding")).toBe(true);
    expect(modeOf("paragliding")).toBe("flight");
    expect(barPagesOf("paragliding")).toBe(FLIGHT_PAGES);
    expect(shellPagesOf("paragliding", app, own)).toEqual([
      "Feed",
      "Today flight",
      "Takeoffs",
      "Explore",
      "Profile",
    ]);
  });

  it("off: paragliding stays in the app as always", () => {
    expect(isFlightMode("paragliding", false)).toBe(false);
    expect(modeOf("paragliding", true, true, false)).toBe("app");
    expect(shellPagesOf("paragliding", app, own, true, true, false)).toBe(app);
  });

  it("on, takes paragliding only", () => {
    expect(isFlightMode("paragliding", true)).toBe(true);
    expect(modeOf("paragliding", true, true, true)).toBe("flight");
    expect(modeOf("skimo", true, true, true)).toBe("outings");
    expect(modeOf("stretch", true, true, true, true, false)).toBe("app");
    expect(modeOf("run", true, true, true)).toBe("app");
    expect(modeOf("yoga", true, true, true)).toBe("yoga");
  });

  it("keeps Explore: Feed, Today, Takeoffs, Explore, Profile", () => {
    expect(FLIGHT_PAGES).toEqual(["feed", "choose", "takeoffs", "explore", "profile"]);
    expect(pagesOfMode("flight")).toBe(FLIGHT_PAGES);
    expect(FLIGHT_PAGES).not.toContain("messages");
  });

  it("builds its bar from its two pages and the app's Feed, Explore and Profile", () => {
    expect(shellPagesOf("paragliding", app, own, true, true, true)).toEqual([
      "Feed",
      "Today flight",
      "Takeoffs",
      "Explore",
      "Profile",
    ]);
    // Without its pages given, the app's bar as always.
    const { flight: _, ...withoutFlight } = own;
    expect(shellPagesOf("paragliding", app, withoutFlight, true, true, true)).toBe(app);
  });

  it("opens «Today» coming on, sends «Takeoffs» to «Draw» going off", () => {
    expect(pageAfterModeChange("explore", "app", "flight")).toBe("choose");
    expect(pageAfterModeChange("takeoffs", "flight", "app")).toBe("choose");
    expect(pageAfterModeChange("explore", "flight", "app")).toBeNull();
    expect(pageAfterModeChange("takeoffs", "flight", "outings")).toBe("choose");
  });
});

describe("the football and five-a-side mode (TASK-552 part B4b)", () => {
  const app = ["Feed", "Draw", "Messages", "Explore", "Profile"];
  const own = {
    ski: { choose: "Today ski", skiDays: "Days", skiResorts: "Resorts" },
    training: { choose: "Today gym", trainingWorkouts: "Workouts" },
    matches: { choose: "Today match", matches: "Matches" },
  };

  it("off until parts B, C, D and H together: the two sports as always", () => {
    expect(isMatchesMode("football")).toBe(false);
    expect(modeOf("football")).toBe("app");
    expect(modeOf("futsal")).toBe("app");
    expect(barPagesOf("futsal")).toBe(APP_PAGES);
    expect(shellPagesOf("football", app, own)).toBe(app);
  });

  it("on, takes football and five-a-side only", () => {
    expect(isMatchesMode("football", true)).toBe(true);
    expect(modeOf("football", true, true, true, true)).toBe("matches");
    expect(modeOf("futsal", true, true, true, true)).toBe("matches");
    expect(modeOf("basketball", true, true, true, true)).toBe("app");
    expect(modeOf("tennis", true, true, true, true)).toBe("app");
    expect(modeOf("paragliding", true, true, true, true)).toBe("flight");
    expect(modeOf("run", true, true, true, true)).toBe("app");
  });

  it("keeps Explore: Feed, Today, Matches, Explore, Profile", () => {
    expect(MATCHES_PAGES).toEqual(["feed", "choose", "matches", "explore", "profile"]);
    expect(pagesOfMode("matches")).toBe(MATCHES_PAGES);
  });

  it("builds its bar from its two pages and the app's Feed, Explore and Profile", () => {
    expect(shellPagesOf("futsal", app, own, true, true, true, true)).toEqual([
      "Feed",
      "Today match",
      "Matches",
      "Explore",
      "Profile",
    ]);
    const { matches: _, ...withoutMatches } = own;
    expect(shellPagesOf("futsal", app, withoutMatches, true, true, true, true)).toBe(
      app,
    );
  });

  it("opens «Today» coming on, sends «Matches» to «Draw» going off", () => {
    expect(pageAfterModeChange("explore", "app", "matches")).toBe("choose");
    expect(pageAfterModeChange("matches", "matches", "app")).toBe("choose");
    expect(pageAfterModeChange("explore", "matches", "app")).toBeNull();
    expect(pageAfterModeChange("matches", "matches", "yoga")).toBe("choose");
  });
});

describe("the Stretching mode (TASK-526 part B)", () => {
  const app = ["Feed", "Draw", "Messages", "Explore", "Profile"];
  const own = {
    ski: { choose: "Today ski", skiDays: "Days", skiResorts: "Resorts" },
    training: { choose: "Today gym", trainingWorkouts: "Workouts" },
    yoga: { choose: "Today yoga", yogaPractice: "Practice" },
    stretch: { choose: "Today stretch", stretchRoutines: "Routines" },
  };

  it("on since part B3: stretching has its own bar", () => {
    expect(isStretchMode("stretch")).toBe(true);
    expect(modeOf("stretch")).toBe("stretch");
    expect(barPagesOf("stretch")).toBe(STRETCH_PAGES);
    expect(shellPagesOf("stretch", app, own)).toEqual([
      "Feed",
      "Today stretch",
      "Routines",
      "Explore",
      "Profile",
    ]);
  });

  it("off: stretching stays in the app as always", () => {
    expect(isStretchMode("stretch", false)).toBe(false);
    expect(modeOf("stretch", true, true, true, true, false)).toBe("app");
    expect(shellPagesOf("stretch", app, own, true, true, true, true, false)).toBe(app);
  });

  it("on, takes stretching only", () => {
    expect(isStretchMode("stretch", true)).toBe(true);
    expect(modeOf("stretch", true, true, true, true, true)).toBe("stretch");
    expect(modeOf("yoga", true, true, true, true, true)).toBe("yoga");
    expect(modeOf("gym", true, true, true, true, true)).toBe("training");
    expect(modeOf("paragliding", true, true, true, true, true)).toBe("flight");
    expect(modeOf("run", true, true, true, true, true)).toBe("app");
  });

  it("keeps Explore: Feed, Today, Routines, Explore, Profile", () => {
    expect(STRETCH_PAGES).toEqual([
      "feed",
      "choose",
      "stretchRoutines",
      "explore",
      "profile",
    ]);
    expect(pagesOfMode("stretch")).toBe(STRETCH_PAGES);
    expect(STRETCH_PAGES).not.toContain("messages");
  });

  it("builds its bar from its two pages and the app's Feed, Explore and Profile", () => {
    expect(shellPagesOf("stretch", app, own, true, true, true, true, true)).toEqual([
      "Feed",
      "Today stretch",
      "Routines",
      "Explore",
      "Profile",
    ]);
    // Without its pages given, the app's bar as always.
    const { stretch: _, ...withoutStretch } = own;
    expect(
      shellPagesOf("stretch", app, withoutStretch, true, true, true, true, true),
    ).toBe(app);
  });

  it("opens «Today» coming on, sends «Routines» to «Draw» going off", () => {
    expect(pageAfterModeChange("explore", "app", "stretch")).toBe("choose");
    expect(pageAfterModeChange("stretchRoutines", "stretch", "app")).toBe("choose");
    expect(pageAfterModeChange("explore", "stretch", "app")).toBeNull();
    expect(pageAfterModeChange("stretchRoutines", "stretch", "yoga")).toBe("choose");
  });
});
