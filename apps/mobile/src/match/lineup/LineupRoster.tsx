import type { MatchSport } from "@shaperoute/shared-types";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { t } from "../../i18n";
import { keyboardTone } from "../../theme/keyboardTone";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../../theme/tokens";
import { Tap } from "../../ui/Tap";
import { pageStyles } from "../matchPageStyles";
import { ON_PITCH } from "./formations";
import { type Lineup, MAX_NICKNAME } from "./lineupState";

type Props = {
  sport: MatchSport;
  lineup: Lineup;
  onName: (shirt: number, name: string) => void;
  /** «Bring on» the player of this place of `order`, on the bench. */
  onBringOn: (at: number) => void;
};

/**
 * The squad under the pitch (TASK-579 part A1): who is on it, then the
 * bench, each with the nickname to write. The nicknames stay on the phone.
 */
export function LineupRoster({ sport, lineup, onName, onBringOn }: Props) {
  const on = ON_PITCH[sport];
  const rows = lineup.order.map((shirt, at) => ({ shirt, at }));
  const row = ({ shirt, at }: { shirt: number; at: number }) => (
    <SquadRow
      key={shirt}
      shirt={shirt}
      name={lineup.names[shirt]}
      keeper={at === 0}
      onName={(name) => onName(shirt, name)}
      onBringOn={at < on ? undefined : () => onBringOn(at)}
    />
  );
  return (
    <View style={pageStyles.card} testID="lineup-squad">
      <Text style={pageStyles.cardTitle} accessibilityRole="header">
        {t("Squad")}
      </Text>
      <Text style={pageStyles.label}>{t("On the pitch")}</Text>
      {rows.slice(0, on).map(row)}
      <Text style={pageStyles.label}>{t("Bench")}</Text>
      {rows.slice(on).map(row)}
    </View>
  );
}

function SquadRow({
  shirt,
  name,
  keeper,
  onName,
  onBringOn,
}: {
  shirt: number;
  name: string;
  keeper: boolean;
  onName: (name: string) => void;
  onBringOn?: () => void;
}) {
  const number = t("No. {number}", { number: shirt + 1 });
  return (
    <View style={styles.row}>
      <Text style={styles.number}>{shirt + 1}</Text>
      <TextInput
        style={styles.input}
        value={name}
        onChangeText={onName}
        maxLength={MAX_NICKNAME}
        placeholder={t("Nickname")}
        placeholderTextColor={color.textFaint}
        keyboardAppearance={keyboardTone}
        autoCorrect={false}
        autoCapitalize="words"
        returnKeyType="done"
        accessibilityLabel={`${number}, ${t("Nickname")}`}
        testID={`lineup-name-${shirt + 1}`}
      />
      {keeper && <Text style={pageStyles.muted}>{t("Goalkeeper")}</Text>}
      {onBringOn !== undefined && (
        <Tap
          style={styles.button}
          onPress={onBringOn}
          accessibilityRole="button"
          accessibilityLabel={`${t("Bring on")}, ${name.trim() || number}`}
          testID={`lineup-bring-on-${shirt + 1}`}
        >
          <Text style={styles.buttonText}>{t("Bring on")}</Text>
        </Tap>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // With a large text the button goes under the name: nothing is cut.
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space.sm,
  },
  number: {
    minWidth: space.xl,
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
  },
  input: {
    flexGrow: 1,
    flexBasis: 120,
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
    color: color.text,
    fontSize: fontSize.input,
  },
  button: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
});
