import type { MatchSport } from "@shaperoute/shared-types";
import { useContext, useState } from "react";
import {
  AccessibilityInfo,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { useCurrentOwner } from "../../account/currentOwner";
import { t } from "../../i18n";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../../theme/tokens";
import { Tap } from "../../ui/Tap";
import { pageStyles } from "../matchPageStyles";
import { FORMATIONS, type Spot } from "./formations";
import { LineupPitch } from "./LineupPitch";
import { LineupRoster } from "./LineupRoster";
import { exchanged, type Lineup, moved, withFormation, withName } from "./lineupState";
import { loadLineup, saveLineup } from "./lineupStore";

/**
 * «Lineup» in «Matches» of football and five-a-side (TASK-579 part A1): a
 * row that opens the pitch over the whole screen, where no swipe between
 * the pages can take a player's finger.
 */
export function LineupEntry({ sport }: { sport: MatchSport }) {
  const [open, setOpen] = useState(false);
  const insets = useContext(SafeAreaInsetsContext);
  const owner = useCurrentOwner();
  const close = () => setOpen(false);
  return (
    <>
      <Tap
        style={[pageStyles.card, styles.entry]}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t("Lineup")}
        testID="lineup-open"
      >
        <Text style={[pageStyles.cardTitle, styles.grow]}>{t("Lineup")}</Text>
        <Text style={pageStyles.muted}>›</Text>
      </Tap>
      <Modal
        visible={open}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={close}
        supportedOrientations={["portrait"]}
      >
        <View style={[styles.page, { paddingTop: insets?.top ?? 0 }]}>
          <View style={styles.bar}>
            <Text style={[styles.title, styles.grow]} accessibilityRole="header">
              {t("Lineup")}
            </Text>
            <Tap
              style={styles.button}
              onPress={close}
              accessibilityRole="button"
              testID="lineup-done"
            >
              <Text style={styles.buttonText}>{t("Done")}</Text>
            </Tap>
          </View>
          <LineupEditor
            // Another account has its own lineup.
            key={`${sport}-${owner ?? ""}`}
            sport={sport}
            bottom={insets?.bottom ?? 0}
          />
        </View>
      </Modal>
    </>
  );
}

function LineupEditor({ sport, bottom }: { sport: MatchSport; bottom: number }) {
  const [lineup, setLineup] = useState(() => loadLineup(sport));
  // The place on the pitch a touch picked, waiting for where to put it.
  const [picked, setPicked] = useState<number | null>(null);
  // What the last touch did; null shows how it works.
  const [said, setSaid] = useState<string | null>(null);

  const nameOf = (shirt: number) =>
    lineup.names[shirt].trim() || t("No. {number}", { number: shirt + 1 });
  const at = (place: number) => nameOf(lineup.order[place]);

  function say(text: string) {
    setSaid(text);
    AccessibilityInfo.announceForAccessibility(text);
  }

  function change(next: Lineup, text: string | null = null) {
    setLineup(next);
    saveLineup(sport, next);
    setPicked(null);
    if (text === null) {
      setSaid(null);
    } else {
      say(text);
    }
  }

  function swap(a: number, b: number) {
    change(exchanged(lineup, a, b), t("{a} and {b} swapped", { a: at(a), b: at(b) }));
  }

  function touch(place: number) {
    if (picked === null) {
      setPicked(place);
    } else if (picked === place) {
      setPicked(null);
    } else {
      swap(picked, place);
    }
  }

  function touchSpot(spot: Spot) {
    if (picked !== null) {
      change(moved(lineup, picked, spot));
    }
  }

  function bringOn(place: number) {
    if (picked === null) {
      say(t("First tap who goes off."));
      return;
    }
    change(
      exchanged(lineup, picked, place),
      t("{a} on, {b} off", { a: at(place), b: at(picked) }),
    );
  }

  function rename(shirt: number, name: string) {
    const next = withName(lineup, shirt, name);
    setLineup(next);
    saveLineup(sport, next);
  }

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingBottom: bottom + space.xl }]}
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      testID="lineup-page"
    >
      <Text style={pageStyles.label}>{t("Formation")}</Text>
      <View style={styles.formations} accessibilityRole="radiogroup">
        {FORMATIONS[sport].map((formation) => {
          const chosen = formation === lineup.formation;
          return (
            <Tap
              key={formation}
              style={[styles.button, chosen && styles.chosen]}
              onPress={() => change(withFormation(lineup, sport, formation))}
              accessibilityRole="radio"
              accessibilityLabel={formation}
              accessibilityState={{ checked: chosen }}
              testID={`lineup-formation-${formation}`}
            >
              <Text style={[styles.buttonText, chosen && styles.chosenText]}>
                {formation}
              </Text>
            </Tap>
          );
        })}
      </View>
      <LineupPitch
        sport={sport}
        lineup={lineup}
        nameOf={nameOf}
        picked={picked}
        onTouch={touch}
        onSpot={touchSpot}
        onMove={(place, spot) => change(moved(lineup, place, spot))}
        onSwap={swap}
      />
      <Text style={styles.note} testID="lineup-said">
        {said ?? t("Drag a player, or tap one and then tap a spot.")}
      </Text>
      <Tap
        style={[styles.button, styles.reset]}
        onPress={() => change(withFormation(lineup, sport, lineup.formation))}
        accessibilityRole="button"
        testID="lineup-reset"
      >
        <Text style={styles.buttonText}>{t("Reset positions")}</Text>
      </Tap>
      <LineupRoster sport={sport} lineup={lineup} onName={rename} onBringOn={bringOn} />
      <Text style={styles.note}>{t("Your lineup stays on this phone.")}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  entry: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
  },
  grow: {
    flex: 1,
  },
  page: {
    flex: 1,
    backgroundColor: color.background,
  },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  title: {
    ...font.heading,
    color: color.text,
  },
  content: {
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
  formations: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  button: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  chosen: {
    borderColor: color.text,
    backgroundColor: color.text,
  },
  chosenText: {
    color: color.background,
  },
  reset: {
    alignSelf: "flex-start",
  },
  note: {
    ...font.small,
    color: color.textMuted,
  },
});
