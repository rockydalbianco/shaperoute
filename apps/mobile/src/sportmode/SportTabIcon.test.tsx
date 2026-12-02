import { render, screen } from "@testing-library/react-native";

import { SKI_TAB_ICONS } from "../skimode/SkiTabIcon";
import { SPORT_ICONS } from "../sportSigns/sportIcons";
import { color } from "../theme/tokens";
import { SportTabIcon, sportTabIconOf } from "./SportTabIcon";

// The tabs of the «Outings» mode (TASK-526 part A): «Today» the sport's own
// sign of TASK-510, «Outings» the calendar of the ski mode's «Days».

test("«Today» is the sign of the sport, the same on and off", () => {
  expect(sportTabIconOf("xc_skiing", "today", true)).toBe(SPORT_ICONS.xc_skiing);
  expect(sportTabIconOf("ski_touring", "today", false)).toBe(SPORT_ICONS.ski_touring);
  expect(sportTabIconOf("alpinism", "today", true)).toBe(SPORT_ICONS.alpinism);
});

test("«Outings» is the calendar, bolder on the tab on screen", () => {
  expect(sportTabIconOf("alpinism", "outings", true)).toBe(SKI_TAB_ICONS.days.on);
  expect(sportTabIconOf("alpinism", "outings", false)).toBe(SKI_TAB_ICONS.days.off);
});

test("the tab on screen in full, the others faint", async () => {
  await render(
    <>
      <SportTabIcon activity="ski_touring" name="today" selected />
      <SportTabIcon activity="ski_touring" name="outings" selected={false} />
    </>,
  );
  expect(screen.getByTestId("sport-tab-today-on")).toHaveStyle({
    tintColor: color.text,
  });
  expect(screen.getByTestId("sport-tab-outings-off")).toHaveStyle({
    tintColor: color.textFaint,
  });
});
