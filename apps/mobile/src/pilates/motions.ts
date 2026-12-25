import { DOUBLE_LEG_STRETCH } from "../figure/doubleLegStretch";
import { FOOTWORK } from "../figure/footwork";
import { HUNDRED } from "../figure/hundred";
import type { Motion } from "../figure/motion";
import { ROLLING_LIKE_A_BALL } from "../figure/rollingLikeABall";
import { ROLL_UP } from "../figure/rollUp";
import { SHOULDER_BRIDGE } from "../figure/shoulderBridge";
import { SIDE_KICK } from "../figure/sideKick";
import { SIDE_PLANK } from "../figure/sidePlank";
import { SINGLE_LEG_CIRCLES } from "../figure/singleLegCircles";
import { SINGLE_LEG_STRETCH } from "../figure/singleLegStretch";
import { SPINE_STRETCH } from "../figure/spineStretch";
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
  footwork: FOOTWORK,
};
