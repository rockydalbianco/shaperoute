import { DRAWING_MAX_PHOTOS } from "@shaperoute/shared-types";
import * as Sharing from "expo-sharing";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import {
  initialWindowMetrics,
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import { useActivitiesDoor } from "../activities/activitiesDoor";
import { postLabel, PostSheet } from "../activities/ActivityPost";
import { useMessagesDoor } from "../messages/messagesDoor";
import { isTrackless } from "../activities/snow";
import { GYM_CARD_WIDTH, gymCardHeight } from "../gym/gymShareModel";
import { GYM_SHARE_CARD_ON, GYM_SHARE_VIDEO_ON } from "../gym/gymShareOn";
import {
  firstPostPhoto,
  GYM_PHOTO_WAIT_MS,
  type GymSharePhoto,
  photoDrawn,
  photoLeft,
  photoToolName,
  storyPhotoOf,
} from "../gym/gymSharePhoto";
import { GymSharePicture } from "../gym/GymSharePicture";
import { GYM_VIDEO_FILE } from "../gym/gymVideo";
import { useGymShareKey } from "../gym/useGymShareKey";
import { useGymVideo } from "../gym/useGymVideo";
import { PoolSharePicture } from "../pool/PoolSharePicture";
import { MatchSharePicture } from "../match/MatchSharePicture";
import { isMatchSport } from "../match/matchSport";
import { useMatchPost } from "../match/useMatchPost";
import { isPoolLine } from "../pool/PoolTile";
import { t } from "../i18n";
import type { ImageSource } from "../route/pickImage";
import { phonePhotoUri } from "../social/drawingPhotos";
import { useDrawingsDoor } from "../social/drawingsDoor";
import { GYM } from "../sports/gym";
import { pickDrawingPhoto } from "../social/pickDrawingPhoto";
import { waitingText } from "../social/PublicParts";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  type ShareColour,
  space,
} from "../theme/tokens";
import { ColourPanel, TrackColourPanel } from "./editor/ColourPanel";
import { EmojiPanel } from "./editor/EmojiPanel";
import { FormatTabs } from "./editor/FormatTabs";
import { LinePanel } from "./editor/LinePanel";
import { NumbersPanel } from "./editor/NumbersPanel";
import {
  formatsOf,
  type ShareFormat,
  type ShareTool,
  toolsOf,
} from "./editor/shareEditor";
import { ToolBar } from "./editor/ToolBar";
import { PlacedTrackPhoto } from "./editor/PlacedTrackPhoto";
import { VideoPanel } from "./editor/VideoPanels";
import { togetherTracks } from "./togetherClock";
import { useTogether } from "./useTogether";
import { MusicRow } from "./MusicRow";
import { hasLooks } from "./looks/lookModel";
import { LooksPage } from "./looks/LooksPage";
import { SHARE_LOOKS_ON } from "./looks/shareLooksOn";
import { PostButton } from "./PostButton";
import { POST_RATIO, PostImage } from "./PostImage";
import {
  type PostResult,
  type PostRun,
  postCaption,
  postRequestOf,
  resultsOf,
} from "./postRun";
import { FIRST_STYLE, type PostStyle, type PostThickness } from "./postStyle";
import { RunVideo } from "./RunVideo";
import { postPictureToFeed } from "./postToFeed";
import { pictureProblem, sharePicture } from "./sharePicture";
import {
  addSticker,
  moveSticker,
  placedOf,
  removeSticker,
  type Sticker,
  stickersOf,
} from "./stickers";
import { StravaPostRow } from "./StravaPostRow";
import {
  canMakeTrackPhoto,
  FIRST_PLACE,
  STICKER_RATIO,
  TRACK_PHOTO_RATIO,
  TRACK_PHOTO_RESULTS,
  type TrackPlace,
} from "./trackPhotoFrame";
import { TrackSticker } from "./TrackSticker";
import { FIRST_EDIT, type VideoEdit } from "./videoEdit";
import { type VideoOutcome, videoProblem } from "./videoFile";
import { hearMusic, type Music } from "./videoMusic";
import { VideoPreview } from "./VideoPreview";
import { type VideoScene, videoScene } from "./videoScene";

/** The close sign, from Lucide (ISC, assets/ui/icons/LICENSE-lucide.txt). */
const CLOSE_ICON = require("../../assets/ui/icons/x.png");

/** The share of the screen's height the picture takes: the tools fit under it. */
const POST_HEIGHT_SHARE = 0.46;

type Props = {
  run: PostRun;
  onClose: () => void;
  /** Another member's post in the Feed (TASK-525 C, inside since part B4):
   * who ran it, written on the photo. Only «Photo» and «Sticker» then: a
   * drawing of another member leaves the app as a poster or a video with
   * nobody's consent (TASK-355, the user's choice). */
  owner?: string;
  /** The format the page opens on, when it has it; else its first. */
  first?: ShareFormat;
};

/** The name of the account on this phone, as the photo writes it; null
 * without one: no name, no photo (TASK-525, the user's choice). */
function useOwnName(): string | null {
  const { state } = useMessagesDoor().account;
  return state.status === "signedIn" ? state.session.user.username : null;
}

/**
 * The post of a run, to make and share: one editor (TASK-529, ADR-0425,
 * the direction the user approved on 2026-12-02). At the top only the
 * close sign and the formats: «Poster», «Photo», «Sticker», «Video». The
 * picture in the middle; under it the format's tools, each opening a small
 * panel: on the poster «Colour» (ground and line), «Line» (thickness),
 * «Numbers», «Title» (a switch) and «Emoji»; on the video the choices of
 * «Edit video» (TASK-408) as panels since part B3: its line's colour,
 * «Style», «Character», «Music» (TASK-301) and its emoji; on «Photo» (TASK-525) the line's colour,
 * thickness and numbers and «Change photo», the line moved and sized on the
 * photo with the fingers; on «Sticker» the same without a photo (part B2).
 * At the bottom one yellow «Share», the phone's sheet (Instagram, Save
 * Image, Copy: the user's choice); under the tools, Strava. The photo
 * stays on the phone: shrunk to 1080 px as a post's, drawn here, made a
 * PNG; nothing of it, nor of the sticker, goes to the server, unless the
 * runner taps «Post to Feed» (TASK-546 part B, ADR-0431): beside «Share»
 * on one's own saved run, for the poster and the photo, it makes the
 * picture a photo of the run's post, the first (postToFeed.ts). Once a poster or a video is shared, it goes to the API with its saved run
 * (TASK-258), and opens as it was the next time: its numbers and emoji,
 * not its colours. A workout at the gym and a swim in a pool share their
 * tile alone (TASK-385 part D, TASK-400 part C): no formats nor tools. With
 * `GYM_SHARE_CARD_ON`, one's own workout at the gym shares the Feed's card
 * instead (TASK-669, ADR-0487): «Post», a PNG of 1080 × 1350, and «Story»,
 * 1080 × 1920 (GymSharePicture lays it out at those pixels). The Story has
 * the first photo of the workout's post at its top (part A2, the user's
 * «Sì, così», 2026-12-22), and one tool, «Change photo», or «Add photo» when
 * it has none: a photo from the phone as «Photo»'s, which stays in this
 * page, is never a photo of the post and never goes to the server. Opened
 * with «Share» on one's own post in the Feed, the page has no key of the
 * workout: it is found among the account's own posts (part A2b,
 * `useGymShareKey`), and the card and its photo come when it does; «Share»
 * does not wait for it. With `GYM_SHARE_VIDEO_ON` the card has a third
 * format, «Video» (part B2): the card building itself in twelve seconds
 * (`gymVideo.ts`), previewed and made as a run's video is, with one tool,
 * «Music», and a file of its own name. It shows what the post shows, so
 * «Share» waits there until the API has said what that is (`useGymVideo`).
 * «Photo with track» in the Feed opens it too since part B4: on «Photo»,
 * and on another member's post with only the photo and the sticker.
 * With `SHARE_LOOKS_ON`, one's own activity with a line opens on the ready
 * looks (TASK-699, ADR-0508, `LooksPage`), and this editor is their «Edit».
 */
export function SharePost(props: Props) {
  const { onClose } = props;
  // The ready looks first (TASK-699), until «Edit».
  const [editing, setEditing] = useState(false);
  const looks = !editing && opensOnLooks(props);
  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      {/* Its own edges: from the Feed it opens inside the Pager, whose pages
          have no top edge, and «Close» went under the status bar. */}
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        {looks ? (
          <LooksPage
            run={props.run}
            onClose={onClose}
            onEdit={() => setEditing(true)}
          />
        ) : (
          <SharePage {...props} />
        )}
      </SafeAreaProvider>
    </Modal>
  );
}

/** Whether «Share» opens on the ready looks: one's own activity, with a line
 * to draw. Not a pool nor a football match, which share their own card, and
 * not a page asked to open on one format («Photo with track» in the Feed). */
function opensOnLooks({ run, owner, first }: Props): boolean {
  return (
    SHARE_LOOKS_ON &&
    owner === undefined &&
    first === undefined &&
    run.match === undefined &&
    !(run.activity !== undefined && isMatchSport(run.activity)) &&
    !isPoolLine(run.activity, run.track) &&
    hasLooks(run)
  );
}

function SharePage({ run, onClose, owner, first }: Props) {
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const postWidth = Math.min(
    window.width - 2 * space.lg,
    (window.height * POST_HEIGHT_SHARE) / POST_RATIO,
  );
  const results = useMemo(() => resultsOf(run), [run]);
  // A swim in a pool goes as a workout: its tile alone (TASK-400 part C).
  const pool = isPoolLine(run.activity, run.track);
  // A match shares its post's card alone (TASK-552 part G2): the one made
  // with it, or from the Feed the one its post has; without either, the
  // poster as before. Never another member's: its score is theirs to share,
  // and «Photo with track» is what was asked for.
  const asked = useMatchPost(run.drawingId ?? "", {
    on:
      owner === undefined &&
      run.match === undefined &&
      run.drawingId !== undefined &&
      run.activity !== undefined &&
      isMatchSport(run.activity),
  });
  const match = owner === undefined ? (run.match ?? asked) : null;
  const gym = isTrackless(run.activity) || pool || match !== null;
  const { keepPost } = useActivitiesDoor();
  const kept = run.post ?? null;
  // Every result the run has, on: the runner turns off what they keep. A
  // post shared before opens as it was (TASK-258).
  const [shown, setShown] = useState<PostResult[]>(() =>
    kept === null ? results : results.filter((r) => kept.results.includes(r)),
  );
  const [stickers, setStickers] = useState<Sticker[]>(() =>
    kept === null ? [] : stickersOf(kept.emoji),
  );
  // How the poster is drawn, yellow with a black line when the post opens
  // (TASK-529): not kept with the post, as the look was not (TASK-450).
  const [postStyle, setPostStyle] = useState<PostStyle>(FIRST_STYLE);
  // The name on the photo: the owner's on another member's post.
  const signedName = useOwnName();
  const ownName = owner ?? signedName;
  // The card of one's own workout at the gym (TASK-669 part A1): the gym
  // alone, never another member's workout, and with the name it writes.
  const gymCard =
    GYM_SHARE_CARD_ON &&
    run.activity === GYM.activity &&
    owner === undefined &&
    signedName !== null;
  // The workout's key for its card: the page's own, or from the Feed the
  // one found among the account's posts (part A2b); null until it is.
  const gymKey = useGymShareKey(run, gymCard);
  // Its video too (part B2): «Video» after «Post» and «Story», only where
  // the card is.
  const gymVideo = gymCard && GYM_SHARE_VIDEO_ON;
  const formats = formatsOf({
    tileOnly: gym,
    trackPhoto: canMakeTrackPhoto(run, ownName),
    trackOnly: owner !== undefined,
    gymCard,
    gymVideo,
  });
  const [format, setFormat] = useState<ShareFormat>(() =>
    first !== undefined && formats.includes(first) ? first : (formats[0] ?? "poster"),
  );
  // Which of the workout's card it is, when it is one.
  const cardFormat = format === "story" ? "story" : "post";
  // The page on a workout's video, not on a run's.
  const onGymVideo = gymVideo && format === "video";
  const [panel, setPanel] = useState<ShareTool | null>(null);
  const [sharing, setSharing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // «Post to Feed» (TASK-546 part B): the picture on its way to the run's
  // post, what came of it, and the form of the post when the run is one
  // nobody else sees yet.
  const drawings = useDrawingsDoor();
  const [posting, setPosting] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  // The photo and the sticker (TASK-525, inside since part B2): the
  // runner's photo, once drawn, and the line as the tools set it.
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoReady, setPhotoReady] = useState(false);
  // Which choice of a photo is which: one begun earlier never takes the
  // place of one begun after it, however late its picture comes.
  const choices = useRef({ begun: 0, taken: 0 });
  // The Story of one's own workout at the gym (TASK-669 part A2): at its top
  // the first photo of its post, or the one chosen here, which is `photo`
  // above. The post's photos are asked once the Story is opened and by the
  // workout's key, so only for one's own saved workout: this phone's at
  // once, the API's when it answers.
  const [storyOpened, setStoryOpened] = useState(gymCard && format === "story");
  if (gymCard && format === "story" && !storyOpened) {
    setStoryOpened(true);
  }
  const storyKey = gymCard && storyOpened ? gymKey : null;
  const { choiceOf, photosOf, orderOf } = drawings;
  const onPhone = useMemo(
    () =>
      storyKey === null
        ? null
        : firstPostPhoto(photosOf(storyKey, []), orderOf(storyKey, null)),
    [storyKey, photosOf, orderOf],
  );
  const [fromApi, setFromApi] = useState<GymSharePhoto | null>(null);
  useEffect(() => {
    if (storyKey === null) {
      return;
    }
    let live = true;
    void choiceOf(storyKey).then(
      (choice) => {
        if (live && choice?.kind === "known") {
          setFromApi(
            firstPostPhoto(
              photosOf(storyKey, choice.photos),
              orderOf(storyKey, choice.order ?? null),
            ),
          );
        }
      },
      // No answer: the photos of this phone alone.
      () => {},
    );
    return () => {
      live = false;
    };
  }, [storyKey, choiceOf, photosOf, orderOf]);
  // The post's photos given up: one that did not open or come in time.
  const [gone, setGone] = useState<string[]>([]);
  const chosen = useMemo(
    () => (photo === null ? null : { uri: phonePhotoUri(photo) }),
    [photo],
  );
  const storyPhoto = gymCard
    ? storyPhotoOf(cardFormat, chosen, photoLeft([fromApi, onPhone], gone))
    : null;
  // The address of the photo the card last drew, and the one «Share» still
  // waits for: a picture taken before it would have an empty band.
  const [drawn, setDrawn] = useState<string | null>(null);
  const awaited = photoDrawn(storyPhoto, drawn) ? null : (storyPhoto?.uri ?? null);
  /** The Story's photo at `uri` did not open, or did not come in time: one
   * chosen here says so; the post's leaves quietly, and the Story is the one
   * without it. */
  const giveUp = useCallback(
    (uri: string) => {
      if (chosen !== null && chosen.uri === uri) {
        setPhoto(null);
        setProblem(t("Could not open the picture. Try again."));
      } else {
        setGone((now) => (now.includes(uri) ? now : [...now, uri]));
      }
    },
    [chosen],
  );
  // «Share» never stays held by a photo that does not come.
  useEffect(() => {
    if (awaited === null) {
      return;
    }
    const timer = setTimeout(() => giveUp(awaited), GYM_PHOTO_WAIT_MS);
    return () => clearTimeout(timer);
  }, [awaited, giveUp]);
  const [trackLine, setTrackLine] = useState<ShareColour>("yellow");
  const [trackThickness, setTrackThickness] = useState<PostThickness>("medium");
  const [place, setPlace] = useState<TrackPlace>(FIRST_PLACE);
  // The distance and the time when they open, as TASK-525 made them.
  const [trackShown, setTrackShown] = useState<PostResult[]>(() =>
    TRACK_PHOTO_RESULTS.filter((r) => results.includes(r)),
  );
  // The video's music, none when the post opens (TASK-301).
  const [music, setMusic] = useState<Music | null>(null);
  // The video as its panels make it: «Night», no animal, the yellow line,
  // no emoji of its own when the post opens (TASK-351, TASK-408).
  const [edit, setEdit] = useState<VideoEdit>(FIRST_EDIT);
  // «Together» (TASK-417 part D2b): the people tagged who ran with the
  // author, for a post of the Feed only. Asked once the video is opened,
  // not for a poster or a photo (TASK-538): it is the heaviest question of
  // the editor, and kept while the editor is open.
  const [videoOpened, setVideoOpened] = useState(format === "video");
  if (format === "video" && !videoOpened) {
    setVideoOpened(true);
  }
  // Not for a workout: nobody runs along a card.
  const together = useTogether(videoOpened && !gym ? (run.drawingId ?? null) : null);
  const page = together.page;
  // A workout's video (part B2): asked and made once «Video» is opened, and
  // kept while the page is open.
  const gymFilm = useGymVideo({
    on: gymVideo && videoOpened,
    gymKey,
    durationS: Math.round(run.durationMs / 1000),
    name: signedName ?? "",
    title: run.title,
    ...(run.startedAt === undefined ? {} : { startedAt: run.startedAt }),
  });
  /** The scene's options of an edit: the runners when «Together» is on. */
  const optionsOf = useCallback(
    (next: VideoEdit) => ({
      ...next,
      runners: next.together && page !== null ? togetherTracks(page, next.line) : null,
    }),
    [page],
  );
  // The video being made, with its music, and how much of it is (TASK-295);
  // the map under it, and the post on yellow for when the map does not
  // come (TASK-351).
  const [video, setVideo] = useState<{
    scene: VideoScene;
    fallback: VideoScene;
    music: Music | null;
    /** The file's name when it is not a run's (a workout's, part B2). */
    file: string | null;
  } | null>(null);
  const [made, setMade] = useState(0);
  const post = useRef<View>(null);
  const caption = postCaption(
    run,
    shown,
    stickers.map((s) => s.emoji),
  );

  const onTrack = format === "photo" || format === "sticker";

  function toggle(result: PostResult) {
    const flip = (now: PostResult[]) =>
      now.includes(result) ? now.filter((r) => r !== result) : [...now, result];
    if (onTrack) {
      // In the post's order, whatever order they were turned on in.
      setTrackShown((now) => results.filter((r) => flip(now).includes(r)));
    } else {
      setShown(flip);
    }
  }

  function chooseFormat(next: ShareFormat) {
    setProblem(null);
    setNote(null);
    setFormat(next);
    setPanel(null);
    // The Story's photo is drawn again when the Story comes back.
    setDrawn(null);
  }

  /** A photo from the library or the camera, for «Photo» (TASK-525). */
  async function choosePhoto(source: ImageSource) {
    setProblem(null);
    choices.current.begun += 1;
    const mine = choices.current.begun;
    const picked = await pickDrawingPhoto(source);
    if (picked.kind === "picked") {
      if (mine < choices.current.taken) {
        return;
      }
      choices.current.taken = mine;
      setPhotoReady(false);
      setPhoto(picked.base64);
      setPanel(null);
    } else if (picked.kind === "denied") {
      setProblem(
        t(
          "The camera is off for this app. Allow it in Settings, or choose a picture instead.",
        ),
      );
    } else if (picked.kind === "too_large") {
      setProblem(t("This picture is too large. Choose a smaller one."));
    } else if (picked.kind === "pick_failed") {
      setProblem(t("Could not open the picture. Try again."));
    }
  }

  function pressTool(tool: ShareTool) {
    if (tool === "title") {
      setPostStyle((now) => ({ ...now, title: !now.title }));
      return;
    }
    setPanel((now) => (now === tool ? null : tool));
  }

  /** The post as it is now, to the API with its run; nothing before «Save». */
  function keep() {
    // A workout's post has nothing of a run's to keep (TASK-385 part D).
    if (run.key !== null && !gym) {
      keepPost(run.key, postRequestOf(run, shown, placedOf(stickers)));
    }
  }

  async function sharePoster() {
    setProblem(null);
    setSharing(true);
    const outcome = await sharePicture(post);
    setSharing(false);
    setProblem(pictureProblem(outcome));
    // The photo and the sticker stay on the phone (TASK-525).
    if (outcome === "shared" && !onTrack) {
      keep();
    }
  }

  /** The picture as it is now, a photo of the run's post in the Feed
   * (TASK-546 part B): sent while others see the run; else the form of
   * the post opens, for the runner to say who sees it. */
  async function postToFeed() {
    if (run.key === null) {
      return;
    }
    setProblem(null);
    setNote(null);
    setPosting(true);
    const outcome = await postPictureToFeed(post, run.key, drawings);
    setPosting(false);
    switch (outcome.kind) {
      case "added":
        if (!outcome.seen) {
          setChoosing(true);
        } else {
          setNote(
            outcome.waiting
              ? waitingText(outcome.visibility)
              : t("Added to your post."),
          );
        }
        break;
      case "full":
        setProblem(
          t("Your post has {count} photos already. Remove one first.", {
            count: DRAWING_MAX_PHOTOS,
          }),
        );
        break;
      case "failed":
        setProblem(outcome.problem ?? t("Could not add it to your post. Try again."));
        break;
    }
  }

  /** The post as it is now, as a video: made, then shared (TASK-295). */
  async function shareVideo() {
    setProblem(null);
    if (!(await Sharing.isAvailableAsync())) {
      setProblem(videoProblem("no_sharing"));
      return;
    }
    hearMusic(null);
    setMade(0);
    if (onGymVideo) {
      // A workout's video has no map that may not come: one scene for both.
      const scene = gymFilm.scene;
      if (scene !== null) {
        setVideo({ scene, fallback: scene, music, file: GYM_VIDEO_FILE });
      }
      return;
    }
    setVideo({
      scene: videoScene(run, shown, stickers, edit.style, optionsOf(edit)),
      fallback: videoScene(run, shown, stickers, "paper", optionsOf(edit)),
      music,
      file: null,
    });
  }

  function videoEnded(outcome: VideoOutcome) {
    setVideo(null);
    setProblem(videoProblem(outcome));
    if (outcome === "shared") {
      keep();
    }
  }

  const onVideo = onGymVideo || (!gym && format === "video");
  // One's own saved run, as a poster or a photo: the sticker is a layer
  // for another app, the video waits for videos in the Feed (TASK-336).
  const canPost =
    run.key !== null &&
    owner === undefined &&
    signedName !== null &&
    !gym &&
    run.mayPost !== false &&
    (format === "poster" || format === "photo");
  // The photo is shared once it is drawn (TASK-525).
  const busy =
    sharing ||
    video !== null ||
    (format === "photo" && (photo === null || !photoReady)) ||
    awaited !== null ||
    // A workout's video shows what its post shows: not before that is known.
    (onGymVideo && !gymFilm.ready);
  const photoWidth = Math.min(
    window.width - 2 * space.lg,
    (window.height * POST_HEIGHT_SHARE) / TRACK_PHOTO_RATIO,
  );
  // The card of a workout: 4:5 for «Post», 9:16 for «Story».
  const cardWidth = Math.min(
    window.width - 2 * space.lg,
    (window.height * POST_HEIGHT_SHARE * GYM_CARD_WIDTH) / gymCardHeight(cardFormat),
  );
  // The sticker is a layer, not a page: a little smaller, on a ground.
  const stickerWidth = Math.min(
    window.width - 4 * space.lg,
    (window.height * POST_HEIGHT_SHARE * 0.85) / STICKER_RATIO,
  );
  // The video with an edit, for the previews (part C2c).
  const sceneOf = useCallback(
    (next: VideoEdit) => videoScene(run, shown, stickers, next.style, optionsOf(next)),
    [optionsOf, run, shown, stickers],
  );
  // A workout's card has tools on its Story, the photo (part A2), and on
  // its video, the music (part B2).
  const tools = toolsOf(format, gymCard);
  const shareText = sharing
    ? t("Making the picture…")
    : video !== null
      ? t("Making the video… {percent}%", { percent: Math.round(made * 100) })
      : t("Share");

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Under the screen's content, at the top corner (RunVideo). */}
      {video !== null && (
        <RunVideo
          scene={video.scene}
          fallback={video.fallback}
          music={video.music}
          onProgress={setMade}
          onEnd={videoEnded}
          {...(video.file === null ? {} : { fileName: video.file })}
        />
      )}
      <View style={styles.header}>
        <Pressable
          style={styles.close}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t("Close")}
          testID="share-close"
        >
          <Image
            source={CLOSE_ICON}
            style={styles.closeIcon}
            accessibilityIgnoresInvertColors
          />
        </Pressable>
        {formats.length > 0 && (
          <View style={styles.formats}>
            <FormatTabs formats={formats} format={format} onChange={chooseFormat} />
          </View>
        )}
      </View>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: space.lg }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.center}>
          {match !== null ? (
            <MatchSharePicture
              ref={post}
              match={match}
              durationS={Math.round(run.durationMs / 1000)}
              metres={Math.round(run.distanceM)}
              width={postWidth}
              height={postWidth * POST_RATIO}
            />
          ) : pool ? (
            <PoolSharePicture
              ref={post}
              poolKey={run.key}
              drawingId={run.drawingId ?? null}
              durationS={Math.round(run.durationMs / 1000)}
              metres={Math.round(run.distanceM)}
              width={postWidth}
              height={postWidth * POST_RATIO}
            />
          ) : onGymVideo && gymFilm.scene !== null ? (
            <GymVideoPreview scene={gymFilm.scene} held={video !== null} />
          ) : gymCard ? (
            <GymSharePicture
              ref={post}
              gymKey={gymKey}
              durationS={Math.round(run.durationMs / 1000)}
              width={cardWidth}
              height={(cardWidth * gymCardHeight(cardFormat)) / GYM_CARD_WIDTH}
              card={{
                format: cardFormat,
                name: signedName,
                title: run.title,
                ...(run.startedAt === undefined ? {} : { startedAt: run.startedAt }),
                photo: storyPhoto,
              }}
              onPhotoLoad={setDrawn}
              onPhotoError={giveUp}
            />
          ) : gym ? (
            <GymSharePicture
              ref={post}
              gymKey={run.key}
              durationS={Math.round(run.durationMs / 1000)}
              width={postWidth}
              height={postWidth * POST_RATIO}
            />
          ) : onVideo ? (
            <VideoPreview edit={edit} sceneOf={sceneOf} held={video !== null} />
          ) : format === "photo" && ownName !== null ? (
            photo === null ? (
              <View
                style={[
                  styles.noPhoto,
                  { width: photoWidth, height: photoWidth * TRACK_PHOTO_RATIO },
                ]}
                testID="track-photo-empty"
              >
                <PhotoButtons onChoose={(source) => void choosePhoto(source)} />
              </View>
            ) : (
              <PlacedTrackPhoto
                ref={post}
                photo={photo}
                run={run}
                username={ownName}
                width={photoWidth}
                line={trackLine}
                thickness={trackThickness}
                results={trackShown}
                place={place}
                onPlace={setPlace}
                onLoad={() => setPhotoReady(true)}
                onError={() => setProblem(t("Could not open the picture. Try again."))}
              />
            )
          ) : format === "sticker" && ownName !== null ? (
            // A ground under the sticker, not in it: the PNG stays clear.
            <View style={styles.stickerGround}>
              <TrackSticker
                ref={post}
                run={run}
                username={ownName}
                width={stickerWidth}
                line={trackLine}
                thickness={trackThickness}
                results={trackShown}
              />
            </View>
          ) : (
            // A thin edge around the picture, not in it: «Night» has the
            // page's own dark, and its edges would not show (TASK-450).
            <View style={styles.frame} testID="post-frame">
              <PostImage
                ref={post}
                run={run}
                shown={shown}
                stickers={stickers}
                postStyle={postStyle}
                width={postWidth}
                onMoveSticker={(id, x, y) =>
                  setStickers((now) => moveSticker(now, id, x, y))
                }
                onRemoveSticker={(id) => setStickers((now) => removeSticker(now, id))}
              />
            </View>
          )}
        </View>
        {format === "photo" && photo !== null && (
          <Text style={styles.hint}>
            {t("Drag the shape where you want it, then let go.")}
          </Text>
        )}
        {format === "sticker" && (
          <Text style={styles.hint}>
            {t("Tap Copy, then paste it on your photo in an Instagram Story.")}
          </Text>
        )}
        {problem !== null && (
          <Text style={styles.problem} accessibilityRole="alert">
            {problem}
          </Text>
        )}
        {note !== null && (
          <Text style={styles.hint} testID="post-to-feed-note">
            {note}
          </Text>
        )}

        {(!gym || gymCard) && tools.length > 0 && (
          <ToolBar
            tools={tools}
            open={panel}
            on={{ title: postStyle.title }}
            onPress={pressTool}
            names={gymCard ? { photo: photoToolName(storyPhoto !== null) } : {}}
          />
        )}
        {(!gym || gymCard) && panel !== null && (
          <View style={styles.panel}>
            {onVideo &&
              (panel === "colour" ||
                panel === "style" ||
                panel === "character" ||
                panel === "emoji") && (
                <VideoPanel
                  tool={panel}
                  run={run}
                  edit={edit}
                  onChange={setEdit}
                  together={together.state}
                />
              )}
            {!onVideo &&
              panel === "colour" &&
              (onTrack ? (
                <TrackColourPanel line={trackLine} onChange={setTrackLine} />
              ) : (
                <ColourPanel style={postStyle} onChange={setPostStyle} />
              ))}
            {panel === "line" &&
              (onTrack ? (
                <LinePanel thickness={trackThickness} onChange={setTrackThickness} />
              ) : (
                <LinePanel
                  thickness={postStyle.thickness}
                  onChange={(thickness) =>
                    setPostStyle((now) => ({ ...now, thickness }))
                  }
                />
              ))}
            {panel === "numbers" && (
              <NumbersPanel
                run={run}
                results={results}
                shown={onTrack ? trackShown : shown}
                onToggle={toggle}
              />
            )}
            {panel === "photo" && (
              <PhotoButtons onChoose={(source) => void choosePhoto(source)} />
            )}
            {!onVideo && panel === "emoji" && (
              <EmojiPanel
                count={stickers.length}
                onAdd={(emoji) => setStickers((now) => addSticker(now, emoji))}
              />
            )}
            {panel === "music" && <MusicRow music={music} onChange={setMusic} />}
          </View>
        )}

        {/* Not one's own run on another member's post: no Strava. */}
        {!gym && owner === undefined && (
          <StravaPostRow runKey={run.key} caption={caption} onSent={keep} />
        )}
      </ScrollView>
      <View
        style={[styles.bottom, { paddingBottom: insets.bottom + space.md }]}
        testID="post-actions"
      >
        {canPost && (
          <PostButton
            text={postLabel(false)}
            onPress={() => void postToFeed()}
            busy={busy || posting}
          />
        )}
        <PostButton
          text={shareText}
          onPress={() => void (onVideo ? shareVideo() : sharePoster())}
          busy={busy || posting}
          main
        />
      </View>
      {run.key !== null && owner === undefined && (
        <PostSheet
          visible={choosing}
          onClose={() => setChoosing(false)}
          activityKey={run.key}
          inFeed={false}
          imported={run.imported ?? false}
          track={run.track}
          rotationDeg={run.rotationDeg ?? null}
          drawn={run.drawn}
        />
      )}
    </View>
  );
}

/** A workout's video playing small, as a run's (TASK-669 part B2): the
 * scene as it is, since it has nothing of «Edit video» to change. */
function GymVideoPreview({ scene, held }: { scene: VideoScene; held: boolean }) {
  const sceneOf = useCallback(() => scene, [scene]);
  return <VideoPreview edit={FIRST_EDIT} sceneOf={sceneOf} held={held} />;
}

/** «Choose a photo» and «Take a photo», for «Photo» (TASK-525). */
function PhotoButtons({ onChoose }: { onChoose: (source: ImageSource) => void }) {
  return (
    <View style={styles.photoButtons}>
      <View style={styles.photoButton}>
        <PostButton text={t("Choose a photo")} onPress={() => onChoose("library")} />
      </View>
      <View style={styles.photoButton}>
        <PostButton text={t("Take a photo")} onPress={() => onChoose("camera")} />
      </View>
    </View>
  );
}

type ButtonProps = {
  /** The run as the post shows it, made when the button is pressed. */
  makeRun: () => PostRun;
};

/** «Share» on a run's card (TASK-231): opens the post of the run. */
export function SharePostButton({ makeRun }: ButtonProps) {
  const [run, setRun] = useState<PostRun | null>(null);
  return (
    <>
      <Pressable
        style={styles.shareButton}
        onPress={() => setRun(makeRun())}
        accessibilityRole="button"
      >
        <Text style={styles.shareText}>{t("Share")}</Text>
      </Pressable>
      {run !== null && <SharePost run={run} onClose={() => setRun(null)} />}
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: color.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
  },
  close: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: MIN_TAP_SIZE / 2,
    backgroundColor: color.surface,
  },
  closeIcon: {
    width: 22,
    height: 22,
    tintColor: color.text,
  },
  formats: {
    flex: 1,
  },
  content: {
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
  center: {
    alignItems: "center",
  },
  frame: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.hairline,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.small,
  },
  hint: {
    color: color.textMuted,
    fontSize: fontSize.small,
    textAlign: "center",
  },
  noPhoto: {
    justifyContent: "center",
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  photoButtons: {
    alignSelf: "stretch",
    gap: space.sm,
  },
  photoButton: {
    flexDirection: "row",
  },
  stickerGround: {
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: color.surfaceRaised,
  },
  panel: {
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  bottom: {
    flexDirection: "row",
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.hairline,
  },
  shareButton: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.xl,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  shareText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
});
