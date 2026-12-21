import { StyleSheet, View } from "react-native";

import { useTabBarRoom } from "../tabs/tabBarRoom";
import { TakeoffsPage } from "../takeoffs/TakeoffsMap";
import { color } from "../theme/tokens";

/**
 * «Takeoffs», the second page of the paragliding mode (TASK-526 part C,
 * ADR-0421, the user's choice of 2026-11-29 «Takeoffs = map»): the map of
 * takeoffs of TASK-493 and TASK-544 over the whole page, as it is (Annex
 * A): the sites of the box it shows, a tap opens the site's card with its
 * wind, «Missing a takeoff?». No ✕: it is a tab, and it keeps the room of
 * the tab bar at its bottom. The page starts under the app's header, so
 * no room at its top.
 */
export function TakeoffsTabPage({ fetchFn }: { fetchFn?: typeof fetch }) {
  const barRoom = useTabBarRoom();
  return (
    <View style={styles.page} testID="takeoffs-tab">
      <TakeoffsPage fetchFn={fetchFn} room={{ top: 0, bottom: barRoom }} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: color.background,
  },
});
