import { type ReactNode, useEffect, useState, useSyncExternalStore } from "react";
import {
  type StyleProp,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";

import { t } from "../i18n";
import { BLACK_YELLOW_ON } from "../theme/blackYellow";
import {
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  type Palette,
  paletteIn,
  radius,
  space,
  tone,
} from "../theme/tokens";
import { pillColours } from "../ui/PillButton";
import { Tap } from "../ui/Tap";

/**
 * The four entries of one's own «Profile» in the black-and-yellow look
 * (TASK-666 part H, ADR-0485; the board of «Profile» and the user's «Fallo
 * ora» and «Sì, così» of 2026-12-23), in the order they stand:
 *
 * - `week`: the page as it was, less what has an entry of its own;
 * - `activities`: the list of «My activities», there on the page;
 * - `drawings`: the gallery, drawings and photos;
 * - `badges`: the badges, with how each is earned.
 *
 * Who it is and who follows stay over them, whatever the entry.
 */
export const PROFILE_TABS = ["week", "activities", "drawings", "badges"] as const;

export type ProfileTab = (typeof PROFILE_TABS)[number];

/** The entry «Profile» opens on. */
export const PROFILE_TAB_FIRST: ProfileTab = "week";

/**
 * Past this size of the phone's text four names do not fit a row and stay
 * read: the entries stand two by two.
 */
export const PROFILE_TABS_LARGE_TEXT = 1.2;

/** A name gives up this much of its size, at most, to fit its place. */
export const PROFILE_TAB_MIN_SCALE = 0.7;

/** How many rows the entries take with the phone's text at `fontScale`. */
export function profileTabRows(fontScale: number): 1 | 2 {
  return fontScale > PROFILE_TABS_LARGE_TEXT ? 2 : 1;
}

/** The name of an entry, in the app's language. */
export function profileTabName(tab: ProfileTab): string {
  switch (tab) {
    case "week":
      return t("Week");
    case "activities":
      return t("Activities");
    case "drawings":
      return t("Drawings");
    case "badges":
      return t("Badges");
  }
}

/** The entry chosen, and the account that chose it (`User.id`). */
type Chosen = { account: number | null; tab: ProfileTab };

// The entry on screen is kept out of the page: «Profile» builds its first
// page again when one comes back from a page under it or from another
// tab, and the entry chosen has to be the one found. It is one account's:
// another account finds the first entry.
let chosen: Chosen = { account: null, tab: PROFILE_TAB_FIRST };
const watching = new Set<() => void>();

function watch(told: () => void): () => void {
  watching.add(told);
  return () => {
    watching.delete(told);
  };
}

function chosenNow(): Chosen {
  return chosen;
}

function choose(next: Chosen): void {
  if (next.account === chosen.account && next.tab === chosen.tab) {
    return;
  }
  chosen = next;
  for (const told of [...watching]) {
    told();
  }
}

/**
 * Puts an entry of `account`'s «Profile» on screen. The selector calls it;
 * a link or a notification that opens «Profile» for its badges or a
 * drawing calls it first, so that one lands on the right entry (none does
 * today).
 */
export function openProfileTab(tab: ProfileTab, account: number): void {
  choose({ account, tab });
}

/**
 * The entry of `account`'s «Profile» on screen: the one it chose, the
 * first if the last to choose was another account.
 */
export function useProfileTab(account: number): ProfileTab {
  const now = useSyncExternalStore(watch, chosenNow, chosenNow);
  return now.account === account ? now.tab : PROFILE_TAB_FIRST;
}

/**
 * What the selector is drawn with, from the look's colours: a track of the
 * cards' ground with its line, the entry on screen a pill of the yellow
 * button's colours (its dark edge finds it in the light tone, where the
 * yellow does not stand out by itself), the others the muted text.
 */
export function profileTabColours(palette: Palette) {
  const open = pillColours("primary", palette);
  return {
    track: palette.surface,
    trackEdge: palette.border,
    open: open.fill ?? palette.accent,
    openEdge: open.edge,
    openInk: open.ink,
    other: palette.textMuted,
  };
}

// The look's own colours whatever the switch says (as `ui/PillButton`):
// nothing shows the selector while the look is off.
const LOOK = profileTabColours(paletteIn(tone, true));

/**
 * The selector of «Profile» (the board's track of four places): each entry
 * a button, the one on screen «selected» and a yellow pill. Four in a row;
 * two by two with a large text (`profileTabRows`), and each name on one
 * line, a little smaller where a language needs it. It scrolls nowhere:
 * the swipe between the app's tabs is not met.
 */
export function ProfileTabsBar({ account }: { account: number }) {
  const tab = useProfileTab(account);
  const { fontScale } = useWindowDimensions();
  const two = profileTabRows(fontScale) === 2;
  // Another account's choice is let go for good, not only passed over: the
  // one that left finds the first entry too when it comes back.
  useEffect(() => {
    if (chosenNow().account !== account) {
      choose({ account, tab: PROFILE_TAB_FIRST });
    }
  }, [account]);
  return (
    <View style={[styles.track, two && styles.trackTwo]} testID="profile-tabs">
      {PROFILE_TABS.map((value) => {
        const selected = value === tab;
        return (
          <Tap
            key={value}
            style={[
              styles.place,
              two ? styles.placeHalf : styles.placeQuarter,
              selected && styles.placeOpen,
            ]}
            onPress={() => openProfileTab(value, account)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            testID={`profile-tab-${value}`}
          >
            <Text
              style={[styles.name, selected && styles.nameOpen]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={PROFILE_TAB_MIN_SCALE}
            >
              {profileTabName(value)}
            </Text>
          </Tap>
        );
      })}
    </View>
  );
}

type PaneProps = {
  /** The entry these blocks are under. */
  of: ProfileTab;
  /** The entry on screen (`useProfileTab`). */
  shown: ProfileTab;
  /** Not on the page as it was: nothing at all with the look off. */
  added?: boolean;
  /** The room between its blocks, as their place on the page gives it. */
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/**
 * Blocks of «Profile» under one entry. With the look off it is not there:
 * its blocks stand on the page as they did. With the look on:
 *
 * - they are built the first time their entry is opened, so an entry not
 *   looked at asks the API nothing;
 * - then they are hidden, not taken away, while another entry is on
 *   screen: coming back asks nothing again and finds them as they were
 *   left (the list of «My activities» reads the API when it is built);
 * - hidden, they take no room, no touch and no reader of the screen.
 */
export function ProfilePane({ of, shown, added = false, style, children }: PaneProps) {
  const open = shown === of;
  const [built, setBuilt] = useState(open);
  if (open && !built) {
    setBuilt(true);
  }
  if (!BLACK_YELLOW_ON) {
    return added ? null : <>{children}</>;
  }
  if (!built && !open) {
    return null;
  }
  return (
    <View
      style={[style, !open && styles.away]}
      accessibilityElementsHidden={!open}
      importantForAccessibility={open ? "auto" : "no-hide-descendants"}
      testID={`profile-pane-${of}`}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: "row",
    padding: space.xs,
    // Round as the pills in it, one row or two.
    borderRadius: MIN_TAP_SIZE / 2 + space.xs,
    borderWidth: 1,
    borderColor: LOOK.trackEdge,
    backgroundColor: LOOK.track,
  },
  trackTwo: {
    flexWrap: "wrap",
  },
  place: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.xs,
    borderRadius: radius.pill,
    // The line of the one on screen takes no room from the others'.
    borderWidth: 1,
    borderColor: LOOK.track,
  },
  placeQuarter: {
    flex: 1,
  },
  placeHalf: {
    flexBasis: "50%",
  },
  placeOpen: {
    backgroundColor: LOOK.open,
    borderColor: LOOK.openEdge,
  },
  name: {
    color: LOOK.other,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
    textAlign: "center",
  },
  nameOpen: {
    color: LOOK.openInk,
    fontWeight: fontWeight.bold,
  },
  away: {
    display: "none",
    pointerEvents: "none",
  },
});
