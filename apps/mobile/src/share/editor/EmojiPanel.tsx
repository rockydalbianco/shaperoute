import { Pressable, StyleSheet, Text, View } from "react-native";

import { t } from "../../i18n";
import { color, fontSize, MIN_TAP_SIZE, radius, space } from "../../theme/tokens";
import { MAX_STICKERS, POST_EMOJI } from "../stickers";

type Props = {
  /** How many emoji are on the picture now. */
  count: number;
  onAdd: (emoji: string) => void;
};

/**
 * «Emoji» (TASK-529, ADR-0425): the emoji to lay on the picture, as before
 * (TASK-231); on it they are dragged to move and tapped to go.
 */
export function EmojiPanel({ count, onAdd }: Props) {
  return (
    <View style={styles.panel} testID="share-panel-emoji">
      <View style={styles.row}>
        {POST_EMOJI.map((emoji) => (
          <Pressable
            key={emoji}
            style={styles.emoji}
            onPress={() => onAdd(emoji)}
            accessibilityRole="button"
            accessibilityLabel={t("Add {emoji}", { emoji })}
          >
            <Text style={styles.emojiText}>{emoji}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.hint}>
        {count >= MAX_STICKERS
          ? t("Up to {count} emoji: tap one on the post to take it off.", {
              count: MAX_STICKERS,
            })
          : t("Drag the emoji to move them. Tap one to take it off.")}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: space.sm,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.xs,
  },
  emoji: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
    backgroundColor: color.surface,
  },
  emojiText: {
    fontSize: fontSize.title,
  },
  hint: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
});
