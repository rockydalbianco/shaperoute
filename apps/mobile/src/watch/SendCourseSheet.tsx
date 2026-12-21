import type { ReactNode } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { CourseFormat } from "../api/courseFile";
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

/** The watches of the sheet, by brand: each gets the file its app imports
 * (TASK-599 part A0: Garmin Connect imports the FIT course and the watch
 * announces the turns; COROS and Suunto take the same file). */
export const COURSE_BRANDS: readonly {
  label: string;
  format: CourseFormat;
  testID: string;
}[] = [
  { label: "Garmin", format: "fit", testID: "course-garmin" },
  { label: "COROS", format: "fit", testID: "course-coros" },
  { label: "Suunto", format: "fit", testID: "course-suunto" },
];

export type CourseSheetState = "idle" | "preparing" | "failed";

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Down and gone (iOS: the Modal itself): the share sheet may come now. */
  onGone: () => void;
  /** The watch paired with the phone, sent to as before; null without one. */
  onPaired: (() => void) | null;
  onPick: (format: CourseFormat) => void;
  state: CourseSheetState;
};

/**
 * The sheet of «Send to watch» (TASK-599 part A3, ADR-0465, the user's
 * answers of 2026-12-08): the paired watch first, when there is one, then
 * Garmin, COROS, Suunto and «Other watch (GPX)». A brand asks the API for
 * its file and opens the share sheet once this one is gone, as iOS shows one
 * sheet at a time. The brands are names, not texts to translate.
 */
export function SendCourseSheet({
  visible,
  onClose,
  onGone,
  onPaired,
  onPick,
  state,
}: Props) {
  const busy = state === "preparing";
  return (
    <SheetModal
      visible={visible}
      onRequestClose={onClose}
      onHidden={Platform.OS === "ios" ? undefined : onGone}
      onDismiss={Platform.OS === "ios" ? onGone : undefined}
      testID="course-sheet"
    >
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessible={false}
        importantForAccessibility="no"
      />
      <Sheet>
        {onPaired !== null && (
          <Choice
            label={Platform.OS === "android" ? t("Wear OS watch") : "Apple Watch"}
            onPress={onPaired}
            disabled={busy}
            testID="course-paired"
          />
        )}
        {COURSE_BRANDS.map((brand) => (
          <Choice
            key={brand.testID}
            label={brand.label}
            onPress={() => onPick(brand.format)}
            disabled={busy}
            testID={brand.testID}
          />
        ))}
        <Choice
          label={t("Other watch (GPX)")}
          onPress={() => onPick("gpx")}
          disabled={busy}
          testID="course-gpx"
        />
        <Text
          style={[styles.note, state === "failed" && styles.failed]}
          accessibilityLiveRegion="polite"
          testID="course-note"
        >
          {state === "preparing"
            ? t("Preparing the file…")
            : state === "failed"
              ? t("The file didn't come. Try again.")
              : t(
                  "Open the file in your watch's app: the route reaches your watch at the next sync.",
                )}
        </Text>
        <Choice label={t("Cancel")} onPress={onClose} testID="course-cancel" />
      </Sheet>
    </SheetModal>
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
  disabled = false,
  testID,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  testID: string;
}) {
  return (
    <Tap
      style={[styles.choice, disabled && styles.off]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      testID={testID}
    >
      <Text style={styles.choiceText}>{label}</Text>
    </Tap>
  );
}

// As the sheet of a group's «⋯» (GroupMenu.tsx).
const styles = StyleSheet.create({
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
  note: {
    color: color.textMuted,
    fontSize: fontSize.small,
    textAlign: "center",
  },
  failed: {
    color: color.text,
  },
});
