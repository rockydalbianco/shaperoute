import { fireEvent, render, screen } from "@testing-library/react-native";

import {
  dragged,
  FIRST_PLACE,
  MAX_SCALE,
  MOVE_STEP,
  SCALE_STEP,
} from "../trackPhotoFrame";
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

  it("tells each move with onDrag, and the place once when the finger lets go (TASK-538)", async () => {
    const onPlace = jest.fn();
    const onDrag = jest.fn();
    await render(
      <TrackPlacement
        width={300}
        height={533}
        place={FIRST_PLACE}
        onPlace={onPlace}
        onDrag={onDrag}
      />,
    );
    const placement = screen.getByTestId("track-placement");
    await fireEvent(placement, "responderGrant", touch(0, 100, 100, 100, 100));
    await fireEvent(placement, "responderMove", touch(16, 100, 100, 130, 100));
    await fireEvent(placement, "responderMove", touch(32, 130, 100, 160, 100));
    expect(onDrag).toHaveBeenCalledTimes(2);
    expect(onDrag).toHaveBeenLastCalledWith(dragged(FIRST_PLACE, 60, 0, 300, 533));
    expect(onPlace).not.toHaveBeenCalled();
    await fireEvent(
      placement,
      "responderRelease",
      touch(48, 160, 100, 160, 100, false),
    );
    expect(onPlace).toHaveBeenCalledTimes(1);
    expect(onPlace).toHaveBeenCalledWith(dragged(FIRST_PLACE, 60, 0, 300, 533));
  });

  it("without onDrag, each move is a place, and letting go adds none", async () => {
    const onPlace = jest.fn();
    await render(
      <TrackPlacement width={300} height={533} place={FIRST_PLACE} onPlace={onPlace} />,
    );
    const placement = screen.getByTestId("track-placement");
    await fireEvent(placement, "responderGrant", touch(0, 100, 100, 100, 100));
    await fireEvent(placement, "responderMove", touch(16, 100, 100, 130, 100));
    await fireEvent(
      placement,
      "responderRelease",
      touch(32, 130, 100, 130, 100, false),
    );
    expect(onPlace).toHaveBeenCalledTimes(1);
  });
});

/** A responder event of one finger that went down at (100, 100), with the
 * touch history PanResponder reads its move from. */
function touch(
  ms: number,
  /** Where the finger was at the event before. */
  prevX: number,
  prevY: number,
  x: number,
  y: number,
  active = true,
) {
  const one = {
    touchActive: active,
    startPageX: 100,
    startPageY: 100,
    startTimeStamp: 0,
    currentPageX: x,
    currentPageY: y,
    currentTimeStamp: ms,
    previousPageX: prevX,
    previousPageY: prevY,
    previousTimeStamp: Math.max(0, ms - 16),
  };
  return {
    nativeEvent: {
      pageX: x,
      pageY: y,
      touches: active ? [{ pageX: x, pageY: y }] : [],
      changedTouches: [{ pageX: x, pageY: y }],
    },
    touchHistory: {
      numberActiveTouches: active ? 1 : 0,
      indexOfSingleActiveTouch: 0,
      mostRecentTimeStamp: ms,
      touchBank: [one],
    },
  };
}
