import { decimal } from "../../i18n";
import {
  type FlowQuality,
  type FlowTrouble,
  flowTroubles,
  type FlowVerdict,
  flowVerdict,
} from "../sports/quality";

/**
 * The flow of a recording in words (TASK-627), for the trial screen:
 * English and written here, a tool's texts and not the app's, so no
 * table has them.
 */
export type VerdictWords = {
  verdict: FlowVerdict;
  title: string;
  /** What is wrong, worst first; for a good flow, what was good. */
  lines: string[];
};

const TITLES: Record<FlowVerdict, string> = {
  empty: "No samples",
  short: "Too short to say",
  good: "Good flow",
  holes: "Flow with holes",
  broken: "Broken flow",
};

/** «1 hole», «3 holes». */
export function counted(count: number, one: string, more = `${one}s`): string {
  return `${count} ${count === 1 ? one : more}`;
}

function troubleLine(trouble: FlowTrouble, quality: FlowQuality): string {
  switch (trouble) {
    case "slow":
      return `Only ${decimal(quality.rateHz)} samples a second: about 25 are expected.`;
    case "uncovered":
      return `Only ${Math.round(quality.coverage * 100)}% of the time has samples.`;
    case "frozen":
      return `The numbers stood still for ${decimal(quality.frozenS)} s: the sensor, not the headphone.`;
    case "gravity":
      return "Gravity does not read as one g: the samples are not to be trusted.";
    case "holes":
      return `${counted(quality.holes, "hole")}: the longest ${decimal(quality.longestHoleS)} s, the first after ${decimal(quality.firstHoleAtS)} s.`;
    case "sides":
      return `The headphone read changed ${counted(quality.sideChanges, "time")} (left, right): the numbers before and after do not go together.`;
    case "time":
      return `${counted(quality.backSteps, "sample")} out of order.`;
  }
}

export function verdictWords(quality: FlowQuality): VerdictWords {
  const verdict = flowVerdict(quality);
  const flow = `${counted(quality.samples, "sample")} in ${decimal(quality.durationS)} s · ${decimal(quality.rateHz)} a second`;
  if (verdict === "empty") {
    return {
      verdict,
      title: TITLES.empty,
      lines: [
        "The headphones sent nothing. Are they connected, and is one of them out of its case?",
      ],
    };
  }
  if (verdict === "short") {
    return {
      verdict,
      title: TITLES.short,
      lines: [flow, "Record for at least ten seconds."],
    };
  }
  return {
    verdict,
    title: TITLES[verdict],
    lines: [
      flow,
      ...(verdict === "good"
        ? ["No holes: the headphone sent all the time."]
        : flowTroubles(quality).map((trouble) => troubleLine(trouble, quality))),
    ],
  };
}
