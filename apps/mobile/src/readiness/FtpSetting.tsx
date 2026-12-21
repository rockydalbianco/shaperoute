import { useRef, useState, useSyncExternalStore } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { readNumber } from "../body/bodyUnits";
import { t } from "../i18n";
import { keyboardTone } from "../theme/keyboardTone";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import {
  FTP_MAX_W,
  FTP_MIN_W,
  FTP_OF_20_MIN,
  ftpFrom20Min,
  type FtpStore,
  isFtp,
  phoneFtp,
} from "./ftpStore";

type Props = {
  /** Where the FTP is kept; the tests put their own. */
  store?: FtpStore;
};

/** What the box takes: the FTP itself, or a 20-minute test's average. */
type Way = "ftp" | "twenty";

/**
 * The rider's FTP on the page «Ready today?» (TASK-603 part C2, ADR-0470;
 * the user's choice of 2026-12-09: written, or from a 20-minute test):
 * shown under today's session when it has a bike row. The FTP in watts, or
 * the average power of 20 minutes as hard as one can hold, of which MuW
 * keeps 95%; a number that gives no FTP from 50 to 600 W is refused and
 * said why. Kept on the phone (`ftpStore.ts`); today's session follows it.
 */
export function FtpSetting({ store = phoneFtp }: Props) {
  const ftpW = useSyncExternalStore(store.subscribe, store.load);
  const [way, setWay] = useState<Way>("ftp");
  const [text, setText] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const ref = useRef<TextInput>(null);

  const done = () => {
    if (text === null) return;
    if (text.trim() === "") {
      // An empty average asks nothing; an empty FTP takes it back.
      if (way === "twenty") return;
      setText(null);
      setProblem(null);
      store.keep(null);
      return;
    }
    const typed = readNumber(text);
    const next =
      typed === null
        ? null
        : way === "twenty"
          ? ftpFrom20Min(typed)
          : isFtp(typed)
            ? typed
            : null;
    if (next === null || !store.keep(next)) {
      setProblem(
        t("Enter an FTP between {min} and {max} W.", {
          min: FTP_MIN_W,
          max: FTP_MAX_W,
        }),
      );
      return;
    }
    setProblem(null);
    setText(null);
    // The box shows the FTP kept, so it takes an FTP again.
    setWay("ftp");
  };

  const choose = (next: Way) => {
    setWay(next);
    setText(next === "twenty" ? "" : null);
    setProblem(null);
  };

  const label = t("Your FTP");
  const shown = text ?? (way === "ftp" && ftpW !== null ? String(ftpW) : "");
  return (
    <View style={styles.group} testID="readiness-ftp">
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        {ftpW !== null && (
          <Tap
            style={styles.clear}
            onPress={() => {
              setText(null);
              setProblem(null);
              store.keep(null);
            }}
            accessibilityRole="button"
            accessibilityLabel={`${t("Clear")}, ${label}`}
            testID="readiness-ftp-clear"
          >
            <Text style={styles.clearText}>{t("Clear")}</Text>
          </Tap>
        )}
      </View>
      <View style={styles.ways} accessibilityRole="radiogroup">
        {(
          [
            ["ftp", t("My FTP")],
            ["twenty", t("20-minute average")],
          ] as const
        ).map(([value, name]) => {
          const chosen = value === way;
          return (
            <Tap
              key={value}
              style={[styles.way, chosen && styles.wayOn]}
              onPress={() => choose(value)}
              accessibilityRole="radio"
              accessibilityLabel={name}
              accessibilityState={{ checked: chosen }}
              testID={`readiness-ftp-${value}`}
            >
              <Text style={[styles.wayText, chosen && styles.wayTextOn]}>{name}</Text>
            </Tap>
          );
        })}
      </View>
      {/* In a row, so the box is as wide as what it holds. */}
      <View style={styles.boxRow}>
        <Pressable
          style={styles.box}
          onPress={() => ref.current?.focus()}
          accessible={false}
        >
          <TextInput
            ref={ref}
            style={styles.input}
            value={shown}
            onChangeText={setText}
            onEndEditing={done}
            accessibilityLabel={way === "ftp" ? label : t("20-minute average")}
            placeholderTextColor={color.textFaint}
            keyboardAppearance={keyboardTone}
            returnKeyType="done"
            keyboardType="number-pad"
            maxLength={3}
            testID="readiness-ftp-input"
          />
          <Text style={styles.unit}>W</Text>
        </Pressable>
      </View>
      <Text style={styles.caption}>
        {way === "twenty"
          ? t("MuW takes {percent}% of it as your FTP.", {
              percent: Math.round(FTP_OF_20_MIN * 100),
            })
          : t("Without it, the bike session goes by feel.")}
      </Text>
      {problem !== null && (
        <Text style={styles.problem} accessibilityLiveRegion="polite">
          {problem}
        </Text>
      )}
    </View>
  );
}

const BOX_BORDER = 1;

const styles = StyleSheet.create({
  group: {
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.group,
    backgroundColor: color.surface,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  label: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.medium,
  },
  clear: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
  },
  clearText: {
    color: color.textMuted,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  ways: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  // Neutral: the yellow belongs to the route (docs/UI.md, «Il tema»).
  way: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: BOX_BORDER,
    borderColor: color.border,
    backgroundColor: color.background,
  },
  wayOn: {
    borderColor: color.text,
  },
  wayText: {
    color: color.textMuted,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  wayTextOn: {
    color: color.text,
  },
  boxRow: {
    flexDirection: "row",
  },
  box: {
    minWidth: 120,
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    borderWidth: BOX_BORDER,
    borderColor: color.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    backgroundColor: color.background,
  },
  input: {
    flexGrow: 1,
    minWidth: 48,
    minHeight: MIN_TAP_SIZE,
    paddingVertical: space.sm,
    fontSize: fontSize.input,
    color: color.text,
  },
  unit: {
    color: color.textMuted,
    fontSize: fontSize.input,
  },
  caption: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.body,
  },
});
