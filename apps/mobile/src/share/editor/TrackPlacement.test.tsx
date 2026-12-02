import { fireEvent, render, screen } from "@testing-library/react-native";

import { FIRST_PLACE, MAX_SCALE, MOVE_STEP, SCALE_STEP } from "../trackPhotoFrame";
import { stepped, TrackPlacement } from "./TrackPlacement";

describe("the line moved and sized on the photo (TASK-529 B2)", () => {
  it("moves a step each way and sizes a step, never past its bounds", () => {
    expect(stepped(FIRST_PLACE, "right").dx).toBeCloseTo(MOVE_STEP);
    expect(stepped(FIRST_PLACE, "left").dx).toBeCloseTo(-MOVE_STEP);
    expect(stepped(FIRST_PLACE, "up").dy).toBeCloseTo(-MOVE_STEP);
    expect(stepped(FIRST_PLACE, "down").dy).toBeCloseTo(MOVE_STEP);
    expect(stepped(FIRST_PLACE, "increment").scale).toBeCloseTo(1 + SCALE_STEP);
    expect(stepped(FIRST_PLACE, "decrement").scale).toBeCloseTo(1 - SCALE_STEP);
    expect(stepped({ ...FIRST_PLACE, scale: MAX_SCALE }, "increment").scale).toBe(
      MAX_SCALE,
    );
    expect(stepped(FIRST_PLACE, "activate")).toBe(FIRST_PLACE);
  });

  it("is one element for VoiceOver, sized by swiping up and down, moved by its actions", async () => {
    const onPlace = jest.fn();
    await render(
      <TrackPlacement width={300} height={533} place={FIRST_PLACE} onPlace={onPlace} />,
    );
    const placement = screen.getByTestId("track-placement");
    expect(placement.props.accessibilityRole).toBe("adjustable");
    expect(placement.props.accessibilityValue).toEqual({ text: "100%" });
    expect(
      placement.props.accessibilityActions.map((a: { label: string }) => a.label),
    ).toEqual([
      "Bigger shape",
      "Smaller shape",
      "Move up",
      "Move down",
      "Move left",
      "Move right",
    ]);
    await fireEvent(placement, "accessibilityAction", {
      nativeEvent: { actionName: "down" },
    });
    expect(onPlace).toHaveBeenCalledWith(stepped(FIRST_PLACE, "down"));
  });
});
