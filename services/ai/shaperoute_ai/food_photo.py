"""The foods in a photo of a meal, for the food diary (TASK-489 part M,
ADR-0397 notes 10 and 11, docs/AI.md).

A model that sees, in Ollama as the one of the shape words (ADR-0012), says
which foods are on the plate and how many grams of each: a proposal the
user corrects row by row. It never gives calories: the app works them out
from its food table. The answer is checked here, not trusted: a name and
whole grams for each row, nothing else.

The photo is passed on in memory and written nowhere. Nothing of the photo
or of the answer goes into an error or a log line from here: errors say
what failed, never what the model said.
"""

from __future__ import annotations

import base64
import json
from dataclasses import dataclass, field
from typing import Any

from shaperoute_ai.ollama import DEFAULT_URL, Post, post_json
from shaperoute_ai.reading import ModelUnavailableError

# What the server keeps of an answer: at most these rows, grams in this
# range, names this long. Anything else is dropped.
MAX_FOODS = 8
MIN_GRAMS = 1
MAX_GRAMS = 1500
MAX_NAME_CHARS = 40
# Eight short rows of JSON; this only stops a runaway answer.
MAX_ANSWER_TOKENS = 300
# Ollama lets the model go this many seconds after an answer. Loaded it
# holds 3.4 GiB, and on the server that left 666 MB with no swap (measured
# on 2026-12-03, docs/AI.md): kept for good, it would be the API or the
# database that runs out. A photo next in the line finds it still there;
# one that comes later pays for reading it from disk again.
KEEP_LOADED = 30
# Asking Ollama what a model can do is quick: it reads no weights.
SHOW_TIMEOUT_S = 30.0
# A model that "thinks" spends the whole answer reasoning aloud and never gets
# to the list (qwen3-vl, 2026-12-02: 1200 tokens and no JSON, with `think`
# false too). An empty thinking block, already written, makes it answer.
NO_THINKING = "<think>\n\n</think>\n\n"

# The question and the schema are the measured ones (docs/AI.md, «Le foto
# del cibo»; tests/measure_food_photos.py): changing a word changes what was
# measured.
SYSTEM_PROMPT = (
    "You look at a photo of a meal for a food diary. List the foods you can "
    "see, as the simple foods of a food composition table: for a mixed dish "
    "give its main ingredients (cooked pasta, tomato sauce, cheese), not the "
    "name of the dish. For each food estimate the grams on the plate. At most "
    f"{MAX_FOODS} foods, in English, lowercase, no brands. If the photo shows "
    "no food, answer with an empty list. Never give calories or advice."
)
QUESTION = "Which foods are in this photo, and how many grams of each?"

ANSWER_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "items": {
            "type": "array",
            "maxItems": MAX_FOODS,
            "items": {
                "type": "object",
                "properties": {
                    "name": {"type": "string"},
                    "grams": {"type": "integer"},
                },
                "required": ["name", "grams"],
            },
        }
    },
    "required": ["items"],
}

BROKEN_ANSWER = "The model's answer is not the list of foods asked for."


@dataclass(frozen=True)
class FoodItem:
    """One food the model says it sees, with the grams it estimates."""

    name: str
    grams: int


@dataclass
class FoodPhotoModel:
    """A model that sees, pulled in Ollama: `ollama pull qwen3-vl:2b`.

    How long a reading may take and how many threads it gets are the
    caller's: they are brakes of the server, kept in one place there
    (shaperoute_api.food_photos)."""

    model: str
    timeout_s: float
    threads: int
    url: str = DEFAULT_URL
    post: Post = field(default=post_json, repr=False)
    # Whether the model "thinks", and so needs NO_THINKING. None: Ollama is
    # asked once, at the first photo.
    thinks: bool | None = None

    def request_body(self, jpeg: bytes, thinks: bool) -> dict[str, Any]:
        messages: list[dict[str, Any]] = [
            {"role": "system", "content": SYSTEM_PROMPT},
            {
                "role": "user",
                "content": QUESTION,
                "images": [base64.b64encode(jpeg).decode("ascii")],
            },
        ]
        body: dict[str, Any] = {
            "model": self.model,
            "messages": messages,
            "format": ANSWER_SCHEMA,
            "stream": False,
            "keep_alive": KEEP_LOADED,
            # Temperature 0 and a fixed seed: the same photo, the same answer.
            "options": {
                "temperature": 0,
                "seed": 0,
                "num_predict": MAX_ANSWER_TOKENS,
                "num_thread": self.threads,
            },
        }
        if thinks:
            body["think"] = False
            messages.append({"role": "assistant", "content": NO_THINKING})
        return body

    def read(self, jpeg: bytes) -> list[FoodItem]:
        """The foods of the photo, an empty list when it shows none.

        Raises ModelUnavailableError when there is no usable answer: Ollama
        off, the model not pulled, too slow, or an answer that is not the
        list."""
        thinks = self._thinks()
        reply = self.post(
            f"{self.url.rstrip('/')}/api/chat",
            self.request_body(jpeg, thinks),
            self.timeout_s,
        )
        return parse_items(reply)

    def _thinks(self) -> bool:
        """Whether Ollama lists `thinking` among the model's capabilities;
        asked until it answers, then remembered."""
        if self.thinks is None:
            shown = self.post(
                f"{self.url.rstrip('/')}/api/show",
                {"model": self.model},
                SHOW_TIMEOUT_S,
            )
            capabilities = (
                shown.get("capabilities") if isinstance(shown, dict) else None
            )
            self.thinks = isinstance(capabilities, list) and "thinking" in capabilities
        return self.thinks


def parse_items(reply: Any) -> list[FoodItem]:
    """The foods in Ollama's answer, {"message": {"content": "{...}"}}: for
    each row a name and whole grams, nothing else. Rows that are not that
    are dropped, a food said twice is kept once, and at most MAX_FOODS stay.

    Raises ModelUnavailableError, without the answer in its words, when the
    answer is not the JSON object asked for."""
    try:
        rows = json.loads(reply["message"]["content"])["items"]
    except (KeyError, TypeError, ValueError):
        raise ModelUnavailableError(BROKEN_ANSWER) from None
    if not isinstance(rows, list):
        raise ModelUnavailableError(BROKEN_ANSWER)
    items: list[FoodItem] = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        name, grams = row.get("name"), row.get("grams")
        if not isinstance(name, str) or isinstance(grams, bool):
            continue
        if not isinstance(grams, int | float) or grams != grams:  # NaN
            continue
        if not MIN_GRAMS <= grams <= MAX_GRAMS:
            continue
        name = clean_name(name)
        whole = round(grams)
        if name and MIN_GRAMS <= whole <= MAX_GRAMS:
            items.append(FoodItem(name, whole))
    return merged(items)[:MAX_FOODS]


def clean_name(name: str) -> str:
    """Lowercase, single spaces, printable, at most MAX_NAME_CHARS."""
    printable = "".join(ch if ch.isprintable() else " " for ch in name)
    return " ".join(printable.split()).casefold()[:MAX_NAME_CHARS].strip()


def merged(items: list[FoodItem]) -> list[FoodItem]:
    """Each food once, where it first came, with the largest grams said for
    it. The small model repeats itself («potato 10 g» eight times on one
    salad, docs/AI.md): a row said twice is one food, not two portions."""
    grams: dict[str, int] = {}
    for item in items:
        grams[item.name] = max(item.grams, grams.get(item.name, 0))
    return [FoodItem(name, most) for name, most in grams.items()]
