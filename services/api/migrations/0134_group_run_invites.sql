-- «Invite» from the live map (TASK-592 part E4, ADR-0456, docs/DATABASE.md):
-- a member proposes to another, in their open conversation, an outing with a
-- sport, a day, a time and a meeting point, without a route and without a
-- group. Its followers see it as any group run, and who was invited sees it
-- too, follower or not. A migration already in main is never edited: write
-- the next one.

-- As 0090, with one more case: an outing without a route and without a
-- group, whose «Destination» may be left out. NOT VALID, as 0100 and after:
-- the rows there passed the narrower check of 0090, so they are not read
-- again while the table is locked. Every row written from now on is checked.
ALTER TABLE group_runs
    DROP CONSTRAINT group_runs_route_check,
    ADD CONSTRAINT group_runs_route_check CHECK (
        (line IS NOT NULL
            AND distance_m IS NOT NULL AND route_m IS NOT NULL
            AND similarity IS NOT NULL
            AND destination IS NULL)
        OR (line IS NULL
            AND (group_id IS NULL OR destination IS NOT NULL)
            AND distance_m IS NULL AND route_m IS NULL AND similarity IS NULL)
    ) NOT VALID;

-- Who was invited to an outing: the member sees it, follower or not
-- (group_runs.seen_sql). Gone with the outing and with either account (the
-- organiser's takes the outing). A block deletes it (outing_invites.py).
CREATE TABLE group_run_invites (
    group_run_id uuid NOT NULL REFERENCES group_runs (id) ON DELETE CASCADE,
    user_id bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL,
    -- By outing: seen_sql, and who was invited to one.
    PRIMARY KEY (group_run_id, user_id)
);

-- By invited: the most one member may receive from another in a day, the
-- Feed's row, the deletion of an account.
CREATE INDEX group_run_invites_user_idx ON group_run_invites (user_id, created_at);

-- `outing` joins what a message carries, with every kind before it (0077).
-- As a live share, a pointer: the message keeps the outing's id and nothing
-- of it, and each reader is shown its card only while it may see the outing.
ALTER TABLE messages
    DROP CONSTRAINT messages_attachment_check,
    ADD CONSTRAINT messages_attachment_check
        CHECK (attachment IN ('photo', 'video', 'drawing', 'post', 'live', 'outing'))
        NOT VALID;
-- The outing sent, without a foreign key, as post_id and live_share_id: once
-- its row goes the id points at nothing, and the card is null.
ALTER TABLE messages
    ADD COLUMN group_run_id uuid,
    ADD CONSTRAINT messages_outing_check
        CHECK (group_run_id IS NULL OR attachment = 'outing') NOT VALID;
