import { Platform } from "react-native";

/**
 * Whether the phone is an iPhone with build `first` of the app, or a later
 * one: the switch of what only a newer Apple Watch app knows. The watch app
 * travels inside the phone's, while an update reaches the older builds too.
 * `buildNumber` is the CFBundleVersion of the installed app
 * (`Constants.platform?.ios?.buildNumber`), never the update's; none (Expo
 * Go) or not a number is off, and so is Android, whose watch the phone does
 * not wake.
 */
export function fromPhoneBuild(
  first: number,
  buildNumber: string | null | undefined,
  os: string = Platform.OS,
): boolean {
  if (os !== "ios" || buildNumber == null || !/^\d+$/.test(buildNumber)) {
    return false;
  }
  return Number(buildNumber) >= first;
}
