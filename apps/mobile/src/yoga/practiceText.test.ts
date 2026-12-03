import { composePractice, practiceByKey, PRACTICES } from "./practices";
import {
  BACK_PRACTICES,
  groupTitle,
  lengthsLine,
  levelHint,
  levelName,
  practiceName,
  sessionLine,
} from "./practiceText";

// The words of the yoga practices (TASK-531 part B3): the names approved on
// 2026-12-02, «{count} poses» and the levels' lines approved on 2026-12-03.

describe("the words of the yoga practices", () => {
  it("name every practice, and nothing else", () => {
    expect(PRACTICES.map((practice) => practiceName(practice.key))).toEqual([
      "Flexibility",
      "Strength",
      "Balancing",
      "Relax",
      "Energy",
      "Back care",
      "Morning",
      "Midday",
      "Evening",
      "Gentle",
      "Moderate",
      "Intense",
    ]);
    expect(practiceName("morning")).toBeNull();
    expect(practiceName("yoga_nothing")).toBeNull();
  });

  it("name the groups and the levels", () => {
    expect(groupTitle("goals")).toBe("Goals");
    expect(groupTitle("timeOfDay")).toBe("Time of day");
    expect(groupTitle("level")).toBe("Level");
    expect(levelName("moderate")).toBe("Moderate");
    expect(levelHint("gentle")).toBe("No intense poses");
    expect(levelHint("moderate")).toBe("Standing and balance");
    expect(levelHint("intense")).toBe("Planks, Crow, Camel");
  });

  it("say a practice's lengths and a session in a line", () => {
    expect(lengthsLine(practiceByKey("yoga_intense")!)).toBe("5 · 10 · 20 min");
    expect(lengthsLine(practiceByKey("yoga_evening")!)).toBe("8 min");
    const evening = practiceByKey("yoga_evening")!;
    expect(sessionLine(evening, composePractice(evening))).toBe(
      "8 min · Gentle · 11 poses",
    );
    // A pose done twice in a long session is one pose.
    const back = practiceByKey("yoga_backCare")!;
    const long = composePractice(back, 15);
    const poses = new Set(long.exercises.map((exercise) => exercise.key)).size;
    expect(sessionLine(back, long)).toBe(`15 min · Gentle · ${poses} poses`);
  });

  it("say the back's practice is not medical advice", () => {
    expect(BACK_PRACTICES).toEqual(["yoga_backCare"]);
  });
});
