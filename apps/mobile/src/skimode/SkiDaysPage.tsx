import type { Drawing } from "@shaperoute/shared-types";
import { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { dayLabel } from "../activities/activityText";
import { EndSquare } from "../activities/EndHero";
import { t } from "../i18n";
import { durationText } from "../route/runTime";
import { settingsRowFace, useSettingsGroup } from "../settings/settingsGroup";
import { useDrawingsDoor } from "../social/drawingsDoor";
import { useFollowsDoor } from "../social/followsDoor";
import { useHeaderScroll, useUnderHeader } from "../tabs/headerScroll";
import { useTabBarRoom } from "../tabs/tabBarRoom";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { distanceLabel } from "../units/format";
import { useUnits } from "../units/useUnits";
import { Cascade } from "../ui/Cascade";
import { inkOn } from "../ui/tint";
import { Tap } from "../ui/Tap";
import { keepSkiDay, openedSkiDay } from "./openedSkiDay";
import { SkiDayPage } from "./SkiDayPage";
import { SkiSeason } from "./SkiSeason";

/** How many pages of the profile one ask reads at most, looking for days
 * of skiing among the other posts. */
export const PAGES_PER_ASK = 5;

/** The days of skiing among `drawings`, in their order. */
export function skiDaysOf(drawings: readonly Drawing[]): Drawing[] {
  return drawings.filter((drawing) => drawing.activity === "skiing");
}

type Read = {
  /** The account they are of: another's are not these. */
  owner: string;
  days: Drawing[];
  /** The cursor of the next page of the profile; null at the last. */
  next: string | null;
};

type Props = {
  /** No account: a touch on «Log in» goes to «Profile». */
  onLogIn: () => void;
};

/**
 * «Days», the second page of the ski mode (TASK-429 part A, ADR-0357): the
 * account's own days of skiing, the latest first, with the day, the town,
 * the kilometres and the time. They are the posts of the profile with the
 * activity `skiing`. Over them the season (part C, `SkiSeason`); a touch
 * opens the day with «Summary · Map · Runs» (part C, `SkiDayPage`). In the
 * ice blue of the snow (TASK-523 part G5, ADR-0417): the days in one card,
 * as the groups of «Settings», each with the sign of skiing in a square.
 */
export function SkiDaysPage({ onLogIn }: Props) {
  const { account } = useFollowsDoor();
  const { pageOf } = useDrawingsDoor();
  // Kept out of the page: «Map» on a day takes the pages away (TASK-470 D).
  const [opened, setOpenedHere] = useState<Drawing | null>(openedSkiDay);
  const setOpened = (day: Drawing | null) => {
    keepSkiDay(day);
    setOpenedHere(day);
  };
  const units = useUnits();
  const face = useSettingsGroup();
  const headerScroll = useHeaderScroll();
  // Under a floating header the page goes on showing behind it (TASK-469 B3).
  const underHeader = useUnderHeader();
  // The page goes on under the tab bar: its room at the end (TASK-469 B2a).
  const barRoom = useTabBarRoom();
  const owner =
    account.state.status === "signedIn"
      ? (account.state.session.user.public_id ?? null)
      : null;
  const [read, setRead] = useState<Read | null>(null);
  const [asking, setAsking] = useState(false);

  /** Reads pages from `cursor` until it finds a day, or PAGES_PER_ASK. */
  const ask = useCallback(
    async (of: string, cursor: string | null): Promise<Read | null> => {
      const days: Drawing[] = [];
      let next = cursor;
      for (let page = 0; page < PAGES_PER_ASK; page += 1) {
        const outcome = await pageOf(of, next);
        if (outcome === null || outcome.kind !== "ok") {
          return page === 0 ? null : { owner: of, days, next };
        }
        days.push(...skiDaysOf(outcome.value.drawings));
        next = outcome.value.next;
        if (next === null || days.length > 0) {
          break;
        }
      }
      return { owner: of, days, next };
    },
    [pageOf],
  );

  useEffect(() => {
    if (owner === null) {
      return;
    }
    let live = true;
    void ask(owner, null).then((first) => {
      if (live && first !== null) {
        setRead(first);
      }
    });
    return () => {
      live = false;
    };
  }, [ask, owner]);

  const shown = read !== null && read.owner === owner ? read : null;

  function more() {
    if (shown === null || shown.next === null || asking) {
      return;
    }
    const was = shown;
    setAsking(true);
    void ask(was.owner, was.next).then((page) => {
      setAsking(false);
      if (page === null) {
        return;
      }
      setRead((now) => {
        if (now === null || now.owner !== was.owner) {
          return now;
        }
        // A day already shown is not shown twice.
        const seen = new Set(now.days.map((day) => day.id));
        return {
          owner: now.owner,
          days: [...now.days, ...page.days.filter((day) => !seen.has(day.id))],
          next: page.next,
        };
      });
    });
  }

  return (
    <View style={styles.page}>
      <ScrollView
        {...headerScroll}
        style={[styles.page, underHeader]}
        contentContainerStyle={[styles.content, { paddingBottom: space.xxl + barRoom }]}
      >
        <Text style={styles.title} accessibilityRole="header">
          {t("Days@@ski")}
        </Text>
        {owner !== null && <SkiSeason />}
        {owner === null ? (
          <View style={styles.empty}>
            <Text style={styles.line}>{t("Log in to see your days.")}</Text>
            <Tap
              style={styles.button}
              onPress={onLogIn}
              accessibilityRole="button"
              testID="ski-days-log-in"
            >
              <Text style={styles.buttonText}>{t("Log in")}</Text>
            </Tap>
          </View>
        ) : shown === null ? null : shown.days.length === 0 && shown.next === null ? (
          <Text style={[styles.line, styles.empty]}>
            {t("No days on the snow yet.")}
          </Text>
        ) : (
          <>
            <Text style={styles.label} accessibilityRole="header">
              {t("Your days")}
            </Text>
            {/* One card, as a group of «Settings» (TASK-523 C1): its
             * corners hide the first row's line. */}
            <View style={face} testID="ski-days-card">
              <View style={styles.cardRows}>
                <View style={styles.firstLineHidden}>
                  {shown.days.map((day, at) => (
                    <Cascade key={day.id} index={at}>
                      <Tap
                        style={[settingsRowFace(), styles.row]}
                        onPress={() => setOpened(day)}
                        accessibilityRole="button"
                        testID={`ski-day-${day.id}`}
                      >
                        <EndSquare
                          colour={color.sport.snow}
                          activity="skiing"
                          testID={`ski-day-${day.id}-square`}
                        />
                        <View style={styles.rowWords}>
                          <Text style={styles.day}>
                            {day.place === null
                              ? dayLabel(day.started_at)
                              : `${dayLabel(day.started_at)} · ${day.place}`}
                          </Text>
                          <Text style={styles.numbers}>
                            {`${distanceLabel(day.distance_m, units)} · ${durationText(day.duration_s)}`}
                          </Text>
                        </View>
                        <Text style={styles.arrow} importantForAccessibility="no">
                          ›
                        </Text>
                      </Tap>
                    </Cascade>
                  ))}
                </View>
              </View>
            </View>
            {shown.next !== null && (
              <Tap
                style={styles.button}
                onPress={more}
                disabled={asking}
                accessibilityRole="button"
                accessibilityState={{ disabled: asking, busy: asking }}
                testID="ski-days-more"
              >
                <Text style={styles.buttonText}>
                  {t(asking ? "Loading…" : "Show more")}
                </Text>
              </Tap>
            )}
          </>
        )}
      </ScrollView>
      {opened !== null && <SkiDayPage day={opened} onBack={() => setOpened(null)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: color.background,
  },
  content: {
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: space.xxl,
  },
  title: {
    ...font.title,
    color: color.text,
  },
  // The name of the card in the snow's colour where the tone reads it as
  // words, as the names of the groups of «Settings».
  label: {
    ...font.label,
    color: inkOn(color.sport.snow, color.textMuted),
  },
  cardRows: {
    borderRadius: radius.group,
    overflow: "hidden",
  },
  // The first row's line goes under the card's top edge.
  firstLineHidden: {
    marginTop: -StyleSheet.hairlineWidth,
  },
  row: {
    minHeight: MIN_TAP_SIZE + space.md,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  rowWords: {
    flex: 1,
    gap: space.xs / 2,
  },
  arrow: {
    color: color.textMuted,
    fontSize: fontSize.title,
    fontWeight: fontWeight.regular,
  },
  day: {
    ...font.body,
    color: color.text,
  },
  numbers: {
    ...font.small,
    color: color.textMuted,
  },
  empty: {
    gap: space.md,
    paddingTop: space.md,
  },
  line: {
    ...font.body,
    color: color.textMuted,
  },
  button: {
    minHeight: MIN_TAP_SIZE,
    alignSelf: "center",
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
  },
  buttonText: {
    ...font.body,
    color: color.text,
  },
});
