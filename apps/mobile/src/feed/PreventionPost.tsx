import { PREVENTION_SOURCE, type PreventionDone } from "@shaperoute/shared-types";
import { StyleSheet, Text, View } from "react-native";

import { isPreventionDone } from "../api/preventionPosts";
import { gymStyles } from "../gym/gymStyles";
import { t } from "../i18n";
import { exerciseOf } from "../prevention/routines";
import { postLine, PREVENTION_TITLE } from "../prevention/texts";
import { color, font, radius, space } from "../theme/tokens";

/**
 * A «Prevention» routine done, as a post (TASK-634 part D, ADR-0481): in
 * place of the drawing, «Prevention · Shoulder · 8 min» and the exercises
 * done by their names. Shown whether the section is on or not: an app that
 * says it reads these posts (api/reads.ts) must draw the ones of others.
 */

type MaybePrevention = { source?: string; prevention?: unknown };

/** What the post says was done; null when it is not one, or not one this
 * version can read. */
export function preventionOfPost(post: MaybePrevention): PreventionDone | null {
  const done = post.source === PREVENTION_SOURCE ? post.prevention : null;
  return isPreventionDone(done) ? done : null;
}

/** The names of the exercises done, in order. A key this version does not
 * know (a post from a newer app) is left out, never shown as a key. */
export function exerciseNames(done: PreventionDone): string[] {
  return done.exercises.flatMap((key) => {
    const exercise = exerciseOf(key);
    return exercise === undefined ? [] : [t(exercise.name)];
  });
}

type Props = {
  done: PreventionDone;
  /** The author's line; null or absent: none. */
  description?: string | null;
  width: number;
};

export function PreventionPost({ done, description = null, width }: Props) {
  const names = exerciseNames(done);
  const line = postLine(done.zone, done.minutes);
  return (
    <View style={[styles.tile, { width }]} testID="prevention-post">
      {description !== null && description.trim() !== "" && (
        <Text style={gymStyles.text} testID="prevention-post-line">
          {description}
        </Text>
      )}
      <View
        style={styles.card}
        accessible
        accessibilityLabel={[line, ...names].join(". ")}
      >
        <Text style={styles.kind}>{t(PREVENTION_TITLE).toUpperCase()}</Text>
        <Text style={styles.title} numberOfLines={2}>
          {line}
        </Text>
        {names.map((name, i) => (
          <Text key={i} style={gymStyles.muted} testID="prevention-post-exercise">
            {name}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    gap: space.sm,
  },
  card: {
    gap: space.xs,
    padding: space.lg,
    borderRadius: radius.card,
    backgroundColor: color.surfaceRaised,
  },
  kind: {
    ...font.label,
    color: color.textMuted,
  },
  title: {
    ...font.heading,
    color: color.text,
  },
});
