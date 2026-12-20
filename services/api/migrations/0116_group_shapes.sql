-- The group shapes (TASK-602 part A, ADR-0468, docs/DATABASE.md): a group
-- draws one big shape together, the real route cut into pieces of equal
-- length, one member a piece. Cooperative: nothing here ranks anyone. A
-- migration already in main is never edited: write the next one.

-- A shape of a group: the route as a favorite keeps it (favorites,
-- group_runs), made by the engine before (Draw, a favorite), never here.
-- The pieces are not stored: they are cut from `line` and `pieces` by
-- group_shape_rules.pieces_of, the same on the phone. Goes with the group.
CREATE TABLE group_shapes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id uuid NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
    -- Who started it; empty once that account is deleted, the shape stays.
    created_by bigint REFERENCES users (id) ON DELETE SET NULL,
    title text NOT NULL CHECK (length(title) BETWEEN 1 AND 60),
    activity text NOT NULL CHECK (length(activity) BETWEEN 1 AND 40),
    city text NOT NULL DEFAULT '' CHECK (length(city) <= 80),
    shape text CHECK (length(shape) <= 40),
    word text CHECK (length(word) <= 40),
    style text CHECK (style IN ('round', 'block')),
    distance_m integer NOT NULL CHECK (distance_m > 0),
    route_m integer NOT NULL CHECK (route_m > 0),
    similarity real NOT NULL CHECK (similarity BETWEEN 0 AND 1),
    -- WGS84, points as (lon, lat), as PostGIS wants them.
    line geometry(LineString, 4326) NOT NULL,
    on_foot jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(on_foot) = 'array'),
    rotation_deg real,
    pieces smallint NOT NULL CHECK (pieces BETWEEN 2 AND 20),
    starts_at timestamptz NOT NULL,
    ends_at timestamptz NOT NULL CHECK (ends_at > starts_at),
    -- Cancelled by who started it, or by the group's admin or co-admins.
    cancelled_at timestamptz,
    -- When the last piece was done.
    done_at timestamptz,
    -- When «1 day left» went out (group_shapes.ShapeClock), once.
    ending_told_at timestamptz
);
-- The group's shapes, the latest first; one going at a time, checked
-- under the group's row lock (a deadline is no index condition).
CREATE INDEX group_shapes_group_idx ON group_shapes (group_id, starts_at DESC);
CREATE INDEX group_shapes_created_by_idx ON group_shapes (created_by)
    WHERE created_by IS NOT NULL;
-- The clock's look for the shapes near their deadline.
CREATE INDEX group_shapes_ending_idx ON group_shapes (ends_at)
    WHERE done_at IS NULL AND cancelled_at IS NULL AND ending_told_at IS NULL;

-- A piece of a shape, numbered from 1 along the line. Free while nobody
-- holds it; a holder who left the group, or whose account went, holds
-- nothing (read so, never cleaned). Done with one run of its holder that
-- covers enough of it: the run is a link, never copied, and the members
-- never see it (ADR-0468, the user's choice 4).
CREATE TABLE group_shape_pieces (
    shape_id uuid NOT NULL REFERENCES group_shapes (id) ON DELETE CASCADE,
    n smallint NOT NULL CHECK (n BETWEEN 1 AND 20),
    holder_id bigint REFERENCES users (id) ON DELETE SET NULL,
    held_at timestamptz,
    -- Who did it, with which run, how much of it the run covered, when.
    -- A deleted account leaves the piece done without a name.
    done_by bigint REFERENCES users (id) ON DELETE SET NULL,
    done_run_id bigint REFERENCES runs (id) ON DELETE SET NULL,
    covered real CHECK (covered BETWEEN 0 AND 1),
    done_at timestamptz,
    PRIMARY KEY (shape_id, n)
);
-- One piece going for each member in each shape (the user's choice 2).
CREATE UNIQUE INDEX group_shape_pieces_one_held_idx
    ON group_shape_pieces (shape_id, holder_id)
    WHERE holder_id IS NOT NULL AND done_at IS NULL;
-- One run does one piece of a shape.
CREATE UNIQUE INDEX group_shape_pieces_one_run_idx
    ON group_shape_pieces (shape_id, done_run_id)
    WHERE done_run_id IS NOT NULL;
CREATE INDEX group_shape_pieces_holder_id_idx ON group_shape_pieces (holder_id)
    WHERE holder_id IS NOT NULL;
CREATE INDEX group_shape_pieces_done_by_idx ON group_shape_pieces (done_by)
    WHERE done_by IS NOT NULL;
CREATE INDEX group_shape_pieces_done_run_id_idx ON group_shape_pieces (done_run_id)
    WHERE done_run_id IS NOT NULL;
