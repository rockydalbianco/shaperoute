import { fireEvent, render, screen } from "@testing-library/react-native";

import { HoldButton } from "./HoldButton";

test("the label stays inside its fixed box however large the phone's text", async () => {
  await render(<HoldButton onHeld={() => {}} />);
  expect(screen.getByText("Stop").props.maxFontSizeMultiplier).toBe(1.3);
  await fireEvent.press(screen.getByRole("button", { name: "Stop" }));
  expect(screen.getByText("Hold to stop").props.maxFontSizeMultiplier).toBe(1.3);
});
