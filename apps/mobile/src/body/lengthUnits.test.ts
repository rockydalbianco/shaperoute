import * as language from "../i18n/language";
import {
  lengthCmOf,
  lengthIn,
  lengthLabel,
  lengthUnit,
  signedLength,
} from "./lengthUnits";

// Body measurements in the app's units (TASK-624).

test("a measurement typed in inches shows the same inches after centimetres", () => {
  const cm = lengthCmOf(32.5, "mi");
  expect(cm).toBeCloseTo(82.55, 6);
  expect(lengthIn(cm, "mi")).toBe(32.5);
  expect(lengthIn(cm, "km")).toBe(82.6);
  expect(lengthCmOf(82.5, "km")).toBe(82.5);
});

test("cm with kilometres, in with miles", () => {
  expect(lengthUnit("km")).toBe("cm");
  expect(lengthUnit("mi")).toBe("in");
  expect(lengthLabel(82.5, "km")).toBe("82.5 cm");
  expect(lengthLabel(80, "km")).toBe("80 cm");
  expect(lengthLabel(lengthCmOf(32, "mi"), "mi")).toBe("32 in");
});

test("a change has a true minus, a plus, or no sign at zero", () => {
  expect(signedLength(-3, "km")).toBe("−3 cm");
  expect(signedLength(1.5, "km")).toBe("+1.5 cm");
  expect(signedLength(0.01, "km")).toBe("0 cm");
  expect(signedLength(-2.54, "mi")).toBe("−1 in");
});

test("a measurement is written with the comma where the app's language has one", () => {
  const app = jest.spyOn(language, "appLanguage").mockReturnValue("it");
  expect(lengthLabel(82.5, "km")).toBe("82,5 cm");
  expect(signedLength(-1.5, "km")).toBe("−1,5 cm");
  app.mockRestore();
});
