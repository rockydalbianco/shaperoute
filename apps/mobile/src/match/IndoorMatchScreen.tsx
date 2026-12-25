import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EndSquare } from "../activities/EndHero";
import { gymStyles } from "../gym/gymStyles";
import { t } from "../i18n";
import { clockLabel } from "../navigation/freeRun";
import { HoldButton } from "../screens/HoldButton";
import { SPORT_ICONS } from "../sportSigns/sportIcons";
import { color, font, fontSize, fontWeight, space } from "../theme/tokens";
import { HeroCard } from "../ui/HeroCard";
import type { IndoorMatch } from "./indoorMatch";
import { useRunAwake } from "../navigation/useRunAwake";
import { MatchBoard } from "./MatchLive";
import { INDOORS } from "./MatchStart";
import { FootballPlay } from "./play/FootballPlay";
import { PlayFrame } from "./play/PlayFrame";
import { playsOnItsScreen } from "./play/playSports";
import { changeIndoorMatch, stopIndoorMatch } from "./useIndoorMatch";

/**
 * A match indoors while it lasts (TASK-552 part B6b, ADR-0436): no GPS, the
 * phone in a pocket or on the bench. The time from the first whistle, then
 * the halves, the whistle and the four taps of any match (MatchBoard), and
 * «Stop» to hold, as a swim in a pool (pool/PoolSwimScreen.tsx).
 */
export function IndoorMatchScreen({
  indoor,
  nowMs,
}: {
  indoor: IndoorMatch;
  nowMs: number;
}) {
  const insets = useSafeAreaInsets();
  const { match } = indoor;
  const fromMs = match.halves[0]?.fromMs ?? null;
  const colour = color.accent;
  // On the playing screen (part N2), the phone awake.
  const play = playsOnItsScreen(match.sport);
  useRunAwake(play);
  if (play) {
    return (
      <PlayFrame
        sport={match.sport}
        time={clockLabel(fromMs === null ? 0 : Math.max(0, nowMs - fromMs))}
        note={t(INDOORS)}
        insets={insets}
        foot={
          <View style={styles.stop}>
            <HoldButton onHeld={() => stopIndoorMatch()} />
          </View>
        }
      >
        <FootballPlay
          match={match}
          update={(change) => changeIndoorMatch((before) => change(before))}
        />
      </PlayFrame>
    );
  }
  return (
    <View style={gymStyles.screen} testID="indoor-match">
      <ScrollView
        contentContainerStyle={[
          gymStyles.content,
          { paddingTop: insets.top + space.lg, paddingBottom: space.xl },
        ]}
      >
        <View style={styles.sport}>
          <EndSquare
            colour={colour}
            source={SPORT_ICONS[match.sport]}
            testID="indoor-match-square"
          />
          <Text style={gymStyles.muted}>{t(INDOORS)}</Text>
        </View>
        <HeroCard colour={colour} style={styles.hero} testID="indoor-match-hero">
          <Text
            style={styles.clock}
            numberOfLines={1}
            adjustsFontSizeToFit
            accessibilityRole="timer"
            testID="indoor-clock"
          >
            {clockLabel(fromMs === null ? 0 : Math.max(0, nowMs - fromMs))}
          </Text>
        </HeroCard>
        <MatchBoard
          match={match}
          update={(change) => changeIndoorMatch((before) => change(before))}
          now={() => Date.now()}
        />
      </ScrollView>
      <View style={[styles.foot, { paddingBottom: insets.bottom + space.md }]}>
        <HoldButton onHeld={() => stopIndoorMatch()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sport: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "center",
    gap: space.sm,
  },
  hero: {
    alignSelf: "stretch",
    alignItems: "center",
    paddingVertical: space.xl,
  },
  clock: {
    color: color.text,
    fontSize: fontSize.display * 2 - space.md,
    fontWeight: fontWeight.bold,
    letterSpacing: font.display.letterSpacing,
    fontVariant: ["tabular-nums"],
  },
  stop: {
    alignItems: "center",
  },
  foot: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.border,
  },
});
