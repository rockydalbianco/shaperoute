"""Push notifications: the phones of an account, and what is sent to them
(TASK-262 part A, ADR-0226, docs/API.md, «Push notifications»).

The app sends its Expo push token once the phone allowed notifications and
«Push notifications» is on in «Settings» (PUT /me/push-token); it takes it
back when the switch goes off or the account logs out (POST
/me/push-token/forget, the token in the body; DELETE /me/push-token/{token}
stays for the apps of before, TASK-567 part C1). One row per token: a
phone belongs to the account that sent its token last.

Five events are notified, the same list for every channel (the user's
choice of 2026-10-07): a follow request, a follow request accepted, a
reaction, a comment, a tag. A sixth, a shape of the game unlocked (TASK-296,
ADR-0255), is told to the runner who unlocked it; three more are the game's
teams' (part C): a piece finished, a challenge complete, a day left; three
a group run's, to who goes (TASK-309, group_runs.py): it starts soon, its
time or place changed, it was cancelled; a new outing of a group, to its
members (TASK-495 part C, group_runs.py); two the private messages'
(TASK-319, messages.py): a message, and a message request once a day for
each writer; three the monthly challenges' (TASK-343, contests.py and
contest_clock.py): a new one opened, its last days, its results; three a
group's (TASK-495, groups.py): a request to join, a request accepted, an
invite, the group deleted; and a message in a group's chat, to its
members (TASK-495 part E, group_chat.py), never in the bell nor in the
email of the day; and the list of a food photo ready (TASK-489 part M,
food_photos.py), to the account that sent the photo, a push only (the
user's choice of 2026-12-03): its list lives half an hour, so the bell
would keep a line with nothing behind it. Each to one recipient, and only
when:

- the recipient has «Push notifications» on (users.notify_push);
- the recipient is not the one who acted, but for OWN_KINDS;
- neither has blocked the other (TASK-121);
- a drawing's event, the recipient sees the drawing.

What to send is read in the request, after its write, with one query: a
request that notifies nobody costs no thread and no network. The network is
outside the request: one thread posts to Expo (expo_push.py); a token Expo
calls dead (DeviceNotRegistered), at once or in a receipt read
RECEIPT_DELAY_S later, is deleted. Whatever goes wrong with a notification
is logged and never changes the answer of the request that caused it.

The same event is notified once a day at most (SAME_EVENT_S): asking to
follow twice, or changing a reaction, does not notify again. Kept in
memory: a restart forgets it, and the receipts not read yet.

The texts are in the language the app said with the token, else English.

A follow at once (TASK-459, ADR-0370) is told as a new follower, to the
account followed, on the same channels as the five above.

An event let through (not one's own, the first of the day) also goes to
the listeners, before the push: the email of the notices keeps the five
events of the people for its daily email (notice_email.py, TASK-262 B).

Two more are a comment's (TASK-454 part C1, ADR-0377; comments.py and
comment_reactions.py): a reply, told to who it answers as every event
above; and a reaction to a comment, which goes to the listeners only
(BELL_ONLY): it is read in the bell and no phone rings (the user's choice,
2026-11-11).

Three more are the live cheers' (TASK-592 part B, ADR-0456;
live_cheers.py): a cheer, several cheers summed in one, and the thanks at
the end. A push only, as a message: who cheered is kept 7 days, and the
bell and the email would keep it longer.

One more is the «started» bell's (TASK-592 part C; live_bells.py): somebody
one follows went live, to who turned the bell on for that person. A push
only: read later, «started» is no longer true.
"""

from __future__ import annotations

import logging
import threading
import time
from collections.abc import Callable, Mapping, Sequence
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI, Request, Response
from psycopg import Connection
from psycopg.rows import DictRow
from pydantic import BaseModel, ConfigDict, Field

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.db import Database
from shaperoute_api.expo_push import (
    DEVICE_NOT_REGISTERED,
    Expo,
    Message,
    Ticket,
    short,
)

log = logging.getLogger(__name__)

Platform = Literal["ios", "android"]
Language = Literal["en", "de", "it", "es", "fr"]
Kind = Literal[
    "follow_request",
    "follow_accepted",
    "new_follower",
    "reaction",
    "comment",
    "comment_reply",
    "comment_reaction",
    "tag",
    "shape_unlocked",
    "edition_up",
    "collection_done",
    "piece_done",
    "challenge_done",
    "challenge_ending",
    "contest_won",
    "contest_open",
    "contest_last_days",
    "contest_results",
    "group_run_soon",
    "group_run_changed",
    "group_run_cancelled",
    "group_outing_new",
    "group_run_attended_ask",
    "message",
    "message_request",
    "planned_live_started",
    "gear_limit",
    "group_join_request",
    "group_join_accepted",
    "group_invite",
    "group_deleted",
    "group_message",
    "food_list_ready",
    "data_copy_ready",
    "yoga_class_cancelled",
    "safety_check",
    "safety_alert",
    "safety_ok",
    "safety_no_contacts",
    "safety_request",
    "live_cheer",
    "live_cheer_many",
    "live_cheer_thanks",
    "live_started",
    "group_shape_new",
    "group_shape_piece_done",
    "group_shape_done",
    "group_shape_ending",
]
# The events of what one did oneself, or of nobody's doing: told to
# oneself too (the shape game, TASK-296; the contest won, TASK-299; the
# reminder of a group run, to its organiser too, TASK-309; the monthly
# challenges, TASK-343, where the one told is also the "actor"; the list
# of one's own food photo, TASK-489 part M).
OWN_KINDS: frozenset[str] = frozenset(
    {
        "shape_unlocked",
        "edition_up",
        "collection_done",
        "challenge_done",
        "challenge_ending",
        "contest_won",
        "contest_open",
        "contest_last_days",
        "contest_results",
        "group_run_soon",
        "gear_limit",
        "food_list_ready",
        "data_copy_ready",
        # «Are you OK?» of the safety check-in (TASK-597): the server asks
        # the one who is out.
        "safety_check",
        # Nobody is left to warn: told to the one who is out.
        "safety_no_contacts",
        "group_shape_done",
        "group_shape_ending",
        # «Were you at …?» after an outing (TASK-612): nobody's doing.
        "group_run_attended_ask",
    }
)

# The events the listeners hear of and no phone is sent: a reaction to a
# comment is read in the bell only (TASK-454, the user's choice); so is an
# item of gear past its limit (TASK-486 part G: no push in the first
# version, the user's choice 5).
BELL_ONLY: frozenset[str] = frozenset({"comment_reaction", "gear_limit"})

# An Expo push token: "ExponentPushToken[…]", or "ExpoPushToken[…]".
TOKEN_PATTERN = r"^Expo(nent)?PushToken\[[A-Za-z0-9_\-]{1,180}\]$"
MAX_TOKEN_LENGTH = 200
# When the receipts of a send are asked: Expo has them after some minutes,
# and keeps them a day.
RECEIPT_DELAY_S = 15 * 60
RECEIPT_KEPT_S = 24 * 60 * 60
# The same event to the same person, not again before this.
SAME_EVENT_S = 24 * 60 * 60
# A comment in a notification: its beginning.
MAX_QUOTED = 100
# The runs of a gold edition of the game (game_prizes.EDITION_RUNS): its
# push has its own words.
GOLD_RUNS = 10


class PushTokenRequestBody(BaseModel):
    """PUT /me/push-token: this phone's token, and what the texts need."""

    model_config = ConfigDict(extra="forbid")

    token: str = Field(max_length=MAX_TOKEN_LENGTH, pattern=TOKEN_PATTERN)
    platform: Platform
    language: Language | None = Field(
        default=None,
        description="The app's language on this phone; English without it.",
    )


class PushTokenForgetRequestBody(BaseModel):
    """POST /me/push-token/forget: the token this phone takes back, in the
    body, so that it is not written in the access log as a path would be
    (TASK-567 part C1)."""

    model_config = ConfigDict(extra="forbid")

    token: str = Field(max_length=MAX_TOKEN_LENGTH, pattern=TOKEN_PATTERN)


# --- The tokens, in the database ---


@dataclass
class PushTokens:
    """The phones of the accounts."""

    database: Database
    now: Callable[[], datetime]

    def keep(self, user_id: int, body: PushTokenRequestBody) -> None:
        """The token is this account's now, even if another sent it before:
        the phone changed hands."""
        with self.database.connect() as conn:
            conn.execute(
                "INSERT INTO push_tokens (token, user_id, platform, language,"
                " updated_at) VALUES (%s, %s, %s, %s, %s)"
                " ON CONFLICT (token) DO UPDATE SET user_id = EXCLUDED.user_id,"
                " platform = EXCLUDED.platform, language = EXCLUDED.language,"
                " updated_at = EXCLUDED.updated_at",
                (body.token, user_id, body.platform, body.language, self.now()),
            )

    def forget(self, user_id: int, token: str) -> None:
        """Only the account's own: another's token stays where it is."""
        with self.database.connect() as conn:
            conn.execute(
                "DELETE FROM push_tokens WHERE token = %s AND user_id = %s",
                (token, user_id),
            )


def forget_dead(database: Database, tokens: Sequence[str]) -> None:
    """Tokens Expo will never deliver to again, whoever has them."""
    if not tokens:
        return
    with database.connect() as conn:
        conn.execute("DELETE FROM push_tokens WHERE token = ANY(%s)", (list(tokens),))
    log.info("push: %d dead token(s) deleted", len(tokens))


# --- What is notified ---


@dataclass(frozen=True)
class PushEvent:
    """Something `actor_id` did that `recipient_id` is told of."""

    kind: Kind
    actor_id: int
    recipient_id: int
    # The drawing of a reaction, a comment, a reply, a tag.
    drawing_id: UUID | None = None
    # The reaction's code (reactions.py), the comment's text.
    reaction: str | None = None
    text: str | None = None
    # What tells two events of the same kind apart: a comment's id, a
    # reply's, the id of the comment a reaction was left on. Two reactions
    # of one person to one drawing, or to one comment, are the same event.
    key: str = ""
    # A challenge of the shape game (TASK-296 C): the app opens it; its text
    # has a number (a piece's, or the pieces missing) and the shape's name
    # in the phone's language.
    challenge_id: UUID | None = None
    number: int | None = None
    names: Mapping[str, str] | None = None
    # A group run (TASK-309): the app opens it; its title is `text`.
    group_run_id: UUID | None = None
    # A monthly challenge (TASK-343): the app opens its page; the theme's
    # title, by language, is in `names`.
    contest_id: UUID | None = None
    # A planned live that started (TASK-468 part A2b): the app opens its
    # live view; its title is `text`.
    planned_live_id: UUID | None = None
    # The share of a live that started (TASK-592 part C): the sport's name,
    # by language, is in `names`; none for a sport without words. Also the
    # share of a live cheer (TASK-592 part B): `reaction` is the
    # cheer, `number` the others summed with it, `key` its id.
    live_share_id: UUID | None = None
    # What a private message carries (TASK-333): "photo", "video",
    # "drawing", "post" (TASK-455), "live" (TASK-468) or "outing" (TASK-592
    # part E4); its text, if any, is `text`.
    attachment: str | None = None
    # An item of gear past its limit (TASK-486 part G): the app opens it;
    # its name is `text`, `key` its id and its limit.
    gear_id: UUID | None = None
    # A group (TASK-495, groups.py): the app opens its page; its name is
    # `text`, `key` its id.
    group_id: UUID | None = None
    # A yoga class its teacher cancelled (TASK-574 part B): the app opens
    # it; its title is `text`, `key` its id.
    yoga_class_id: UUID | None = None
    # The safety check-in (TASK-597, ADR-0463): the app opens the share
    # (`live_share_id`); `reason` is "late" or "still", `time` the time the
    # text names, already in the hours of the one who is out ("18:30").
    reason: str | None = None
    time: str | None = None
    # A group shape (TASK-602, group_shapes.py): the app opens it; its
    # title is `text`, the group's name is in `names`, `key` its id (and the
    # piece's number).
    group_shape_id: UUID | None = None

    def same(self) -> tuple[str, int, int, str, str]:
        return (
            self.kind,
            self.actor_id,
            self.recipient_id,
            str(self.drawing_id or ""),
            self.key,
        )


REACTION_EMOJI = {
    "fire": "🔥",
    "clap": "👏",
    "strong": "💪",
    "laugh": "😂",
    "wow": "😮",
}

# The texts, by kind and language; {name} is who acted. The super like is a
# reaction with a comment: its own text (ADR-0193).
TEXTS: dict[str, dict[str, str]] = {
    "follow_request": {
        "en": "{name} asked to follow you.",
        "de": "{name} möchte dir folgen.",
        "it": "{name} ha chiesto di seguirti.",
        "es": "{name} ha pedido seguirte.",
        "fr": "{name} a demandé à te suivre.",
    },
    "follow_accepted": {
        "en": "{name} accepted your follow request.",
        "de": "{name} hat deine Folgeanfrage angenommen.",
        "it": "{name} ha accettato la tua richiesta di follow.",
        "es": "{name} ha aceptado tu solicitud para seguirle.",
        "fr": "{name} a accepté ta demande de suivi.",
    },
    # A follow at once, to an account with «Approve followers» off
    # (TASK-459, ADR-0370): English and Italian approved by the user on
    # 2026-11-28.
    "new_follower": {
        "en": "{name} started following you.",
        "de": "{name} folgt dir jetzt.",
        "it": "{name} ha iniziato a seguirti.",
        "es": "{name} ha empezado a seguirte.",
        "fr": "{name} a commencé à te suivre.",
    },
    "reaction": {
        "en": "{name} reacted {emoji} to your post.",
        "de": "{name} hat mit {emoji} auf deinen Beitrag reagiert.",
        "it": "{name} ha reagito con {emoji} al tuo post.",
        "es": "{name} ha reaccionado con {emoji} a tu publicación.",
        "fr": "{name} a réagi {emoji} à ta publication.",
    },
    "super_like": {
        "en": "{name} gave your post a MuW heart: {text}",
        "de": "{name} hat deinem Beitrag ein MuW-Herz gegeben: {text}",
        "it": "{name} ha dato un cuore MuW al tuo post: {text}",
        "es": "{name} ha dado un corazón MuW a tu publicación: {text}",
        "fr": "{name} a donné un cœur MuW à ta publication : {text}",
    },
    "comment": {
        "en": "{name} commented on your post: {text}",
        "de": "{name} hat deinen Beitrag kommentiert: {text}",
        "it": "{name} ha commentato il tuo post: {text}",
        "es": "{name} ha comentado tu publicación: {text}",
        "fr": "{name} a commenté ta publication : {text}",
    },
    # A comment's (TASK-454): the English ones are the user's.
    "comment_reply": {
        "en": "{name} replied to your comment: {text}",
        "de": "{name} hat auf deinen Kommentar geantwortet: {text}",
        "it": "{name} ha risposto al tuo commento: {text}",
        "es": "{name} ha respondido a tu comentario: {text}",
        "fr": "{name} a répondu à ton commentaire : {text}",
    },
    "comment_reaction": {
        "en": "{name} reacted to your comment.",
        "de": "{name} hat auf deinen Kommentar reagiert.",
        "it": "{name} ha reagito al tuo commento.",
        "es": "{name} ha reaccionado a tu comentario.",
        "fr": "{name} a réagi à ton commentaire.",
    },
    "tag": {
        "en": "{name} tagged you in a post.",
        "de": "{name} hat dich in einem Beitrag markiert.",
        "it": "{name} ti ha taggato in un post.",
        "es": "{name} te ha etiquetado en una publicación.",
        "fr": "{name} t'a identifié dans une publication.",
    },
    # The shape game (TASK-296): no name, the runner is the one told.
    "shape_unlocked": {
        "en": "You unlocked a new shape! Find it in your collection, in Play.",
        "de": "Du hast eine neue Form freigeschaltet! Du findest sie in deiner"
        " Sammlung, unter Play.",
        "it": "Hai sbloccato una nuova forma! La trovi nella tua collezione, in Play.",
        "es": "¡Has desbloqueado una nueva forma! La encontrarás en tu colección,"
        " en Play.",
        "fr": "Tu as débloqué une nouvelle forme ! Tu la trouveras dans ta"
        " collection, dans Play.",
    },
    # The prizes of the game (TASK-423 E): the shape's name, or the
    # collection's, in the phone's language; {n} the runs of the edition.
    "edition_up": {
        "en": "{shape}: silver edition! You met its goal in {n} runs.",
        "de": "{shape}: Silber-Edition! Du hast das Ziel in {n} Läufen erreicht.",
        "it": "{shape}: edizione d'argento! Hai raggiunto l'obiettivo in {n} corse.",
        "es": "{shape}: ¡edición de plata! Has cumplido el objetivo en {n} carreras.",
        "fr": "{shape} : édition argent ! Tu as atteint l'objectif en {n} courses.",
    },
    "edition_up_gold": {
        "en": "{shape}: gold edition! You met its goal in {n} runs.",
        "de": "{shape}: Gold-Edition! Du hast das Ziel in {n} Läufen erreicht.",
        "it": "{shape}: edizione d'oro! Hai raggiunto l'obiettivo in {n} corse.",
        "es": "{shape}: ¡edición de oro! Has cumplido el objetivo en {n} carreras.",
        "fr": "{shape} : édition or ! Tu as atteint l'objectif en {n} courses.",
    },
    "collection_done": {
        "en": "{shape} collection complete! A new frame for your profile," " in Play.",
        "de": "Sammlung {shape} komplett! Ein neuer Rahmen für dein Profil,"
        " unter Play.",
        "it": "Collezione {shape} completata! Una nuova cornice per il tuo"
        " profilo, in Play.",
        "es": "¡Colección {shape} completada! Un nuevo marco para tu perfil,"
        " en Play.",
        "fr": "Collection {shape} terminée ! Un nouveau cadre pour ton profil,"
        " dans Play.",
    },
    # The game's teams (TASK-296 C): the shape's name first, in the phone's
    # language, then the news; {n} is the piece, or the pieces missing.
    "piece_done": {
        "en": "{shape}: {name} finished piece {n}.",
        "de": "{shape}: {name} hat Teil {n} geschafft.",
        "it": "{shape}: {name} ha finito il pezzo {n}.",
        "es": "{shape}: {name} ha terminado la pieza {n}.",
        "fr": "{shape} : {name} a terminé la pièce {n}.",
    },
    "challenge_done": {
        "en": "{shape}: the shape is complete! Your team drew it together.",
        "de": "{shape}: die Form ist fertig! Euer Team hat sie zusammen gezeichnet.",
        "it": "{shape}: la forma è completa! La squadra l'ha disegnata insieme.",
        "es": "{shape}: ¡la forma está completa! Vuestro equipo la ha dibujado"
        " juntos.",
        "fr": "{shape} : la forme est complète ! Ton équipe l'a dessinée ensemble.",
    },
    "challenge_ending": {
        "en": "{shape}: 1 day left. Pieces missing: {n}.",
        "de": "{shape}: noch 1 Tag. Fehlende Teile: {n}.",
        "it": "{shape}: manca 1 giorno. Pezzi da fare: {n}.",
        "es": "{shape}: queda 1 día. Piezas que faltan: {n}.",
        "fr": "{shape} : plus qu'1 jour. Pièces manquantes : {n}.",
    },
    # The contest (TASK-299): to the winner only, no name; the app opens
    # the post (contests.py).
    "contest_won": {
        "en": "You won the MuW contest! Your post got the most reactions.",
        "de": "Du hast den MuW-Wettbewerb gewonnen! Dein Beitrag hat die meisten"
        " Reaktionen bekommen.",
        "it": "Hai vinto il concorso MuW! Il tuo post ha avuto più reazioni di"
        " tutti.",
        "es": "¡Has ganado el concurso MuW! Tu publicación ha recibido más"
        " reacciones que ninguna otra.",
        "fr": "Tu as gagné le concours MuW ! Ta publication a reçu le plus de"
        " réactions.",
    },
    # The monthly challenges (TASK-343, CONCORSI.md §15): {theme} is the
    # theme's title in the phone's language; the app opens the page of the
    # challenge. A new one, to whoever has the pushes on; its last 3 days,
    # to who published a drawing and entered none; the results, to who
    # took part (the winner hears contest_won).
    "contest_open": {
        "en": "New MuW challenge: “{theme}”. Run your drawing and enter it"
        " when you publish.",
        "de": "Neue MuW-Challenge: „{theme}“. Lauf deine Zeichnung und melde sie"
        " beim Veröffentlichen an.",
        "it": "Nuova sfida MuW: «{theme}». Corri il tuo disegno e iscrivilo quando"
        " lo pubblichi.",
        "es": "Nuevo reto MuW: «{theme}». Corre tu dibujo e inscríbelo al"
        " publicarlo.",
        "fr": "Nouveau défi MuW : « {theme} ». Cours ton dessin et inscris-le en"
        " le publiant.",
    },
    "contest_last_days": {
        "en": "3 days left for the MuW challenge “{theme}”: publish a run and"
        " enter it!",
        "de": "Noch 3 Tage für die MuW-Challenge „{theme}“: veröffentliche einen"
        " Lauf und melde ihn an!",
        "it": "Mancano 3 giorni alla sfida MuW «{theme}»: pubblica una corsa e"
        " iscrivila!",
        "es": "Quedan 3 días para el reto MuW «{theme}»: ¡publica una carrera e"
        " inscríbela!",
        "fr": "Plus que 3 jours pour le défi MuW « {theme} » : publie une course"
        " et inscris-la !",
    },
    "contest_results": {
        "en": "The MuW challenge “{theme}” is over: see who won!",
        "de": "Die MuW-Challenge „{theme}“ ist vorbei: sieh nach, wer gewonnen" " hat!",
        "it": "La sfida MuW «{theme}» è finita: guarda chi ha vinto!",
        "es": "El reto MuW «{theme}» ha terminado: ¡mira quién ha ganado!",
        "fr": "Le défi MuW « {theme} » est terminé : découvre qui a gagné !",
    },
    # Group runs (TASK-309, docs/EVENTI.md §8): {title} is the group run's,
    # {name} its organiser. No time: the server does not know the phone's.
    # A planned live that started, to who asked «Remind me» (TASK-468 part
    # A2b; en and it approved by the user 2026-11-12, the others in the same
    # sense).
    "planned_live_started": {
        "en": "{name} is live: {title}",
        "de": "{name} ist live: {title}",
        "it": "{name} è live: {title}",
        "es": "{name} está en directo: {title}",
        "fr": "{name} est en live : {title}",
    },
    "group_run_soon": {
        "en": "{title} starts soon: see you at the start!",
        "de": "{title} beginnt gleich: wir sehen uns am Start!",
        "it": "{title} sta per cominciare: ci vediamo alla partenza!",
        "es": "{title} empieza pronto: ¡nos vemos en la salida!",
        "fr": "{title} commence bientôt : rendez-vous au départ !",
    },
    "group_run_changed": {
        "en": "{name} changed the time or place of {title}.",
        "de": "{name} hat Uhrzeit oder Treffpunkt von {title} geändert.",
        "it": "{name} ha cambiato ora o luogo di {title}.",
        "es": "{name} ha cambiado la hora o el lugar de {title}.",
        "fr": "{name} a changé l'heure ou le lieu de {title}.",
    },
    # A new outing of a group, to its members but who muted it (TASK-495
    # part C, GRUPPI.md §8): {title} is the outing's, {group} the group's
    # name, {name} who created it. TO BE APPROVED BY THE USER before the PR
    # is ready.
    "group_outing_new": {
        "en": "{name} planned a new outing in {group}: {title}",
        "de": "{name} hat einen neuen Ausflug in {group} geplant: {title}",
        "it": "{name} ha organizzato una nuova uscita in {group}: {title}",
        "es": "{name} ha organizado una nueva salida en {group}: {title}",
        "fr": "{name} a prévu une nouvelle sortie dans {group} : {title}",
    },
    # A new repeating outing of a group (TASK-610, ADR-0473), every week or
    # every 2 weeks (`number`), told once when it is born. Approved by the
    # user 2026-12-16 («Sì, approvo»).
    "group_outing_new_every_1": {
        "en": "{name} planned a weekly outing in {group}: {title}",
        "de": "{name} hat einen wöchentlichen Ausflug in {group} geplant: {title}",
        "it": "{name} ha organizzato un'uscita ogni settimana in {group}: {title}",
        "es": "{name} ha organizado una salida semanal en {group}: {title}",
        "fr": "{name} a prévu une sortie chaque semaine dans {group} : {title}",
    },
    "group_outing_new_every_2": {
        "en": "{name} planned an outing every 2 weeks in {group}: {title}",
        "de": "{name} hat einen Ausflug alle 2 Wochen in {group} geplant: {title}",
        "it": "{name} ha organizzato un'uscita ogni 2 settimane in {group}: {title}",
        "es": "{name} ha organizado una salida cada 2 semanas en {group}: {title}",
        "fr": "{name} a prévu une sortie toutes les 2 semaines dans {group} : {title}",
    },
    # «Who was there» (TASK-612, ADR-0476): once, after an outing, to who
    # went and has an activity that fits it. {title} is the outing's, {group}
    # the group's name. Approved by the user 2026-12-16 («Sì, approvo»).
    "group_run_attended_ask": {
        "en": ("Were you at {title}? Add your activity so {group} sees who was there."),
        "de": (
            "Warst du bei {title}? Füge deine Aktivität hinzu,"
            " damit {group} sieht, wer dabei war."
        ),
        "it": "Eri a {title}? Aggiungi la tua attività: {group} vedrà chi c'era.",
        "es": (
            "¿Estuviste en {title}? Añade tu actividad"
            " para que {group} vea quién estuvo."
        ),
        "fr": (
            "Tu étais à {title} ? Ajoute ton activité"
            " pour que {group} voie qui était là."
        ),
    },
    "group_run_cancelled": {
        "en": "{name} cancelled {title}.",
        "de": "{name} hat {title} abgesagt.",
        "it": "{name} ha annullato {title}.",
        "es": "{name} ha cancelado {title}.",
        "fr": "{name} a annulé {title}.",
    },
    # A yoga class cancelled by its teacher, or with the teacher's account,
    # to who booked it (TASK-574 part B, ADR-0447): {title} is the class's,
    # {name} its teacher. The Italian approved by the user 2026-12-05, the
    # others in the same sense.
    "yoga_class_cancelled": {
        "en": "{name} cancelled the class “{title}”.",
        "de": "{name} hat die Stunde „{title}“ abgesagt.",
        "it": "{name} ha annullato la lezione «{title}».",
        "es": "{name} ha cancelado la clase «{title}».",
        "fr": "{name} a annulé le cours « {title} ».",
    },
    # The private messages (TASK-319): a message with its beginning; a
    # request without it, which may come from anyone.
    "message": {
        "en": "{name}: {text}",
        "de": "{name}: {text}",
        "it": "{name}: {text}",
        "es": "{name}: {text}",
        "fr": "{name} : {text}",
    },
    "message_request": {
        "en": "{name} wants to send you a message.",
        "de": "{name} möchte dir eine Nachricht schicken.",
        "it": "{name} vuole mandarti un messaggio.",
        "es": "{name} quiere enviarte un mensaje.",
        "fr": "{name} veut t'envoyer un message.",
    },
    # A message with an attachment (TASK-333, approved 2026-10-29): what it
    # carries, or with a text the text after its sign.
    "message_photo": {
        "en": "{name}: 📷 Photo",
        "de": "{name}: 📷 Foto",
        "it": "{name}: 📷 Foto",
        "es": "{name}: 📷 Foto",
        "fr": "{name} : 📷 Photo",
    },
    "message_video": {
        "en": "{name}: 🎬 Video",
        "de": "{name}: 🎬 Video",
        "it": "{name}: 🎬 Video",
        "es": "{name}: 🎬 Vídeo",
        "fr": "{name} : 🎬 Vidéo",
    },
    "message_drawing": {
        "en": "{name}: 🗺️ Drawing",
        "de": "{name}: 🗺️ Zeichnung",
        "it": "{name}: 🗺️ Disegno",
        "es": "{name}: 🗺️ Dibujo",
        "fr": "{name} : 🗺️ Dessin",
    },
    "message_photo_text": {
        language: "{name}" + (" : " if language == "fr" else ": ") + "📷 {text}"
        for language in ("en", "de", "it", "es", "fr")
    },
    "message_video_text": {
        language: "{name}" + (" : " if language == "fr" else ": ") + "🎬 {text}"
        for language in ("en", "de", "it", "es", "fr")
    },
    "message_drawing_text": {
        language: "{name}" + (" : " if language == "fr" else ": ") + "🗺️ {text}"
        for language in ("en", "de", "it", "es", "fr")
    },
    # A message with a post (TASK-455, ADR-0382; «🗺️ Post» approved
    # 2026-11-12): that it carries one and nothing of it, since who receives
    # it may not be among those who see the post.
    "message_post": {
        "en": "{name}: 🗺️ Post",
        "de": "{name}: 🗺️ Beitrag",
        "it": "{name}: 🗺️ Post",
        "es": "{name}: 🗺️ Publicación",
        "fr": "{name} : 🗺️ Publication",
    },
    "message_post_text": {
        language: "{name}" + (" : " if language == "fr" else ": ") + "🗺️ {text}"
        for language in ("en", "de", "it", "es", "fr")
    },
    # A live share sent in a message (TASK-468 part A1b, ADR-0381; en and it
    # approved by the user 2026-11-12, the others with the same sense).
    "message_live": {
        "en": "{name} is sharing a live activity with you",
        "de": "{name} teilt eine Live-Aktivität mit dir",
        "it": "{name} ti condivide un'attività dal vivo",
        "es": "{name} comparte contigo una actividad en directo",
        "fr": "{name} partage une activité en direct avec toi",
    },
    # «Invite» (TASK-592 part E4, ADR-0456; the five texts approved by the
    # user on 2026-12-22): who invites, never the place, the day or the
    # title, which a locked phone would show.
    "message_outing": {
        "en": "{name} invites you on an outing",
        "de": "{name} lädt dich zu einem Ausflug ein",
        "it": "{name} ti invita a un'uscita",
        "es": "{name} te invita a una salida",
        "fr": "{name} t'invite à une sortie",
    },
    # An item of gear past the limit its owner set (TASK-486 part G): to the
    # owner only, in the bell. No number: the limit is in the owner's units.
    # The five texts approved by the user on 2026-11-23.
    "gear_limit": {
        "en": "{title} reached the limit you set.",
        "de": "{title} hat das Limit erreicht, das du festgelegt hast.",
        "it": "{title} ha raggiunto il limite che hai scelto.",
        "es": "{title} ha llegado al límite que pusiste.",
        "fr": "{title} a atteint la limite que tu as fixée.",
    },
    # Groups (TASK-495, GRUPPI.md §8): {title} is the group's name, {name}
    # who asked, accepted or invited. The five texts of each approved by the
    # user on 2026-11-23.
    "group_join_request": {
        "en": "{name} asked to join {title}.",
        "de": "{name} möchte {title} beitreten.",
        "it": "{name} ha chiesto di entrare in {title}.",
        "es": "{name} ha pedido unirse a {title}.",
        "fr": "{name} a demandé à rejoindre {title}.",
    },
    "group_join_accepted": {
        "en": "You're in {title}!",
        "de": "Du bist jetzt in {title}!",
        "it": "Sei dentro {title}!",
        "es": "¡Ya estás en {title}!",
        "fr": "Tu fais partie de {title} !",
    },
    "group_invite": {
        "en": "{name} invited you to join {title}.",
        "de": "{name} hat dich eingeladen, {title} beizutreten.",
        "it": "{name} ti ha invitato a entrare in {title}.",
        "es": "{name} te ha invitado a unirte a {title}.",
        "fr": "{name} t'a invité à rejoindre {title}.",
    },
    # A group deleted by its admin (TASK-495 part A3): to its members; it
    # opens nothing, the group is gone. Approved by the user 2026-11-24.
    "group_deleted": {
        "en": "{name} deleted the group {title}.",
        "de": "{name} hat die Gruppe {title} gelöscht.",
        "it": "{name} ha eliminato il gruppo {title}.",
        "es": "{name} ha eliminado el grupo {title}.",
        "fr": "{name} a supprimé le groupe {title}.",
    },
    # A message in a group's chat (TASK-495 part E, GRUPPI.md §15), to its
    # members but who muted the group: {group} its name, {name} who wrote,
    # {text} its beginning. Approved by the user 2026-12-02.
    "group_message": {
        "en": "{name} in {group}: {text}",
        "de": "{name} in {group}: {text}",
        "it": "{name} in {group}: {text}",
        "es": "{name} en {group}: {text}",
        "fr": "{name} dans {group} : {text}",
    },
    "group_message_photo": {
        "en": "{name} in {group}: 📷 Photo",
        "de": "{name} in {group}: 📷 Foto",
        "it": "{name} in {group}: 📷 Foto",
        "es": "{name} en {group}: 📷 Foto",
        "fr": "{name} dans {group} : 📷 Photo",
    },
    "group_message_photo_text": {
        "en": "{name} in {group}: 📷 {text}",
        "de": "{name} in {group}: 📷 {text}",
        "it": "{name} in {group}: 📷 {text}",
        "es": "{name} en {group}: 📷 {text}",
        "fr": "{name} dans {group} : 📷 {text}",
    },
    "message_live_text": {
        language: "{name}" + (" : " if language == "fr" else ": ") + "🔴 {text}"
        for language in ("en", "de", "it", "es", "fr")
    },
    # The list of a food photo (TASK-489 part M): never the foods, which
    # would pass through Expo's, Apple's and Google's servers. Approved by
    # the user 2026-12-03.
    "food_list_ready": {
        "en": "Your food list is ready.",
        "de": "Deine Lebensmittelliste ist fertig.",
        "it": "La lista dei cibi è pronta.",
        "es": "Tu lista de alimentos está lista.",
        "fr": "Ta liste d'aliments est prête.",
    },
    # The copy of one's data (TASK-574 part A, ADR-0447): approved by the
    # user in Italian 2026-12-05, the other languages its translation.
    "data_copy_ready": {
        "en": "The copy of your data is ready. Download it within 7 days.",
        "de": (
            "Die Kopie deiner Daten ist fertig. "
            "Lade sie innerhalb von 7 Tagen herunter."
        ),
        "it": "La copia dei tuoi dati è pronta. Scaricala entro 7 giorni.",
        "es": "La copia de tus datos está lista. Descárgala en un plazo de 7 días.",
        "fr": "La copie de tes données est prête. Télécharge-la sous 7 jours.",
    },
    # The safety check-in (TASK-597, ADR-0463): en and it approved by the
    # user 2026-12-08 («Sì, approvo»), the others their translation. The
    # sport stays in the email; {time} is in the hours of who is out.
    "safety_check": {
        "en": (
            "Are you OK? It's past {time}, your back-by time. If you don't"
            " answer within 5 minutes, we'll warn your contacts."
        ),
        "de": (
            "Alles okay? Es ist nach {time}, deiner Rückkehrzeit. Wenn du nicht"
            " innerhalb von 5 Minuten antwortest, warnen wir deine Kontakte."
        ),
        "it": (
            "Tutto ok? Sono passate le {time}, l'ora di rientro. Se non"
            " rispondi entro 5 minuti avvisiamo i tuoi contatti."
        ),
        "es": (
            "¿Todo bien? Son más de las {time}, tu hora de vuelta. Si no"
            " respondes en 5 minutos, avisaremos a tus contactos."
        ),
        "fr": (
            "Tout va bien ? Il est plus de {time}, ton heure de retour. Si tu"
            " ne réponds pas dans les 5 minutes, nous prévenons tes contacts."
        ),
    },
    "safety_check_still": {
        "en": (
            "Are you OK? You haven't moved for 20 minutes. If you don't answer"
            " within 5 minutes, we'll warn your contacts."
        ),
        "de": (
            "Alles okay? Du hast dich seit 20 Minuten nicht bewegt. Wenn du"
            " nicht innerhalb von 5 Minuten antwortest, warnen wir deine"
            " Kontakte."
        ),
        "it": (
            "Tutto ok? Non ti muovi da 20 minuti. Se non rispondi entro 5"
            " minuti avvisiamo i tuoi contatti."
        ),
        "es": (
            "¿Todo bien? No te mueves desde hace 20 minutos. Si no respondes"
            " en 5 minutos, avisaremos a tus contactos."
        ),
        "fr": (
            "Tout va bien ? Tu ne bouges plus depuis 20 minutes. Si tu ne"
            " réponds pas dans les 5 minutes, nous prévenons tes contacts."
        ),
    },
    "safety_alert": {
        "en": (
            "Check on {name}: {name} planned to be back by {time} and hasn't"
            " ended their activity yet."
        ),
        "de": (
            "Schau nach {name}: {name} wollte bis {time} zurück sein und hat"
            " die Aktivität noch nicht beendet."
        ),
        "it": (
            "Controlla come sta {name}: {name} doveva rientrare entro le"
            " {time} e non ha ancora chiuso l'attività."
        ),
        "es": (
            "Comprueba cómo está {name}: {name} tenía que volver antes de las"
            " {time} y aún no ha terminado la actividad."
        ),
        "fr": (
            "Prends des nouvelles de {name} : {name} devait être de retour à"
            " {time} et n'a pas encore terminé son activité."
        ),
    },
    "safety_alert_still": {
        "en": (
            "Check on {name}: {name}'s phone hasn't moved, or sent a signal,"
            " since {time}, and {name} didn't answer «Are you OK?»."
        ),
        "de": (
            "Schau nach {name}: Das Handy von {name} bewegt sich seit {time}"
            " nicht oder sendet kein Signal, und {name} hat auf «Alles okay?»"
            " nicht geantwortet."
        ),
        "it": (
            "Controlla come sta {name}: il telefono di {name} è fermo, o non"
            " manda segnale, dalle {time}, e {name} non ha risposto a «Tutto"
            " ok?»."
        ),
        "es": (
            "Comprueba cómo está {name}: el teléfono de {name} no se mueve, o"
            " no envía señal, desde las {time}, y {name} no ha respondido a"
            " «¿Todo bien?»."
        ),
        "fr": (
            "Prends des nouvelles de {name} : le téléphone de {name} ne bouge"
            " plus, ou n'envoie plus de signal, depuis {time}, et {name} n'a"
            " pas répondu à « Tout va bien ? »."
        ),
    },
    "safety_ok": {
        "en": "{name} is OK: they answered «I'm OK» at {time}.",
        "de": "{name} geht es gut: Antwort «Mir geht's gut» um {time}.",
        "it": "{name} sta bene: ha risposto «Sto bene» alle {time}.",
        "es": "{name} está bien: respondió «Estoy bien» a las {time}.",
        "fr": "{name} va bien : réponse « Je vais bien » à {time}.",
    },
    # Part A6 (the user's «Sì, approvo» of 2026-12-25, the five languages
    # shown): the last contact left while somebody is out.
    "safety_no_contacts": {
        "en": (
            "Your safety check-in has no contacts left. If you're not back in"
            " time, nobody will be warned. Open MuW to choose another contact."
        ),
        "de": (
            "Dein Sicherheits-Check-in hat keine Kontakte mehr. Wenn du nicht"
            " rechtzeitig zurück bist, wird niemand gewarnt. Öffne MuW, um einen"
            " anderen Kontakt zu wählen."
        ),
        "it": (
            "Il tuo controllo di sicurezza non ha più contatti. Se non torni in"
            " tempo, non viene avvisato nessuno. Apri MuW per scegliere un altro"
            " contatto."
        ),
        "es": (
            "Tu control de seguridad ya no tiene contactos. Si no vuelves a"
            " tiempo, no avisaremos a nadie. Abre MuW para elegir otro contacto."
        ),
        "fr": (
            "Ton contrôle de sécurité n'a plus de contacts. Si tu n'es pas de"
            " retour à temps, personne ne sera prévenu. Ouvre MuW pour choisir"
            " un autre contact."
        ),
    },
    # Part A4 (the user's «Sì, approvo» of 2026-12-16, the five languages
    # shown): «I've arrived» after a warning, and being asked to be a
    # safety contact.
    "safety_ok_arrived": {
        "en": "{name} is back: they ended the activity at {time}.",
        "de": "{name} ist zurück: Aktivität um {time} beendet.",
        "it": "{name} è al sicuro: ha chiuso l'attività alle {time}.",
        "es": "{name} ha vuelto: terminó la actividad a las {time}.",
        "fr": "{name} est de retour : activité terminée à {time}.",
    },
    "safety_request": {
        "en": "{name} asks you to be a safety contact",
        "de": "{name} bittet dich, Sicherheitskontakt zu sein",
        "it": "{name} ti chiede di fare da contatto di sicurezza",
        "es": "{name} te pide ser su contacto de seguridad",
        "fr": "{name} te demande d'être son contact de sécurité",
    },
    # A live cheer (TASK-592 part B, ADR-0456; live_cheers.py): one, with
    # its word; several summed in one alert, {n} the others beside {name};
    # and the thanks at the end, to each who cheered. English and Italian
    # approved by the user 2026-12-08.
    "live_cheer": {
        "en": "{name} cheers you on: {cheer}",
        "de": "{name} feuert dich an: {cheer}",
        "it": "{name} fa il tifo per te: {cheer}",
        "es": "{name} te anima: {cheer}",
        "fr": "{name} t'encourage : {cheer}",
    },
    "live_cheer_many": {
        "en": "{name} and {n} others cheer you on",
        "de": "{name} und {n} weitere feuern dich an",
        "it": "{name} e altri {n} fanno il tifo per te",
        "es": "{name} y {n} más te animan",
        "fr": "{name} et {n} autres t'encouragent",
    },
    "live_cheer_many_one": {
        "en": "{name} and 1 other cheer you on",
        "de": "{name} und 1 weitere Person feuern dich an",
        "it": "{name} e un'altra persona fanno il tifo per te",
        "es": "{name} y 1 persona más te animan",
        "fr": "{name} et 1 autre personne t'encouragent",
    },
    "live_cheer_thanks": {
        "en": "{name} says thanks for the cheer",
        "de": "{name} bedankt sich fürs Anfeuern",
        "it": "{name} ti ringrazia per il tifo",
        "es": "{name} te da las gracias por los ánimos",
        "fr": "{name} te remercie pour tes encouragements",
    },
    # The «started» bell (TASK-592 part C, ADR-0456; live_bells.py): {sport}
    # is the sport as the app names it (sport_words.py); without it, for a
    # sport that has no words there, the plain line. Both approved by the
    # user in the five languages 2026-12-10 (the colon in English too: the
    # app's sports are nouns, «Run»).
    "live_started": {
        "en": "{name} started: {sport}",
        "de": "{name} ist gestartet: {sport}",
        "it": "{name} ha iniziato: {sport}",
        "es": "{name} ha empezado: {sport}",
        "fr": "{name} a commencé : {sport}",
    },
    "live_started_plain": {
        "en": "{name} started an activity",
        "de": "{name} hat eine Aktivität gestartet",
        "it": "{name} ha iniziato un'attività",
        "es": "{name} ha empezado una actividad",
        "fr": "{name} a commencé une activité",
    },
    # The group shapes (TASK-602, ADR-0468): approved by the user in the
    # five languages on 2026-12-08 (tasks/TASK-602.md, texts 14–17). {title}
    # is the shape's, {group} the group's name, {name} who drew a piece,
    # {n} the piece, or the pieces still to draw.
    "group_shape_new": {
        "en": "New group shape in {group}: take a piece",
        "de": "Neue Gruppenform in {group}: Nimm dir ein Stück",
        "it": "Nuova forma di gruppo in {group}: prendi un pezzo",
        "es": "Nueva forma de grupo en {group}: toma un trozo",
        "fr": "Nouvelle forme de groupe dans {group} : prends un morceau",
    },
    "group_shape_piece_done": {
        "en": "{name} drew piece {n} of «{title}»",
        "de": "{name} hat Stück {n} von «{title}» gezeichnet",
        "it": "{name} ha disegnato il pezzo {n} di «{title}»",
        "es": "{name} dibujó el trozo {n} de «{title}»",
        "fr": "{name} a dessiné le morceau {n} de « {title} »",
    },
    "group_shape_done": {
        "en": "«{title}» is done: {group} drew it together!",
        "de": "«{title}» ist fertig: {group} hat sie zusammen gezeichnet!",
        "it": "«{title}» è finita: {group} l'ha disegnata insieme!",
        "es": "«{title}» está hecha: ¡{group} la dibujó en grupo!",
        "fr": "« {title} » est terminée : {group} l'a dessinée ensemble !",
    },
    "group_shape_ending": {
        "en": "1 day left for «{title}»: {n} pieces still to draw",
        "de": "Noch 1 Tag für «{title}»: {n} Stücke noch zu zeichnen",
        "it": "Manca 1 giorno per «{title}»: {n} pezzi ancora da disegnare",
        "es": "Queda 1 día para «{title}»: {n} trozos aún por dibujar",
        "fr": "Plus qu'1 jour pour « {title} » : {n} morceaux encore à dessiner",
    },
    # The same with one piece left: the singular of the approved text.
    "group_shape_ending_one": {
        "en": "1 day left for «{title}»: 1 piece still to draw",
        "de": "Noch 1 Tag für «{title}»: 1 Stück noch zu zeichnen",
        "it": "Manca 1 giorno per «{title}»: 1 pezzo ancora da disegnare",
        "es": "Queda 1 día para «{title}»: 1 trozo aún por dibujar",
        "fr": "Plus qu'1 jour pour « {title} » : 1 morceau encore à dessiner",
    },
}

# The four ready cheers as a notification says them (TASK-592, the user's
# choice 3): two words, by language, and two signs.
CHEER_WORDS: dict[str, dict[str, str]] = {
    "bravo": {
        "en": "Bravo!",
        "de": "Bravo!",
        "it": "Bravo!",
        "es": "¡Bravo!",
        "fr": "Bravo !",
    },
    "go": {
        "en": "Go!",
        "de": "Los!",
        "it": "Forza!",
        "es": "¡Vamos!",
        "fr": "Allez !",
    },
    "clap": {language: "👏" for language in ("en", "de", "it", "es", "fr")},
    "fire": {language: "🔥" for language in ("en", "de", "it", "es", "fr")},
}


def quoted(text: str | None) -> str:
    """A comment as a notification shows it: on one line, its beginning."""
    line = " ".join((text or "").split())
    return line if len(line) <= MAX_QUOTED else line[: MAX_QUOTED - 1] + "…"


def cheer_word(cheer: str | None, language: str | None) -> str:
    """A ready cheer in `language`, else in English; nothing for an unknown
    one."""
    words = CHEER_WORDS.get(cheer or "", {})
    return words.get(language or "en", words.get("en", ""))


def text_of(event: PushEvent, name: str, language: str | None) -> str:
    """What the notification says, in `language`, else in English."""
    which: str = event.kind
    if event.kind == "reaction" and event.reaction == "super_like":
        which = "super_like"
    if event.kind == "edition_up" and event.number == GOLD_RUNS:
        which = "edition_up_gold"
    if event.kind == "group_shape_ending" and event.number == 1:
        which = "group_shape_ending_one"
    if event.kind in ("message", "group_message") and event.attachment is not None:
        which = f"{event.kind}_{event.attachment}" + ("_text" if event.text else "")
    if event.kind in ("safety_check", "safety_alert") and event.reason == "still":
        which = f"{event.kind}_still"
    if event.kind == "safety_ok" and event.reason == "arrived":
        which = "safety_ok_arrived"
    if event.kind == "live_cheer_many" and event.number == 1:
        which = "live_cheer_many_one"
    if event.kind == "live_started" and not event.names:
        which = "live_started_plain"
    if event.kind == "group_outing_new" and event.number in (1, 2):
        which = f"group_outing_new_every_{event.number}"
    texts = TEXTS[which]
    template = texts.get(language or "en", texts["en"])
    names = event.names or {}
    named = names.get(language or "en") or names.get("en", "")
    cheering = event.kind == "live_cheer"
    return template.format(
        name=name,
        emoji=REACTION_EMOJI.get(event.reaction or "", ""),
        text=quoted(event.text),
        title=quoted(event.text),
        shape=named,
        theme=named,
        group=named,
        sport=named,
        n="" if event.number is None else event.number,
        time=event.time or "",
        cheer=cheer_word(event.reaction, language) if cheering else "",
    )


# The notifications with buttons, and the category the app gives them
# (expo-notifications, setNotificationCategoryAsync): «Are you OK?» is
# answered without opening the app (TASK-597 part C). An app that declared no
# such category shows the notification without buttons.
CATEGORIES: Mapping[str, str] = {"safety_check": "safety_check"}

# The notifications that wake an Android phone asleep (Expo's «high»;
# without it they may wait for its next waking): «Are you OK?», whose
# answer is waited for some minutes only, and the warning.
URGENT_KINDS: frozenset[str] = frozenset(
    {"safety_check", "safety_alert", "safety_no_contacts"}
)


def data_of(event: PushEvent, actor_public_id: UUID, actor_name: str) -> dict[str, str]:
    """What the app opens when the notification is touched: the monthly
    challenge, the group run, the challenge of the game, the drawing, or
    the profile of who acted."""
    if event.contest_id is not None:
        return {"kind": event.kind, "contest_id": str(event.contest_id)}
    if event.gear_id is not None:
        return {"kind": event.kind, "gear_id": str(event.gear_id)}
    if event.group_run_id is not None:
        return {"kind": event.kind, "group_run_id": str(event.group_run_id)}
    if event.group_shape_id is not None:
        return {
            "kind": event.kind,
            "group_shape_id": str(event.group_shape_id),
            "group_id": str(event.group_id or ""),
        }
    if event.group_id is not None:
        return {"kind": event.kind, "group_id": str(event.group_id)}
    if event.yoga_class_id is not None:
        return {"kind": event.kind, "yoga_class_id": str(event.yoga_class_id)}
    if event.kind == "group_deleted":
        # The group is gone: nothing to open, not even who deleted it.
        return {"kind": event.kind}
    if event.kind == "data_copy_ready":
        # Settings opens it; the copy's id says nothing to the phone.
        return {"kind": event.kind}
    if event.kind in (
        "safety_check",
        "safety_alert",
        "safety_ok",
        "safety_no_contacts",
    ):
        # The share: its owner's recording, or a contact's live view.
        return {"kind": event.kind, "share_id": str(event.live_share_id or "")}
    if event.kind == "safety_request":
        # The list of requests to answer.
        return {"kind": event.kind}
    if event.kind == "food_list_ready":
        # The list waits in the diary of the app: no person, and no id of
        # a reading the server forgets in half an hour.
        return {"kind": event.kind}
    if event.kind in ("live_cheer", "live_cheer_many", "live_started"):
        # The activity it was sent to, or the live that started: the app
        # shows it there. Never who else cheered, never a position.
        return {"kind": event.kind, "share_id": str(event.live_share_id or "")}
    if event.planned_live_id is not None:
        return {
            "kind": event.kind,
            "planned_live_id": str(event.planned_live_id),
            "share_id": str(event.live_share_id or ""),
        }
    if event.challenge_id is not None:
        return {"kind": event.kind, "challenge_id": str(event.challenge_id)}
    if event.drawing_id is not None:
        return {"kind": event.kind, "drawing_id": str(event.drawing_id)}
    return {
        "kind": event.kind,
        "public_id": str(actor_public_id),
        "username": actor_name,
    }


Blocked = Callable[[Connection[DictRow], int, int], bool]
# Who else hears of an event once push.py has let it through (the one who
# acted, once a day): the email of the notices (notice_email.py, TASK-262
# part B). Each listener picks its own kinds.
Listener = Callable[[PushEvent], None]


def blocked_between(conn: Connection[DictRow], a: int, b: int) -> bool:
    """Whether either account blocked the other (TASK-121, ADR-0228), or
    `a`, who acted, is hidden from `b` (TASK-291, ADR-0251): nothing tells
    `b` of what it cannot see."""
    # Here, not at the top: follows.py calls this module's hooks.
    from shaperoute_api.follows import apart_sql

    row = conn.execute(
        f"SELECT {apart_sql('%s', 'u.id')} AS apart FROM users u WHERE u.id = %s",
        (b, a),
    ).fetchone()
    return row is not None and bool(row["apart"])


Run = Callable[[Callable[[], None]], object]
Later = Callable[[float, Callable[[], None]], object]


def _later(delay_s: float, task: Callable[[], None]) -> object:
    timer = threading.Timer(delay_s, task)
    timer.daemon = True
    timer.start()
    return timer


@dataclass(eq=False)
class _Delivery:
    """A push of `deliver`: the tickets of the phones it left for, and
    what to do when the receipts give every one of them an error."""

    tickets: set[str]
    lost: Callable[[], None]


@dataclass
class _Pending:
    ticket_id: str
    token: str
    sent_at: float
    delivery: _Delivery | None = None


@dataclass
class Pusher:
    """Sends the notifications of the events, outside their requests."""

    database: Database
    expo: Expo = field(default_factory=Expo)
    # Where the network part runs: one thread; the tests run it at once.
    run: Run | None = None
    # How the receipts are asked for later; the tests call check_receipts.
    later: Later = _later
    clock: Callable[[], float] = time.monotonic
    blocked: Blocked = blocked_between
    listeners: list[Listener] = field(default_factory=list)

    def __post_init__(self) -> None:
        self._lock = threading.Lock()
        self._sent: dict[tuple[str, int, int, str, str], float] = {}
        self._pending: list[_Pending] = []
        self._waiting = False
        if self.run is None:
            pool = ThreadPoolExecutor(1, thread_name_prefix="push")
            self.run = pool.submit

    def notify(self, event: PushEvent) -> None:
        """Called after the write of the event. Never raises."""
        try:
            own = event.actor_id == event.recipient_id
            if (own and event.kind not in OWN_KINDS) or not self._first(event):
                return
            self._tell(event)
            if event.kind in BELL_ONLY:
                return
            messages = self.messages(event)
            if messages:
                assert self.run is not None
                self.run(lambda: self._send(messages))
        except Exception:
            log.exception("push: %s not notified", event.kind)

    def deliver(
        self,
        event: PushEvent,
        tell: bool = True,
        lost: Callable[[], None] | None = None,
    ) -> bool:
        """As notify, but now, in the caller's thread, and without the check
        of the same event: whether the push left for a phone at least (Expo
        took it). Nobody to tell (notifications off, no phone) is not «left»
        (TASK-597, review of #2398): a warning that reached nobody would read
        as sent. For what must not be lost (the safety check-in): its caller
        sends it again when this is False, with `tell` False: the listeners
        (the bell) heard of it already. `lost` is called once, later, if
        the receipts then give an error for every phone it left for (gone,
        too many notifications, the app's key refused): it reached nobody
        after all. The receipts are waited for in memory: a restart in those
        minutes loses it."""
        try:
            if tell:
                self._tell(event)
            messages = self.messages(event)
            if not messages:
                return False
            tickets = self.expo.push(messages)
            self._after(tickets, lost)
        except Exception:
            log.exception("push: %s not delivered", event.kind)
            return False
        return any(t.error is None for t in tickets)

    def soon(self, task: Callable[[], None]) -> None:
        """`task` where the network part runs: the request answers without
        waiting for it. Never raises."""

        def safely() -> None:
            try:
                task()
            except Exception:
                log.exception("push: a task failed")

        try:
            assert self.run is not None
            self.run(safely)
        except Exception:
            log.exception("push: a task not started")

    def notify_all(self, events: Sequence[PushEvent]) -> None:
        """The events of one write, each as notify does, in their order and
        in one task where the network part runs: the request answers
        without waiting for its recipients, up to a group's MAX_MEMBERS
        (TASK-543, ADR-0429). Called after the write. Never raises."""
        kept = tuple(events)
        if not kept:
            return
        try:
            assert self.run is not None
            self.run(lambda: self._notify_each(kept))
        except Exception:
            log.exception("push: %d event(s) not notified", len(kept))

    def _notify_each(self, events: Sequence[PushEvent]) -> None:
        # notify never raises: one event that fails stops none of the others.
        for event in events:
            self.notify(event)

    def _tell(self, event: PushEvent) -> None:
        """The listeners, each on its own: one that fails stops neither the
        others nor the push."""
        for listener in self.listeners:
            try:
                listener(event)
            except Exception:
                log.exception("push: a listener of %s failed", event.kind)

    def _first(self, event: PushEvent) -> bool:
        """Whether the event was not notified in the last SAME_EVENT_S."""
        now = self.clock()
        with self._lock:
            for old in [k for k, t in self._sent.items() if now - t >= SAME_EVENT_S]:
                del self._sent[old]
            if event.same() in self._sent:
                return False
            self._sent[event.same()] = now
            return True

    def messages(self, event: PushEvent) -> list[Message]:
        """One message for each phone of the recipient, when it is to be
        told: the conditions of the module's docstring."""
        with self.database.connect() as conn:
            people = conn.execute(
                "SELECT r.notify_push, a.username, a.public_id"
                " FROM users r, users a WHERE r.id = %s AND a.id = %s",
                (event.recipient_id, event.actor_id),
            ).fetchone()
            if people is None or not people["notify_push"]:
                return []
            if self.blocked(conn, event.actor_id, event.recipient_id):
                return []
            if event.drawing_id is not None and not _sees(
                conn, event.recipient_id, event.drawing_id
            ):
                return []
            phones = conn.execute(
                "SELECT token, language FROM push_tokens WHERE user_id = %s"
                " ORDER BY token",
                (event.recipient_id,),
            ).fetchall()
        name = people["username"]
        data = data_of(event, people["public_id"], name)
        return [
            Message(
                phone["token"],
                text_of(event, name, phone["language"]),
                data,
                CATEGORIES.get(event.kind),
                "high" if event.kind in URGENT_KINDS else None,
            )
            for phone in phones
        ]

    def _send(self, messages: list[Message]) -> None:
        try:
            tickets = self.expo.push(messages)
            self._after(tickets)
        except Exception:
            log.exception("push: %d message(s) not sent", len(messages))

    def _after(
        self, tickets: Sequence[Ticket], lost: Callable[[], None] | None = None
    ) -> None:
        dead = [t.to for t in tickets if t.error == DEVICE_NOT_REGISTERED]
        for ticket in tickets:
            if ticket.error is not None and ticket.error != DEVICE_NOT_REGISTERED:
                log.warning("push: %s to %s", ticket.error, short(ticket.to))
        forget_dead(self.database, dead)
        now = self.clock()
        taken = [(t.id, t.to) for t in tickets if t.id is not None]
        delivery = None if lost is None else _Delivery({id for id, _ in taken}, lost)
        with self._lock:
            self._pending.extend(
                _Pending(id, token, now, delivery) for id, token in taken
            )
        self._wait_for_receipts()

    def _wait_for_receipts(self) -> None:
        with self._lock:
            if self._waiting or not self._pending:
                return
            self._waiting = True

        def check() -> None:
            with self._lock:
                self._waiting = False
            assert self.run is not None
            self.run(self.check_receipts)

        self.later(RECEIPT_DELAY_S, check)

    def check_receipts(self) -> list[str]:
        """Reads the receipts of the tickets sent RECEIPT_DELAY_S ago or
        more; deletes the tokens they call dead. The tokens deleted."""
        try:
            return self._check_receipts()
        except Exception:
            log.exception("push: receipts not read")
            return []
        finally:
            self._wait_for_receipts()

    def _check_receipts(self) -> list[str]:
        now = self.clock()
        with self._lock:
            due = [p for p in self._pending if now - p.sent_at >= RECEIPT_DELAY_S]
        if not due:
            return []
        said = self.expo.receipts([p.ticket_id for p in due])
        dead = sorted(
            {p.token for p in due if said.get(p.ticket_id) == DEVICE_NOT_REGISTERED}
        )
        for p in due:
            error = said.get(p.ticket_id)
            if error is not None and error != DEVICE_NOT_REGISTERED:
                log.warning("push: receipt %s for %s", error, short(p.token))
        forget_dead(self.database, dead)
        for p in due:
            # Whatever the error, the push did not arrive (TASK-597).
            if said.get(p.ticket_id) is not None:
                self._lost_ticket(p)
        done = {
            p.ticket_id
            for p in due
            if p.ticket_id in said or now - p.sent_at >= RECEIPT_KEPT_S
        }
        with self._lock:
            self._pending = [p for p in self._pending if p.ticket_id not in done]
        return dead

    @staticmethod
    def _lost_ticket(pending: _Pending) -> None:
        """One phone less for the push it was of: with none left, it is lost."""
        delivery = pending.delivery
        if delivery is None or pending.ticket_id not in delivery.tickets:
            return
        delivery.tickets.remove(pending.ticket_id)
        if delivery.tickets:
            return
        try:
            delivery.lost()
        except Exception:
            log.exception("push: a push lost could not be said")


def _sees(conn: Connection[DictRow], viewer_id: int, drawing_id: UUID) -> bool:
    # Here, not at the top: drawings.py calls this module's hooks.
    from shaperoute_api.drawings import drawing_seen_sql

    row = conn.execute(
        f"SELECT 1 FROM drawings d WHERE d.id = %s AND {drawing_seen_sql('%s')}",
        (drawing_id, viewer_id),
    ).fetchone()
    return row is not None


def notify(request: Request, event: PushEvent) -> None:
    """For the modules that write an event: after the write, never raises.
    Without a database there is no pusher, and nothing to notify."""
    pusher: Pusher | None = getattr(request.app.state, "pusher", None)
    if pusher is not None:
        pusher.notify(event)


def _pusher(request: Request) -> Pusher | None:
    pusher: Pusher | None = getattr(request.app.state, "pusher", None)
    return pusher


def _one(pusher: Pusher, sql: str, params: tuple[object, ...]) -> int | None:
    """The `id` of the row `sql` finds; None when none, or on any error."""
    try:
        with pusher.database.connect() as conn:
            row = conn.execute(sql, params).fetchone()
    except Exception:
        log.exception("push: the recipient was not found")
        return None
    return None if row is None else int(row["id"])


def _as_uuid(value: str) -> UUID | None:
    try:
        return UUID(value)
    except ValueError:
        return None


def notify_account(request: Request, kind: Kind, actor_id: int, public_id: str) -> None:
    """A follow event (follows.py): the account of `public_id` is told.
    After the write; never raises."""
    pusher, wanted = _pusher(request), _as_uuid(public_id)
    if pusher is None or wanted is None:
        return
    recipient = _one(pusher, "SELECT id FROM users WHERE public_id = %s", (wanted,))
    if recipient is not None:
        pusher.notify(PushEvent(kind, actor_id, recipient))


def notify_owner(
    request: Request,
    kind: Kind,
    actor_id: int,
    drawing_id: str,
    reaction: str | None = None,
    text: str | None = None,
    key: str = "",
) -> None:
    """A reaction or a comment (reactions.py, comments.py): the owner of the
    drawing is told. After the write; never raises."""
    pusher, wanted = _pusher(request), _as_uuid(drawing_id)
    if pusher is None or wanted is None:
        return
    owner = _one(
        pusher,
        "SELECT user_id AS id FROM drawings WHERE id = %s",
        (wanted,),
    )
    if owner is not None:
        pusher.notify(PushEvent(kind, actor_id, owner, wanted, reaction, text, key))


def tagged_before(request: Request, user_id: int, key: str) -> frozenset[int]:
    """Who is tagged in the drawing of the run `key` before it is kept again
    (drawings.py): only the ones tagged now for the first time are told."""
    pusher = _pusher(request)
    if pusher is None:
        return frozenset()
    try:
        with pusher.database.connect() as conn:
            rows = conn.execute(
                "SELECT t.user_id FROM drawing_tags t"
                " JOIN drawings d ON d.id = t.drawing_id"
                " JOIN runs r ON r.id = d.run_id"
                " WHERE r.user_id = %s AND r.key = %s",
                (user_id, key),
            ).fetchall()
    except Exception:
        log.exception("push: the tags of before were not read")
        return frozenset()
    return frozenset(int(row["user_id"]) for row in rows)


def notify_tagged(
    request: Request, actor_id: int, drawing_id: UUID, before: frozenset[int]
) -> None:
    """A drawing kept with its tags (drawings.py): each member tagged now and
    not before is told. After the write; never raises."""
    pusher = _pusher(request)
    if pusher is None:
        return
    try:
        with pusher.database.connect() as conn:
            rows = conn.execute(
                "SELECT user_id FROM drawing_tags WHERE drawing_id = %s",
                (drawing_id,),
            ).fetchall()
    except Exception:
        log.exception("push: the tags were not read")
        return
    for row in rows:
        if int(row["user_id"]) not in before:
            pusher.notify(PushEvent("tag", actor_id, int(row["user_id"]), drawing_id))


# --- The endpoints ---


def push_tokens_of(
    accounts: Annotated[Accounts, Depends(accounts_of)],
) -> PushTokens:
    """In the database of the accounts, on the same clock."""
    return PushTokens(accounts.database, accounts.now)


Tokens = Annotated[PushTokens, Depends(push_tokens_of)]
Me = Annotated[UserBody, Depends(current_user)]


def push_routes() -> APIRouter:
    router = APIRouter(tags=["accounts"], responses=ACCOUNT_ERRORS)

    @router.put("/me/push-token", status_code=204)
    def keep_push_token(
        body: PushTokenRequestBody, tokens: Tokens, user: Me
    ) -> Response:
        tokens.keep(user.id, body)
        return Response(status_code=204)

    # The token in the body, out of the access log (TASK-567 part C1).
    @router.post("/me/push-token/forget", status_code=204)
    def forget_push_token_in_body(
        body: PushTokenForgetRequestBody, tokens: Tokens, user: Me
    ) -> Response:
        tokens.forget(user.id, body.token)
        return Response(status_code=204)

    # The apps of before. Any text: a token that is not one was never kept,
    # and is gone already.
    @router.delete("/me/push-token/{token}", status_code=204)
    def forget_push_token(token: str, tokens: Tokens, user: Me) -> Response:
        tokens.forget(user.id, token)
        return Response(status_code=204)

    return router


def install_push(app: FastAPI, pusher: Pusher | None = None) -> None:
    """The phones of the accounts and the notifications; after
    install_accounts, which sets the database and the errors. Without a
    database, no pusher: nothing is sent."""
    accounts: Accounts | None = app.state.accounts
    if pusher is None and accounts is not None:
        pusher = Pusher(accounts.database)
    app.state.pusher = pusher
    app.include_router(push_routes())
