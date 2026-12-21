-- The «started» bell (TASK-592 part C, ADR-0456, docs/DATABASE.md): who
-- asked to be told when somebody they follow goes live. A migration already
-- in main is never edited: write the next one.

-- A bell: `user_id` turned it on for `of_user_id`, one person at a time and
-- off for everybody at first (the user's choice 9). `told_at` is when
-- `user_id` was last told that `of_user_id` started: not again for a day
-- (live_bells.py, BELL_EVERY). Never a position, never a place. A bell
-- goes with either account; one left after the follow ended tells nobody
-- and is deleted by live_bells.py.
CREATE TABLE live_bells (
    user_id bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    of_user_id bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL,
    told_at timestamptz,
    PRIMARY KEY (user_id, of_user_id),
    CHECK (user_id <> of_user_id)
);

-- Whose bells ring when one person starts.
CREATE INDEX live_bells_of ON live_bells (of_user_id);
