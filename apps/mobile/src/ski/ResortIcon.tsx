import { useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";

import { apiUrl as configuredApiUrl } from "../api/apiUrl";
import { resortIconSource } from "../api/skiResorts";
import { color, fontWeight, radius } from "../theme/tokens";

/** The tints of the sign, from the recipes' covers: the text keeps 4.5:1 on
 * each, in every tone at every step. */
export const SIGN_TINTS = ["amber", "tomato", "leaf", "sea", "plum", "sand"] as const;
export type SignTint = (typeof SIGN_TINTS)[number];

/** The words of a name that make its initials: those with a capital
 * («Plan de Corones» → P, C), at most two. */
export function initialsOf(name: string): string {
  const words = name.split(/[\s,·\-–—/()'’.]+/).filter((word) => word !== "");
  const capitals = words
    .map((word) => word.charAt(0))
    .filter((first) => first !== first.toLowerCase() && first === first.toUpperCase());
  const chosen = capitals.length > 0 ? capitals : words.map((word) => word.charAt(0));
  return chosen.slice(0, 2).join("").toUpperCase();
}

/** The same resort, the same tint: from its id. */
export function tintOf(resortId: string): SignTint {
  let sum = 0;
  for (let at = 0; at < resortId.length; at += 1) {
    sum = (sum * 31 + resortId.charCodeAt(at)) % 9973;
  }
  return SIGN_TINTS[sum % SIGN_TINTS.length]!;
}

/** «IT» → «🇮🇹»; nothing for what is not a country code. */
export function flagOf(country: string | null | undefined): string {
  const code = country?.trim().toUpperCase() ?? "";
  if (!/^[A-Z]{2}$/.test(code)) {
    return "";
  }
  const base = 0x1f1e6 - "A".charCodeAt(0);
  return String.fromCodePoint(base + code.charCodeAt(0), base + code.charCodeAt(1));
}

type Props = {
  resort: {
    id: string;
    name: string;
    country?: string | null;
    icon_url?: string;
  };
  /** The side, in points. */
  size?: number;
  apiUrl?: string | null;
  apiKey?: string | null;
};

/**
 * Which resort it is, next to its name (TASK-549 part F1, ADR-0433; the
 * user's choice 2 of 2026-12-03): the icon its website declares, from MuW's
 * server only; without one, or when it does not load, MuW's sign: the
 * initials on a tint, with the country's flag. Small, and only beside the
 * name: the name says it to the screen reader.
 */
export function ResortIcon({
  resort,
  size = 40,
  apiUrl = configuredApiUrl(),
  apiKey,
}: Props) {
  const [broken, setBroken] = useState<string | null>(null);
  const source =
    apiUrl === null
      ? null
      : apiKey === undefined
        ? resortIconSource(apiUrl, resort)
        : resortIconSource(apiUrl, resort, apiKey);
  const box = { width: size, height: size, borderRadius: Math.round(size / 4) };
  if (source !== null && broken !== source.uri) {
    return (
      <Image
        source={source}
        style={[styles.icon, box]}
        resizeMode="contain"
        onError={() => setBroken(source.uri)}
        accessible={false}
        importantForAccessibility="no"
        testID={`resort-icon-${resort.id}`}
      />
    );
  }
  const flag = flagOf(resort.country);
  return (
    <View
      style={[styles.sign, box, { backgroundColor: color.dish[tintOf(resort.id)] }]}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      testID={`resort-sign-${resort.id}`}
    >
      <Text
        style={[styles.initials, { fontSize: Math.round(size * 0.4) }]}
        allowFontScaling={false}
      >
        {initialsOf(resort.name)}
      </Text>
      {flag !== "" && (
        <Text
          style={[styles.flag, { fontSize: Math.round(size * 0.3) }]}
          allowFontScaling={false}
        >
          {flag}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  icon: {
    backgroundColor: color.surfaceRaised,
  },
  sign: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
  },
  initials: {
    color: color.text,
    fontWeight: fontWeight.bold,
  },
  flag: {
    position: "absolute",
    right: -2,
    bottom: -4,
  },
});
