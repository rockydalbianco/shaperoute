import { useEffect, useState } from "react";
import {
  type AccessibilityActionEvent,
  type GestureResponderEvent,
  PanResponder,
  StyleSheet,
  View,
} from "react-native";

import { t } from "../../i18n";
import {
  dragged,
  keptPlace,
  MOVE_STEP,
  pinched,
  SCALE_STEP,
  type TrackPlace,
} from "../trackPhotoFrame";

type Props = {
  /** The picture's size in points: the place moves as a share of it. */
  width: number;
  height: number;
  place: TrackPlace;
  onPlace: (place: TrackPlace) => void;
};

/** What VoiceOver offers on the line: larger, smaller, a step each way;
 * named when shown, in the app's language of the moment. */
function actions() {
  return [
    { name: "increment", label: t("Bigger shape") },
    { name: "decrement", label: t("Smaller shape") },
    { name: "up", label: t("Move up") },
    { name: "down", label: t("Move down") },
    { name: "left", label: t("Move left") },
    { name: "right", label: t("Move right") },
  ];
}

/** The place one VoiceOver action leads to. */
export function stepped(place: TrackPlace, action: string): TrackPlace {
  switch (action) {
    case "increment":
      return keptPlace({ ...place, scale: place.scale + SCALE_STEP });
    case "decrement":
      return keptPlace({ ...place, scale: place.scale - SCALE_STEP });
    case "up":
      return keptPlace({ ...place, dy: place.dy - MOVE_STEP });
    case "down":
      return keptPlace({ ...place, dy: place.dy + MOVE_STEP });
    case "left":
      return keptPlace({ ...place, dx: place.dx - MOVE_STEP });
    case "right":
      return keptPlace({ ...place, dx: place.dx + MOVE_STEP });
    default:
      return place;
  }
}

/** How far apart two fingers are, in points; null with fewer. */
function spread(event: GestureResponderEvent): number | null {
  const touches = event.nativeEvent.touches;
  if (touches.length < 2) {
    return null;
  }
  const [a, b] = touches;
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
}

type Latest = Props;

/** The fingers on the line: one moves it, two size it. */
class PlaceGesture {
  private latest: Latest;
  /** Where the line was, and how far apart two fingers were, when they
   * touched. */
  private start: { place: TrackPlace; spread: number | null };

  constructor(latest: Latest) {
    this.latest = latest;
    this.start = { place: latest.place, spread: null };
  }

  readonly update = (latest: Latest): void => {
    this.latest = latest;
  };

  readonly handlers = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    // The page under it does not scroll while the line moves.
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (event) => {
      this.start = { place: this.latest.place, spread: spread(event) };
    },
    onPanResponderMove: (event, gesture) => {
      const apart = spread(event);
      const { place: from, spread: was } = this.start;
      if (apart !== null) {
        if (was === null || was === 0) {
          // The second finger just came: size from here.
          this.start = { place: this.latest.place, spread: apart };
          return;
        }
        this.latest.onPlace(pinched(from, apart / was));
        return;
      }
      if (was !== null) {
        // Back to one finger: move from here.
        this.start = { place: this.latest.place, spread: null };
        return;
      }
      const { width, height, onPlace } = this.latest;
      onPlace(dragged(from, gesture.dx, gesture.dy, width, height));
    },
  }).panHandlers;
}

/**
 * The line moved and sized on the photo (TASK-529 part B2, ADR-0425): one
 * finger drags it, two fingers make it larger or smaller, as a sticker in
 * Instagram. It lies over the picture and draws nothing, so the picture
 * made of the photo does not have it. With VoiceOver, the line is one
 * element: swipe up and down to size it, its actions move it a step.
 */
export function TrackPlacement({ width, height, place, onPlace }: Props) {
  const [gesture] = useState(() => new PlaceGesture({ place, width, height, onPlace }));
  // The latest values, for the responder made once.
  useEffect(() => {
    gesture.update({ place, width, height, onPlace });
  });

  function act(event: AccessibilityActionEvent) {
    onPlace(stepped(place, event.nativeEvent.actionName));
  }

  return (
    <View
      style={[StyleSheet.absoluteFill, { width, height }]}
      {...gesture.handlers}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={t("Move the shape")}
      accessibilityValue={{ text: `${Math.round(place.scale * 100)}%` }}
      accessibilityActions={actions()}
      onAccessibilityAction={act}
      testID="track-placement"
    />
  );
}
