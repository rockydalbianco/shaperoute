-- A football or five-a-side match (TASK-552 part B2, ADR-0436,
-- docs/DATABASE.md): the run keeps its track, its time and its metres as
-- any run; what the match has besides them goes in a table of its own, one
-- row a run. A migration already in main is never edited: write the next
-- one.

-- The format (only football: eleven or seven a side), the two teams as the
-- player wrote them, the position, the final score, the two halves in
-- seconds since the run began (the break between them is not in either)
-- and the events of one tap: [{"kind": "goal", "half": 1, "second": 1380}]
-- with "half" and "second" null for one added at the end. The API checks
-- what a check here cannot: positions of the sport, events inside their
-- half, halves inside the run (matches.py).
CREATE TABLE run_matches (
    run_id bigint PRIMARY KEY REFERENCES runs (id) ON DELETE CASCADE,
    format text CHECK (format IN ('eleven', 'seven')),
    team text CHECK (char_length(team) BETWEEN 1 AND 60),
    opponent text CHECK (char_length(opponent) BETWEEN 1 AND 60),
    position text CHECK (
        position IN (
            'goalkeeper', 'defender', 'midfielder', 'forward',
            'winger', 'pivot', 'universal'
        )
    ),
    score_us smallint NOT NULL CHECK (score_us BETWEEN 0 AND 99),
    score_them smallint NOT NULL CHECK (score_them BETWEEN 0 AND 99),
    halves jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(halves) = 'array'),
    events jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(events) = 'array'),
    updated_at timestamptz NOT NULL
);
