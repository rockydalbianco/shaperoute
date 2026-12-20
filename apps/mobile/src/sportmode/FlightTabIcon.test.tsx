import { render, screen } from "@testing-library/react-native";

import { FLIGHT_ICONS } from "../air/flightIcons";
import { SPORT_ICONS } from "../sportSigns/sportIcons";
import { color } from "../theme/tokens";
import { FlightTabIcon, flightTabIconOf } from "./FlightTabIcon";

// The tabs of the paragliding mode (TASK-526 part C): «Today» the
// paraglider's sign of TASK-510, «Takeoffs» the pin of the «Takeoffs» row.

test("«Today» is the paraglider, «Takeoffs» the pin of its row", () => {
  expect(flightTabIconOf("today")).toBe(SPORT_ICONS.paragliding);
  expect(flightTabIconOf("takeoffs")).toBe(FLIGHT_ICONS.takeoffs);
});

test("the tab on screen in full, the others faint", async () => {
  await render(
    <>
      <FlightTabIcon name="today" selected />
      <FlightTabIcon name="takeoffs" selected={false} />
    </>,
  );
  expect(screen.getByTestId("flight-tab-today-on")).toHaveStyle({
    tintColor: color.text,
  });
  expect(screen.getByTestId("flight-tab-takeoffs-off")).toHaveStyle({
    tintColor: color.textFaint,
  });
});
