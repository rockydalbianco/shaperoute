import { render, screen } from "@testing-library/react-native";

import { SPORT_ICONS } from "../sportSigns/sportIcons";
import { color } from "../theme/tokens";
import { YOGA_TAB_ICONS, YogaTabIcon, yogaTabIconOf } from "./YogaTabIcon";

// The tabs of the Yoga mode (TASK-531 part B3): «Today» the sport's own
// sign, «Practice» the lotus of the approved sketch.

test("«Today» is the sign of yoga, the same on and off", () => {
  expect(yogaTabIconOf("today", true)).toBe(SPORT_ICONS.yoga);
  expect(yogaTabIconOf("today", false)).toBe(SPORT_ICONS.yoga);
});

test("«Practice» is the lotus, bolder on the tab on screen", () => {
  expect(yogaTabIconOf("practice", true)).toBe(YOGA_TAB_ICONS.practice.on);
  expect(yogaTabIconOf("practice", false)).toBe(YOGA_TAB_ICONS.practice.off);
  expect(YOGA_TAB_ICONS.practice.on).not.toBe(YOGA_TAB_ICONS.practice.off);
});

test("the tab on screen in full, the others faint", async () => {
  await render(
    <>
      <YogaTabIcon name="today" selected />
      <YogaTabIcon name="practice" selected={false} />
    </>,
  );
  expect(screen.getByTestId("yoga-tab-today-on")).toHaveStyle({
    tintColor: color.text,
  });
  expect(screen.getByTestId("yoga-tab-practice-off")).toHaveStyle({
    tintColor: color.textFaint,
  });
});
