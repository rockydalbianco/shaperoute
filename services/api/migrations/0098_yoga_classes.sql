-- Live yoga classes held by teachers, free trial classes first (TASK-548
-- part A, ADR-0432, docs/DATABASE.md): who may publish, the classes and who
-- booked them. No price and no payment here: nothing is sold in this part.
-- A migration already in main is never edited: write the next one.

-- The accounts that may publish a class: a row is there = the account is a
-- teacher. Written only by hand, with `python -m shaperoute_api.yoga_teachers`,
-- after whoever runs MuW checked the teacher's papers by e-mail. The papers
-- (identity document, teacher certificate, insurance) are never kept here:
-- only the day they were checked.
CREATE TABLE yoga_teachers (
    user_id bigint PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    verified_at timestamptz NOT NULL,
    -- Two lines about the teacher, on the page of a class; NULL without.
    about text CHECK (length(about) BETWEEN 1 AND 300)
);

-- One row per class. It belongs to the account, not to the row of
-- yoga_teachers: a teacher switched off keeps the classes already held, and
-- the command cancels the ones to come.
CREATE TABLE yoga_classes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    teacher_id bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    title text NOT NULL CHECK (length(title) BETWEEN 1 AND 80),
    about text CHECK (length(about) BETWEEN 1 AND 300),
    -- An instant: the app shows it in the phone's time zone.
    starts_at timestamptz NOT NULL,
    minutes integer NOT NULL CHECK (minutes BETWEEN 15 AND 180),
    level text NOT NULL CHECK (level IN ('gentle', 'moderate', 'intense')),
    -- The language the teacher speaks in the class: one of the app's.
    language text NOT NULL CHECK (language IN ('en', 'de', 'it', 'es', 'fr')),
    seats integer NOT NULL CHECK (seats BETWEEN 1 AND 50),
    -- The teacher's own video call. Given out only to who booked and to the
    -- teacher, from 15 minutes before the start to the end (yoga_classes.py).
    link text NOT NULL CHECK (link LIKE 'https://%' AND length(link) <= 500),
    created_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL,
    -- When the teacher cancelled it, or was switched off; NULL while it holds.
    cancelled_at timestamptz
);

-- The list of the classes to come: not cancelled, by their start.
CREATE INDEX yoga_classes_starts_idx ON yoga_classes (starts_at)
    WHERE cancelled_at IS NULL;
-- A teacher's own classes.
CREATE INDEX yoga_classes_teacher_idx ON yoga_classes (teacher_id, starts_at);

-- Who booked a seat; «Cancel booking» deletes the row.
CREATE TABLE yoga_class_bookings (
    class_id uuid NOT NULL REFERENCES yoga_classes (id) ON DELETE CASCADE,
    user_id bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL,
    PRIMARY KEY (class_id, user_id)
);

-- The classes an account booked, for «Today».
CREATE INDEX yoga_class_bookings_user_idx ON yoga_class_bookings (user_id);
