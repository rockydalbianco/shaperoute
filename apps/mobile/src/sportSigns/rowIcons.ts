import type { ImageSourcePropType } from "react-native";

/**
 * The signs of the rows of «Settings» (TASK-510 part E, the user's choice
 * «Icona a linea per riga»): Lucide (ISC, `assets/ui/icons/LICENSE-lucide.txt`),
 * white PNGs drawn in `textMuted` by `RowIcon`, in place of each row's emoji.
 * The signs of `out/TASK-510/foglio.html`; rows that came after the sheet
 * take `users` («Approve followers») and `camera` («Photos of my activities»).
 */
export const ROW_ICONS = {
  phone: require("../../assets/ui/icons/smartphone.png"),
  email: require("../../assets/ui/icons/mail.png"),
  blocked: require("../../assets/ui/icons/ban.png"),
  language: require("../../assets/ui/icons/globe.png"),
  units: require("../../assets/ui/icons/ruler.png"),
  tone: require("../../assets/ui/icons/sun-moon.png"),
  body: require("../../assets/ui/icons/scale.png"),
  vo2max: require("../../assets/ui/icons/heart-pulse.png"),
  feedback: require("../../assets/ui/icons/message-square.png"),
  style: require("../../assets/ui/icons/shirt.png"),
  postLinks: require("../../assets/ui/icons/link.png"),
  followers: require("../../assets/ui/icons/users.png"),
  /** «Photos of my activities» (TASK-525 C), after the sheet too. */
  trackPhotos: require("../../assets/ui/icons/camera.png"),
  emailNotifications: require("../../assets/ui/icons/mail.png"),
  push: require("../../assets/ui/icons/bell.png"),
  away: require("../../assets/ui/icons/mail-clock.png"),
  offlineMaps: require("../../assets/ui/icons/map.png"),
  zoneReady: require("../../assets/ui/icons/map-pin.png"),
  zoneComing: require("../../assets/ui/icons/loader.png"),
  morningStretch: require("../../assets/ui/icons/sunrise.png"),
  gear: require("../../assets/ui/icons/backpack.png"),
  help: require("../../assets/ui/icons/circle-help.png"),
  terms: require("../../assets/ui/icons/file-text.png"),
  privacy: require("../../assets/ui/icons/shield.png"),
  messages: require("../../assets/ui/icons/mail.png"),
  /** «Share MuW» and «Rate MuW» (TASK-608), after the sheet too. */
  share: require("../../assets/ui/icons/share.png"),
  rate: require("../../assets/ui/icons/heart.png"),
} satisfies Record<string, ImageSourcePropType>;

export type RowIconName = keyof typeof ROW_ICONS;
