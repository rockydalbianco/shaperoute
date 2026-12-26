import { BRIDGE_BALL } from "../figure/bridgeBall";
import { BRIDGE_RING } from "../figure/bridgeRing";
import { DOUBLE_LEG_STRETCH } from "../figure/doubleLegStretch";
import { ELEPHANT } from "../figure/elephant";
import { FOOTWORK } from "../figure/footwork";
import { HUNDRED } from "../figure/hundred";
import { HUNDRED_RING } from "../figure/hundredRing";
import { KNEE_STRETCH } from "../figure/kneeStretch";
import { LEG_CIRCLES_STRAPS } from "../figure/legCirclesStraps";
import { LEG_LOWERS_BALL } from "../figure/legLowersBall";
import { LEG_PRESS_BAND } from "../figure/legPressBand";
import { LONG_STRETCH } from "../figure/longStretch";
import type { Motion } from "../figure/motion";
import { ROLL_DOWN_BAND } from "../figure/rollDownBand";
import { ROLLING_LIKE_A_BALL } from "../figure/rollingLikeABall";
import { ROLL_UP } from "../figure/rollUp";
import { RUNNING_IN_PLACE } from "../figure/runningInPlace";
import { SEATED_ROW } from "../figure/seatedRow";
import { SHOULDER_BRIDGE } from "../figure/shoulderBridge";
import { SIDE_KICK } from "../figure/sideKick";
import { SIDE_PLANK } from "../figure/sidePlank";
import { SIDE_RING_PRESS } from "../figure/sideRingPress";
import { SINGLE_LEG_CIRCLES } from "../figure/singleLegCircles";
import { SINGLE_LEG_STRETCH } from "../figure/singleLegStretch";
import { SPINE_STRETCH } from "../figure/spineStretch";
import { SUPPORTED_CURL } from "../figure/supportedCurl";
import { SWIMMING } from "../figure/swimming";
import { TEASER } from "../figure/teaser";

/**
 * The moving figure of each pilates exercise (TASK-676 part C, ADR-0492), by
 * the exercise's key. Only one of them moves on a screen at a time.
 */
export const MOTIONS: Readonly<Record<string, Motion>> = {
  hundred: HUNDRED,
  rollUp: ROLL_UP,
  singleLegCircles: SINGLE_LEG_CIRCLES,
  rollingLikeABall: ROLLING_LIKE_A_BALL,
  singleLegStretch: SINGLE_LEG_STRETCH,
  doubleLegStretch: DOUBLE_LEG_STRETCH,
  spineStretch: SPINE_STRETCH,
  shoulderBridge: SHOULDER_BRIDGE,
  sideKick: SIDE_KICK,
  swimming: SWIMMING,
  teaser: TEASER,
  sidePlank: SIDE_PLANK,
  bridgeRing: BRIDGE_RING,
  hundredRing: HUNDRED_RING,
  sideRingPress: SIDE_RING_PRESS,
  supportedCurl: SUPPORTED_CURL,
  bridgeBall: BRIDGE_BALL,
  legLowersBall: LEG_LOWERS_BALL,
  rollDownBand: ROLL_DOWN_BAND,
  seatedRow: SEATED_ROW,
  legPressBand: LEG_PRESS_BAND,
  footwork: FOOTWORK,
  legCirclesStraps: LEG_CIRCLES_STRAPS,
  elephant: ELEPHANT,
  kneeStretch: KNEE_STRETCH,
  longStretch: LONG_STRETCH,
  runningInPlace: RUNNING_IN_PLACE,
};
