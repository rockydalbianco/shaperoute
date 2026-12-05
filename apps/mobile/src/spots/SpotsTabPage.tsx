import type { WaterSpotSport } from "@shaperoute/shared-types";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { tLater } from "../i18n";
import { useTabBarRoom } from "../tabs/tabBarRoom";
import { color } from "../theme/tokens";
import { SpotsPage } from "./SpotsMap";

/**
 * «Spots», the third page of the mode on the water (TASK-533 part E,
 * ADR-0428): the map of spots over the whole page, as «Takeoffs» is for
 * paragliding (sportmode/TakeoffsTabPage.tsx). No ✕: it is a tab, and it
 * keeps the room of the tab bar at its bottom. The page starts under the
 * app's header, so no room at its top. Only while SPOTS_ON.
 */

/** The tab's title and label: an English text, shown with `t`. */
export const SPOTS_TAB_TITLE = tLater("Spots");

export function SpotsTabPage({
  sport,
  fetchFn,
  windOf,
}: {
  /** The sport chosen in «Settings», one of the four. */
  sport: WaterSpotSport | null;
  fetchFn?: typeof fetch;
  windOf?: (lat: number, lon: number) => ReactNode;
}) {
  const barRoom = useTabBarRoom();
  return (
    <View style={styles.page} testID="spots-tab">
      <SpotsPage
        sport={sport}
        fetchFn={fetchFn}
        windOf={windOf}
        room={{ top: 0, bottom: barRoom }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: color.background,
  },
});
