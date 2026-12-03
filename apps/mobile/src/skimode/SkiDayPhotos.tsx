import type { DrawingPhoto } from "@shaperoute/shared-types";
import { Image, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { useDrawingsDoor } from "../social/drawingsDoor";
import { color, font, radius, space } from "../theme/tokens";

type Props = {
  photos: readonly DrawingPhoto[];
};

/**
 * The photos of a day of skiing, large, in «Summary» of the day opened from
 * «Days» (TASK-549 part D, ADR-0433), in the post's order, each as wide as
 * the page and as tall as its own shape. The server keeps a day's photos
 * only while others see its post: without, a line says so.
 */
export function SkiDayPhotos({ photos }: Props) {
  const { photoSource } = useDrawingsDoor();
  const shown = photos.flatMap((photo) => {
    const source = photoSource(photo);
    return source === null ? [] : [{ photo, source }];
  });
  if (shown.length === 0) {
    return (
      <Text style={styles.none} testID="ski-day-no-photos">
        {t("No photos: a day keeps them only with a post others can see.")}
      </Text>
    );
  }
  return (
    <View style={styles.photos} testID="ski-day-photos">
      <Text style={styles.label} accessibilityRole="header">
        {t("Photos")}
      </Text>
      {shown.map(({ photo, source }, at) => (
        <Image
          key={photo.n}
          source={source}
          style={[
            styles.photo,
            { aspectRatio: photo.height > 0 ? photo.width / photo.height : 1 },
          ]}
          accessible
          accessibilityRole="image"
          accessibilityLabel={t("Photo {n} of {count}", {
            n: at + 1,
            count: shown.length,
          })}
          testID={`ski-day-photo-${photo.n}`}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  photos: {
    gap: space.sm,
  },
  label: {
    ...font.label,
    color: color.textMuted,
  },
  photo: {
    width: "100%",
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  none: {
    ...font.small,
    color: color.textMuted,
  },
});
