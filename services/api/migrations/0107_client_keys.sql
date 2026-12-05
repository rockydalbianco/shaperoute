-- The phone's key of a group message and of a yoga class (TASK-569 part D,
-- ADR-0445; docs/DATABASE.md): the app makes one when «Send» or «Publish»
-- is pressed and sends it again with a try after a timeout, so the API
-- gives back what it made the first time instead of making it twice. A
-- migration already in main is never edited: write the next one.
--
-- The columns have no default, so adding them does not rewrite the tables,
-- and every row of before keeps no key (NULL). The indexes are unique only
-- where there is a key: a message of an app without keys is never refused.
-- Both tables are young (0094, 0098) and small, so a plain CREATE INDEX in
-- the migration's transaction holds their writes for a moment only.
ALTER TABLE group_messages ADD COLUMN client_key text
    CHECK (client_key ~ '^[A-Za-z0-9_-]{8,64}$');
-- One message per key, per writer and group.
CREATE UNIQUE INDEX group_messages_client_key
    ON group_messages (group_id, sender_id, client_key)
    WHERE client_key IS NOT NULL;

ALTER TABLE yoga_classes ADD COLUMN client_key text
    CHECK (client_key ~ '^[A-Za-z0-9_-]{8,64}$');
-- One class per key, per teacher.
CREATE UNIQUE INDEX yoga_classes_client_key
    ON yoga_classes (teacher_id, client_key)
    WHERE client_key IS NOT NULL;
