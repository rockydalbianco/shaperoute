import type { PreventionDone as Done } from "@shaperoute/shared-types";
import { useState } from "react";
import { StyleSheet, Switch, Text, View } from "react-native";

import { t } from "../i18n";
import { color, font, radius, space } from "../theme/tokens";
import { PillButton } from "../ui/PillButton";
import { DONE_TITLE, POST_NOTE, postLine } from "./texts";

type Props = {
  done: Done;
  /** Somebody is signed in: the routine can go to the Feed. */
  canPost: boolean;
  /** «Done»: with `post`, the routine goes to the Feed. */
  onClose: (post: boolean) => void;
};

/**
 * A routine finished (TASK-634 part D, ADR-0481): «Routine done», what it
 * was, and «Post to Feed» — on from the start, the user's choice of
 * 2026-12-21 — with the line that says what others will see. Off, the
 * routine stays on this phone only.
 */
export function PreventionDone({ done, canPost, onClose }: Props) {
  const [post, setPost] = useState(true);
  return (
    <View style={styles.page} testID="prevention-done">
      <View style={styles.card}>
        <Text style={styles.title} accessibilityRole="header">
          {t(DONE_TITLE)}
        </Text>
        <Text style={styles.line}>{postLine(done.zone, done.minutes)}</Text>
        {canPost && (
          <>
            <View style={styles.row}>
              <Text style={styles.name}>{t("Post to Feed")}</Text>
              <Switch
                value={post}
                onValueChange={setPost}
                accessibilityLabel={t("Post to Feed")}
                testID="prevention-done-post"
              />
            </View>
            <Text style={styles.small}>{t(POST_NOTE)}</Text>
          </>
        )}
      </View>
      <PillButton
        kind="primary"
        label={t("Done")}
        onPress={() => onClose(canPost && post)}
        testID="prevention-done-close"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: "center",
    gap: space.lg,
    padding: space.lg,
    backgroundColor: color.background,
  },
  card: {
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  title: {
    ...font.title,
    color: color.text,
  },
  line: {
    ...font.body,
    color: color.textMuted,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
    marginTop: space.sm,
  },
  name: {
    ...font.body,
    color: color.text,
  },
  small: {
    ...font.small,
    color: color.textMuted,
  },
});
