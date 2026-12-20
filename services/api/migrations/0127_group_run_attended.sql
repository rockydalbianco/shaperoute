-- «Who was there» (TASK-612, ADR-0476, docs/tasks/TASK-612.md): an outing
-- of a group that started keeps the activities of who came, each one only
-- with the «Yes» of who did it. The activity is a link, never copied: it
-- keeps its own visibility in the Feed. Additive only: three new tables,
-- nothing written again.
-- A migration already in main is never edited: write the next one.

-- One activity of each one who was there, added by its owner; removed by
-- its owner, by the admin or a co-admin of the group, when its owner leaves
-- the group (group_runs.GroupRuns.cancel_outings_of), and with the outing,
-- the account or the activity.
CREATE TABLE group_run_attended (
    group_run_id uuid NOT NULL REFERENCES group_runs (id) ON DELETE CASCADE,
    user_id bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    run_id bigint NOT NULL REFERENCES runs (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL,
    -- One activity each on an outing.
    PRIMARY KEY (group_run_id, user_id),
    -- One outing for an activity.
    UNIQUE (run_id)
);
-- The data copy, and the rows taken away as someone leaves a group.
CREATE INDEX group_run_attended_user_idx ON group_run_attended (user_id);

-- «No» to «Was this the outing?»: that activity is not asked again for that
-- outing, nor pushed for.
CREATE TABLE group_run_attended_no (
    group_run_id uuid NOT NULL REFERENCES group_runs (id) ON DELETE CASCADE,
    user_id bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    run_id bigint NOT NULL REFERENCES runs (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL,
    PRIMARY KEY (group_run_id, user_id, run_id)
);
CREATE INDEX group_run_attended_no_user_idx ON group_run_attended_no (user_id);
CREATE INDEX group_run_attended_no_run_idx ON group_run_attended_no (run_id);

-- When «Were you at …?» went (the user's choice D4): once for each one and
-- outing, the organiser included, who has no row in group_run_going. The
-- INSERT … ON CONFLICT DO NOTHING comes before the push: another process
-- finds the row, and tells nobody.
CREATE TABLE group_run_attended_asked (
    group_run_id uuid NOT NULL REFERENCES group_runs (id) ON DELETE CASCADE,
    user_id bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    asked_at timestamptz NOT NULL,
    PRIMARY KEY (group_run_id, user_id)
);
CREATE INDEX group_run_attended_asked_user_idx ON group_run_attended_asked (user_id);
