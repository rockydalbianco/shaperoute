import {
  type ReactNode,
  type Ref,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Animated, Easing, ScrollView, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { startCategorySession } from "../stretchSport/StretchSessionHost";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
  tracking,
} from "../theme/tokens";
import { TourScrollContext } from "../tour/tourParts";
import { Tap } from "../ui/Tap";
import { useReduceMotion } from "../ui/useReduceMotion";
import { stretchingCourses } from "../yoga/courses";
import { CoursesPage } from "../yoga/CoursesPage";
import type { Category, CategoryGroup } from "./categories";
import { CategoryPage } from "./CategoryPage";
import { MOMENT_ICONS, SPORT_ICONS } from "./categoryIcons";
import {
  categoriesOf,
  categoryName,
  GROUPS,
  lengthsLine,
  pairOf,
  SPORT_NAMES,
} from "./categoryText";
import { CategoryTile, facesOf } from "./CategoryTile";
import { category, compose } from "./compose";
import type { Exercise } from "./exercises";
import { jumpTo } from "./groupJump";
import { MyRoutines } from "./MyRoutines";
import { choiceFor, useChoices } from "./stretchChoices";
import { StretchWeek } from "./StretchWeek";
import { todayCategory } from "./today";
import { TodayCard } from "./TodayCard";
import { useOpenedDay } from "./useOpenedDay";
import { type StretchWeek as Week, useStretchWeek } from "./useStretchWeek";

/** How long each part of the home takes to come in, and how far apart. */
export const ENTER_MS = 320;
export const ENTER_GAP_MS = 70;

/**
 * What of the home is drawn (TASK-526 part B, ADR-0421): all of it in
 * «Draw», as always; in the Stretching mode «today» on the page «Today»
 * and «routines» on the page «Routines».
 */
export type HomePart = "all" | "today" | "routines";

type Props = {
  /** The moment «Today» is asked for; now, unless a test says. */
  now?: Date;
  /** For the tests: the API asked with this instead of `fetch`. */
  fetchFn?: typeof fetch;
  /** What of the home is drawn; all of it unless the mode says. */
  part?: HomePart;
  /** Over the routine of «Today», under the week: the course in progress
   * of the mode's «Today». */
  over?: ReactNode;
  /** Under «My routines», once the week is read (null until then and for
   * whoever is not signed in): the last session of the mode's «Today». */
  under?: (week: Week | null) => ReactNode;
};

/** The style of a part coming in: up from below, from clear. */
function coming(part: Animated.Value) {
  return {
    opacity: part,
    transform: [
      {
        translateY: part.interpolate({
          inputRange: [0, 1],
          outputRange: [space.lg, 0],
        }),
      },
    ],
  };
}

/** A group's title in its colour, with what it holds beside it. `ref` is
 * the view a shortcut scrolls the page to. */
function GroupTitle({
  group,
  ref,
}: {
  group: (typeof GROUPS)[number];
  ref: Ref<View>;
}) {
  return (
    <View ref={ref} collapsable={false} style={styles.groupTitle}>
      <Text
        style={[styles.groupName, { color: color.stretch[group.key] }]}
        accessibilityRole="header"
      >
        {t(group.title)}
      </Text>
      <Text style={styles.groupHint}>{t(group.hint)}</Text>
    </View>
  );
}

/**
 * The stretching home (TASK-520, ADR-0415), in «Draw» for the sport
 * «Stretching», in place of the three routines of before: «Today» with the
 * routine for this moment, then every category by group — the body's
 * areas, the moments of the day, the sports with their before and after,
 * intimacy, and the rest. Each group has a colour of its own
 * (`color.stretch`); the figure in a typical pose is a category's icon. A
 * tile opens the category's page. Over «Today», for whoever is signed in,
 * the week: the days with a session and their minutes. The parts come in one after the other;
 * with «Reduce Motion» on they are there at once.
 *
 * Under «Today», a row of shortcuts, one for each group with its colour:
 * a touch scrolls the page of «Draw» down to that group (`jumpTo`).
 *
 * The routines someone made (TASK-466 part E, «My routines») go between
 * «Today» and the groups.
 *
 * In the Stretching mode (TASK-526 part B, ADR-0421) the home is split in
 * two pages by `part`: «today» is the week, the routine of the moment and
 * «My routines»; «routines» is the shortcuts, the groups and the courses.
 * Only the part drawn asks the API for the week.
 */
export function StretchHome({ now, fetchFn, part = "all", over, under }: Props) {
  const reduced = useReduceMotion();
  const [open, setOpen] = useState<string | null>(null);
  const today = part !== "routines";
  const groups = part !== "today";

  const [entered] = useState(() => GROUPS.map(() => new Animated.Value(0)));
  const [first] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const parts = groups ? [first, ...entered] : [first];
    if (reduced) {
      parts.forEach((one) => one.setValue(1));
      return;
    }
    const arriving = Animated.stagger(
      ENTER_GAP_MS,
      parts.map((one) =>
        Animated.timing(one, {
          toValue: 1,
          duration: ENTER_MS,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ),
    );
    arriving.start();
    return () => arriving.stop();
  }, [entered, first, groups, reduced]);

  return (
    <View style={styles.home} testID="stretch-home">
      {today && (
        <TodayPart
          titled={part === "all"}
          now={now}
          fetchFn={fetchFn}
          first={first}
          over={over}
          under={under}
          onOpen={setOpen}
        />
      )}
      {groups && (
        <GroupsPart
          first={first}
          entered={entered}
          reduced={reduced}
          onOpen={setOpen}
        />
      )}
      {open !== null && (
        <CategoryPage key={open} categoryKey={open} onClose={() => setOpen(null)} />
      )}
    </View>
  );
}

/** The week, the routine for this moment with «Start», «My routines». */
function TodayPart({
  titled,
  now,
  fetchFn,
  first,
  over,
  under,
  onOpen,
}: {
  /** «TODAY» on the card: not under the page title «Today» of the mode. */
  titled: boolean;
  now?: Date;
  fetchFn?: typeof fetch;
  first: Animated.Value;
  over?: ReactNode;
  under?: (week: Week | null) => ReactNode;
  onOpen: (key: string) => void;
}) {
  const choices = useChoices();
  // The proposal of the moment the home was opened: it does not change
  // under the finger at ten o'clock sharp. It does once the week is read,
  // when a sport was done in the last hours (part D2), and on coming back
  // to the app on another day (TASK-571 part B).
  const opened = useOpenedDay(now);
  const week = useStretchWeek(opened, fetchFn);
  const last = week?.last ?? null;
  const today = useMemo(() => category(todayCategory(opened, last)), [opened, last]);
  const routine = compose(today, choiceFor(today, choices));
  return (
    <>
      {week !== null && (
        <StretchWeek
          week={week}
          today={(opened.getDay() + 6) % 7}
          tint={color.stretch.more}
        />
      )}
      {over}
      <Animated.View style={coming(first)}>
        <TodayCard
          of={today}
          routine={routine}
          tint={color.stretch[today.group]}
          titled={titled}
          onStart={() =>
            startCategorySession(today.key, routine.choice.minutes, routine.exercises)
          }
          onSee={() => onOpen(today.key)}
        />
      </Animated.View>
      <MyRoutines fetchFn={fetchFn} />
      {under?.(week)}
    </>
  );
}

/** The shortcuts, every category by group, the courses that are
 * stretching too. */
function GroupsPart({
  first,
  entered,
  reduced,
  onOpen,
}: {
  first: Animated.Value;
  entered: readonly Animated.Value[];
  reduced: boolean;
  onOpen: (key: string) => void;
}) {
  // The page this home scrolls in, and each group's title on it: a
  // shortcut brings one to the top.
  const page = useContext(TourScrollContext);
  const titles = useRef<Partial<Record<CategoryGroup, View | null>>>({});

  const tile = (
    of: Category,
    title: string,
    detail: string,
    wide = false,
    face?: Exercise,
  ) => (
    <CategoryTile
      key={of.key}
      of={of}
      face={face}
      title={title}
      detail={detail}
      tint={color.stretch[of.group]}
      icon={MOMENT_ICONS[of.key] ?? SPORT_ICONS[pairOf(of.key)?.of ?? ""]}
      onPress={() => onOpen(of.key)}
      wide={wide}
      testID={`stretch-tile-${of.key}`}
    />
  );
  const plain = (group: CategoryGroup) =>
    categoriesOf(group).map((of) => (
      <View key={of.key} style={styles.third}>
        {tile(of, categoryName(of.key), lengthsLine(of))}
      </View>
    ));
  const whens = `${t("Before")} · ${t("After")}`;
  // One tile for each sport, on its «After», each with a figure of its own.
  const sports = Object.keys(SPORT_NAMES).map((sport) => category(`${sport}_after`));
  const sportFaces = facesOf(sports);

  return (
    <>
      {/* The shortcuts to the groups: far down a long page, one touch away. */}
      <Animated.View style={coming(first)}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}
          testID="stretch-shortcuts"
        >
          {GROUPS.map((group) => (
            <Tap
              key={group.key}
              style={styles.shortcut}
              onPress={() => {
                void jumpTo(page, titles.current[group.key] ?? null, !reduced);
              }}
              accessibilityRole="button"
              accessibilityLabel={t(group.title)}
              testID={`stretch-shortcut-${group.key}`}
            >
              <View
                style={[styles.dot, { backgroundColor: color.stretch[group.key] }]}
              />
              <Text style={styles.shortcutName}>{t(group.title)}</Text>
            </Tap>
          ))}
        </ScrollView>
      </Animated.View>

      {GROUPS.map((group, i) => (
        <Animated.View key={group.key} style={[styles.group, coming(entered[i])]}>
          <GroupTitle
            group={group}
            ref={(view) => {
              titles.current[group.key] = view;
            }}
          />
          {group.key === "moments" ? (
            // A row that scrolls to the side: the seven moments of the day.
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.row}
            >
              {categoriesOf("moments").map((of) => (
                <View key={of.key} style={styles.moment}>
                  {tile(of, categoryName(of.key), lengthsLine(of))}
                </View>
              ))}
            </ScrollView>
          ) : group.key === "sports" ? (
            // One tile for each sport: its «Before» and «After» are inside.
            <View style={styles.grid}>
              {sports.map((of, n) => (
                <View key={of.key} style={styles.half}>
                  {tile(
                    of,
                    t(SPORT_NAMES[pairOf(of.key)?.of ?? ""]),
                    whens,
                    false,
                    sportFaces[n],
                  )}
                </View>
              ))}
            </View>
          ) : group.key === "intimacy" ? (
            // One wide card for the two: «Before» and «After» are inside.
            tile(
              category("intimacy_before"),
              t("Intimacy"),
              `${whens} · ${lengthsLine(category("intimacy_before"))}`,
              true,
            )
          ) : (
            <View style={styles.grid}>{plain(group.key)}</View>
          )}
        </Animated.View>
      ))}

      {/* The four yoga courses that are stretching too (TASK-531 part C):
          their days are saved as stretching, their progress is the one of
          the Yoga mode. */}
      <View testID="stretch-courses">
        <CoursesPage courses={stretchingCourses()} />
      </View>

      <Text style={styles.stop}>{t("Stop if it hurts.")}</Text>
    </>
  );
}

const styles = StyleSheet.create({
  home: {
    gap: space.xl,
  },
  group: {
    gap: space.md,
  },
  groupTitle: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: space.sm,
  },
  groupName: {
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
    letterSpacing: tracking.heading,
  },
  groupHint: {
    flex: 1,
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -space.xs,
    rowGap: space.sm,
  },
  third: {
    width: "33.333%",
    paddingHorizontal: space.xs,
  },
  half: {
    width: "50%",
    paddingHorizontal: space.xs,
  },
  row: {
    gap: space.sm,
  },
  moment: {
    width: 132,
  },
  shortcut: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  dot: {
    width: space.sm,
    height: space.sm,
    borderRadius: radius.pill,
  },
  shortcutName: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  stop: {
    color: color.textFaint,
    fontSize: fontSize.small,
    textAlign: "center",
  },
});
