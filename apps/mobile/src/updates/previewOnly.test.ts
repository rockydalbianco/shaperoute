// The finished features that wait only for the user to try them on a phone:
// on in the testers' preview, off on the stores' build and where no update
// comes at all. Each switch reads the channel once, as its file loads; so
// each is loaded here anew on every channel. A feature the user said yes to
// is on for everybody: it leaves this list.

/** The switches, each loaded from its own file. */
const SWITCHES: readonly [string, () => boolean][] = [
  [
    "the lineup on the pitch (TASK-579)",
    () =>
      jest.requireActual<typeof import("../match/lineup/lineupOn")>(
        "../match/lineup/lineupOn",
      ).LINEUP_ON,
  ],
  [
    "the Live map (TASK-592)",
    () =>
      jest.requireActual<typeof import("../liveMap/liveMapOn")>("../liveMap/liveMapOn")
        .LIVE_MAP_ON,
  ],
  [
    "the outings that repeat (TASK-610)",
    () =>
      jest.requireActual<typeof import("../groupRuns/groupSeriesOn")>(
        "../groupRuns/groupSeriesOn",
      ).GROUP_SERIES_ON,
  ],
  [
    "the weather of an outing (TASK-616)",
    () =>
      jest.requireActual<typeof import("../groupRuns/weather/outingWeatherOn")>(
        "../groupRuns/weather/outingWeatherOn",
      ).OUTING_WEATHER_ON,
  ],
  [
    "the car rides for an outing (TASK-626)",
    () =>
      jest.requireActual<typeof import("../groupRuns/rides/ridesOn")>(
        "../groupRuns/rides/ridesOn",
      ).GROUP_RIDES_ON,
  ],
  [
    "the water in the diary (TASK-611)",
    () =>
      jest.requireActual<typeof import("../nutrition/waterOn")>("../nutrition/waterOn")
        .WATER_ON,
  ],
  [
    "«Send my landing spot» (TASK-615)",
    () =>
      jest.requireActual<typeof import("../air/landingSpotSwitch")>(
        "../air/landingSpotSwitch",
      ).LANDING_SPOT_ON,
  ],
  [
    "«Save as plan» (TASK-638)",
    () =>
      jest.requireActual<typeof import("../gym/saveAsPlanOn")>("../gym/saveAsPlanOn")
        .SAVE_AS_PLAN_ON,
  ],
  [
    "«My setup» of an exercise (TASK-630)",
    () =>
      jest.requireActual<typeof import("../gym/exerciseSetupOn")>(
        "../gym/exerciseSetupOn",
      ).EXERCISE_SETUP_ON,
  ],
  [
    "«For reps» (TASK-640)",
    () =>
      jest.requireActual<typeof import("../gym/repTableOn")>("../gym/repTableOn")
        .REP_TABLE_ON,
  ],
  [
    "«Recent» in «+ Exercise» (TASK-653)",
    () =>
      jest.requireActual<typeof import("../gym/recentExercisesOn")>(
        "../gym/recentExercisesOn",
      ).RECENT_EXERCISES_ON,
  ],
  [
    "the map under the import form's track (TASK-668)",
    () =>
      jest.requireActual<typeof import("../imports/importFormMapOn")>(
        "../imports/importFormMapOn",
      ).IMPORT_FORM_MAP_ON,
  ],
  [
    "the map under the drawings of «My activities» and of the search (TASK-670)",
    () =>
      jest.requireActual<typeof import("../activities/drawingMapsOn")>(
        "../activities/drawingMapsOn",
      ).DRAWING_MAPS_ON,
  ],
  [
    "the flights before MuW (TASK-645)",
    () =>
      jest.requireActual<typeof import("../air/logbookBeforeSwitch")>(
        "../air/logbookBeforeSwitch",
      ).BEFORE_MUW_ON,
  ],
  [
    "«On training days» (TASK-647)",
    () =>
      jest.requireActual<typeof import("../nutrition/trainingTargetOn")>(
        "../nutrition/trainingTargetOn",
      ).TRAINING_TARGET_ON,
  ],
  [
    "«Send to my dietitian» (TASK-648)",
    () =>
      jest.requireActual<typeof import("../nutrition/diaryCsvOn")>(
        "../nutrition/diaryCsvOn",
      ).DIARY_CSV_ON,
  ],
  [
    "the weight «Trend» (TASK-652)",
    () =>
      jest.requireActual<typeof import("../body/weightTrendOn")>(
        "../body/weightTrendOn",
      ).WEIGHT_TREND_ON,
  ],
  [
    "the goal of the logbook (TASK-655)",
    () =>
      jest.requireActual<typeof import("../air/logbookGoalSwitch")>(
        "../air/logbookGoalSwitch",
      ).LOGBOOK_GOAL_ON,
  ],
  [
    "the records of a flight (TASK-665)",
    () =>
      jest.requireActual<typeof import("../air/flightRecordsOn")>(
        "../air/flightRecordsOn",
      ).FLIGHT_RECORDS_ON,
  ],
  [
    "the flight note (TASK-659)",
    () =>
      jest.requireActual<typeof import("../air/flightNotesSwitch")>(
        "../air/flightNotesSwitch",
      ).FLIGHT_NOTE_ON,
  ],
  [
    "the card shared of a gym workout (TASK-669)",
    () =>
      jest.requireActual<typeof import("../gym/gymShareOn")>("../gym/gymShareOn")
        .GYM_SHARE_CARD_ON,
  ],
  [
    "the ready looks of «Share» (TASK-699)",
    () =>
      jest.requireActual<typeof import("../share/looks/shareLooksOn")>(
        "../share/looks/shareLooksOn",
      ).SHARE_LOOKS_ON,
  ],
  [
    "the video of a gym workout (TASK-669)",
    () =>
      jest.requireActual<typeof import("../gym/gymShareOn")>("../gym/gymShareOn")
        .GYM_SHARE_VIDEO_ON,
  ],
  [
    "«New best» at the end of a workout (TASK-664)",
    () =>
      jest.requireActual<typeof import("../gym/newBestOn")>("../gym/newBestOn")
        .NEW_BEST_ON,
  ],
  [
    "the page of «My cycle», without the fertile days (TASK-673)",
    () =>
      jest.requireActual<typeof import("../cycle/cycleOn")>("../cycle/cycleOn")
        .CYCLE_ON,
  ],
  [
    "the measurements once a month (TASK-674)",
    () =>
      jest.requireActual<typeof import("../body/measureMonthOn")>(
        "../body/measureMonthOn",
      ).MEASURE_MONTH_ON,
  ],
  [
    "the black-and-yellow look (TASK-666)",
    () =>
      jest.requireActual<typeof import("../theme/blackYellow")>("../theme/blackYellow")
        .BLACK_YELLOW_ON,
  ],
  [
    "«Prevention» (TASK-634)",
    () =>
      jest.requireActual<typeof import("../prevention/preventionOn")>(
        "../prevention/preventionOn",
      ).PREVENTION_ON,
  ],
];

describe.each<[string | null, boolean]>([
  ["preview", true],
  ["production", false],
  [null, false],
])("on the channel %s", (channel, on) => {
  afterEach(() => {
    jest.dontMock("expo-updates");
  });

  test.each(SWITCHES)(`%s: ${on ? "on" : "off"}`, (_feature, load) => {
    let loaded: boolean | null = null;
    jest.isolateModules(() => {
      jest.doMock("expo-updates", () => ({ channel }));
      loaded = load();
    });
    expect(loaded).toBe(on);
  });
});
