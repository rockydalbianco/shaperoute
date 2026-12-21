import type {
  Drawing,
  SkiSeason as Season,
  SkiSeasonDay,
  SkiSeasonDays,
} from "@shaperoute/shared-types";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { seasonOf } from "../api/skiSeason";
import { daysByResort, seasonResortsOf } from "../api/skiSeasonDays";
import { t, tLater } from "../i18n";
import { useSettingsGroup } from "../settings/settingsGroup";
import { sendShares, useNotesVersion, waitingShares } from "../ski/dayNotesStore";
import { useDrawingsDoor } from "../social/drawingsDoor";
import { useFollowsDoor } from "../social/followsDoor";
import { useHeaderScroll, useUnderHeader } from "../tabs/headerScroll";
import { useTabBarRoom } from "../tabs/tabBarRoom";
import { color, font, MIN_TAP_SIZE, radius, space } from "../theme/tokens";
import { Cascade } from "../ui/Cascade";
import { inkOn } from "../ui/tint";
import { Tap } from "../ui/Tap";
import { keepSkiDay, openedSkiDay } from "./openedSkiDay";
import { daysLine, SeasonMap } from "./SeasonMap";
import { SkiDayPage } from "./SkiDayPage";
import { SkiDayRow } from "./SkiDayRow";
import { SkiDaysMonth } from "./SkiDaysMonth";
import { SkiEveningsBoard } from "./SkiEveningsBoard";
import { SkiSeason } from "./SkiSeason";

/** The three ways to see the days. */
export type DaysView = "list" | "month" | "resorts";

/** In English: shown with `t()`. */
const VIEWS: readonly { key: DaysView; label: string }[] = [
  { key: "list", label: tLater("List") },
  { key: "month", label: tLater("Month") },
  { key: "resorts", label: tLater("Resorts") },
];

/** The days of `resortId`, or all of them. */
export function daysAt(
  days: readonly SkiSeasonDay[],
  resortId: string | null,
): SkiSeasonDay[] {
  return resortId === null
    ? [...days]
    : days.filter((day) => day.resort?.id === resortId);
}

type Props = {
  /** No account: a touch on «Log in» goes to «Profile». */
  onLogIn: () => void;
  /** Today, on the phone's clock: the tests give theirs. */
  today?: Date;
};

/**
 * «Days», the second page of the ski mode (TASK-429 part A, ADR-0357; since
 * TASK-549 part D, ADR-0433, the user's choice 1 of 2026-12-03): the season
 * (`SkiSeason`), then the map of where one skied (`SeasonMap`), then every
 * day of skiing of the season, published or not (GET /me/ski-days), as a
 * list, a month or by resort. A touch on a resort of the map stops the list
 * at its days. A day with a post opens with «Summary · Map · Runs» and its
 * photos (`SkiDayPage`). In the ice blue of the snow (TASK-523 part G5).
 */
export function SkiDaysPage({ onLogIn, today = new Date() }: Props) {
  const { account } = useFollowsDoor();
  const { skiDaysOf, skiDayDrawingOf, shareSkiNotesOf, unshareSkiNotesOf } =
    useDrawingsDoor();
  // Kept out of the page: «Map» on a day takes the pages away (TASK-470 D).
  const [opened, setOpenedHere] = useState<Drawing | null>(openedSkiDay);
  const setOpened = (day: Drawing | null) => {
    keepSkiDay(day);
    setOpenedHere(day);
  };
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
  const { from, to } = seasonOf(today);
  const [season, setSeason] = useState<Season | null>(null);
  const [read, setRead] = useState<{
    owner: string;
    days: SkiSeasonDays | "failed";
  } | null>(null);
  const [view, setView] = useState<DaysView>("list");
  const [resort, setResort] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  // The answer is kept only for the account that asked.
  const load = useCallback(
    (of: string) => {
      void (skiDaysOf?.(from, to) ?? Promise.resolve(null)).then((answer) => {
        setRead((now) =>
          now !== null && now.owner !== of
            ? now
            : { owner: of, days: answer ?? "failed" },
        );
      });
    },
    [from, skiDaysOf, to],
  );

  useEffect(() => {
    if (owner !== null) {
      load(owner);
    }
  }, [load, owner]);

  function open(day: SkiSeasonDay) {
    const post = day.post;
    if (post === null || opening !== null || skiDayDrawingOf === undefined) {
      return;
    }
    setOpening(post.id);
    void skiDayDrawingOf(post.id).then((drawing) => {
      setOpening(null);
      if (drawing !== null) {
        setOpened(drawing);
      }
    });
  }

  const shown = read !== null && read.owner === owner ? read.days : null;
  const days = shown === null || shown === "failed" ? [] : shown.days;
  // The same list while the season stays: the map's page is not built
  // again at every touch (TASK-557 part D).
  const resorts = useMemo(() => seasonResortsOf(season), [season]);
  const listed = daysAt(days, resort);

  // The season's days the server has: the shared notes still waiting go
  // now (TASK-549 part G); the evenings' board sees them land.
  const savedKeys =
    shown === null || shown === "failed" ? null : days.map((d) => d.key);
  const savedJoined = savedKeys?.join("|") ?? null;
  useEffect(() => {
    if (
      savedJoined === null ||
      shareSkiNotesOf === undefined ||
      unshareSkiNotesOf === undefined
    ) {
      return;
    }
    const only = new Set(savedJoined.split("|"));
    if (!waitingShares().some((key) => only.has(key))) {
      return;
    }
    void sendShares({ share: shareSkiNotesOf, unshare: unshareSkiNotesOf }, only);
  }, [savedJoined, shareSkiNotesOf, unshareSkiNotesOf]);
  // The opened day among the season's: its key finds its rating and
  // après-ski (TASK-549 part E), also when «Days» is built again.
  const openedKey =
    opened === null ? undefined : days.find((day) => day.post?.id === opened.id)?.key;

  // The rows keep one «open» while «Days» is built again: a row draws again
  // only when its own day changes (TASK-557 part D).
  const opens = useRef(open);
  useEffect(() => {
    opens.current = open;
  });
  const openDay = useCallback((day: SkiSeasonDay) => opens.current(day), []);

  function rows(of: readonly SkiSeasonDay[], testID: string) {
    // One card, as a group of «Settings» (TASK-523 C1): its corners hide
    // the first row's line.
    return (
      <View style={face} testID={testID}>
        <View style={styles.cardRows}>
          <View style={styles.firstLineHidden}>
            {of.map((day, at) => (
              <Cascade key={day.key} index={at}>
                <SkiDayRow day={day} onOpen={day.post === null ? undefined : openDay} />
              </Cascade>
            ))}
          </View>
        </View>
      </View>
    );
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
        {owner !== null && <SkiSeason today={today} onSeason={setSeason} days={days} />}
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
        ) : shown === null ? null : shown === "failed" ? (
          <View style={styles.empty}>
            <Text style={styles.line}>{t("Your days could not load.")}</Text>
            <Tap
              style={styles.button}
              onPress={() => {
                setRead(null);
                load(owner);
              }}
              accessibilityRole="button"
              testID="ski-days-again"
            >
              <Text style={styles.buttonText}>{t("Try again")}</Text>
            </Tap>
          </View>
        ) : days.length === 0 ? (
          <Text style={[styles.line, styles.empty]}>
            {t("No days on the snow yet.")}
          </Text>
        ) : (
          <>
            <SeasonMap
              resorts={resorts}
              days={season?.days ?? days.length}
              verticalM={season?.vertical_m ?? 0}
              chosen={resort}
              onChoose={(id) => {
                setResort(id);
                setView("list");
              }}
            />
            <View style={styles.views} accessibilityRole="tablist">
              {VIEWS.map(({ key, label }) => {
                const on = key === view;
                return (
                  <Pressable
                    key={key}
                    style={[styles.tab, on && styles.tabOn]}
                    onPress={() => setView(key)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: on }}
                    testID={`ski-days-${key}`}
                  >
                    <Text style={[styles.tabText, on && styles.tabTextOn]}>
                      {t(label)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {view === "list" && (
              <>
                <Text style={styles.label} accessibilityRole="header">
                  {resort === null
                    ? t("Your days")
                    : (listed[0]?.resort?.name ?? t("Your days"))}
                </Text>
                {rows(listed, "ski-days-card")}
              </>
            )}
            {view === "month" && (
              <SkiDaysMonth
                days={days}
                from={from}
                to={to}
                today={today}
                onOpen={open}
              />
            )}
            {view === "resorts" &&
              daysByResort(days).map((group) => (
                <View key={group.id ?? ""} style={styles.group}>
                  <Text style={styles.label} accessibilityRole="header">
                    {group.name ?? t("No resort")}
                  </Text>
                  <Text style={styles.small}>
                    {daysLine(group.days.length, group.verticalM)}
                  </Text>
                  {rows(group.days, `ski-days-resort-${group.id ?? "none"}`)}
                </View>
              ))}
          </>
        )}
        {owner !== null && shown !== null && shown !== "failed" && (
          <SeasonEveningsBoard from={from} to={to} />
        )}
      </ScrollView>
      {opened !== null && (
        <SkiDayPage day={opened} dayKey={openedKey} onBack={() => setOpened(null)} />
      )}
    </View>
  );
}

/**
 * The evenings' board, asked again each time a shared rating or après-ski
 * reaches the server, also one shared on a day's page while «Days» stays
 * open (TASK-549 part G): a day leaves the shares waiting once it landed.
 * Only this part draws again on the notes, not the rows.
 */
function SeasonEveningsBoard({ from, to }: { from: string; to: string }) {
  useNotesVersion();
  const waiting = waitingShares().join("|");
  const before = useRef(waiting);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    const now = new Set(waiting.split("|"));
    const landed =
      before.current !== "" && before.current.split("|").some((key) => !now.has(key));
    before.current = waiting;
    if (landed) {
      setTurn((n) => n + 1);
    }
  }, [waiting]);
  return <SkiEveningsBoard from={from} to={to} turn={turn} />;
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
  small: {
    ...font.small,
    color: color.textMuted,
  },
  group: {
    gap: space.sm,
  },
  cardRows: {
    borderRadius: radius.group,
    overflow: "hidden",
  },
  // The first row's line goes under the card's top edge.
  firstLineHidden: {
    marginTop: -StyleSheet.hairlineWidth,
  },
  // As «Summary · Map · Runs» of a day (SkiDaySections), with the snow's
  // colour on the one on screen.
  views: {
    flexDirection: "row",
    gap: space.xs,
    padding: space.xs,
    borderRadius: radius.pill,
    backgroundColor: color.surface,
  },
  tab: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
  },
  tabOn: {
    backgroundColor: color.sport.snow,
  },
  tabText: {
    ...font.body,
    color: color.textMuted,
  },
  // On the sport's colour, the page's: as the sign in its square.
  tabTextOn: {
    color: color.background,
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
