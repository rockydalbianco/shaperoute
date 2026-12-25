import type { ImageSourcePropType } from "react-native";

/**
 * The line signs of the playing screen (TASK-552 part N): Lucide, as
 * `LINE_ICONS`, but for the double fault's two balls, the football, the referee's card,
 * the whistle and the rebound, drawn the same way;
 * white, coloured by `tintColor` with a token.
 */
export const PLAY_ICONS = {
  target: require("../../../assets/ui/icons/target.png"),
  twoBalls: require("../../../assets/ui/icons/circles-two.png"),
  zap: require("../../../assets/ui/icons/zap.png"),
  cross: require("../../../assets/ui/icons/x.png"),
  check: require("../../../assets/ui/icons/check.png"),
  back: require("../../../assets/ui/icons/chevron-left.png"),
  ball: require("../../../assets/ui/icons/football.png"),
  arrow: require("../../../assets/ui/icons/arrow-right.png"),
  card: require("../../../assets/ui/icons/card.png"),
  whistle: require("../../../assets/ui/icons/whistle.png"),
  rebound: require("../../../assets/ui/icons/rebound.png"),
  hand: require("../../../assets/ui/icons/hand.png"),
  undo: require("../../../assets/ui/icons/undo.png"),
  phone: require("../../../assets/ui/icons/smartphone.png"),
  music: require("../../../assets/ui/icons/music.png"),
  pause: require("../../../assets/ui/icons/pause.png"),
  play: require("../../../assets/ui/icons/play.png"),
} satisfies Record<string, ImageSourcePropType>;
