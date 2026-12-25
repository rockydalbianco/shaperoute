import { color, glass, radius } from "../theme/tokens";
import { litGlass } from "./litGlass";

// The glass of the buttons while an activity is recorded (TASK-690).

const LIGHT = expect.objectContaining({ inset: true, color: glass.rimTop });

test("without the glass nothing is added: the button keeps its flat ground", () => {
  for (const mode of ["solid", "contrast"] as const) {
    for (const kind of ["primary", "plain", "round"] as const) {
      expect(litGlass(mode, kind)).toEqual({});
    }
  }
});

test("every kind takes the light from above and keeps its shadow under it", () => {
  for (const kind of ["primary", "plain", "round"] as const) {
    const { boxShadow } = litGlass("glass", kind);
    expect(boxShadow).toContainEqual(LIGHT);
    expect((boxShadow as unknown[]).length).toBeGreaterThan(1);
  }
});

test("the ground is a control's own, and the yellow is left alone", () => {
  expect(litGlass("glass", "primary").backgroundColor).toBeUndefined();
  expect(litGlass("glass", "plain")).toMatchObject({
    backgroundColor: color.surfaceRaised,
    borderColor: color.borderStrong,
  });
  expect(litGlass("glass", "plain").borderRadius).toBeUndefined();
  expect(litGlass("glass", "round").borderRadius).toBe(radius.pill);
});
