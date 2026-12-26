import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../../theme/tokens";
import { Tap } from "../../ui/Tap";
import { readName } from "./recordingName";

export type KeptRecordingsProps = {
  /** The recordings' names, newest first. */
  names: readonly string[];
  onShare: (name: string) => void;
  onDelete: (name: string) => void;
  /** While a recording runs nothing here can be touched. */
  disabled?: boolean;
};

/**
 * The recordings the trial keeps on the phone (TASK-627): each can be
 * shared whenever, and deleted with a second tap. English, written here:
 * a tool's texts.
 */
export function KeptRecordings({
  names,
  onShare,
  onDelete,
  disabled = false,
}: KeptRecordingsProps) {
  // The one whose «Delete» was tapped once: the second tap deletes it.
  const [asked, setAsked] = useState<string | null>(null);
  if (names.length === 0) {
    return null;
  }
  return (
    <View style={styles.kept} testID="motion-trial-kept">
      <Text style={styles.heading}>{`Kept on this phone (${names.length})`}</Text>
      <Text style={styles.note}>
        They stay here until you delete them: share them when you are back.
      </Text>
      {names.map((name) => {
        const read = readName(name);
        const label =
          read === null ? name : `${read.sport} · ${read.place} · ${read.started}`;
        return (
          <View key={name} style={styles.row}>
            <Text style={styles.name}>{label}</Text>
            <View style={styles.actions}>
              <Tap
                style={[styles.action, disabled && styles.off]}
                onPress={() => onShare(name)}
                disabled={disabled}
                accessibilityRole="button"
                accessibilityLabel={`Share ${label}`}
              >
                <Text style={styles.actionText}>Share</Text>
              </Tap>
              <Tap
                style={[styles.action, disabled && styles.off]}
                onPress={() => {
                  if (asked === name) {
                    setAsked(null);
                    onDelete(name);
                  } else {
                    setAsked(name);
                  }
                }}
                disabled={disabled}
                accessibilityRole="button"
                accessibilityLabel={
                  asked === name ? `Delete ${label} for good` : `Delete ${label}`
                }
              >
                <Text style={[styles.actionText, asked === name && styles.sure]}>
                  {asked === name ? "Tap again to delete" : "Delete"}
                </Text>
              </Tap>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  kept: {
    gap: space.sm,
  },
  heading: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  note: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  row: {
    gap: space.xs,
    paddingVertical: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.border,
  },
  name: {
    color: color.text,
    fontSize: fontSize.body,
  },
  actions: {
    flexDirection: "row",
    gap: space.sm,
  },
  action: {
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  actionText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.medium,
  },
  sure: {
    color: color.error,
  },
  off: {
    opacity: 0.5,
  },
});
