import skiSeasonDays from "@shaperoute/shared-types/fixtures/ski-season-days.json";
import type { SkiSeasonDay } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { color } from "../theme/tokens";
import { SkiDaysMonth, startMonth } from "./SkiDaysMonth";

// «Month» in «Days» (TASK-549 part D, ADR-0433): the season's months, the
// days on the snow filled with its colour, a touch that opens one.

const DAYS = skiSeasonDays.days as SkiSeasonDay[];
const TODAY = new Date(2026, 11, 14);
const FROM = "2026-07-01";
const TO = "2027-06-30";

test("the month to start from: the latest day's, or today's", () => {
  expect(startMonth(DAYS, TODAY)).toBe("2026-11");
  expect(startMonth([], TODAY)).toBe("2026-12");
});

test("the days of the month filled; a touch opens the day", async () => {
  const onOpen = jest.fn();
  await render(
    <SkiDaysMonth days={DAYS} from={FROM} to={TO} today={TODAY} onOpen={onOpen} />,
  );
  expect(screen.getByTestId("ski-month-name")).toHaveTextContent("Nov 2026");
  for (const date of [28, 22, 15]) {
    expect(
      StyleSheet.flatten(screen.getByTestId(`ski-month-day-${date}`).props.style),
    ).toMatchObject({ backgroundColor: color.sport.snow });
  }
  expect(screen.queryByTestId("ski-month-day-27")).toBeNull();
  await fireEvent.press(screen.getByTestId("ski-month-day-22"));
  expect(onOpen).toHaveBeenCalledWith(DAYS[1]);
});

test("a month without days says so; «›» and «‹» stop at the season", async () => {
  await render(
    <SkiDaysMonth days={DAYS} from={FROM} to={TO} today={TODAY} onOpen={jest.fn()} />,
  );
  await fireEvent.press(screen.getByTestId("ski-month-after"));
  expect(screen.getByTestId("ski-month-name")).toHaveTextContent("Dec 2026");
  expect(screen.getByTestId("ski-month-none")).toHaveTextContent(
    "No days on the snow this month.",
  );
  for (let at = 0; at < 4; at += 1) {
    await fireEvent.press(screen.getByTestId("ski-month-before"));
  }
  expect(screen.getByTestId("ski-month-name")).toHaveTextContent("Aug 2026");
  await fireEvent.press(screen.getByTestId("ski-month-before"));
  expect(screen.getByTestId("ski-month-name")).toHaveTextContent("Jul 2026");
  // Hidden from the screen reader as well, where there is no month to go to.
  expect(
    screen.getByTestId("ski-month-before", { includeHiddenElements: true }).props
      .accessibilityState,
  ).toMatchObject({ disabled: true });
});

test("a latest day outside the season: its last month", async () => {
  await render(
    <SkiDaysMonth
      days={DAYS}
      from="2027-07-01"
      to="2028-06-30"
      today={TODAY}
      onOpen={jest.fn()}
    />,
  );
  expect(screen.getByTestId("ski-month-name")).toHaveTextContent("Jun 2028");
  expect(
    screen.getByTestId("ski-month-after", { includeHiddenElements: true }).props
      .accessibilityState,
  ).toMatchObject({ disabled: true });
});
