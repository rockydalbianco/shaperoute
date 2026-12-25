-- The question for who asks to join a group (TASK-656, ADR-0490,
-- docs/GRUPPI.md §3, §11, §12): the admin of a group writes one question;
-- who asks to join answers it; only the admin and the co-admins read the
-- answer. Additive only: two columns that may be NULL, no default, nothing
-- written again.
-- A migration already in main is never edited: write the next one.

-- The admin's question, one line; NULL without one.
ALTER TABLE groups ADD COLUMN join_question text
    CHECK (char_length(join_question) BETWEEN 1 AND 120);

-- The answer of who asks, one line; NULL for a group without a question or
-- an app that does not send one. It lives on the request's row, so it goes
-- with it: accepted, refused or withdrawn, an invite, the group made
-- public, the group or the account deleted.
ALTER TABLE group_requests ADD COLUMN answer text
    CHECK (char_length(answer) BETWEEN 1 AND 200);
