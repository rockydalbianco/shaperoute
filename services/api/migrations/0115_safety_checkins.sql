-- The safety check-in (TASK-597 part A1, ADR-0463, docs/DATABASE.md): who
-- goes out alone chooses a back-by time and up to three contacts; if the
-- activity is not ended in time, or the phone does not move for 20
-- minutes, the server asks «Are you OK?» and then warns the contacts. A
-- migration already in main is never edited: write the next one.

-- The contacts an account keeps, to choose from at each check-in: a person
-- on MuW, or an email address typed by hand (never the phone's address
-- book). The rows go with the account; a person's row goes with that
-- person's account too.
CREATE TABLE safety_contacts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    contact_user_id bigint REFERENCES users (id) ON DELETE CASCADE,
    email text CHECK (email IS NULL OR length(email) BETWEEN 3 AND 254),
    created_at timestamptz NOT NULL,
    CHECK ((contact_user_id IS NULL) <> (email IS NULL)),
    CHECK (contact_user_id IS NULL OR contact_user_id <> owner_id)
);

CREATE INDEX safety_contacts_owner ON safety_contacts (owner_id, created_at);
CREATE UNIQUE INDEX safety_contacts_person
    ON safety_contacts (owner_id, contact_user_id)
    WHERE contact_user_id IS NOT NULL;
CREATE UNIQUE INDEX safety_contacts_email
    ON safety_contacts (owner_id, lower(email))
    WHERE email IS NOT NULL;
-- The foreign key read when a contact's account is deleted (ADR-0450).
CREATE INDEX safety_contacts_contact
    ON safety_contacts (contact_user_id)
    WHERE contact_user_id IS NOT NULL;

-- A check-in, one for a live share at most: it goes with the share.
-- `state`: armed (watched), asking («Are you OK?» sent), alerted (the
-- contacts warned), ok («I'm OK» after a warning), ended. `quiet_from`:
-- the moment from which standing still is counted (the start, then each
-- «I'm OK»). `alert_token_hash`: the SHA-256 of the contacts' own link,
-- made at the warning; the token itself is never kept. `share_expires_at`:
-- the share's end before the warning moved it; «I'm OK», «I've arrived» or
-- the end of the share put it back and `closed_at` says so. The warning is
-- sent until `alert_sent_at` is written (`alert_chat_at`: the chat part,
-- `alert_mailed_at`: the letter), so a round stopped half way, or a part
-- that failed, sends it again; `alert_tries` caps that.
CREATE TABLE safety_checkins (
    share_id uuid PRIMARY KEY REFERENCES live_shares (id) ON DELETE CASCADE,
    back_by timestamptz NOT NULL,
    utc_offset_min smallint NOT NULL CHECK (utc_offset_min BETWEEN -840 AND 840),
    language text NOT NULL CHECK (language IN ('en', 'de', 'it', 'es', 'fr')),
    state text NOT NULL DEFAULT 'armed'
        CHECK (state IN ('armed', 'asking', 'alerted', 'ok', 'ended')),
    reason text CHECK (reason IN ('late', 'still')),
    quiet_from timestamptz NOT NULL,
    still_since timestamptz,
    asked_at timestamptz,
    alerted_at timestamptz,
    ok_at timestamptz,
    alert_token_hash bytea UNIQUE CHECK (length(alert_token_hash) = 32),
    share_expires_at timestamptz,
    alert_chat_at timestamptz,
    alert_sent_at timestamptz,
    alert_mailed_at timestamptz,
    alert_tries smallint NOT NULL DEFAULT 0,
    closed_at timestamptz,
    armed_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL
);

-- What the round reads every minute: a warned check-in too, until the
-- share ends and its link to the contacts is closed.
CREATE INDEX safety_checkins_watched ON safety_checkins (state)
    WHERE state IN ('armed', 'asking', 'alerted');

-- The contacts of one check-in, copied when it is armed: a contact removed
-- later is still warned for the activity under way. `recipient_added`: the
-- warning gave this person the share (live_share_recipients); closing the
-- link takes it back. `told_at`: the warning's push left for this person.
CREATE TABLE safety_checkin_contacts (
    share_id uuid NOT NULL REFERENCES safety_checkins (share_id) ON DELETE CASCADE,
    n smallint NOT NULL CHECK (n BETWEEN 1 AND 3),
    contact_user_id bigint REFERENCES users (id) ON DELETE CASCADE,
    email text CHECK (email IS NULL OR length(email) BETWEEN 3 AND 254),
    recipient_added boolean NOT NULL DEFAULT false,
    told_at timestamptz,
    PRIMARY KEY (share_id, n),
    CHECK ((contact_user_id IS NULL) <> (email IS NULL))
);

CREATE INDEX safety_checkin_contacts_contact
    ON safety_checkin_contacts (contact_user_id)
    WHERE contact_user_id IS NOT NULL;

-- The addresses that asked never to receive these emails, as the SHA-256
-- of the address in lower case: the address itself is not kept.
CREATE TABLE email_stops (
    email_hash bytea PRIMARY KEY CHECK (length(email_hash) = 32),
    stopped_at timestamptz NOT NULL
);

-- The «… added you as a safety contact» emails an account caused, for the
-- limit of a day; the round deletes the rows older than a day.
CREATE TABLE safety_notices (
    owner_id bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    sent_at timestamptz NOT NULL
);

CREATE INDEX safety_notices_owner ON safety_notices (owner_id, sent_at);
