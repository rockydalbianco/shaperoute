-- The video of a live share (TASK-667 part B1, ADR-0486, docs/DATABASE.md):
-- a live on YouTube or Twitch that its owner added to the share. MuW keeps
-- where the video is, never the video. A migration already in main is never
-- edited: write the next one.

-- A new table and a check swapped on `reports`: short locks, not waited for
-- behind a long transaction.
SET LOCAL lock_timeout = '5s';

-- One row for a share, gone with it (and so with the account). Never the
-- link that was pasted: the platform and the id the server read in it, an
-- id of YouTube (eleven letters, digits, «-» or «_») or the name of a
-- channel of Twitch, so nothing else can be written here.
-- `hidden_at`: hidden by the link of a report email (report_email.py), from
-- everyone but the owner. A video its owner removes leaves the row, with
-- no video in it: hidden before or after that, adding one again does not
-- show it.
CREATE TABLE live_share_videos (
    share_id uuid PRIMARY KEY REFERENCES live_shares (id) ON DELETE CASCADE,
    platform text,
    video_id text,
    added_at timestamptz NOT NULL,
    hidden_at timestamptz,
    CHECK (
        (platform IS NULL AND video_id IS NULL)
        OR (platform = 'youtube' AND video_id ~ '^[A-Za-z0-9_-]{11}$')
        OR (platform = 'twitch' AND video_id ~ '^[a-z0-9][a-z0-9_]{3,24}$')
    )
);

-- The video of a live share is reported as `live_video`, by the share's id.
-- NOT VALID, as 0100 and after: the rows there passed the narrower check of
-- 0094, so they are not read again while the table is locked. Every row
-- written from now on is checked.
ALTER TABLE reports DROP CONSTRAINT reports_kind_check;
ALTER TABLE reports ADD CONSTRAINT reports_kind_check
    CHECK (kind IN ('drawing', 'comment', 'user', 'group_run', 'message',
        'outfit_tag', 'gear', 'group', 'group_message', 'live_video'))
    NOT VALID;
