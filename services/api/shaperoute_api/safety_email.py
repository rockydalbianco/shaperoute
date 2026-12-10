"""The emails of the safety check-in (TASK-597 part A2, ADR-0463,
docs/API.md, «Il controllo di sicurezza»): to the contacts typed by hand,
who may not have MuW.

- «… added you as a safety contact»: once, when an address is saved as a
  contact (SafetyCheckins.add). At most NOTICES_PER_DAY a day for one
  account (the rows of safety_notices), and at most NOTICES_PER_ADDRESS a
  day for one address whoever adds it (in memory: a restart forgets it;
  the link «Don't send me these emails» of the first is the lasting stop).
  Sent in a thread of its own: the request that saves the contact does not
  wait for Resend.
- «Check on …» and «… is OK»: the letters of the round (safety_checkins.py),
  sent in the round's thread with a short timeout (SEND_TIMEOUT_S), each
  address on its own. `warn` raises SafetyMailError when Resend did not
  take one: the round sends the letter again later. The Idempotency-Key of
  each letter is the same on every try for one address and one warning, so
  Resend sends it once even when the round asks twice (a crash between the
  send and the round's note).

Each email carries «Don't send me these emails»: GET STOP_PATH?t=…&l=… is
a page with a button that posts to the same address, which writes the
address's SHA-256 in email_stops. The token is that hash and an HMAC of it
with SHAPEROUTE_EMAIL_SECRET and STOP_PURPOSE (the alert links use the same
secret with ALERT_PURPOSE: one never stands for the other). The page shows
no address, loads nothing from outside and answers the same for a token
already stopped, one of an address MuW never wrote to and one just
stopped: only a token that is not ours is refused. The GET changes nothing
(mail filters open links); `l` only picks the page's language. Neither the
address nor its hash is ever logged.

Off unless the server names «safety» in SHAPEROUTE_EMAIL_ROUNDS, with what
the away email needs (RESEND_API_KEY, SHAPEROUTE_EMAIL_SECRET,
SHAPEROUTE_DOMAIN): docs/DEPLOY.md, «Email di ritorno».
"""

from __future__ import annotations

import hashlib
import hmac
import logging
import urllib.error
import urllib.request
from collections.abc import Callable, Mapping
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from html import escape
from typing import Annotated, get_args

from fastapi import APIRouter, FastAPI, Query, Request
from fastapi.responses import HTMLResponse

from shaperoute_api.access import RateLimiter
from shaperoute_api.accounts import Language, now_utc
from shaperoute_api.away_email import AwaySetup, language_sql
from shaperoute_api.away_texts import ACCENT, ON_ACCENT
from shaperoute_api.db import Database
from shaperoute_api.resend_email import Email, Resend
from shaperoute_api.safety_checkins import SafetyLetter, email_hash
from shaperoute_api.strava_client import Call, Reply

log = logging.getLogger(__name__)

STOP_PATH = "/safety-email/stop"
STOP_PURPOSE = b"safety-email-stop"
TAG_HEX = 32
HASH_HEX = 64
MAX_TOKEN_LENGTH = HASH_HEX + 1 + TAG_HEX
NOTICES_PER_DAY = 5
NOTICES_PER_ADDRESS = 2
DAY_S = 24 * 3600.0
# The round waits for Resend: not as long as other calls may.
SEND_TIMEOUT_S = 8.0
# The page of the link, per address of who opens it.
PAGE_VIEWS_PER_MINUTE = 30
PAGE_HEADERS = {
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    "X-Robots-Tag": "noindex",
}
LANGUAGES: tuple[Language, ...] = get_args(Language)


class SafetyMailError(Exception):
    """Resend did not take a letter (to how many addresses: never which)."""


# --- The words ---


@dataclass(frozen=True)
class SafetyWords:
    alert_subject: str
    late: str
    still: str
    link: str
    todo: str
    ok_subject: str
    ok: str
    added_subject: str
    added: str
    stop_link: str
    ask: str
    stop_button: str
    stopped: str


# en and it approved by the user on 2026-12-08 (tasks/TASK-597.md, «Testi»),
# but ok_subject and the page's three lines (ask, stop_button, stopped);
# those and de, es, fr shown to the user before the PR is ready. {time} is
# the back-by time, or since when the phone has not moved; {last} the last
# point's; both in the hours of who is out.
WORDS: Mapping[Language, SafetyWords] = {
    "en": SafetyWords(
        alert_subject="Check on {name}",
        late=(
            "{name} planned to be back by {time} and hasn't ended their"
            " activity ({sport}) yet."
        ),
        still=(
            "{name}'s phone hasn't moved, or sent a signal, since {time}, and"
            " {name} didn't answer «Are you OK?»."
        ),
        link="See the last position (at {last})",
        todo=(
            "Try calling {name}. If you think they're in danger, call the"
            " emergency number."
        ),
        ok_subject="{name} is OK",
        ok="{name} is OK: they answered «I'm OK» at {time}.",
        added_subject="{name} added you as a safety contact on MuW",
        added=(
            "If {name} isn't back from an activity in time, MuW will email you"
            " a link to their last position. You don't need the app."
        ),
        stop_link="Don't send me these emails",
        ask="Stop MuW's safety check-in emails to this address?",
        stop_button="Stop these emails",
        stopped=(
            "Done: MuW won't send safety check-in emails to this address any" " more."
        ),
    ),
    "it": SafetyWords(
        alert_subject="Controlla come sta {name}",
        late=(
            "{name} doveva rientrare entro le {time} e non ha ancora chiuso"
            " l'attività ({sport})."
        ),
        still=(
            "Il telefono di {name} è fermo, o non manda segnale, dalle {time},"
            " e {name} non ha risposto a «Tutto ok?»."
        ),
        link="Guarda l'ultima posizione (alle {last})",
        todo="Prova a chiamare {name}. Se pensi che sia in pericolo, chiama il 112.",
        ok_subject="{name} sta bene",
        ok="{name} sta bene: ha risposto «Sto bene» alle {time}.",
        added_subject="{name} ti ha aggiunto come contatto di sicurezza su MuW",
        added=(
            "Se {name} non torna in tempo da un'attività, MuW ti manda un'email"
            " col link alla sua ultima posizione. Non serve l'app."
        ),
        stop_link="Non mandarmi più queste email",
        ask=(
            "Non mandare più a questo indirizzo le email del controllo di"
            " sicurezza di MuW?"
        ),
        stop_button="Non mandarle più",
        stopped=(
            "Fatto: MuW non manderà più a questo indirizzo le email del"
            " controllo di sicurezza."
        ),
    ),
    "de": SafetyWords(
        alert_subject="Schau nach {name}",
        late=(
            "{name} wollte bis {time} zurück sein und hat die Aktivität"
            " ({sport}) noch nicht beendet."
        ),
        still=(
            "Das Handy von {name} bewegt sich seit {time} nicht oder sendet kein"
            " Signal, und {name} hat auf «Alles okay?» nicht geantwortet."
        ),
        link="Letzte Position ansehen (um {last})",
        todo=(
            "Versuche, {name} anzurufen. Wenn du glaubst, dass {name} in Gefahr"
            " ist, ruf den Notruf an."
        ),
        ok_subject="{name} geht es gut",
        ok="{name} geht es gut: Antwort «Mir geht's gut» um {time}.",
        added_subject="{name} hat dich bei MuW als Sicherheitskontakt hinzugefügt",
        added=(
            "Wenn {name} nicht rechtzeitig von einer Aktivität zurück ist,"
            " schickt dir MuW per E-Mail einen Link zur letzten Position. Du"
            " brauchst die App nicht."
        ),
        stop_link="Diese E-Mails nicht mehr senden",
        ask=(
            "Keine E-Mails mehr zum Sicherheits-Check-in von MuW an diese"
            " Adresse senden?"
        ),
        stop_button="Keine mehr senden",
        stopped=(
            "Erledigt: MuW sendet keine E-Mails zum Sicherheits-Check-in mehr an"
            " diese Adresse."
        ),
    ),
    "es": SafetyWords(
        alert_subject="Comprueba cómo está {name}",
        late=(
            "{name} tenía que volver antes de las {time} y aún no ha terminado"
            " la actividad ({sport})."
        ),
        still=(
            "El teléfono de {name} no se mueve, o no envía señal, desde las"
            " {time}, y {name} no ha respondido a «¿Todo bien?»."
        ),
        link="Ver la última posición (a las {last})",
        todo=(
            "Intenta llamar a {name}. Si crees que está en peligro, llama al"
            " número de emergencias."
        ),
        ok_subject="{name} está bien",
        ok="{name} está bien: respondió «Estoy bien» a las {time}.",
        added_subject="{name} te ha añadido como contacto de seguridad en MuW",
        added=(
            "Si {name} no vuelve a tiempo de una actividad, MuW te enviará por"
            " correo un enlace a su última posición. No necesitas la app."
        ),
        stop_link="No enviarme más estos correos",
        ask=(
            "¿Dejar de enviar a esta dirección los correos del control de"
            " seguridad de MuW?"
        ),
        stop_button="No enviar más",
        stopped=(
            "Hecho: MuW ya no enviará a esta dirección correos del control de"
            " seguridad."
        ),
    ),
    "fr": SafetyWords(
        alert_subject="Prends des nouvelles de {name}",
        late=(
            "{name} devait être de retour à {time} et n'a pas encore terminé"
            " son activité ({sport})."
        ),
        still=(
            "Le téléphone de {name} ne bouge plus, ou n'envoie plus de signal,"
            " depuis {time}, et {name} n'a pas répondu à « Tout va bien ? »."
        ),
        link="Voir la dernière position (à {last})",
        todo=(
            "Essaie d'appeler {name}. Si tu penses que {name} est en danger,"
            " appelle le numéro d'urgence."
        ),
        ok_subject="{name} va bien",
        ok="{name} va bien : réponse « Je vais bien » à {time}.",
        added_subject="{name} a fait de toi un contact de sécurité sur MuW",
        added=(
            "Si {name} n'est pas de retour à temps d'une activité, MuW t'enverra"
            " par e-mail un lien vers sa dernière position. Tu n'as pas besoin"
            " de l'app."
        ),
        stop_link="Ne plus m'envoyer ces e-mails",
        ask=(
            "Ne plus envoyer à cette adresse les e-mails du contrôle de sécurité"
            " de MuW ?"
        ),
        stop_button="Ne plus les envoyer",
        stopped=(
            "C'est fait : MuW n'enverra plus d'e-mails du contrôle de sécurité"
            " à cette adresse."
        ),
    ),
}
WRONG_LINK = "This link does not work."

# The sports of a live share with a map, as the app names them (its
# translations, apps/mobile/src/sports/*.ts and i18n). One not here: the
# letter leaves the parenthesis out.
SPORTS: Mapping[str, Mapping[Language, str]] = {
    "running": {
        "en": "Run",
        "it": "Corsa",
        "de": "Lauf",
        "es": "Carrera",
        "fr": "Course",
    },
    "cycling": {"en": "Bike", "it": "Bici", "de": "Rad", "es": "Bici", "fr": "Vélo"},
    "paddling": {
        "en": "Paddle",
        "it": "Pagaia",
        "de": "Paddeln",
        "es": "Remo",
        "fr": "Pagaie",
    },
    "swimming": {
        "en": "Swim",
        "it": "Nuoto",
        "de": "Schwimmen",
        "es": "Natación",
        "fr": "Natation",
    },
    "hiking": {
        "en": "Hike",
        "it": "Escursione",
        "de": "Wandern",
        "es": "Senderismo",
        "fr": "Randonnée",
    },
    "mountain_biking": {
        "en": "MTB",
        "it": "MTB",
        "de": "MTB",
        "es": "MTB",
        "fr": "VTT",
    },
    "inline_skating": {
        "en": "Roller",
        "it": "Roller",
        "de": "Inline",
        "es": "Patines",
        "fr": "Roller",
    },
    "snowshoeing": {
        "en": "Snowshoes",
        "it": "Ciaspole",
        "de": "Schneeschuhe",
        "es": "Raquetas",
        "fr": "Raquettes",
    },
    "wheelchair": {
        "en": "Wheelchair & stroller",
        "it": "Carrozzina e passeggino",
        "de": "Rollstuhl & Kinderwagen",
        "es": "Silla y carrito",
        "fr": "Fauteuil et poussette",
    },
    "walking": {
        "en": "Walk",
        "it": "Camminata",
        "de": "Gehen",
        "es": "Caminata",
        "fr": "Marche",
    },
    "gravel_biking": {
        "en": "Gravel",
        "it": "Gravel",
        "de": "Gravel",
        "es": "Gravel",
        "fr": "Gravel",
    },
    "skiing": {"en": "Ski", "it": "Sci", "de": "Ski", "es": "Esquí", "fr": "Ski"},
    "xc_skiing": {
        "en": "Cross-country ski",
        "it": "Sci di fondo",
        "de": "Langlauf",
        "es": "Esquí de fondo",
        "fr": "Ski de fond",
    },
    "ski_touring": {
        "en": "Ski touring",
        "it": "Scialpinismo",
        "de": "Skitour",
        "es": "Esquí de travesía",
        "fr": "Ski de randonnée",
    },
    "paragliding": {
        "en": "Paragliding",
        "it": "Parapendio",
        "de": "Gleitschirmfliegen",
        "es": "Parapente",
        "fr": "Parapente",
    },
    "alpinism": {
        "en": "Mountaineering",
        "it": "Alpinismo",
        "de": "Bergsteigen",
        "es": "Alpinismo",
        "fr": "Alpinisme",
    },
    "sailing": {
        "en": "Sailing",
        "it": "Vela",
        "de": "Segeln",
        "es": "Vela",
        "fr": "Voile",
    },
    "windsurfing": {
        "en": "Windsurf",
        "it": "Windsurf",
        "de": "Windsurfen",
        "es": "Windsurf",
        "fr": "Planche à voile",
    },
    "kitesurfing": {
        "en": "Kitesurf",
        "it": "Kitesurf",
        "de": "Kitesurfen",
        "es": "Kitesurf",
        "fr": "Kitesurf",
    },
    "surfing": {"en": "Surf", "it": "Surf", "de": "Surfen", "es": "Surf", "fr": "Surf"},
    "football": {
        "en": "Football",
        "it": "Calcio",
        "de": "Fußball",
        "es": "Fútbol",
        "fr": "Football",
    },
    "futsal": {
        "en": "Five-a-side",
        "it": "Calcetto",
        "de": "Kleinfeldfußball",
        "es": "Fútbol sala",
        "fr": "Foot à 5",
    },
    "basketball": {
        "en": "Basketball",
        "it": "Basket",
        "de": "Basketball",
        "es": "Baloncesto",
        "fr": "Basket",
    },
    "golf": {"en": "Golf", "it": "Golf", "de": "Golf", "es": "Golf", "fr": "Golf"},
    "tennis": {
        "en": "Tennis",
        "it": "Tennis",
        "de": "Tennis",
        "es": "Tenis",
        "fr": "Tennis",
    },
    "padel": {
        "en": "Padel",
        "it": "Padel",
        "de": "Padel",
        "es": "Pádel",
        "fr": "Padel",
    },
}


def language_of(value: str) -> Language:
    return value if value in LANGUAGES else "en"  # type: ignore[return-value]


def late_line(words: SafetyWords, language: Language, activity: str) -> str:
    """The «late» line, with the sport or, for one not in SPORTS, without
    the parenthesis."""
    sport = SPORTS.get(activity, {}).get(language)
    if sport is None:
        return words.late.replace(" ({sport})", "")
    return words.late.replace("{sport}", sport)


# --- The links «Don't send me these emails» ---


@dataclass(frozen=True)
class SafetyStopLinks:
    """One link per address, made and checked with the same secret; the
    purpose in the HMAC keeps it apart from every other link."""

    secret: bytes = field(repr=False)
    base_url: str

    def _tag(self, hashed: bytes) -> str:
        message = STOP_PURPOSE + b":" + hashed
        return hmac.new(self.secret, message, hashlib.sha256).hexdigest()[:TAG_HEX]

    def token(self, email: str) -> str:
        hashed = email_hash(email)
        return f"{hashed.hex()}.{self._tag(hashed)}"

    def url(self, email: str, language: Language) -> str:
        return f"{self.base_url}{STOP_PATH}?t={self.token(email)}&l={language}"

    def hash_of(self, token: str) -> bytes | None:
        """The address's hash of a token, or None when it is not ours."""
        head, dot, tag = token.partition(".")
        if not dot or len(head) != HASH_HEX or len(tag) != TAG_HEX:
            return None
        try:
            hashed = bytes.fromhex(head)
        except ValueError:
            return None
        expected = self._tag(hashed).encode()
        return hashed if hmac.compare_digest(tag.encode(), expected) else None


def send_quickly(call: Call) -> Reply:
    """strava_client.send_over_network with SEND_TIMEOUT_S."""
    request = urllib.request.Request(
        call.url, data=call.body, headers=dict(call.headers), method=call.method
    )
    try:
        with urllib.request.urlopen(request, timeout=SEND_TIMEOUT_S) as response:
            headers = {name.lower(): value for name, value in response.headers.items()}
            return Reply(response.status, headers, response.read())
    except urllib.error.HTTPError as refused:
        with refused:
            headers = {name.lower(): value for name, value in refused.headers.items()}
            return Reply(refused.code, headers, refused.read())


# --- The emails ---


def _html(
    language: Language,
    lines: list[str],
    link: tuple[str, str] | None,
    stop: str,
    stop_text: str,
) -> str:
    paragraphs = "".join(
        f'<p style="font-size:16px;line-height:1.45">{escape(line)}</p>'
        for line in lines
    )
    button = (
        ""
        if link is None
        else (
            f'<p><a href="{escape(link[1])}" style="display:inline-block;'
            f"background:{ACCENT};color:{ON_ACCENT};padding:12px 20px;"
            'border-radius:24px;text-decoration:none;font-weight:600">'
            f"{escape(link[0])}</a></p>"
        )
    )
    return (
        f'<!doctype html><html lang="{language}"><head><meta charset="utf-8">'
        '</head><body style="margin:0;padding:24px 16px;font-family:'
        f'-apple-system,Helvetica,Arial,sans-serif;color:{ON_ACCENT}">'
        f'<div style="max-width:520px;margin:0 auto">{paragraphs}{button}'
        f'<p style="font-size:13px;margin-top:32px"><a href="{escape(stop)}"'
        f' style="color:{ON_ACCENT}">{escape(stop_text)}</a></p></div>'
        "</body></html>"
    )


def _page(language: Language, lines: list[str], form: str = "") -> str:
    paragraphs = "".join(
        f'<p style="font-size:17px;line-height:1.4">{escape(line)}</p>'
        for line in lines
    )
    return (
        f'<!doctype html><html lang="{language}"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        '<meta name="robots" content="noindex">'
        "<title>MuW</title></head>"
        '<body style="margin:0;padding:32px 16px;'
        f'font-family:-apple-system,Helvetica,Arial,sans-serif;color:{ON_ACCENT}">'
        f'<div style="max-width:480px;margin:0 auto">{paragraphs}{form}</div>'
        "</body></html>"
    )


@dataclass
class SafetyEmails:
    """The emails of the safety check-in, and the stop of an address."""

    database: Database
    resend: Resend
    links: SafetyStopLinks
    now: Callable[[], datetime] = now_utc
    # Where «added you» is sent from: a thread; the tests run it at once.
    run: Callable[[Callable[[], None]], object] | None = None
    by_address: RateLimiter = field(
        default_factory=lambda: RateLimiter(NOTICES_PER_ADDRESS, DAY_S)
    )

    def __post_init__(self) -> None:
        if self.run is None:
            pool = ThreadPoolExecutor(1, thread_name_prefix="safety-email")
            self.run = pool.submit

    @classmethod
    def from_away(cls, database: Database, away: AwaySetup) -> SafetyEmails:
        """With the away email's Resend key, sender, secret and domain; the
        letters with a shorter timeout."""
        return cls(
            database,
            Resend(away.resend.key, away.resend.sender, send=send_quickly),
            SafetyStopLinks(away.links.secret, away.links.base_url),
        )

    @property
    def secret(self) -> bytes:
        return self.links.secret

    def _email(
        self,
        to: str,
        language: Language,
        subject: str,
        lines: list[str],
        link: tuple[str, str] | None,
        key: str,
    ) -> Email:
        words = WORDS[language]
        stop = self.links.url(to, language)
        text = "\n\n".join(
            [*lines, *([] if link is None else [f"{link[0]}: {link[1]}"])]
            + [f"{words.stop_link}: {stop}"]
        )
        return Email(
            to=to,
            subject=subject,
            text=text,
            html=_html(language, lines, link, stop, words.stop_link),
            headers={
                "List-Unsubscribe": f"<{stop}>",
                "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
            },
            # The same key for the same letter to the same address: Resend
            # sends it once, even when asked again.
            idempotency_key=f"{key}-{email_hash(to).hex()[:24]}",
        )

    def _stopped(self, emails: tuple[str, ...]) -> set[str]:
        """Of `emails`, those whose address asked not to get these emails:
        read again right before a send."""
        if not emails:
            return set()
        hashes = [email_hash(e) for e in emails]
        with self.database.connect() as conn:
            rows = conn.execute(
                "SELECT email_hash FROM email_stops WHERE email_hash = ANY(%s)",
                (hashes,),
            ).fetchall()
        stopped = {bytes(r["email_hash"]) for r in rows}
        return {e for e, h in zip(emails, hashes, strict=True) if h in stopped}

    # --- SafetyMailer ---

    def added(self, owner_id: int, email: str) -> None:
        """«… added you», in a thread: the caller does not wait."""
        assert self.run is not None
        self.run(lambda: self._send_added(owner_id, email))

    def _send_added(self, owner_id: int, email: str) -> None:
        try:
            if self._stopped((email,)):
                return
            now = self.now()
            with self.database.connect() as conn:
                conn.execute(
                    "SELECT 1 FROM users WHERE id = %s FOR UPDATE", (owner_id,)
                )
                count = conn.execute(
                    "SELECT count(*) AS n FROM safety_notices"
                    " WHERE owner_id = %s AND sent_at > %s",
                    (owner_id, now - timedelta(days=1)),
                ).fetchone()
                owner = conn.execute(
                    f"SELECT u.username, {language_sql('u')} AS language"
                    " FROM users u WHERE u.id = %s",
                    (owner_id,),
                ).fetchone()
                if owner is None or count is None or count["n"] >= NOTICES_PER_DAY:
                    return
                if self.by_address.wait_s(email_hash(email).hex()) > 0:
                    return
                conn.execute(
                    "INSERT INTO safety_notices (owner_id, sent_at) VALUES (%s, %s)",
                    (owner_id, now),
                )
            language = language_of(owner["language"])
            words = WORDS[language]
            name = owner["username"]
            sent = self.resend.deliver(
                self._email(
                    email,
                    language,
                    words.added_subject.format(name=name),
                    [words.added.format(name=name)],
                    None,
                    f"safety-added-{owner_id}",
                )
            )
            if sent is None:
                log.warning("safety email: an «added you» was not taken")
        except Exception:
            log.exception("safety email: an «added you» failed")

    def warn(self, letter: SafetyLetter) -> None:
        """The letter to each address of `letter`, but those stopped. Raises
        SafetyMailError when Resend did not take one: the caller sends it
        again later, and the Idempotency-Key keeps a second one from
        leaving."""
        language = language_of(letter.language)
        words = WORDS[language]
        name = letter.username
        if letter.kind == "alert":
            reason = (
                late_line(words, language, letter.activity)
                if letter.reason == "late"
                else words.still
            )
            subject = words.alert_subject.format(name=name)
            lines = [
                reason.format(name=name, time=letter.time),
                words.todo.format(name=name),
            ]
            link = (
                None
                if letter.url is None
                else (words.link.format(last=letter.last or letter.time), letter.url)
            )
        else:
            subject = words.ok_subject.format(name=name)
            lines = [words.ok.format(name=name, time=letter.time)]
            link = None
        stopped = self._stopped(letter.emails)
        refused = 0
        for to in letter.emails:
            if to in stopped:
                continue
            email = self._email(
                to,
                language,
                subject,
                lines,
                link,
                f"safety-{letter.kind}-{letter.share_id}",
            )
            if self.resend.deliver(email) is None:
                refused += 1
        if refused:
            raise SafetyMailError(f"{refused} letter(s) not taken")

    # --- The page of the link ---

    def stop(self, hashed: bytes) -> None:
        """The address of `hashed` gets no more of these emails. Twice,
        once."""
        with self.database.connect() as conn:
            conn.execute(
                "INSERT INTO email_stops (email_hash, stopped_at) VALUES (%s, %s)"
                " ON CONFLICT (email_hash) DO NOTHING",
                (hashed, self.now()),
            )


Token = Annotated[str, Query(max_length=MAX_TOKEN_LENGTH)]
Lang = Annotated[str, Query(alias="l", max_length=2)]


def safety_email_routes() -> APIRouter:
    # No JSON, no app: a page for a browser, out of the API's docs.
    router = APIRouter(include_in_schema=False)
    views = RateLimiter(PAGE_VIEWS_PER_MINUTE)

    def checked(
        request: Request, t: str, lang: str
    ) -> tuple[SafetyEmails, bytes | None, Language, HTMLResponse | None]:
        emails: SafetyEmails = request.app.state.safety_emails
        language = language_of(lang)
        client = request.client.host if request.client else "unknown"
        if views.wait_s(client) > 0:
            busy = HTMLResponse(_page("en", [WRONG_LINK]), 429, PAGE_HEADERS)
            return emails, None, language, busy
        hashed = emails.links.hash_of(t)
        if hashed is None:
            wrong = HTMLResponse(_page("en", [WRONG_LINK]), 404, PAGE_HEADERS)
            return emails, None, language, wrong
        return emails, hashed, language, None

    @router.get(STOP_PATH, response_class=HTMLResponse)
    def ask(request: Request, t: Token = "", lang: Lang = "en") -> HTMLResponse:
        # Opening the link stops nothing: mail filters open links.
        emails, hashed, language, refused = checked(request, t, lang)
        if refused is not None:
            return refused
        assert hashed is not None
        words = WORDS[language]
        action = f"{STOP_PATH}?t={escape(t)}&l={language}"
        form = (
            f'<form method="post" action="{action}">'
            f'<button type="submit" style="background:{ACCENT};color:{ON_ACCENT};'
            "border:0;padding:12px 24px;border-radius:24px;font-size:16px;"
            f'font-weight:600">{escape(words.stop_button)}</button></form>'
        )
        return HTMLResponse(_page(language, [words.ask], form), 200, PAGE_HEADERS)

    # The button of the page, and the mail app's one-click unsubscribe.
    @router.post(STOP_PATH, response_class=HTMLResponse)
    def stop(request: Request, t: Token = "", lang: Lang = "en") -> HTMLResponse:
        emails, hashed, language, refused = checked(request, t, lang)
        if refused is not None:
            return refused
        assert hashed is not None
        emails.stop(hashed)
        return HTMLResponse(
            _page(language, [WORDS[language].stopped]), 200, PAGE_HEADERS
        )

    return router


def install_safety_email(app: FastAPI, emails: SafetyEmails | None) -> None:
    """The mailer of the check-ins, the secret of their links and the page
    of «Don't send me these emails»; nothing when the emails are off."""
    if emails is None:
        return
    app.state.safety_emails = emails
    app.state.safety_mailer = emails
    app.state.safety_link_secret = emails.secret
    app.include_router(safety_email_routes())
