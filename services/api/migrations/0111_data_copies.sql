-- The copies of one's own data asked from Settings, «Download my data»
-- (TASK-574 part A, ADR-0447, docs/DATABASE.md). A migration already in
-- main is never edited: write the next one.

-- One row per copy asked. The ZIP itself is a file on disk
-- (data/media/copies/<id>.zip, data_copy.py), never in the database nor in
-- its nightly copies. A row without ready_at waits in the queue: the worker
-- takes them in order, again after a restart. Once ready the file is kept
-- until expires_at (7 days), then the hourly round takes the row and the
-- file; deleting the account takes them too.
CREATE TABLE data_copies (
    id uuid PRIMARY KEY,
    user_id bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    asked_at timestamptz NOT NULL,
    ready_at timestamptz,
    -- The ZIP's size, once written.
    bytes bigint CHECK (bytes >= 0),
    expires_at timestamptz,
    CHECK ((ready_at IS NULL) = (bytes IS NULL)),
    CHECK ((ready_at IS NULL) = (expires_at IS NULL))
);

-- The latest copy of an account (its state, one a day), and the queue.
CREATE INDEX data_copies_user ON data_copies (user_id, asked_at DESC);
CREATE INDEX data_copies_waiting ON data_copies (asked_at) WHERE ready_at IS NULL;
