import { render, screen } from "@testing-library/react-native";

import { SPORT_ICONS } from "../sportSigns/sportIcons";
import { color } from "../theme/tokens";
import { STRETCH_TAB_ICONS, StretchTabIcon, stretchTabIconOf } from "./StretchTabIcon";

// The tabs of the Stretching mode (TASK-526 part B): «Today» the sport's
// own sign, «Routines» the list the app already has.

test("«Today» is the sign of stretching, the same on and off", () => {
  expect(stretchTabIconOf("today", true)).toBe(SPORT_ICONS.stretching);
  expect(stretchTabIconOf("today", false)).toBe(SPORT_ICONS.stretching);
});

test("«Routines» is the list, bolder on the tab on screen", () => {
  expect(stretchTabIconOf("routines", true)).toBe(STRETCH_TAB_ICONS.routines.on);
  expect(stretchTabIconOf("routines", false)).toBe(STRETCH_TAB_ICONS.routines.off);
  expect(STRETCH_TAB_ICONS.routines.on).not.toBe(STRETCH_TAB_ICONS.routines.off);
});

test("the tab on screen in full, the others faint", async () => {
  await render(
    <>
      <StretchTabIcon name="today" selected />
      <StretchTabIcon name="routines" selected={false} />
    </>,
  );
  expect(screen.getByTestId("stretch-tab-today-on")).toHaveStyle({
    tintColor: color.text,
  });
  expect(screen.getByTestId("stretch-tab-routines-off")).toHaveStyle({
    tintColor: color.textFaint,
  });
});
