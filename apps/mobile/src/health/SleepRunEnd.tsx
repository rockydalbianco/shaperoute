import { SLEEP_SCORE_MAX, type SleepSummary } from "@shaperoute/shared-types";
import { StyleSheet, Text, View } from "react-native";

import { SwitchRow } from "../contest/EnterSwitch";
import { t } from "../i18n";
import { color, fontSize, fontWeight, MIN_TAP_SIZE, space } from "../theme/tokens";
import { RingStat } from "../ui/RingStat";
import { sleepLineText, sleepScoreText } from "./sleepText";

type Props = {
  /** The night before the activity; null: nothing shows. */
  night: SleepSummary | null;
  /** «Sleep last night»: whether the post will show it. */
  shown: boolean;
  onShown: (shown: boolean) => void;
  disabled?: boolean;
  /** The sport's colour, for the ring of the score (TASK-523 part G); none:
   * the ring in the text's colour, neutral, as at the gym and the pool. */
  colour?: string;
};

/**
 * «Sleep last night» at the end of an activity (TASK-467 part B2), in
 * sight over «Save»: the switch, the night in a line («82 · Very good ·
 * 7 h 40 min») and, while it is on, what turning it off does. It starts on
 * (the user's choice, `SLEEP_SHOWN_DEFAULT`); off, the night stays on the
 * phone. Nothing without a night: no sleep read (every build until part
 * C), none last night, or a post nobody else sees. Beside them the score
 * fills its ring, of 100 (TASK-523 part G1).
 */
export function SleepRunEnd({ night, shown, onShown, disabled, colour }: Props) {
  if (night === null) {
    return null;
  }
  return (
    <View style={styles.row} testID="sleep-run-end">
      {/* The score as a ring (TASK-523 part G1): a picture of the line
          beside it, which says the number, so screen readers pass it by. */}
      <View
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        testID="sleep-run-end-ring-box"
      >
        <RingStat
          share={night.score / SLEEP_SCORE_MAX}
          value={night.score}
          colour={colour ?? color.text}
          label={sleepScoreText(night.score)}
          size={SLEEP_RING}
          stroke={SLEEP_RING_STROKE}
          valueStyle={styles.ringValue}
          testID="sleep-run-end-ring"
        />
      </View>
      <View style={styles.block}>
        <SwitchRow
          label={t("Sleep last night")}
          on={shown}
          onChange={onShown}
          disabled={disabled}
        />
        <Text style={styles.figures}>{sleepLineText(night)}</Text>
        {shown && (
          <Text style={styles.line}>
            {t("Shown in this post. Turn it off to keep it to yourself.")}
          </Text>
        )}
      </View>
    </View>
  );
}

/** The ring of the score: as tall as the switch beside it. */
const SLEEP_RING = MIN_TAP_SIZE;
const SLEEP_RING_STROKE = space.xs;

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space.md,
  },
  block: {
    flex: 1,
    gap: space.xs,
  },
  ringValue: {
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
    lineHeight: fontSize.small + space.xs,
  },
  figures: {
    color: color.text,
    fontSize: fontSize.small,
  },
  line: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
});
