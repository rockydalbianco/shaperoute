import { fireEvent, render, screen } from "@testing-library/react-native";

import { DayCalendar } from "./DayCalendar";

// Saturday 21 November 2026, 18:07 on the phone's clock: the last start is
// on 20 January 2027.
const NOW = new Date(2026, 10, 21, 18, 7);
const AT = new Date(2026, 10, 22, 8, 0);
// An arrow with no month past it is hidden from VoiceOver.
const HIDDEN = { includeHiddenElements: true };

async function shown(onPick = jest.fn()) {
  await render(<DayCalendar at={AT} now={NOW} onPick={onPick} />);
  return onPick;
}

test("it opens on the month of the start, its day chosen", async () => {
  await shown();
  expect(screen.getByText("Nov 2026")).toBeTruthy();
  expect(screen.getByTestId("day-calendar-day-22").props.accessibilityState).toEqual(
    expect.objectContaining({ selected: true, disabled: false }),
  );
});

test("a day open is picked at midnight", async () => {
  const onPick = await shown();
  await fireEvent.press(screen.getByTestId("day-calendar-day-28"));
  expect(onPick).toHaveBeenCalledWith(new Date(2026, 10, 28));
});

test("the days gone are closed", async () => {
  const onPick = await shown();
  const gone = screen.getByTestId("day-calendar-day-20");
  expect(gone.props.accessibilityState).toEqual(
    expect.objectContaining({ disabled: true }),
  );
  await fireEvent.press(gone);
  expect(onPick).not.toHaveBeenCalled();
});

test("the arrows go between the first month and the last", async () => {
  const onPick = await shown();
  // No month before the first start.
  expect(
    screen.getByTestId("day-calendar-before", HIDDEN).props.accessibilityState,
  ).toEqual(expect.objectContaining({ disabled: true }));
  await fireEvent.press(screen.getByTestId("day-calendar-after", HIDDEN));
  await fireEvent.press(screen.getByTestId("day-calendar-after", HIDDEN));
  expect(screen.getByText("Jan 2027")).toBeTruthy();
  // January has no month after it, and closes after the 20th.
  expect(
    screen.getByTestId("day-calendar-after", HIDDEN).props.accessibilityState,
  ).toEqual(expect.objectContaining({ disabled: true }));
  await fireEvent.press(screen.getByTestId("day-calendar-day-21"));
  expect(onPick).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByTestId("day-calendar-day-20"));
  expect(onPick).toHaveBeenCalledWith(new Date(2027, 0, 20));
  await fireEvent.press(screen.getByTestId("day-calendar-before", HIDDEN));
  expect(screen.getByText("Dec 2026")).toBeTruthy();
});
