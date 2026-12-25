import { StyleSheet, View } from "react-native";

import { t } from "../../i18n";
import { space } from "../../theme/tokens";
import { PillButton } from "../../ui/PillButton";
import { NutritionSheet } from "../AddFoodSheet";
import type { LocalDay } from "../localDay";
import { WaterCard } from "../WaterCard";

type Props = {
  visible: boolean;
  day: LocalDay;
  onClose: () => void;
};

/**
 * The water of a day, from its tile (TASK-694, rule 5): the card of the
 * diary of before as it is (TASK-611), with «+ 1 glass», «−» for a glass
 * too many, the bar of the user's own target and, touched on its name, the
 * size of the glass. The tile has room for the total and its «+» alone.
 */
export function WaterDaySheet({ visible, day, onClose }: Props) {
  return (
    <NutritionSheet visible={visible} onClose={onClose} testID="water-day-sheet">
      <View style={styles.body}>
        <WaterCard day={day} />
        <PillButton
          kind="neutral"
          label={t("Close")}
          onPress={onClose}
          testID="water-day-close"
        />
      </View>
    </NutritionSheet>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: space.md,
    paddingBottom: space.md,
  },
});
