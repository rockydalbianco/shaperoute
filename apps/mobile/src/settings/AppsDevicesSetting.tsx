import { useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { RowIcon } from "../sportSigns/RowIcon";
import { StravaSetting } from "../strava/StravaSetting";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { AppsDevicesPage, type AppsDevicesPageProps } from "./AppsDevicesPage";
import { useSettingsGroup } from "./settingsGroup";

/**
 * Whether «Apps and devices» is in «Settings» (TASK-607, ADR-0472). Off:
 * the row of Strava stays where it was. On since the user's «Sì,
 * uniformalo» (2026-12-12).
 */
export const APPS_DEVICES_ON: boolean = true;

type Props = Omit<AppsDevicesPageProps, "visible" | "onClose"> & {
  /** APPS_DEVICES_ON; the tests turn it on. */
  enabled?: boolean;
};

/**
 * «Apps and devices» in the SPORT group of «Settings» (TASK-607, ADR-0472):
 * one row that opens the page of what MuW connects to — Strava, Apple
 * Health, Apple Watch and the files of other apps. While it is off
 * (APPS_DEVICES_ON) it is the row of Strava, as before.
 */
export function AppsDevicesSetting({ enabled = APPS_DEVICES_ON, ...page }: Props) {
  if (!enabled) {
    return <StravaSetting />;
  }
  return <Row {...page} />;
}

function Row(page: Omit<AppsDevicesPageProps, "visible" | "onClose">) {
  const group = useSettingsGroup();
  const [open, setOpen] = useState(false);
  // The line names Apple Health and the watch: an iPhone's.
  const ios = page.ios ?? Platform.OS === "ios";
  const line = ios ? t("Connect Strava, Apple Health, your watch or a file") : null;
  return (
    <View style={[styles.menu, group]}>
      <Tap
        style={styles.row}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        // One name for the row: the sign is not read on its own.
        accessibilityLabel={
          line === null ? t("Apps and devices") : `${t("Apps and devices")}, ${line}`
        }
      >
        <RowIcon name="postLinks" />
        <View style={styles.words}>
          <Text style={styles.rowText}>{t("Apps and devices")}</Text>
          {line !== null && <Text style={styles.line}>{line}</Text>}
        </View>
      </Tap>
      <AppsDevicesPage {...page} visible={open} onClose={() => setOpen(false)} />
    </View>
  );
}

// The rows of «Settings» (`../profile/SettingsPage`), as «Body» has them.
const styles = StyleSheet.create({
  menu: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  row: {
    minHeight: MIN_TAP_SIZE + space.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  words: {
    flex: 1,
    gap: space.xs,
  },
  rowText: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.medium,
  },
  line: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
});
