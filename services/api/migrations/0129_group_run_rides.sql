-- Car rides for a group outing (TASK-626, ADR-0478, docs/tasks/TASK-626.md):
-- a member of the group who goes to the outing says «I can drive» with its
-- free seats, or «I need a ride». No place, no booking: they agree in the
-- group chat. Additive only: one new table, nothing written again.
-- A migration already in main is never edited: write the next one.

-- One row each on an outing: one drives or needs a ride, never both.
-- Removed by its owner, with «Not going» (group_runs.GroupRuns.not_go), as
-- its owner leaves the group or is taken out
-- (group_runs.GroupRuns.cancel_outings_of), and with the outing or the
-- account.
CREATE TABLE group_run_rides (
    group_run_id uuid NOT NULL REFERENCES group_runs (id) ON DELETE CASCADE,
    user_id bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    kind text NOT NULL CHECK (kind IN ('drive', 'need')),
    -- The free seats of who drives, changed by hand; 0 = «Full».
    seats smallint CHECK (seats BETWEEN 0 AND 8),
    created_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL,
    PRIMARY KEY (group_run_id, user_id),
    CONSTRAINT group_run_rides_kind_seats_check CHECK (
        (kind = 'drive' AND seats IS NOT NULL) OR (kind = 'need' AND seats IS NULL)
    )
);
-- The data copy, and the rows taken away as someone leaves a group.
CREATE INDEX group_run_rides_user_idx ON group_run_rides (user_id);
