import type { MatchEventKind } from "@shaperoute/shared-types";
import type { ImageSourcePropType } from "react-native";

import { t, tLater } from "../../i18n";
import { color } from "../../theme/tokens";
import { EVENT_LABELS, HALF_LABELS, WHISTLE } from "../MatchLive";
import {
  canAdd,
  countOf,
  EVENT_KINDS,
  type MatchUnderWay,
  minuteOf,
  phaseOf,
  playTap,
  playTeamGoal,
  playUndo,
  playWhistle,
} from "../matchState";
import { SIDE_LABELS } from "../tennisText";
import { canUndo, periodScores } from "./liveScore";
import { PlayTaps, PlayUndo } from "./PlayFrame";
import { PLAY_ICONS } from "./playIcons";
import { PlayCard, PlayHead, SIDES, useSpokenScore } from "./PlayScore";

/**
 * The middle of the playing screen for football and five-a-side (TASK-552
 * part N2): the minute, large, with the half under it; the goals in two
 * halves, one more each touch; «Undo» beside the whistle; the player's own
 * taps, whose goal is one for «Us» too. Before the whistle and at half-time
 * nothing counts until the next half begins.
 */

const KIND_ICONS: Record<MatchEventKind, ImageSourcePropType> = {
  goal: PLAY_ICONS.ball,
  assist: PLAY_ICONS.arrow,
  yellow: PLAY_ICONS.card,
  red: PLAY_ICONS.card,
};

const KIND_TINTS: Partial<Record<MatchEventKind, string>> = {
  yellow: color.accent,
  red: color.hue.red,
};

const LABELS: Record<MatchEventKind, string> = {
  ...EVENT_LABELS,
  goal: tLater("My goal"),
};

export function FootballPlay({
  match,
  update,
  now = Date.now,
  paused = false,
}: {
  match: MatchUnderWay;
  update: (change: (match: MatchUnderWay) => MatchUnderWay) => void;
  now?: () => number;
  paused?: boolean;
}) {
  const phase = phaseOf(match);
  const on = phase === "first" || phase === "second";
  const minute = on ? minuteOf(match, { kind: "goal", atMs: now() }) : null;
  const scoreOf = (side: "us" | "them") =>
    String(side === "us" ? match.scoreUs : match.scoreThem);
  const [first] = periodScores(match, 1);
  const half =
    phase === "second"
      ? t(HALF_LABELS.second)
      : on || phase === "break"
        ? t(HALF_LABELS.first)
        : null;
  useSpokenScore(
    [
      SIDES.map((side) => `${t(SIDE_LABELS[side])}: ${scoreOf(side)}`).join(", "),
      ...(phase === "break" ? [t(HALF_LABELS.break)] : half === null ? [] : [half]),
    ].join(". "),
  );
  const closed = paused || !on;
  const action = WHISTLE[phase];
  return (
    <>
      <PlayHead
        big={phase === "break" ? t(HALF_LABELS.break) : `${minute ?? 0}'`}
        strong={half}
        rest={
          phase === "break"
            ? `${match.scoreUs}–${match.scoreThem}`
            : phase === "second" && first !== undefined
              ? `${t(HALF_LABELS.first)} ${first}`
              : ""
        }
      />
      <PlayCard
        pointsOf={scoreOf}
        closed={closed}
        onPoint={(side) => update((was) => playTeamGoal(was, side))}
      />
      <PlayUndo
        onPress={() => update(playUndo)}
        disabled={paused || !canUndo(match, match.halves)}
        whistle={
          action === undefined
            ? undefined
            : {
                label: t(action),
                starts: !on,
                disabled: paused,
                onPress: () => update((was) => playWhistle(was, now())),
              }
        }
      />
      <PlayTaps
        disabled={closed}
        taps={EVENT_KINDS.map((kind) => ({
          key: kind,
          label: t(LABELS[kind]),
          icon: KIND_ICONS[kind],
          tint: KIND_TINTS[kind],
          count: countOf(match, kind),
          full: !canAdd(match, kind),
          onPress: () => update((was) => playTap(was, kind, now())),
        }))}
      />
    </>
  );
}
