import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { planDistance } from "../gym/planUnits";
import { paceText } from "../gym/runPace";
import { t } from "../i18n";
import { CategoryPage } from "../stretch/CategoryPage";
import { categoryName } from "../stretch/categoryText";
import { color, font, fontSize, fontWeight, radius, space } from "../theme/tokens";
import { IconSquare } from "../ui/IconSquare";
import { Tap } from "../ui/Tap";
import { PracticePage } from "../yoga/PracticePage";
import { practiceName } from "../yoga/practiceText";
import type { SessionRow } from "./sessionRules";

type Props = {
  rows: readonly SessionRow[];
  /** The colour of the word of the day, for the sports' squares. */
  hue: string;
};

/** What a row opens: a stretching category or a yoga practice, by key. */
type Opened = { kind: "stretch" | "yoga"; key: string } | null;

/** The title of a row. */
function titleOf(row: SessionRow): string {
  switch (row.kind) {
    case "run":
      return t("Run");
    case "gym":
      return t("Gym");
    case "stretch":
      return t("Stretching");
    case "yoga":
      return t("Yoga");
  }
}

/** What to do, under the title. */
export function detailOf(row: SessionRow): string {
  switch (row.kind) {
    case "run":
      if (row.plan === "repeats") {
        const distance = planDistance(row.repM);
        return row.paceS === null
          ? t("{reps} × {distance} fast, 2 min easy between", {
              reps: row.reps,
              distance,
            })
          : t("{reps} × {distance} at {pace}, 2 min easy between", {
              reps: row.reps,
              distance,
              pace: paceText(row.paceS),
            });
      }
      return row.paceS === null
        ? t("{minutes} min easy, at a pace you can talk at", { minutes: row.minutes })
        : t("{minutes} min easy at {pace}", {
            minutes: row.minutes,
            pace: paceText(row.paceS),
          });
    case "gym":
      return row.plan === "asPlanned"
        ? t("As planned")
        : row.plan === "lighter"
          ? t("One set less per exercise, last time's weight")
          : t("Rest today");
    case "stretch":
      return categoryName(row.category);
    case "yoga":
      return practiceName(row.practice) ?? "";
  }
}

const SIGN: Readonly<Record<SessionRow["kind"], string>> = {
  run: "🏃",
  gym: "🏋️",
  stretch: "🤸",
  yoga: "🧘",
};

/**
 * «Today's session» on the page «Ready today?» (TASK-603 part C1): a row a
 * sport of the last weeks, then on the easy days the stretching or the
 * yoga. A touch on these opens their page (`stretch/CategoryPage`,
 * `yoga/PracticePage`), each in its own sheet over this page: «Start»
 * there keeps the session as everywhere in MuW, and closing it comes back
 * here. Nothing when there is nothing to suggest.
 */
export function SessionOfDay({ rows, hue }: Props) {
  const [opened, setOpened] = useState<Opened>(null);
  if (rows.length === 0) return null;
  return (
    <>
      <Text style={styles.section}>{t("Today's session")}</Text>
      <View style={styles.group} testID="readiness-session">
        {rows.map((row, at) => {
          const tint =
            row.kind === "stretch"
              ? color.stretch.sports
              : row.kind === "yoga"
                ? color.stretch.body
                : hue;
          const title = titleOf(row);
          const detail = detailOf(row);
          const body = (
            <>
              <IconSquare colour={tint}>
                <Text style={styles.sign}>{SIGN[row.kind]}</Text>
              </IconSquare>
              <View style={styles.middle}>
                <Text style={styles.title}>{title}</Text>
                <Text style={styles.detail}>{detail}</Text>
              </View>
            </>
          );
          const key = `${row.kind}-${at}`;
          const style = [styles.row, at > 0 && styles.rowAfter];
          if (row.kind === "stretch" || row.kind === "yoga") {
            const target =
              row.kind === "stretch"
                ? { kind: "stretch" as const, key: row.category }
                : { kind: "yoga" as const, key: row.practice };
            return (
              <Tap
                key={key}
                style={style}
                onPress={() => setOpened(target)}
                accessibilityRole="button"
                accessibilityLabel={`${title}, ${detail}`}
                testID={`readiness-session-${row.kind}`}
              >
                {body}
                <Text style={styles.chevron}>›</Text>
              </Tap>
            );
          }
          return (
            <View
              key={key}
              style={style}
              accessible
              accessibilityLabel={`${title}, ${detail}`}
              testID={`readiness-session-${row.kind}`}
            >
              {body}
            </View>
          );
        })}
      </View>
      {opened?.kind === "stretch" && (
        <CategoryPage categoryKey={opened.key} onClose={() => setOpened(null)} />
      )}
      {opened?.kind === "yoga" && (
        <PracticePage practiceKey={opened.key} onClose={() => setOpened(null)} />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  section: {
    ...font.label,
    textTransform: "uppercase",
    color: color.textMuted,
    marginTop: space.sm,
  },
  group: {
    padding: space.lg,
    borderRadius: radius.group,
    backgroundColor: color.surface,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  rowAfter: {
    marginTop: space.lg,
  },
  sign: {
    fontSize: fontSize.body,
  },
  middle: {
    flex: 1,
    gap: space.xs,
  },
  title: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  detail: {
    color: color.textMuted,
    fontSize: fontSize.detail,
  },
  chevron: {
    color: color.textMuted,
    fontSize: fontSize.heading,
  },
});
