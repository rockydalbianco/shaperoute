import { cardName } from "./WaterTodayEditor";

// The names that head the cards of «Today» on the water (TASK-575 D1).

describe("cardName", () => {
  it("names each card", () => {
    expect(cardName("wind", "sailing", 2026)).toBe("Wind");
    expect(cardName("last", "sailing", 2026)).toBe("Last outing");
    expect(cardName("months", "sailing", 2026)).toBe("Hours in the water by month");
    expect(cardName("bests", "sailing", 2026)).toBe("Your best");
  });

  it("puts the year in the season card", () => {
    expect(cardName("season", "kitesurfing", 2025)).toBe("Season 2025");
  });

  it("counts waves for surfing and top speed for the others", () => {
    expect(cardName("perOuting", "surfing", 2026)).toBe("Waves per outing");
    expect(cardName("perOuting", "sailing", 2026)).toBe("Top speed per outing");
  });
});
