import { ROUTES_ONLY } from "../routesOnly/routesOnly";
import {
  ANY_MATCH_BADGES,
  BASKETBALL_BADGES,
  FOOTBALL_BADGES,
  GOLF_BADGES,
  LONG_MATCH_M,
  MATCH_BADGES,
  type PlayedSportName,
  PROFILE_BADGES,
  type ProfileBadge,
  RACKET_BADGES,
} from "@shaperoute/shared-types";
import { StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { LINE_ICONS } from "../sportSigns/lineIcons";
import { SportIcon } from "../sportSigns/SportIcon";
import { color, font, fontSize, fontWeight, radius, space } from "../theme/tokens";
import { wholeDistanceLabel } from "../units/format";
import type { Units } from "../units/units";
import { useUnits } from "../units/useUnits";
import { BADGE_ICONS, badgeText, LONG_DRAWING_M } from "./BadgeRow";

/** A badge still to earn: closed, said by its shape and not by a colour; a
 * line sign, as it is no prize (the user's choice, TASK-510). */
const LOCK_SIZE = 18;

/** How a badge is earned, as the API counts it (badges.py), in the app's units. */
export function badgeHow(badge: ProfileBadge, units: Units): string {
  switch (badge) {
    case "first_drawing":
      return t("Record a run with MuW and publish its drawing.");
    case "ten_drawings":
      return t("Publish 10 drawings of runs recorded with MuW.");
    case "long_drawing":
      return t("Publish the drawing of a run of {distance} or more.", {
        distance: wholeDistanceLabel(LONG_DRAWING_M, units),
      });
    case "first_match":
      return t("Record a match with MuW and publish it.");
    case "ten_matches":
      return t("Publish 10 matches recorded with MuW.");
    case "fifty_matches":
      return t("Publish 50 matches recorded with MuW.");
    case "first_goal":
      return t("Publish a match with a goal of yours.");
    case "hat_trick":
      return t("Publish a match with 3 goals of yours.");
    case "ten_km_match":
      return t("Publish a match of {distance} or more, recorded outdoors.", {
        distance: wholeDistanceLabel(LONG_MATCH_M, units),
      });
    case "twenty_points":
      return t("Publish a basketball match with 20 points of yours.");
    case "first_three":
      return t("Publish a basketball match with a three-pointer of yours.");
    case "first_set":
      return t("Publish a tennis or padel match with a set won.");
    case "ten_aces":
      return t("Publish tennis or padel matches with 10 aces of yours in all.");
    case "first_par":
      return t("Publish a round of golf with a hole at par or better.");
    case "first_birdie":
      return t("Publish a round of golf with a hole under par.");
    case "under_hundred":
      return t("Publish a full round of 18 holes in fewer than 100 strokes.");
    case "under_ninety":
      return t("Publish a full round of 18 holes in fewer than 90 strokes.");
  }
}

/** The badges of the drawings, first in PROFILE_BADGES: always listed. */
const DRAWING_BADGES = 3;

/** The badges of a group of sports, with those sports (TASK-552 part G4;
 * golf, part G5). */
type Group = {
  badges: readonly ProfileBadge[];
  sports: readonly PlayedSportName[];
};

const GROUPS: readonly Group[] = [
  {
    badges: ANY_MATCH_BADGES,
    // A round of golf counts as a match (the user's choice of 2026-12-16):
    // the API says `golf` only to an app that says `golf_badges`.
    sports: ["football", "futsal", "basketball", "tennis", "padel", "golf"],
  },
  { badges: FOOTBALL_BADGES, sports: ["football", "futsal"] },
  { badges: BASKETBALL_BADGES, sports: ["basketball"] },
  { badges: RACKET_BADGES, sports: ["tennis", "padel"] },
  { badges: GOLF_BADGES, sports: ["golf"] },
];

/** The badges «Badges» lists: those of the drawings always; those of a
 * match only after the first match recorded, or once one is earned (the
 * user's choice of 2026-12-08, TASK-552 part G3). With `matchSports` (an
 * API that knows the badges of a court, TASK-552 part G4) each group of a
 * sport only after a match of that sport, or once one of it is earned;
 * without, as before: the badges of football after `playsMatches`, and
 * those of a court only once one of them is earned. */
export function listedBadges(
  earned: ReadonlySet<ProfileBadge>,
  playsMatches: boolean | null,
  matchSports: readonly PlayedSportName[] | null = null,
): ProfileBadge[] {
  const anyEarned = (badges: readonly ProfileBadge[]): boolean =>
    badges.some((badge) => earned.has(badge));
  const shown = new Set<ProfileBadge>();
  if (ROUTES_ONLY) {
    // MuW for routes only records no match: the ones earned, no challenge.
    return PROFILE_BADGES.filter((badge, i) => i < DRAWING_BADGES || earned.has(badge));
  }
  if (matchSports === null) {
    if (playsMatches === true || anyEarned(MATCH_BADGES)) {
      MATCH_BADGES.forEach((badge) => shown.add(badge));
    }
    for (const badges of [BASKETBALL_BADGES, RACKET_BADGES, GOLF_BADGES]) {
      if (anyEarned(badges)) {
        badges.forEach((badge) => shown.add(badge));
      }
    }
  } else {
    for (const group of GROUPS) {
      if (
        group.sports.some((sport) => matchSports.includes(sport)) ||
        anyEarned(group.badges)
      ) {
        group.badges.forEach((badge) => shown.add(badge));
      }
    }
  }
  return PROFILE_BADGES.filter((badge, i) => i < DRAWING_BADGES || shown.has(badge));
}

type Props = {
  /** The badges the account earned; null from an API older than TASK-341. */
  badges: readonly ProfileBadge[] | null;
  /** It recorded a match (TASK-552 part G3); null or absent from an older
   * API: the badges of a match only once one is earned. */
  playsMatches?: boolean | null;
  /** The sports of its matches (TASK-552 part G4); null or absent from an
   * API, or an app, without the badges of a court. */
  matchSports?: readonly PlayedSportName[] | null;
};

/**
 * «Badges» on one's own profile (TASK-457, the user's choice of
 * 2026-11-12): every badge of the drawings with the line that says how it
 * is earned, the ones still to earn behind a lock. Under the name only the
 * earned ones are left (`BadgeRow`), as the others see them. Nothing from
 * an API that does not say the badges.
 */
export function BadgesSection({
  badges,
  playsMatches = null,
  matchSports = null,
}: Props) {
  const units = useUnits();
  if (badges === null) {
    return null;
  }
  const earned = new Set(badges);
  return (
    <View style={styles.box} testID="badges-section">
      <Text style={styles.title} accessibilityRole="header">
        {t("Badges")}
      </Text>
      {listedBadges(earned, playsMatches, matchSports).map((badge) => {
        const has = earned.has(badge);
        const name = badgeText(badge, units);
        const how = badgeHow(badge, units);
        return (
          <View
            key={badge}
            style={styles.row}
            testID={`badges-${badge}`}
            accessible
            accessibilityLabel={`${
              has ? name : t("Not earned yet: {badge}", { badge: name })
            }. ${how}`}
          >
            <View style={styles.circle}>
              {has ? (
                <Text style={styles.icon}>{BADGE_ICONS[badge]}</Text>
              ) : (
                <SportIcon
                  source={LINE_ICONS.lock}
                  size={LOCK_SIZE}
                  tint={color.textMuted}
                  testID={`badge-lock-${badge}`}
                />
              )}
            </View>
            <View style={styles.words}>
              <Text style={styles.name}>{name}</Text>
              <Text style={styles.how}>{how}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** The side of the circle behind a badge's sign. */
const CIRCLE = space.xl + space.md;

// A box on the surface, as the personal bests (PersonalBests.tsx).
const styles = StyleSheet.create({
  box: {
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  title: {
    ...font.heading,
    color: color.text,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  circle: {
    width: CIRCLE,
    height: CIRCLE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  icon: {
    fontSize: fontSize.body,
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
  how: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
});
