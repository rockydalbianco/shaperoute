/**
 * A flight box is read by VoiceOver as one thing: name, number, unit and
 * the line under it, not three or four loose pieces (TASK-539 part A, O20).
 */
import { render, screen } from "@testing-library/react-native";

import { color } from "../theme/tokens";
import { Box, boxLabel } from "./FlightWidget";

test("the label joins name, number, unit and the line under it", () => {
  expect(boxLabel("Altitude", "1,250", "m")).toBe("Altitude, 1,250 m");
  expect(boxLabel("Vario", "+1.2", "m/s", "average 0.8")).toBe(
    "Vario, +1.2 m/s, average 0.8",
  );
  expect(boxLabel("Nearest airspace", "–")).toBe("Nearest airspace, –");
});

test("the box is one element with that label", async () => {
  await render(
    <Box
      name="Altitude"
      value="1,250"
      unit="m"
      under="30 m above take-off"
      palette={color}
      width={160}
      height={120}
      testID="widget-altitude"
    />,
  );
  const box = screen.getByTestId("widget-altitude");
  expect(box.props.accessible).toBe(true);
  expect(box.props.accessibilityLabel).toBe("Altitude, 1,250 m, 30 m above take-off");
  expect(screen.getByLabelText("Altitude, 1,250 m, 30 m above take-off")).toBe(box);
});
