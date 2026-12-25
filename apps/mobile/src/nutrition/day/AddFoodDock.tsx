import { useContext } from "react";
import { Image, StyleSheet, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { t } from "../../i18n";
import { useTabBarRoom } from "../../tabs/tabBarRoom";
import { color, MIN_TAP_SIZE, space } from "../../theme/tokens";
import { PillButton, pillInk } from "../../ui/PillButton";
import { DAY_ICONS } from "./mealIcons";

/** The side of the «+» beside the words, in points. */
const SIGN = 20;

type Props = {
  onPress: () => void;
  /** How tall it came out: the page keeps that much room at its end. */
  onHeight: (height: number) => void;
};

/**
 * «Add food» (TASK-694, rule 7), the one yellow button of the new «Diary»:
 * docked at the foot of the page over the tab bar, as «Draw route» is on
 * «Draw» (`screens/ChooseScreen.tsx`), so it is there however far down the
 * page is.
 */
export function AddFoodDock({ onPress, onHeight }: Props) {
  const insets = useContext(SafeAreaInsetsContext);
  const barRoom = useTabBarRoom();
  return (
    <View
      style={[
        styles.dock,
        { paddingBottom: (insets?.bottom ?? 0) + space.sm + barRoom },
      ]}
      onLayout={(event) => onHeight(event.nativeEvent.layout.height)}
      testID="nutrition-dock"
    >
      <PillButton
        kind="primary"
        label={t("Add food")}
        icon={
          <Image
            source={DAY_ICONS.add}
            style={styles.sign}
            accessibilityIgnoresInvertColors
          />
        }
        onPress={onPress}
        style={styles.button}
        testID="nutrition-add-food"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.border,
    backgroundColor: color.background,
  },
  button: {
    minHeight: MIN_TAP_SIZE + space.sm,
  },
  sign: {
    width: SIGN,
    height: SIGN,
    tintColor: pillInk("primary"),
  },
});
