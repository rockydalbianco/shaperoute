import { phonePhotoUri } from "../social/drawingPhotos";
import type { ComposerPhoto } from "../social/composer/PostComposer";
import { DrawingForm, nextPlace, type PickPhoto } from "../social/PublicParts";
import { POOL_MAX_PHOTOS, type PoolPost } from "../pool/PoolPostForm";

type Props = {
  /** The post as the form holds it: a swim's, whatever the sport (the
   * choice, the photos and their order). «Show heart rate» is the form's
   * own, over this one. */
  post: PoolPost;
  onPost: (next: PoolPost) => void;
  disabled?: boolean;
  /** The fakes of the tests. */
  pick?: PickPhoto;
  fetchFn?: typeof fetch;
  apiKey?: string | null;
};

/**
 * The form of the post of a workout of Apple Health with no route (TASK-672
 * part A2, the user's choice 2): as at the end of a swim in a pool or of a
 * workout at the gym, the photos with the tile among them, the title, «How
 * did it go?», the people tagged and who can see it. The sport is the one
 * chosen over it and stays alone here; an imported workout enters no
 * contest.
 */
export function TracklessPostForm({
  post,
  onPost,
  disabled,
  pick,
  fetchFn,
  apiKey,
}: Props) {
  const shown: ComposerPhoto[] = post.photos.map((photo) => ({
    n: photo.n,
    source: { uri: phonePhotoUri(photo.base64) },
    layout: null,
    original: null,
  }));
  return (
    <DrawingForm
      choice={post.choice}
      onChoice={(choice) => onPost({ ...post, choice })}
      items={post.items}
      photos={shown}
      onOrder={(items) => onPost({ ...post, items })}
      onAddPhotos={(added) => {
        const photos = [...post.photos];
        const items = [...post.items];
        // Before the tile while it is last, as the Feed will show them.
        const last = items[items.length - 1]?.kind === "drawing";
        for (const base64 of added) {
          const n = nextPlace(photos, POOL_MAX_PHOTOS);
          if (n === null) {
            break;
          }
          photos.push({ n, base64 });
          items.splice(last ? items.length - 1 : items.length, 0, { kind: "photo", n });
        }
        onPost({ ...post, photos, items });
      }}
      onRemovePhoto={(n) =>
        onPost({
          ...post,
          photos: post.photos.filter((photo) => photo.n !== n),
          items: post.items.filter((item) => item.kind === "drawing" || item.n !== n),
        })
      }
      track={null}
      imported
      pool={post.choice.activity === "swimming"}
      disabled={disabled}
      pick={pick}
      fetchFn={fetchFn}
      apiKey={apiKey}
    />
  );
}
