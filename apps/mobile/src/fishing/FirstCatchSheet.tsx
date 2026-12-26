import { useContext } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { t } from "../i18n";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { useGlassSheet } from "../ui/SheetGlass";
import { SheetModal } from "../ui/SheetModal";
import { Tap } from "../ui/Tap";

const LOCK = require("../../assets/ui/icons/lock.png");

type Props = {
  visible: boolean;
  /** «Got it»: the catch is saved. */
  onAccept: () => void;
  /** Closed any other way: nothing is saved. */
  onClose: () => void;
  /** The sheet is out of sight. */
  onHidden: () => void;
};

/**
 * What is said before the first catch (TASK-693, the user's D6): MuW is a
 * diary, not the official record, and what is kept is only on this phone.
 * With large text the words scroll and «Got it» stays in sight.
 */
export function FirstCatchSheet({ visible, onAccept, onClose, onHidden }: Props) {
  const insets = useContext(SafeAreaInsetsContext);
  const [glassSheet, glassBack] = useGlassSheet();
  return (
    <SheetModal visible={visible} onRequestClose={onClose} onHidden={onHidden} dim>
      <Pressable
        style={[styles.backdrop, { minHeight: (insets?.top ?? 0) + space.xl }]}
        onPress={onClose}
        accessible={false}
        importantForAccessibility="no"
        testID="first-catch-backdrop"
      />
      <View
        style={[
          styles.sheet,
          glassSheet,
          { paddingBottom: (insets?.bottom ?? 0) + space.lg },
        ]}
        onAccessibilityEscape={onClose}
        testID="first-catch-sheet"
      >
        {glassBack}
        <ScrollView style={styles.scroll} contentContainerStyle={styles.words}>
          <Text style={styles.title} accessibilityRole="header">
            {t("Before your first catch")}
          </Text>
          <Text style={styles.text}>
            {t(
              "MuW is your fishing diary. It does not replace your official catch record or the rules of the lake: check those yourself.",
            )}
          </Text>
          <View style={styles.row}>
            <Image
              source={LOCK}
              style={styles.lock}
              tintColor={color.textMuted}
              accessible={false}
            />
            <Text style={[styles.text, styles.rowText]}>
              {t(
                "Your spots, catches and photos stay on this phone. If you delete the app or change phone without a backup, you lose them.",
              )}
            </Text>
          </View>
        </ScrollView>
        <Tap
          style={styles.accept}
          onPress={onAccept}
          accessibilityRole="button"
          testID="first-catch-accept"
        >
          <Text style={styles.acceptText}>{t("Got it")}</Text>
        </Tap>
      </View>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flexGrow: 1,
  },
  sheet: {
    flexShrink: 1,
    gap: space.lg,
    paddingHorizontal: space.lg,
    paddingTop: space.xl,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: color.hairline,
    backgroundColor: color.surface,
  },
  // As high as its words, and no higher than the screen leaves it.
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  words: {
    gap: space.md,
  },
  title: {
    ...font.title,
    color: color.text,
  },
  text: {
    ...font.body,
    color: color.textMuted,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  rowText: {
    flex: 1,
  },
  lock: {
    width: space.xl,
    height: space.xl,
  },
  accept: {
    minHeight: MIN_TAP_SIZE + space.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
  acceptText: {
    color: color.onAccent,
    fontSize: fontSize.input,
    fontWeight: fontWeight.bold,
    textAlign: "center",
  },
});
