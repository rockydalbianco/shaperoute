import type { SkiSeasonDay } from "@shaperoute/shared-types";
import { memo, useState } from "react";
import { Image, type ImageSourcePropType, StyleSheet, Text, View } from "react-native";

import { dayLabel } from "../activities/activityText";
import { EndSquare } from "../activities/EndHero";
import { isPublished } from "../api/skiSeasonDays";
import { t, tPlural } from "../i18n";
import { appLanguage } from "../i18n/language";
import { durationText } from "../route/runTime";
import { speedOf } from "../screens/SnowFinishCard";
import { settingsRowFace } from "../settings/settingsGroup";
import { useDayNotes } from "../ski/dayNotesStore";
import { SNOW_LABELS } from "../ski/DayChoices";
import { ratingLabel, starsText } from "../ski/DayRating";
import { useDrawingsDoor } from "../social/drawingsDoor";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { inkOn } from "../ui/tint";
import { distanceLabel } from "../units/format";
import { speedUnit } from "../units/runFormat";
import { useUnits } from "../units/useUnits";
import { Tap } from "../ui/Tap";

export const THUMB_SIZE = 44;

/** «Thu 4 Dec · Alpe Bianca», or the day without a resort. */
export function dayTitle(day: SkiSeasonDay): string {
  return `${dayLabel(day.started_at)} · ${day.resort?.name ?? t("No resort")}`;
}

type Props = {
  day: SkiSeasonDay;
  /** Opens the day; undefined for a day without a post, which does not open. */
  onOpen?: (day: SkiSeasonDay) => void;
};

/**
 * One of a day's first photos, as its thumbnail (TASK-557 part D, as
 * TASK-503 did for the grids): a 44 pt square needs no photo at 1080 px.
 * A thumbnail that cannot be read asks for the photo itself, once.
 */
function DayThumb({
  thumb,
  whole,
  testID,
}: {
  thumb: ImageSourcePropType;
  whole: ImageSourcePropType;
  testID: string;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <Image
      source={failed ? whole : thumb}
      style={styles.thumb}
      onError={failed ? undefined : () => setFailed(true)}
      testID={testID}
    />
  );
}

/**
 * One day of skiing in «Days» (TASK-549 part D, ADR-0433): the day and its
 * resort, then its metres down, descents, top speed and time (the distance
 * and the time for a day without its lifts and descents), its snow, «Not
 * published» for a day others do not see, and the first photos of its post;
 * since part E its stars and «Après-ski», kept on this phone only.
 * In a card as a group of «Settings», as before.
 */
export const SkiDayRow = memo(function SkiDayRow({ day, onOpen }: Props) {
  const units = useUnits();
  const { photoSource, thumbSource } = useDrawingsDoor();
  const numbers = day.has_parts
    ? [
        `${Math.round(day.vertical_m).toLocaleString(appLanguage())} m`,
        `${t("Descents")} ${day.descents}`,
        `${speedOf(day.top_mps, units)} ${speedUnit(units)}`,
        durationText(day.duration_s),
      ]
    : [distanceLabel(day.distance_m, units), durationText(day.duration_s)];
  const photos = day.post?.photos ?? [];
  const count = day.post?.photo_count ?? 0;
  const published = isPublished(day);
  // The rating and the après-ski kept on this phone (TASK-549 part E).
  const [own] = useDayNotes(day.key);
  const notes = [
    ...(day.snow === null ? [] : [t(SNOW_LABELS[day.snow])]),
    ...(own.apres === true ? [t("Après-ski")] : []),
    ...(published ? [] : [t("Not published")]),
  ];
  const label = [
    dayTitle(day),
    numbers.join(", "),
    ...(own.rating === null ? [] : [ratingLabel(own.rating)]),
    ...notes,
    ...(count > 0 ? [tPlural(count, "{count} photo", "{count} photos")] : []),
  ].join(". ");
  return (
    <Tap
      style={[settingsRowFace(), styles.row]}
      onPress={onOpen === undefined ? undefined : () => onOpen(day)}
      disabled={onOpen === undefined}
      accessibilityRole={onOpen === undefined ? "text" : "button"}
      accessibilityLabel={label}
      testID={`ski-day-${day.key}`}
    >
      <EndSquare
        colour={color.sport.snow}
        activity="skiing"
        testID={`ski-day-${day.key}-square`}
      />
      <View style={styles.words}>
        <Text style={styles.title}>{dayTitle(day)}</Text>
        <Text style={styles.numbers}>{numbers.join(" · ")}</Text>
        {own.rating !== null && (
          <Text style={styles.stars} testID={`ski-day-${day.key}-stars`}>
            {starsText(own.rating)}
          </Text>
        )}
        {notes.length > 0 && (
          <Text style={styles.numbers} testID={`ski-day-${day.key}-notes`}>
            {notes.join(" · ")}
          </Text>
        )}
        {photos.length > 0 && (
          <View style={styles.thumbs} testID={`ski-day-${day.key}-photos`}>
            {photos.map((photo) => {
              const source = photoSource(photo);
              const thumb = thumbSource?.(photo) ?? source;
              return source === null || thumb === null ? null : (
                <DayThumb
                  key={photo.n}
                  thumb={thumb}
                  whole={source}
                  testID={`ski-day-${day.key}-photo-${photo.n}`}
                />
              );
            })}
            {count > photos.length && (
              <Text style={styles.more}>{`+${count - photos.length}`}</Text>
            )}
          </View>
        )}
      </View>
      {onOpen !== undefined && (
        <Text style={styles.arrow} importantForAccessibility="no">
          ›
        </Text>
      )}
    </Tap>
  );
});

const styles = StyleSheet.create({
  row: {
    minHeight: MIN_TAP_SIZE + space.md,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  words: {
    flex: 1,
    gap: space.xs / 2,
  },
  title: {
    ...font.body,
    color: color.text,
  },
  numbers: {
    ...font.small,
    color: color.textMuted,
  },
  // The snow's colour where the tone reads it, as the names of «Days».
  stars: {
    ...font.small,
    color: inkOn(color.sport.snow, color.textMuted),
  },
  thumbs: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    paddingTop: space.xs,
  },
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: radius.sm,
    backgroundColor: color.surface,
  },
  more: {
    ...font.small,
    color: color.textMuted,
  },
  arrow: {
    color: color.textMuted,
    fontSize: fontSize.title,
    fontWeight: fontWeight.regular,
  },
});
