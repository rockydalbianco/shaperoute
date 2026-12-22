import { t } from "../../i18n";
import {
  isTieBreak,
  playedSets,
  setsLine,
  TENNIS_KINDS,
  tennisCanAdd,
  tennisCountOf,
  type TennisKind,
  tennisPhaseOf,
  tennisPoint,
  tennisTap,
  type TennisUnderWay,
  tennisUndoLast,
} from "../tennisState";
import { pointText, setText, SIDE_LABELS, TENNIS_LABELS } from "../tennisText";
import { PlayTaps, PlayUndo } from "./PlayFrame";
import { PLAY_ICONS } from "./playIcons";
import { PlayCard, PlayHead, SIDES, useSpokenScore } from "./PlayScore";

/**
 * The middle of the playing screen for tennis and padel (TASK-552 part
 * N1): the games of the set on, large, with the sets before under them;
 * the points of the game in two halves, «Us» and «Them», one point each
 * touch; «Undo»; the four taps. Paused, nothing counts until «Resume».
 * With a screen reader the score is said after each change.
 */

const KIND_ICONS: Record<TennisKind, (typeof PLAY_ICONS)[keyof typeof PLAY_ICONS]> = {
  ace: PLAY_ICONS.target,
  double_fault: PLAY_ICONS.twoBalls,
  winner: PLAY_ICONS.zap,
  error: PLAY_ICONS.cross,
};

/** «Us: 30, Them: 15. Set 2: 4–3», or the sets once the match is over. */
export function spokenScore(match: TennisUnderWay): string {
  const phase = tennisPhaseOf(match);
  if (phase.kind !== "set") {
    return setsLine(playedSets(match));
  }
  const set = match.sets[phase.number - 1];
  const points = SIDES.map(
    (side) => `${t(SIDE_LABELS[side])}: ${pointText(match, side)}`,
  );
  return `${points.join(", ")}. ${setText(phase.number)}: ${set.us}–${set.them}`;
}

export function TennisPlay({
  match,
  update,
  now = Date.now,
  paused = false,
}: {
  match: TennisUnderWay;
  update: (change: (match: TennisUnderWay) => TennisUnderWay) => void;
  now?: () => number;
  paused?: boolean;
}) {
  const phase = tennisPhaseOf(match);
  const current = phase.kind === "set" ? match.sets[phase.number - 1] : null;
  const before = playedSets(match).filter((one) => one !== current);
  useSpokenScore(spokenScore(match));
  const closed = paused || current === null;
  const pointsOf = (side: (typeof SIDES)[number]) =>
    current === null ? "–" : pointText(match, side);
  return (
    <>
      <PlayHead
        big={current === null ? setsLine(before) : `${current.us}–${current.them}`}
        strong={
          phase.kind === "set"
            ? [
                setText(phase.number),
                ...(isTieBreak(match) ? [t("Tie-break")] : []),
              ].join(" · ")
            : null
        }
        rest={before.length > 0 ? setsLine(before) : ""}
      />
      <PlayCard
        pointsOf={pointsOf}
        isWord={(side) => pointsOf(side).length > 2}
        closed={closed}
        onPoint={(side) => update((was) => tennisPoint(was, side, now()))}
      />
      <PlayUndo
        onPress={() => update(tennisUndoLast)}
        disabled={paused || match.steps.length === 0}
      />
      <PlayTaps
        disabled={paused || !tennisCanAdd(match)}
        taps={TENNIS_KINDS.map((kind) => ({
          key: kind,
          label: t(TENNIS_LABELS[kind]),
          icon: KIND_ICONS[kind],
          count: tennisCountOf(match, kind),
          onPress: () => update((was) => tennisTap(was, kind, now())),
        }))}
      />
    </>
  );
}
