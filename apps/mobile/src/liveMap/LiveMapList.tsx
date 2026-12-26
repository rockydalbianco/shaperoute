import type { LiveMapDot, Person } from "@shaperoute/shared-types";
import { FlatList, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import type { PersonPicture } from "../api/people";
import { t } from "../i18n";
import { PersonPhoto } from "../profile/PersonPhoto";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Glass } from "../ui/Glass";
import { Tap } from "../ui/Tap";
import { shownOf } from "./LiveMapCard";
import { sportColour } from "./sportColour";

/**
 * Who is on the Live map, one under the other (TASK-592 G1-7b, ADR-0456;
 * the user's choice 29 of 2026-12-25): what the capsule at the top opens,
 * in the place of the card. The people of the dots on the map and nobody
 * else, who one follows first (`inOrder`). A screen reader sees the map as
 * one thing, so this is its way to each of them; and dots close to each
 * other are hard to tap for anybody.
 *
 * A row says what the card says, by the same rule (`shownOf`), on one line;
 * in a pause «Paused» takes the place of the time, which stands still. A
 * screen reader hears what the row shows, with «Time» before the time. A
 * tap on a row opens their card.
 */
type Props = {
  dots: LiveMapDot[];
  /** Their picture at its address, when there is one. */
  photoOf: (person: Person) => PersonPicture | null;
  onPick: (dot: LiveMapDot) => void;
};

const PHOTO_SIDE = 36;
/** How much of the screen it takes at most: the map stays in sight. */
const SCREEN_PART = 0.5;

/** Who one follows as the server has them, the last to set out first; the
 * others by name: in that order it would say which of them set out later,
 * and nothing else says it. */
function inOrder(dots: readonly LiveMapDot[]): LiveMapDot[] {
  const byName = (dot: LiveMapDot) => dot.person.username.toLowerCase();
  return [
    ...dots.filter((dot) => dot.exact),
    ...dots
      .filter((dot) => !dot.exact)
      .sort((a, b) => byName(a).localeCompare(byName(b))),
  ];
}

export function LiveMapList({ dots, photoOf, onPick }: Props) {
  const { height } = useWindowDimensions();
  return (
    <Glass corner={radius.lg} testID="live-map-list">
      <FlatList
        style={[styles.list, { maxHeight: height * SCREEN_PART }]}
        contentContainerStyle={styles.rows}
        // A few rows do not bounce: there is nothing more to see.
        alwaysBounceVertical={false}
        data={inOrder(dots)}
        keyExtractor={(dot) => dot.person.public_id}
        testID="live-map-rows"
        ItemSeparatorComponent={Between}
        renderItem={({ item }) => (
          <Row dot={item} photo={photoOf(item.person)} onPress={() => onPick(item)} />
        )}
      />
    </Glass>
  );
}

function Between() {
  return <View style={styles.between} />;
}

function Row({
  dot,
  photo,
  onPress,
}: {
  dot: LiveMapDot;
  photo: PersonPicture | null;
  onPress: () => void;
}) {
  const { sport, paused, distance, time, approximate } = shownOf(dot);
  const going = paused === null ? time : null;
  return (
    <Tap
      style={styles.row}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={all(
        [
          dot.person.username,
          sport,
          paused,
          distance,
          // A bare «18:00» is heard as an hour of the day.
          going === null ? null : `${t("Time")} ${going}`,
          approximate,
        ],
        ", ",
      )}
      testID={`live-map-row-${dot.person.public_id}`}
    >
      <PersonPhoto person={dot.person} size={PHOTO_SIDE} source={photo} />
      <View style={styles.words}>
        <Text style={styles.name} numberOfLines={1}>
          {dot.person.username}
        </Text>
        <View style={styles.sport}>
          <View
            style={[
              styles.kind,
              { backgroundColor: sportColour(color.liveMap, dot.activity) },
            ]}
            testID="live-map-row-kind"
          />
          <Text style={styles.line} numberOfLines={2}>
            {all([sport, paused, distance, going], " · ")}
          </Text>
        </View>
        {approximate !== null && <Text style={styles.line}>{approximate}</Text>}
      </View>
    </Tap>
  );
}

/** What there is to say, one after the other. */
function all(parts: readonly (string | null)[], between: string): string {
  return parts.filter((part) => part !== null).join(between);
}

const KIND = 10;

const styles = StyleSheet.create({
  // Its own corners, as the glass's: a row that scrolls stays inside them.
  list: {
    flexGrow: 0,
    borderRadius: radius.lg,
  },
  rows: {
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
  },
  between: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: color.hairline,
  },
  row: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingVertical: space.sm,
  },
  words: {
    flex: 1,
    gap: 2,
  },
  name: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  sport: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  // The colour of the kind of sport, next to its name: never the only sign.
  kind: {
    width: KIND,
    height: KIND,
    borderRadius: radius.pill,
  },
  line: {
    flexShrink: 1,
    color: color.textMuted,
    fontSize: fontSize.small,
  },
});
