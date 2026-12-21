import { StyleSheet } from "react-native";

import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";

/** The tallest bar of the week, in points. */
export const BAR_HEIGHT = 56;
/** A day with a match whose metres are unknown still shows a bar. */
export const MIN_BAR = 4;

/**
 * The looks of «Today» and «Matches» of the football and five-a-side mode
 * (TASK-552 part B4b), the «Outings» mode's (sportmode/OutingsToday,
 * OutingsPage): one sheet for both pages.
 */
export const pageStyles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: color.background,
  },
  content: {
    gap: space.lg,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
  title: {
    ...font.title,
    color: color.text,
  },
  // The only big control of the page, in the brand's yellow as «Record
  // your outing».
  record: {
    minHeight: MIN_TAP_SIZE + space.xl,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
  recordText: {
    color: color.onAccent,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
  },
  card: {
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  cardTitle: {
    ...font.cardTitle,
    color: color.text,
  },
  label: {
    ...font.small,
    color: color.textMuted,
    fontWeight: fontWeight.semibold,
  },
  line: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  muted: {
    ...font.small,
    flexShrink: 1,
    color: color.textMuted,
  },
  empty: {
    ...font.small,
    color: color.textMuted,
  },
  tiles: {
    flexDirection: "row",
    gap: space.sm,
    marginTop: space.xs,
  },
  bars: {
    flexDirection: "row",
    gap: space.sm,
    marginTop: space.xs,
  },
  day: {
    flex: 1,
    alignItems: "center",
    gap: space.xs,
  },
  track: {
    width: "100%",
    height: BAR_HEIGHT,
    justifyContent: "flex-end",
    borderRadius: radius.sm,
    backgroundColor: color.surfaceRaised,
    overflow: "hidden",
  },
  bar: {
    width: "100%",
    borderRadius: radius.sm,
    backgroundColor: color.accent,
  },
  weekday: {
    ...font.detail,
    color: color.textMuted,
  },
  row: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingVertical: space.sm,
  },
  rowText: {
    flex: 1,
    gap: space.xs / 2,
  },
  rowLabel: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  rowValue: {
    color: color.text,
    fontSize: fontSize.body,
  },
});
