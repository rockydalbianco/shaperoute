"""The question for who asks to join a group (TASK-656, ADR-0490,
docs/GRUPPI.md §3, §11, §12).

In a group one asks to join, the admin may write one question (one line,
MAX_QUESTION characters at most). Who taps «Join» answers it (one line,
MAX_ANSWER at most) and the answer goes with the request; only the admin
and the co-admins read it, on the page of the requests. It is never in a
push, never seen by the members, never kept after the decision: it lives
on the request's row (group_requests.answer), which every decision already
deletes (accepted, refused, withdrawn, an invite, the group made public,
the group or the account deleted).

An app made before this asks to join without a body: its request goes
without an answer, even when the group has a question, and the admins see
none. An app of now sends the answer; with a question on the group, a body
without one is refused.

Both texts pass the filter of TASK-213, and are one line that shows
something: only invisible marks count as nothing, and line separators or
marks that turn the text around are refused (`_line`). The question alone
passes a fixed check too, with no AI and no network, so that the same
question always gets the same answer: no phone number, no email, no link,
none of a short list of words that ask for contact or personal details,
in the five languages of the app (`personal`). The app says so under the
field first.

Without groups.py: this module holds the limits, the checks, the bodies and
the reading and writing of the two columns; groups.py calls them where it
already reads the group and its requests.
"""

from __future__ import annotations

import re
import unicodedata
from typing import Any
from uuid import UUID

from psycopg import Connection
from psycopg.rows import DictRow
from pydantic import BaseModel, ConfigDict, Field

from shaperoute_api.accounts import AccountError
from shaperoute_api.comment_filter import check_comment
from shaperoute_api.comments import CommentRejected
from shaperoute_api.follows import PersonBody, _person

MAX_QUESTION = 120
MAX_ANSWER = 200

QUESTION_WRONG = f"A join question is 1 to {MAX_QUESTION} characters, on one line."
ANSWER_WRONG = f"An answer is 1 to {MAX_ANSWER} characters, on one line."
ANSWER_NEEDED = "This group asks a question: answer it to ask to join."
PERSONAL_QUESTION = "Questions can't ask for contact or personal details."

# What a question may not ask for, in the five languages of the app, as
# words without accents in lower case. A stem stands for every word that
# starts with it («indirizz»: indirizzo, indirizzi); a word only for itself;
# a phrase for its words in a row, for the words that alone say something
# else («dirección» is also a direction, «numero» a count).
PERSONAL_STEMS: tuple[str, ...] = (
    "phone",
    "telephon",
    "telefon",
    "cellphone",
    "cellular",
    "whatsapp",
    "email",
    "mail",
    "courriel",
    "address",
    "indirizz",
    "adress",
    "anschrift",
    "domicil",
    "birth",
    "geburt",
    "compleann",
    "cumplean",
    "anniversaire",
    "nascita",
    "naissance",
    "nacimiento",
    "medica",
    "medicin",
    "farmac",
    "illness",
    "diseas",
    "malatti",
    "maladi",
    "krank",
    "enfermedad",
    "gesundheit",
)
PERSONAL_WORDS: tuple[str, ...] = ("health", "salute", "sante", "salud", "movil")
PERSONAL_PHRASES: tuple[str, ...] = (
    # «Your number», «il tuo numero», «ton numéro», «tu número», «deine Nummer».
    *(
        f"{mine} {number}"
        for mine in (
            "your",
            "tuo",
            "tua",
            "vostro",
            "suo",
            "ton",
            "ta",
            "votre",
            "tu",
            "su",
            "deine",
            "ihre",
        )
        for number in ("number", "numbers", "numero", "numeri", "nummer")
    ),
    "mobile number",
    "your mobile",
    "cell number",
    "your cell",
    "numero de portable",
    "ton portable",
    "votre portable",
    "tu direccion",
    "su direccion",
    "tus direcciones",
    "sus direcciones",
    "direccion de casa",
    "direccion postal",
)
_PHRASES: tuple[tuple[str, ...], ...] = tuple(
    tuple(words.split()) for words in PERSONAL_PHRASES
)
_EMAIL = re.compile(r"[^\s@]+@[^\s@]+\.[^\s@]+")
_LINK = re.compile(
    r"(https?://|www\.|\b[a-z0-9-]+\.(com|net|org|app|io|info)\b)",
    re.IGNORECASE,
)
# Digits with spaces, dots, dashes, brackets or a plus between them.
_NUMBERS = re.compile(r"\+?\d[\d\s().-]*\d")


def _year(group: str) -> bool:
    return len(group) == 4 and group[:2] in ("19", "20")


def _phone(found: str) -> bool:
    """Whether a run of digits is a phone number, never a season
    («2025-2026»), a day («12-10-2026») or paces («10-15-20-25 km»): a plus
    in front and 8 digits; 6 digits in a row; or 9 digits with two groups of
    3 or more that are not years; or 10 with one."""
    groups = re.findall(r"\d+", found)
    digits = sum(len(one) for one in groups)
    long = [one for one in groups if len(one) >= 3 and not _year(one)]
    return (
        (found.startswith("+") and digits >= 8)
        or any(len(one) >= 6 for one in groups)
        or (digits >= 9 and len(long) >= 2)
        or (digits >= 10 and len(long) >= 1)
    )


def _plain(text: str) -> list[str]:
    """The words of `text` in lower case, without accents."""
    flat = unicodedata.normalize("NFKD", text.casefold())
    flat = "".join(c for c in flat if not unicodedata.combining(c))
    return re.findall(r"[a-z0-9]+", flat.replace("ß", "ss"))


def personal(text: str) -> bool:
    """Whether a question asks for contact or personal details: a phone
    number, an email, a link, a word of PERSONAL_STEMS or PERSONAL_WORDS, a
    phrase of PERSONAL_PHRASES."""
    if _EMAIL.search(text) or _LINK.search(text):
        return True
    if any(_phone(found.group()) for found in _NUMBERS.finditer(text)):
        return True
    words = _plain(text)
    if any(word in PERSONAL_WORDS or word.startswith(PERSONAL_STEMS) for word in words):
        return True
    for phrase in _PHRASES:
        size = len(phrase)
        if any(
            tuple(words[i : i + size]) == phrase for i in range(len(words) - size + 1)
        ):
            return True
    return False


# Never in a line: line and paragraph separators, and the marks that turn
# the direction of the text around (an answer read backwards).
_REFUSED = frozenset(
    "\u2028\u2029\u200e\u200f\u061c\u202a\u202b\u202c\u202d\u202e"
    "\u2066\u2067\u2068\u2069"
)


def _line(value: str | None, most: int, wrong: str) -> str | None:
    """A line as kept: without spaces at either end; None when nothing
    shows (only spaces, or marks that draw nothing such as U+200B); 422
    with `wrong` when longer than `most`, on more lines, or holding a
    control, a separator or a mark that turns the text around. The joiner
    of composed emoji (U+200D) and their variation marks stay."""
    raw = value or ""
    # Before the ends are cut: a separator is a space to strip().
    if any(c in _REFUSED or unicodedata.category(c) in ("Zl", "Zp") for c in raw):
        raise AccountError(422, "invalid_request", wrong)
    text = raw.strip()
    seen = [
        c
        for c in text
        if not c.isspace() and unicodedata.category(c) not in ("Cf", "Mn", "Me")
    ]
    if not seen:
        return None
    if len(text) > most or any(unicodedata.category(c) == "Cc" for c in text):
        raise AccountError(422, "invalid_request", wrong)
    return text


def _filtered(text: str) -> None:
    reason = check_comment(text)
    if reason is not None:
        raise CommentRejected(reason)


def checked_question(value: str | None) -> str | None:
    """The question as kept, None when taken away; 422 when too long, on
    more lines or asking for personal details; comment_rejected when the
    filter refuses it."""
    question = _line(value, MAX_QUESTION, QUESTION_WRONG)
    if question is None:
        return None
    _filtered(question)
    if personal(question):
        raise AccountError(422, "invalid_request", PERSONAL_QUESTION)
    return question


def checked_answer(value: str | None, question: str | None) -> str | None:
    """The answer kept with a request to the group whose question is
    `question`: None without a question (nothing to keep); 422 when the
    group asks and there is none (only invisible marks count as none),
    when too long or on more lines; comment_rejected when the filter
    refuses it."""
    if question is None:
        return None
    answer = _line(value, MAX_ANSWER, ANSWER_WRONG)
    if answer is None:
        raise AccountError(422, "invalid_request", ANSWER_NEEDED)
    _filtered(answer)
    return answer


# --- The bodies ---


class JoinRequestBody(BaseModel):
    """PUT /groups/{id}/membership, from an app that knows the question:
    packages/shared-types/fixtures/group-join-request.json. Without a body
    (an app of before) a request goes without an answer."""

    model_config = ConfigDict(extra="forbid")

    answer: str | None = Field(
        default=None,
        description=f"The answer to the group's question, 1 to {MAX_ANSWER}"
        " characters on one line; needed when the group asks one.",
    )


class JoinQuestionRequestBody(BaseModel):
    """PUT /groups/{id}/join-question, by the admin; null or empty takes the
    question away."""

    model_config = ConfigDict(extra="forbid")

    question: str | None = Field(
        description=f"1 to {MAX_QUESTION} characters, on one line; null takes it away."
    )


class JoinQuestionBody(BaseModel):
    """GET and PUT /groups/{id}/join-question: the question, to who may ask
    to join (a group one asks to join, not a member) and to the admin and
    co-admins; null for the others and without a question."""

    question: str | None


class AskingBody(PersonBody):
    """Who asked to join, with the answer: admins and co-admins only."""

    answer: str | None
    """Null when the group had no question, or the app did not send one."""


class AskingPageBody(BaseModel):
    """GET /groups/{id}/requests: who asked, the first first, with the
    answers: packages/shared-types/fixtures/group-askers.json."""

    people: list[AskingBody]
    next: str | None
    total: int


def asking_of(row: DictRow) -> AskingBody:
    return AskingBody(**_person(row).model_dump(), answer=row["answer"])


# --- In the database ---


def question_of(conn: Connection[DictRow], group_id: UUID) -> str | None:
    row = conn.execute(
        "SELECT join_question FROM groups WHERE id = %s", (group_id,)
    ).fetchone()
    return None if row is None else row["join_question"]


def write_question(
    conn: Connection[DictRow], group_id: UUID, question: str | None
) -> None:
    conn.execute(
        "UPDATE groups SET join_question = %s WHERE id = %s", (question, group_id)
    )


def shown_question(row: dict[str, Any], question: str | None) -> str | None:
    """The question as `row` (groups._seen, for who asks) may read it: the
    admin and the co-admins, and who may ask to join a group one asks to
    join; nobody else."""
    if row["role"] in ("admin", "coadmin"):
        return question
    if row["role"] is None and row["access"] == "request":
        return question
    return None
