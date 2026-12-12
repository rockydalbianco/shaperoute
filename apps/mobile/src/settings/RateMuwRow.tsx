import { Linking, Platform } from "react-native";

import { t } from "../i18n";
import { OutRow } from "./ShareMuwRow";

/**
 * Whether «Rate MuW» shows on Android (TASK-608). Off while MuW is in
 * closed testing on Google Play: its page there opens for everyone only
 * once the app is in production. Turning it on is a one-line change and
 * an OTA, with the user's yes.
 */
export const RATE_ON_ANDROID = false;

/** MuW's page on the App Store, open on «Write a Review». */
export const APP_STORE_REVIEW =
  "https://apps.apple.com/app/id6820961883?action=write-review";
/** MuW's page in the Play Store app; no `canOpenURL` on `market://`. */
export const PLAY_STORE_APP = "market://details?id=app.getmuw.android";
/** The same page on the web, for a phone without the Play Store. */
export const PLAY_STORE_WEB =
  "https://play.google.com/store/apps/details?id=app.getmuw.android";

type Open = (url: string) => Promise<unknown>;

/**
 * Opens MuW's page on the store of `os`. On Android the Play Store app
 * first, the web page if that fails; a failure of the last is let go:
 * the row says nothing and promises nothing.
 */
export async function openStorePage(
  os: string,
  open: Open = (url) => Linking.openURL(url),
): Promise<void> {
  if (os === "android") {
    try {
      await open(PLAY_STORE_APP);
    } catch {
      await open(PLAY_STORE_WEB).catch(() => undefined);
    }
    return;
  }
  await open(APP_STORE_REVIEW).catch(() => undefined);
}

/** Whether «Rate MuW» shows on `os`: on iOS, and on Android once switched on. */
export function showsRate(os: string, onAndroid: boolean = RATE_ON_ANDROID): boolean {
  if (os === "ios") {
    return true;
  }
  return os === "android" && onAndroid;
}

type Props = {
  /** The phone's system, and the switch of Android: the tests' fakes. */
  os?: string;
  onAndroid?: boolean;
  open?: Open;
};

/**
 * «Rate MuW» in «Settings» (TASK-608): MuW's page on the store, where a
 * review is written. Nothing is asked for or given in return. Not shown
 * where the store page is not there for everyone yet (`RATE_ON_ANDROID`).
 */
export function RateMuwRow({
  os = Platform.OS,
  onAndroid = RATE_ON_ANDROID,
  open,
}: Props) {
  if (!showsRate(os, onAndroid)) {
    return null;
  }
  return (
    <OutRow
      icon="rate"
      label={t("Rate MuW")}
      testID="settings-rate-muw"
      onPress={() => {
        void openStorePage(os, open);
      }}
    />
  );
}
