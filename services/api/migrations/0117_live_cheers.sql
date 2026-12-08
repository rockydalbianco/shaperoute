-- Live cheers (TASK-592 part B, ADR-0456, docs/DATABASE.md): one tap of who
-- sees somebody active, and the thanks at the end. A migration already in
-- main is never edited: write the next one.

-- A cheer: who sent it, to whom, on which live share, and which of the four
-- ready ones. Never a text, never a position. `share_id` has no foreign
-- key: the share's row goes a day after its end (live_shares.py, KEEP_ROW)
-- and the cheer stays KEPT, 7 days, so its owner can say thanks; then it is
-- deleted (live_cheers.py). `alerted_at` is when its owner's phone was told
-- of it, alone or summed with others; `thanked_at` when the owner said
-- thanks. A cheer goes with either account.
CREATE TABLE live_cheers (
    id uuid PRIMARY KEY,
    share_id uuid NOT NULL,
    to_user_id bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    from_user_id bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    cheer text NOT NULL CHECK (cheer IN ('bravo', 'go', 'clap', 'fire')),
    created_at timestamptz NOT NULL,
    alerted_at timestamptz,
    thanked_at timestamptz,
    CHECK (to_user_id <> from_user_id)
);

-- The cheers of a share in their order (what its owner reads, the last
-- alert, one sender's last cheer), and the two sides of an account going.
CREATE INDEX live_cheers_share ON live_cheers (share_id, created_at);
CREATE INDEX live_cheers_to ON live_cheers (to_user_id);
CREATE INDEX live_cheers_from ON live_cheers (from_user_id);
CREATE INDEX live_cheers_created ON live_cheers (created_at);

-- «Mute cheers» for one activity: no alert and no new line while the row is
-- there; the cheers are still counted. It goes with the share.
CREATE TABLE live_cheer_mutes (
    share_id uuid PRIMARY KEY REFERENCES live_shares (id) ON DELETE CASCADE,
    muted_at timestamptz NOT NULL
);

-- The switch of «Settings»: cheers silent for every activity. No row is the
-- start: not muted. The row goes with the account.
CREATE TABLE live_cheer_prefs (
    user_id bigint PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    muted boolean NOT NULL,
    updated_at timestamptz NOT NULL
);
