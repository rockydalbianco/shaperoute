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
import { BasketBoard } from "./BasketLive";
import type { BasketUnderWay } from "./basketState";
import type { CourtIndoor } from "./courtIndoor";
import { INDOORS } from "./MatchStart";
import { useRunAwake } from "../navigation/useRunAwake";
import { BasketPlay } from "./play/BasketPlay";
import { courtPlayOn } from "./play/courtPlayOn";
import { PlayFrame } from "./play/PlayFrame";
import { TennisPlay } from "./play/TennisPlay";
import { TennisBoard } from "./TennisLive";
import type { TennisUnderWay } from "./tennisState";
import { changeCourtIndoor, stopCourtIndoor } from "./useCourtIndoor";

/** When its first quarter or set began; null with none begun. */
function firstWhistleOf(match: CourtIndoor["match"]): number | null {
  if (match.sport === "basketball") {
    return match.quarters[0]?.fromMs ?? null;
  }
  return match.sets.find((one) => one.fromMs !== null)?.fromMs ?? null;
}

/**
 * A match of basketball, tennis or padel indoors while it lasts (TASK-552
 * part D1b-A): no GPS, as football's (IndoorMatchScreen). The time from
 * the first whistle, then the board of its sport (BasketBoard,
 * TennisBoard), and «Stop» to hold.
 */
export function CourtIndoorScreen({
  indoor,
  nowMs,
}: {
  indoor: CourtIndoor;
  nowMs: number;
}) {
  const insets = useSafeAreaInsets();
  const { match } = indoor;
  const fromMs = firstWhistleOf(match);
  const colour = color.accent;
  // On the playing screen (part N), the phone awake.
  const play = courtPlayOn();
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
            <HoldButton onHeld={() => stopCourtIndoor()} />
          </View>
        }
      >
        {match.sport === "basketball" ? (
          <BasketPlay
            match={match}
            update={(change) =>
              changeCourtIndoor((before) =>
                before.sport === "basketball" ? change(before) : before,
              )
            }
          />
        ) : (
          <TennisPlay
            match={match}
            update={(change) =>
              changeCourtIndoor((before) =>
                before.sport === "basketball"
                  ? before
                  : change(before as TennisUnderWay),
              )
            }
          />
        )}
      </PlayFrame>
    );
  }
  return (
    <View style={gymStyles.screen} testID="court-indoor">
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
            testID="court-indoor-square"
          />
          <Text style={gymStyles.muted}>{t(INDOORS)}</Text>
        </View>
        <HeroCard colour={colour} style={styles.hero}>
          <Text
            style={styles.clock}
            numberOfLines={1}
            adjustsFontSizeToFit
            accessibilityRole="timer"
            testID="court-indoor-clock"
          >
            {clockLabel(fromMs === null ? 0 : Math.max(0, nowMs - fromMs))}
          </Text>
        </HeroCard>
        {match.sport === "basketball" ? (
          <BasketBoard
            match={match}
            update={(change) =>
              changeCourtIndoor((before) =>
                before.sport === "basketball"
                  ? change(before as BasketUnderWay)
                  : before,
              )
            }
            now={() => Date.now()}
          />
        ) : (
          <TennisBoard
            match={match}
            update={(change) =>
              changeCourtIndoor((before) =>
                before.sport === "basketball"
                  ? before
                  : change(before as TennisUnderWay),
              )
            }
            now={() => Date.now()}
          />
        )}
      </ScrollView>
      <View style={[styles.foot, { paddingBottom: insets.bottom + space.md }]}>
        <HoldButton onHeld={() => stopCourtIndoor()} />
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
