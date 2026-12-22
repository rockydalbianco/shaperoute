import { fireEvent, render, screen } from "@testing-library/react-native";

import { MyTakeoffsRow } from "./MyTakeoffsRow";
import type { MyTakeoff } from "./myTakeoffs";

// The row of «My takeoffs» over the map (TASK-639 part B): names only, in
// their order, none without a kept takeoff.

const PANAROTTA: MyTakeoff = { id: 11, name: "Panarotta", lat: 46.04, lon: 11.31 };
const BONDONE: MyTakeoff = { id: 12, name: "Bondone", lat: 46.02, lon: 11.04 };
const NAMELESS: MyTakeoff = { id: 13, name: null, lat: 45.9, lon: 11.2 };

test("without a kept takeoff there is no row (choice 5)", async () => {
  await render(<MyTakeoffsRow list={[]} chosen={null} onPick={jest.fn()} />);
  expect(screen.queryByTestId("my-takeoffs-row")).toBeNull();
});

test("the names in the order they were added, a nameless one said so", async () => {
  await render(
    <MyTakeoffsRow
      list={[PANAROTTA, BONDONE, NAMELESS]}
      chosen={null}
      onPick={jest.fn()}
    />,
  );
  const row = screen.getByTestId("my-takeoffs-row");
  expect(row.props.accessibilityLabel).toBe("My takeoffs");
  expect(row.props.horizontal).toBe(true);
  expect(
    screen.getAllByTestId(/^my-takeoff-\d+$/).map((pill) => pill.props.testID),
  ).toEqual(["my-takeoff-11", "my-takeoff-12", "my-takeoff-13"]);
  expect(screen.getByText("Panarotta")).toBeTruthy();
  expect(screen.getByText("Bondone")).toBeTruthy();
  expect(screen.getByText("Unnamed takeoff")).toBeTruthy();
});

test("a tap gives the takeoff; the open one is drawn as chosen", async () => {
  const onPick = jest.fn();
  await render(
    <MyTakeoffsRow list={[PANAROTTA, BONDONE]} chosen={12} onPick={onPick} />,
  );
  await fireEvent.press(screen.getByTestId("my-takeoff-11"));
  expect(onPick).toHaveBeenCalledWith(PANAROTTA);
  expect(screen.getByTestId("my-takeoff-12").props.accessibilityState).toMatchObject({
    selected: true,
  });
  expect(screen.getByTestId("my-takeoff-11").props.accessibilityState).toMatchObject({
    selected: false,
  });
});
