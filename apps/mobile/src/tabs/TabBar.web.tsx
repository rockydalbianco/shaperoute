/**
 * The tab bar in a browser (TASK-594, ADR-0460, «h»: the app uses the
 * whole window).
 *
 * Metro gives the web app this file in the place of `TabBar.tsx`. In a
 * narrow window, and in a phone's browser, it is the phone's bar, as it
 * is. From `WIDE_FROM` on the tabs stand in a rail at the left, with the
 * same icons and, where there is room (`RAIL_WORDS_FROM`), the pages' own
 * names beside them. The page on screen is told as in the bar: the bolder
 * icon, the full text colour and a soft capsule, never the route's yellow.
 *
 * The rail lies over the left of the pages, which go on spanning the
 * window: each page puts its content clear of it with `wideFrame.ts`
 * (`WebFrame.tsx`), as its slice brings it to the browser. The strip of
 * pages is not slid by a finger here, so nothing follows a drag: a page is
 * changed from the rail.
 *
 * Everything else `TabBar.tsx` exports is passed on as it is: the files
 * that import the bar's sizes and icons get the phone's. A phone never
 * loads this file.
 */

import type { ComponentProps } from "react";
import { Image, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { countLabel } from "../messages/MessagesRow";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { tabName, tourPart } from "../tour/tourParts";
import { Tap } from "../ui/Tap";
import { isWide, wideLayout } from "../web/wideFrame";

// With its extension: `./TabBar` in a browser is this very file.
import {
  type BarTab,
  TAB_ICON_SIZE,
  TAB_ICONS,
  TabBar as PhoneTabBar,
} from "./TabBar.tsx";

// One by one, and not `export *`: the bar is this file's own. A name
// added to the phone's file and forgotten here is caught by
// `TabBarWeb.test.tsx`.
export {
  type BarTab,
  TAB_BAR_HEIGHT,
  TAB_BAR_INSET,
  TAB_CAPSULE_HEIGHT,
  TAB_CAPSULE_WIDTH,
  TAB_GLASS_HEIGHT,
  TAB_GLASS_SINK,
  TAB_ICON_RISE,
  TAB_ICON_SIZE,
  TAB_ICONS,
  TAB_PRESS_SCALE,
  tabBarBand,
  tabBarFloats,
  tabCapsuleX,
  tabGlassLift,
  type TabIcon,
  useTabIconBright,
} from "./TabBar.tsx";

type Props = ComponentProps<typeof PhoneTabBar>;

/** The bar of the phone in a narrow window, the rail in a wide one. */
export function TabBar(props: Props) {
  const { width } = useWindowDimensions();
  if (!isWide(width)) {
    return <PhoneTabBar {...props} />;
  }
  return (
    <TabRail tabs={props.tabs} page={props.page} onTab={props.onTab} width={width} />
  );
}

type RailProps = Pick<Props, "tabs" | "page" | "onTab"> & { width: number };

function TabRail({ tabs, page, onTab, width }: RailProps) {
  const { rail, railWords } = wideLayout("list", width);
  return (
    <View
      style={[styles.rail, { width: rail }]}
      accessibilityRole="tablist"
      testID="tab-rail"
    >
      {tabs.map((tab, index) => {
        const selected = index === page;
        return (
          // The tour shows the tab: a plain view, which it can measure.
          <View key={tab.title} ref={tourPart(tabName(tab.title))} collapsable={false}>
            <Tap
              style={[
                styles.tab,
                railWords ? styles.tabWithWord : null,
                selected ? styles.tabOn : null,
              ]}
              onPress={() => onTab(index)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={tab.label}
            >
              <View style={styles.icon}>
                <RailGlyph tab={tab} selected={selected} />
                {(tab.count ?? 0) > 0 && (
                  <View style={styles.count}>
                    <Text style={styles.countText}>{countLabel(tab.count ?? 0)}</Text>
                  </View>
                )}
              </View>
              {railWords ? (
                <Text
                  style={[styles.word, selected ? styles.wordOn : null]}
                  numberOfLines={1}
                  testID={`tab-word-${tab.title}`}
                >
                  {tab.title}
                </Text>
              ) : null}
            </Tap>
          </View>
        );
      })}
    </View>
  );
}

/** A tab's icon, or its own face (the profile's picture). */
function RailGlyph({ tab, selected }: { tab: BarTab; selected: boolean }) {
  if (tab.face) {
    return <>{tab.face(selected)}</>;
  }
  if (!tab.icon) {
    return null;
  }
  return (
    <Image
      testID={`tab-icon-${selected ? "on" : "off"}-${tab.title}`}
      source={selected ? TAB_ICONS[tab.icon].on : TAB_ICONS[tab.icon].off}
      style={[styles.image, { tintColor: selected ? color.text : color.textMuted }]}
    />
  );
}

const styles = StyleSheet.create({
  rail: {
    position: "absolute",
    top: 0,
    left: 0,
    bottom: 0,
    paddingTop: space.xl,
    paddingHorizontal: space.sm,
    gap: space.xs,
    backgroundColor: color.background,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: color.border,
  },
  tab: {
    minHeight: MIN_TAP_SIZE + space.xs,
    minWidth: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
  },
  tabWithWord: {
    justifyContent: "flex-start",
    paddingHorizontal: space.lg,
    gap: space.md,
  },
  tabOn: {
    backgroundColor: color.surfaceRaised,
  },
  icon: {
    width: TAB_ICON_SIZE,
    height: TAB_ICON_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  image: {
    width: TAB_ICON_SIZE,
    height: TAB_ICON_SIZE,
  },
  word: {
    flexShrink: 1,
    color: color.textMuted,
    fontSize: fontSize.body,
    fontWeight: fontWeight.medium,
  },
  wordOn: {
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
  count: {
    position: "absolute",
    top: -space.xs,
    left: "50%",
    marginLeft: space.xs,
    minWidth: space.lg + space.xs / 2,
    height: space.lg + space.xs / 2,
    paddingHorizontal: space.xs,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: color.background,
    backgroundColor: color.badge,
  },
  countText: {
    color: color.onBadge,
    fontSize: fontSize.label,
    fontWeight: fontWeight.bold,
  },
});
