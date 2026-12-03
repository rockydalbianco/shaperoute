import { type ReactNode, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { t } from "../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { SheetModal } from "../ui/SheetModal";
import { useSheetFace } from "../ui/sheetFace";
import { Tap } from "../ui/Tap";

export type GroupMenuItem = {
  label: string;
  onPress: () => void;
  /** A count waiting, shown on the «⋯» (the label says it too). */
  count?: number | null;
  /** What a screen reader adds: what «Mute» silences. */
  hint?: string;
  disabled?: boolean;
  /** It opens a sheet of its own (`Report`): only once this one is gone,
   * as iOS shows one sheet at a time. */
  afterClose?: boolean;
  testID: string;
};

/**
 * The «⋯» of a group's page (TASK-537, the user's choice U6): what is not
 * «Chat» and «Invite» — «Mute», «Edit», «Requests», «Report» — in a sheet,
 * so the top of the page holds two buttons. A count waiting (the requests)
 * shows on the «⋯» too. Nothing to choose: no «⋯».
 */
export function GroupMenu({ items }: { items: GroupMenuItem[] }) {
  const [open, setOpen] = useState(false);
  // The choice that waits for this sheet to be gone.
  const then = useRef<(() => void) | null>(null);
  if (items.length === 0) {
    return null;
  }
  const gone = () => {
    const next = then.current;
    then.current = null;
    next?.();
  };
  const waiting = items.reduce((sum, item) => sum + (item.count ?? 0), 0);
  const close = () => setOpen(false);
  return (
    <>
      <Tap
        style={styles.more}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={waiting > 0 ? `${t("More")}, ${waiting}` : t("More")}
        hitSlop={space.sm}
        testID="group-menu"
      >
        <Text style={styles.moreText}>…</Text>
        {waiting > 0 && (
          <View style={styles.badge} testID="group-menu-count">
            <Text style={styles.badgeText}>{waiting}</Text>
          </View>
        )}
      </Tap>
      <SheetModal
        visible={open}
        onRequestClose={close}
        onHidden={Platform.OS === "ios" ? undefined : gone}
        onDismiss={Platform.OS === "ios" ? gone : undefined}
      >
        <Pressable
          style={styles.backdrop}
          onPress={close}
          accessible={false}
          importantForAccessibility="no"
        />
        <Sheet>
          {items.map((item) => (
            <Choice
              key={item.testID}
              label={item.label}
              hint={item.hint}
              disabled={item.disabled}
              onPress={() => {
                close();
                if (item.afterClose === true) {
                  then.current = item.onPress;
                } else {
                  item.onPress();
                }
              }}
              testID={item.testID}
            />
          ))}
          <Choice label={t("Cancel")} onPress={close} testID="group-menu-cancel" />
        </Sheet>
      </SheetModal>
    </>
  );
}

function Sheet({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const glassSheet = useSheetFace();
  return (
    <View
      style={[styles.sheet, glassSheet, { paddingBottom: insets.bottom + space.sm }]}
    >
      {children}
    </View>
  );
}

function Choice({
  label,
  onPress,
  hint,
  disabled = false,
  testID,
}: {
  label: string;
  onPress: () => void;
  hint?: string;
  disabled?: boolean;
  testID: string;
}) {
  return (
    <Tap
      style={[styles.choice, disabled && styles.off]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityHint={hint}
      accessibilityState={{ disabled }}
      testID={testID}
    >
      <Text style={styles.choiceText}>{label}</Text>
    </Tap>
  );
}

// As the sheet of «Report» (GroupReport.tsx).
const styles = StyleSheet.create({
  more: {
    minWidth: MIN_TAP_SIZE,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  moreText: {
    color: color.textMuted,
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
  },
  badge: {
    position: "absolute",
    top: space.xs,
    right: 0,
    minWidth: space.lg,
    height: space.lg,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.accent,
    paddingHorizontal: space.xs,
  },
  badgeText: {
    color: color.onAccent,
    fontSize: fontSize.small,
    fontWeight: fontWeight.bold,
  },
  backdrop: {
    flex: 1,
  },
  sheet: {
    gap: space.sm,
    padding: space.lg,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderTopWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  choice: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  choiceText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
    textAlign: "center",
  },
  off: {
    opacity: 0.5,
  },
});
