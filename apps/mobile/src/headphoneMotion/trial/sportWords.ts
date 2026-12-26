import { decimal } from "../../i18n";
import type { BikeMetrics } from "../sports/bike";
import type { GymMetrics } from "../sports/gym";
import type { PaddleMetrics } from "../sports/paddle";
import type { ParaglideMetrics } from "../sports/paraglide";
import type { Sport, SportMetrics } from "../sports/report";
import type { RunMetrics } from "../sports/run";
import type { SkiMetrics } from "../sports/ski";
import type { YogaMetrics } from "../sports/yoga";
import { counted } from "./verdictWords";

/**
 * A sport's numbers in words (TASK-627), for the trial screen: English
 * and written here, a tool's texts. The thresholds behind them are
 * provisional, so these are numbers to compare with what was really
 * done, not results.
 */

const whole = (value: number) => String(Math.round(value));
const share = (value: number) => `${Math.round(value * 100)}%`;

function ski(metrics: SkiMetrics): string[] {
  return [
    `Turns from the lean: ${metrics.turns} (${metrics.turnsLeft} left · ${metrics.turnsRight} right) · ${decimal(metrics.turnsPerMin)} a minute`,
    `Lean left: ${decimal(metrics.meanLeanLeftDeg)}° mean · ${decimal(metrics.maxLeanLeftDeg)}° most`,
    `Lean right: ${decimal(metrics.meanLeanRightDeg)}° mean · ${decimal(metrics.maxLeanRightDeg)}° most`,
    metrics.sidesKnown === 1
      ? `Left and right told by the turning · symmetry ${decimal(metrics.symmetry, 2)}`
      : `Left and right NOT known (no turning to tell them): they may be swapped · symmetry ${decimal(metrics.symmetry, 2)}`,
    `Rhythm: ${decimal(metrics.secondsPerTurn)} s a turn · evenness ${decimal(metrics.rhythm, 2)} · side to side at ${whole(metrics.edgeChangeDps)}°/s`,
    `Turns from the heading: ${metrics.headingTurns} (${metrics.headingTurnsLeft} left · ${metrics.headingTurnsRight} right) · ${whole(metrics.meanTurnDeg)}° each`,
    `Load: ${decimal(metrics.peakG)} g most · ${decimal(metrics.meanTurnG)} g in the turns`,
    `Jumps: ${metrics.jumps} · ${decimal(metrics.airTimeS)} s in the air · longest ${decimal(metrics.longestAirS)} s`,
    `Tilting around one axis: ${share(metrics.axisShare)}`,
  ];
}

function run(metrics: RunMetrics): string[] {
  return [
    `Steps: ${metrics.steps} · ${whole(metrics.cadenceSpm)} a minute`,
    `Bounce: ${decimal(metrics.verticalOscillationCm)} cm · symmetry ${decimal(metrics.symmetry, 2)}`,
    `Each step: ${whole(metrics.flightMs)} ms in the air · ${whole(metrics.contactMs)} ms on the ground`,
    `Landing: ${decimal(metrics.impactG)} g`,
  ];
}

function bike(metrics: BikeMetrics): string[] {
  return [
    `Pedals (headphone on the leg): ${whole(metrics.cadenceRpm)} turns a minute · turning ${share(metrics.pedallingShare)} of the time`,
    `Head low (headphone in the ear): ${whole(metrics.lowS)} s · ${share(metrics.lowShare)} of the time`,
    `Out of the saddle: ${whole(metrics.standingS)} s`,
    `Lean in the bends: left ${decimal(metrics.maxLeanLeftDeg)}° · right ${decimal(metrics.maxLeanRightDeg)}°`,
  ];
}

function gym(metrics: GymMetrics): string[] {
  return [
    `Repetitions: ${metrics.reps} · ${decimal(metrics.secondsPerRep)} s each`,
    `Speed upwards: ${decimal(metrics.meanPeakSpeedMps, 2)} m/s mean · ${decimal(metrics.bestPeakSpeedMps, 2)} m/s best`,
    `The last one ${share(metrics.speedLoss)} slower than the best`,
  ];
}

function yoga(metrics: YogaMetrics): string[] {
  return [
    `Sway: ${decimal(metrics.swayDeg)}° · turning ${decimal(metrics.rotationDps)}°/s`,
    `Still ${share(metrics.stillShare)} of the time`,
  ];
}

function paddle(metrics: PaddleMetrics): string[] {
  return [
    `Strokes: ${metrics.strokes} (${metrics.strokesLeft} left · ${metrics.strokesRight} right) · ${whole(metrics.strokesPerMin)} a minute`,
  ];
}

function paraglide(metrics: ParaglideMetrics): string[] {
  return [
    `Turned left: ${whole(metrics.turnedLeftDeg)}° · ${counted(metrics.circlesLeft, "circle")}`,
    `Turned right: ${whole(metrics.turnedRightDeg)}° · ${counted(metrics.circlesRight, "circle")}`,
    `Load: ${decimal(metrics.peakG)} g most · a bank of ${whole(metrics.maxBankDeg)}°`,
  ];
}

const WORDS: { [S in Sport]: (metrics: SportMetrics[S]) => string[] } = {
  ski,
  run,
  bike,
  gym,
  yoga,
  paddle,
  paraglide,
};

export function sportWords<S extends Sport>(
  sport: S,
  metrics: SportMetrics[S],
): string[] {
  return WORDS[sport](metrics);
}
