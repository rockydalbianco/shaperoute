-- The spots of the four sports on the water from OpenStreetMap, for the map
-- of spots (TASK-533 part E, ADR-0428 clarification E, docs/DATABASE.md). A
-- migration already in main is never edited: write the next one.

-- One row per OSM object, written by the extract
-- (water_sport_spots_extract.py) and read by GET /water-sport-spots. Not the
-- points of «Paddle» (water_spots.py, no table). No user data: the same rows
-- for everyone, OSM data under the ODbL. «Your outings here» is counted from the asker's
-- own runs at the time of the request, never kept here.
CREATE TABLE water_sport_spots (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    -- Where it comes from: the id stays the same from one extract to the
    -- next, as the row is replaced by its OSM object.
    osm_type text NOT NULL CHECK (osm_type IN ('node', 'way')),
    osm_id bigint NOT NULL CHECK (osm_id > 0),
    -- A spot of `sport=*`, a sailing club (`club=sailing`) or a marina
    -- (`leisure=marina`); clubs and marinas are sailing's alone.
    kind text NOT NULL CHECK (kind IN ('spot', 'club', 'marina')),
    -- The sports of the spot, at least one of the four.
    sports text[] NOT NULL CHECK (
        cardinality(sports) >= 1
        AND sports <@ ARRAY['sailing', 'windsurfing', 'kitesurfing', 'surfing']::text[]
    ),
    -- WGS84, as (lon, lat) as PostGIS wants them; a way is the middle of
    -- its nodes.
    point geography(Point, 4326) NOT NULL,
    name text CHECK (length(name) BETWEEN 1 AND 120),
    -- The place OSM gives (addr:city, else is_in), NULL when it gives none.
    place text CHECK (length(place) BETWEEN 1 AND 120),
    updated_at timestamptz NOT NULL,
    UNIQUE (osm_type, osm_id)
);

-- The spots of a box of the map filter on `point::geometry` (as
-- flying_sites since 0097): the index on that expression from the start.
CREATE INDEX water_sport_spots_point_geom ON water_sport_spots USING gist ((point::geometry));
