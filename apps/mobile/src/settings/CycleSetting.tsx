import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { useCurrentOwner } from "../account/currentOwner";
import { CyclePage } from "../cycle/CyclePage";
import { CYCLE_ON } from "../cycle/cycleOn";
import { CYCLE_INTRO, CYCLE_TITLE } from "../cycle/cycleTexts";
import { t } from "../i18n";
import { RowIcon } from "../sportSigns/RowIcon";
import { color, fontSize, space } from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { contactStyles } from "./ContactField";
import { useSettingsGroup } from "./settingsGroup";

type Props = {
  /** CYCLE_ON; the tests turn it on. */
  enabled?: boolean;
};

/**
 * «My cycle» in «Settings» (TASK-673 part A2, ADR-0491; the user's choice
 * 3): the one way into the section, off for everyone until she opens it and
 * presses «I understand» there. Nobody is asked their sex, and nobody is
 * invited: the row is here for who wants it.
 *
 * With CYCLE_ON off (everywhere but the testers' preview, for now) there is
 * no row at all, and nothing of the section is read from the phone. With
 * nobody signed in there is none either: the data belongs to an account, and
 * an account is for people of at least 16.
 */
export function CycleSetting({ enabled = CYCLE_ON }: Props) {
  return enabled ? <Row /> : null;
}

function Row() {
  const group = useSettingsGroup();
  const owner = useCurrentOwner();
  const [open, setOpen] = useState(false);
  if (owner === null) {
    return null;
  }
  return (
    <View style={styles.setting}>
      <View style={[contactStyles.menu, group]}>
        <Tap
          style={contactStyles.row}
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          // One name for the row: the sign is not read on its own.
          accessibilityLabel={t(CYCLE_TITLE)}
          accessibilityHint={t(CYCLE_INTRO)}
          testID="cycle-setting"
        >
          <RowIcon name="rate" />
          <Text style={contactStyles.rowText}>{t(CYCLE_TITLE)}</Text>
        </Tap>
      </View>
      <Text style={styles.note}>{t(CYCLE_INTRO)}</Text>
      <CyclePage visible={open} onClose={() => setOpen(false)} />
    </View>
  );
}

// The note under the row, as «Style posts in the Feed» (`./StyleSetting`).
const styles = StyleSheet.create({
  setting: {
    gap: space.sm,
  },
  note: {
    paddingHorizontal: space.md,
    // Room before the next row's line: this row is not the group's last.
    paddingBottom: space.md,
    color: color.textMuted,
    fontSize: fontSize.small,
  },
});
