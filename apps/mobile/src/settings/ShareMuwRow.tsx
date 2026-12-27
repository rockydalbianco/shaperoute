import { ROUTES_ONLY } from "../routesOnly/routesOnly";
import { Share, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { RowIcon } from "../sportSigns/RowIcon";
import type { RowIconName } from "../sportSigns/rowIcons";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { useSettingsGroup } from "./settingsGroup";

/** The address «Share MuW» sends: the site, which leads to both stores. */
export const MUW_LINK = "https://getmuw.app";

/** What «Share MuW» puts in the sheet: the store's short line and the link. */
export function shareMuwMessage(): string {
  const line = ROUTES_ONLY
    ? t("Draw a heart or a word as a real route near you.")
    : t("One app for every sport. Or draw a heart or a word as a real route near you.");
  return `${line}\n${MUW_LINK}`;
}

type OutRowProps = {
  icon: RowIconName;
  /** The row's name, already in the app's language. */
  label: string;
  onPress: () => void;
  testID: string;
};

/**
 * A row of «Settings» that leads out of the app (TASK-608): the sign, the
 * name and «›», as the rows of «ABOUT» are. In a card, `useSettingsGroup`
 * draws the line that parts it from the row above.
 */
export function OutRow({ icon, label, onPress, testID }: OutRowProps) {
  const group = useSettingsGroup();
  return (
    <View style={[styles.alone, group]}>
      <Tap
        style={styles.row}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        testID={testID}
      >
        <RowIcon name={icon} />
        <Text style={styles.rowText}>{label}</Text>
        <Text style={styles.arrow}>›</Text>
      </Tap>
    </View>
  );
}

type Props = {
  /** The phone's sheet; the tests' fake. */
  share?: (content: { message: string }) => Promise<unknown>;
};

/**
 * «Share MuW» in «Settings» (TASK-608): the phone's own sheet with a line
 * about MuW and https://getmuw.app. Nothing is asked or given in return;
 * a sheet closed without sharing is no problem to show.
 */
export function ShareMuwRow({ share = (content) => Share.share(content) }: Props) {
  return (
    <OutRow
      icon="share"
      label={t("Share MuW")}
      testID="settings-share-muw"
      onPress={() => {
        share({ message: shareMuwMessage() }).catch(() => undefined);
      }}
    />
  );
}

const styles = StyleSheet.create({
  /** Outside a card, the row is a card of its own; in one, `group` wins. */
  alone: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  row: {
    minHeight: MIN_TAP_SIZE + space.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.md,
  },
  rowText: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.medium,
  },
  arrow: {
    color: color.textMuted,
    fontSize: fontSize.title,
  },
});
