import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  initialWindowMetrics,
  SafeAreaProvider,
  SafeAreaView,
} from "react-native-safe-area-context";

import { gymStyles } from "../gym/gymStyles";
import { t } from "../i18n";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { useReduceMotion } from "../ui/useReduceMotion";

type Props = {
  visible: boolean;
  /** The dish, in the app's language. */
  name: string;
  steps: readonly string[];
  onClose: () => void;
};

/**
 * «Cook step by step» (TASK-489 part L): a recipe's steps one at a time on
 * the whole screen, in large text, for a phone that leans against
 * something in a kitchen. «Back» and «Next» move between them; the last
 * one has «Done». With «Reduce Motion» the page does not slide in.
 */
export function CookSteps({ visible, name, steps, onClose }: Props) {
  const still = useReduceMotion();
  return (
    <Modal
      visible={visible}
      animationType={still ? "none" : "slide"}
      statusBarTranslucent
      onRequestClose={onClose}
    >
      {/* Mounted with the page: each opening starts from the first step. */}
      {visible && (
        <SafeAreaProvider initialMetrics={initialWindowMetrics}>
          <SafeAreaView style={styles.page} testID="cook-steps">
            <Steps name={name} steps={steps} onClose={onClose} />
          </SafeAreaView>
        </SafeAreaProvider>
      )}
    </Modal>
  );
}

function Steps({ name, steps, onClose }: Omit<Props, "visible">) {
  const [at, setAt] = useState(0);
  const last = at >= steps.length - 1;
  return (
    <>
      <View style={styles.bar}>
        <Text style={styles.name} numberOfLines={2} accessibilityRole="header">
          {name}
        </Text>
        <Pressable
          style={styles.close}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t("Close")}
          testID="cook-close"
        >
          <Text style={styles.closeMark}>✕</Text>
        </Pressable>
      </View>
      <Text style={styles.count} testID="cook-count">
        {t("Step {step} of {steps}", {
          step: String(at + 1),
          steps: String(steps.length),
        })}
      </Text>
      <ScrollView style={styles.fill} contentContainerStyle={styles.middle}>
        <Text style={styles.step} accessibilityLiveRegion="polite" testID="cook-step">
          {steps[at] ?? ""}
        </Text>
      </ScrollView>
      <View style={[gymStyles.row, styles.buttons]}>
        <Tap
          style={gymStyles.button}
          disabled={at === 0}
          onPress={() => setAt(at - 1)}
          accessibilityRole="button"
          accessibilityState={{ disabled: at === 0 }}
          testID="cook-back"
        >
          {/* Tap lays its own opacity over the button's: the word dims. */}
          <Text style={[gymStyles.buttonText, at === 0 && gymStyles.disabled]}>
            {t("Back")}
          </Text>
        </Tap>
        <Tap
          style={gymStyles.button}
          onPress={last ? onClose : () => setAt(at + 1)}
          accessibilityRole="button"
          testID="cook-next"
        >
          <Text style={gymStyles.buttonText}>{last ? t("Done") : t("Next@@step")}</Text>
        </Tap>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    paddingHorizontal: space.lg,
    backgroundColor: color.background,
  },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
  },
  name: {
    ...font.cardTitle,
    flex: 1,
    color: color.textMuted,
  },
  close: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  closeMark: {
    color: color.textMuted,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  count: {
    ...font.small,
    color: color.textMuted,
    paddingTop: space.lg,
  },
  fill: {
    flex: 1,
  },
  middle: {
    flexGrow: 1,
    justifyContent: "center",
    paddingVertical: space.xl,
  },
  // Read from a step away: the size of a page's name.
  step: {
    ...font.title,
    color: color.text,
  },
  buttons: {
    paddingBottom: space.lg,
  },
});
