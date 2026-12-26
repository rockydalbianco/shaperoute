import { Modal, StyleSheet, View } from "react-native";
import {
  initialWindowMetrics,
  SafeAreaProvider,
  SafeAreaView,
} from "react-native-safe-area-context";

import { TabBarRoomContext, useTabBarRoom } from "../tabs/tabBarRoom";
import { color, space } from "../theme/tokens";
import { CloseButton } from "../ui/CloseButton";
import { NUTRITION_LOOK_ON } from "./nutritionLookOn";
import { NutritionPage } from "./NutritionPage";

type Props = {
  open: boolean;
  onClose: () => void;
};

/**
 * The «Nutrition» page in a window of its own, over what opened it
 * (TASK-489, ADR-0397): the tile of the sport panel (part B) and the
 * profile (part D2) open the same page. Closed, what was under it is there
 * again.
 *
 * There is no tab bar in here, though the page that opened it may have one:
 * the yellow «Add food» of the new «Diary» (TASK-694) is at the very foot.
 * With that look off the page keeps the foot it had.
 */
export function NutritionWindow({ open, onClose }: Props) {
  const barRoom = useTabBarRoom();
  return (
    <Modal
      visible={open}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      {/* Its own edges, and mounted with the page: each opening starts
          on today. */}
      {open && (
        <SafeAreaProvider initialMetrics={initialWindowMetrics}>
          <SafeAreaView style={styles.page} edges={["top", "left", "right"]}>
            <View style={styles.bar}>
              <CloseButton onPress={onClose} testID="nutrition-close" />
            </View>
            <TabBarRoomContext.Provider value={NUTRITION_LOOK_ON ? 0 : barRoom}>
              <NutritionPage />
            </TabBarRoomContext.Provider>
          </SafeAreaView>
        </SafeAreaProvider>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: color.background,
  },
  bar: {
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingHorizontal: space.sm,
  },
});
