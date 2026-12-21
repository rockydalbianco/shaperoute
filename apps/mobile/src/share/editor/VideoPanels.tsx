import { StyleSheet, View } from "react-native";

import { t } from "../../i18n";
import { space } from "../../theme/tokens";
import { CharacterRow } from "../CharacterRow";
import { EndingRow } from "../EndingRow";
import { LineColourRow } from "../LineColourRow";
import type { PostRun } from "../postRun";
import { ScenesRows } from "../ScenesRows";
import { StyleRow } from "../StyleRow";
import { TogetherRow, type TogetherState } from "../TogetherRow";
import type { VideoEdit } from "../videoEdit";
import { VideoEmojiRow } from "../VideoEmojiRow";

/** The video's tools that open a panel of its edit (all but «Music»). */
export type VideoTool = "colour" | "style" | "character" | "emoji";

type Props = {
  tool: VideoTool;
  run: PostRun;
  edit: VideoEdit;
  /** Each change at once, as «Edit video» did: there is no «Done». */
  onChange: (edit: VideoEdit) => void;
  /** «Together» (TASK-417): what the API said of the post's runners. */
  together?: TogetherState;
};

/**
 * The video's panels under its preview (TASK-529 part B3, ADR-0425): the
 * rows of «Edit video» (TASK-408) split by tool, so the video is made as
 * the poster is, with no sheet over it. «Colour» is the line's colour;
 * «Style» the look, «Together», the scenes and the ending; «Character» the
 * animal or the runner's image; «Emoji» those along the way and at the
 * end. Every choice holds at once.
 */
export function VideoPanel({
  tool,
  run,
  edit,
  onChange,
  together = { kind: "none" },
}: Props) {
  const change = (part: Partial<VideoEdit>) => onChange({ ...edit, ...part });
  switch (tool) {
    case "colour":
      return <LineColourRow line={edit.line} onChange={(line) => change({ line })} />;
    case "style":
      return (
        <View style={styles.rows} testID="video-panel-style">
          <StyleRow
            run={run}
            style={edit.style}
            line={edit.line}
            onChange={(style) => change({ style })}
          />
          <TogetherRow
            state={together}
            on={edit.together}
            onChange={(on) => change({ together: on })}
          />
          <ScenesRows edit={edit} onChange={change} />
          {!edit.off.includes("ending") && (
            <EndingRow ending={edit.ending} onChange={(ending) => change({ ending })} />
          )}
        </View>
      );
    case "character":
      return (
        <CharacterRow
          character={edit.character}
          onChange={(character) => change({ character })}
        />
      );
    case "emoji":
      return (
        <View style={styles.rows} testID="video-panel-emoji">
          <VideoEmojiRow
            title={t("Along the way")}
            emoji={edit.along}
            onChange={(along) => change({ along })}
            testID="along"
          />
          <VideoEmojiRow
            title={t("At the end")}
            emoji={edit.end}
            onChange={(end) => change({ end })}
            testID="end"
          />
        </View>
      );
  }
}

const styles = StyleSheet.create({
  rows: {
    gap: space.md,
  },
});
