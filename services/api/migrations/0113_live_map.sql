-- The Live map (TASK-592 part A, ADR-0456, docs/DATABASE.md): who is active
-- now, on a map, only for who turned it on. A migration already in main is
-- never edited: write the next one.

-- Who may see the account on the Live map: nobody (the start, and the same
-- as no row), the followers, or everyone with an account. «everyone» needs
-- the account to have said «I am 18 or older»: only when it said so is
-- kept, the age is never checked. The row goes with the account.
CREATE TABLE live_map_prefs (
    user_id bigint PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    audience text NOT NULL DEFAULT 'nobody'
        CHECK (audience IN ('nobody', 'followers', 'everyone')),
    adult_confirmed_at timestamptz,
    updated_at timestamptz NOT NULL,
    CHECK (audience <> 'everyone' OR adult_confirmed_at IS NOT NULL)
);

-- The live shares that are on the map: one row for a share its owner put
-- there. No position of its own: the map reads the points the share
-- already has (live_share_points), and the row goes with the share.
CREATE TABLE live_map_shares (
    share_id uuid PRIMARY KEY REFERENCES live_shares (id) ON DELETE CASCADE,
    added_at timestamptz NOT NULL
);
