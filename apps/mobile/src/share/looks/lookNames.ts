import { t } from "../../i18n";
import type { ShareLook } from "./lookModel";

/** A look's name, as the row shows it (the user's texts, 2026-12-25). */
export function lookName(look: ShareLook): string {
  switch (look) {
    case "night":
      return t("Night map");
    case "photo":
      return t("Photo");
    case "print":
      return t("Print");
    case "yellow":
      return t("Yellow");
  }
}
