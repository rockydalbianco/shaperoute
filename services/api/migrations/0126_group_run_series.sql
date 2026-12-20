-- The outings of a group that repeat (TASK-610, ADR-0473,
-- docs/tasks/TASK-610.md): «every Tuesday at 19:00» set once. A series
-- keeps the rule and the texts of its next dates; each date is a row of
-- group_runs, as any outing, with the series and its number beside it, so
-- «I'm going», the reminder, the Feed and the cancellation stay those of
-- 0032 and 0090. Additive only: a new table, and columns on group_runs that
-- stay NULL (or false) on the outings of before.
-- A migration already in main is never edited: write the next one.

CREATE TABLE group_run_series (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id uuid NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
    owner_id bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    -- The first date: its route or meeting point, sport and visibility are
    -- copied to every date (they never change after the creation).
    template_id uuid NOT NULL REFERENCES group_runs (id) ON DELETE CASCADE,
    -- Every week, or every 2 weeks (the user's choice D2).
    every_weeks smallint NOT NULL CHECK (every_weeks IN (1, 2)),
    -- Date number n is on first_day + 7 * every_weeks * n, at local_time in
    -- time_zone (an IANA name, from the phone of who created it): 19:00
    -- stays 19:00 when the clocks change.
    first_day date NOT NULL,
    local_time time NOT NULL,
    time_zone text NOT NULL CHECK (length(time_zone) BETWEEN 1 AND 64),
    -- The texts of the next dates, as group_runs keeps them.
    title text NOT NULL CHECK (length(title) BETWEEN 1 AND 60),
    meeting_note text CHECK (length(meeting_note) BETWEEN 1 AND 80),
    description text CHECK (length(description) BETWEEN 1 AND 500),
    destination text CHECK (length(destination) BETWEEN 1 AND 80),
    created_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL,
    -- «Stop repeating»: no date is made after it. No end date otherwise
    -- (the user's choice D3).
    stopped_at timestamptz,
    -- When the clock last made its next dates: each round takes the series
    -- checked longest ago, a few at a time.
    checked_at timestamptz
);

-- Every foreign key has its index (test_schema_keys); the first two also
-- count the series active per account and per group.
CREATE INDEX group_run_series_owner_idx ON group_run_series (owner_id);
CREATE INDEX group_run_series_group_idx ON group_run_series (group_id);
CREATE INDEX group_run_series_template_idx ON group_run_series (template_id);
-- The clock's round: the series not stopped, checked longest ago first.
CREATE INDEX group_run_series_running_idx ON group_run_series (checked_at)
    WHERE stopped_at IS NULL;

-- A date of a series: which series, and its number there. The number never
-- changes, even when the date moves, so a date cancelled or moved is never
-- made again. Kept when the series goes (SET NULL): it is an outing still.
ALTER TABLE group_runs
    ADD COLUMN series_id uuid REFERENCES group_run_series (id) ON DELETE SET NULL,
    ADD COLUMN series_n integer CHECK (series_n >= 0),
    -- Changed alone («Only this date»): a change of the whole series leaves
    -- it as it is.
    ADD COLUMN series_own boolean NOT NULL DEFAULT false;

-- One row per date of a series: the clock inserts ON CONFLICT DO NOTHING,
-- so two processes never make a date twice. The outings of before have no
-- series (NULL), and NULLs never collide.
ALTER TABLE group_runs
    ADD CONSTRAINT group_runs_series_n_key UNIQUE (series_id, series_n);
