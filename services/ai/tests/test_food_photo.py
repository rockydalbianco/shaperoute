"""The foods of a photo (TASK-489 part M): what is asked of the model and
what is kept of its answer. The model is faked: no Ollama, no network."""

from __future__ import annotations

import base64
import json
from typing import Any

import measure_food_photos as measured
import pytest

from shaperoute_ai.food_photo import (
    ANSWER_SCHEMA,
    KEEP_LOADED,
    MAX_FOODS,
    MAX_GRAMS,
    MAX_NAME_CHARS,
    NO_THINKING,
    QUESTION,
    SYSTEM_PROMPT,
    FoodItem,
    FoodPhotoModel,
    parse_items,
)
from shaperoute_ai.reading import ModelUnavailableError

JPEG = b"\xff\xd8 not really a photo \xff\xd9"
PASTA = {"items": [{"name": "cooked pasta", "grams": 180}]}


def reply(answer: Any) -> dict[str, Any]:
    return {"message": {"content": json.dumps(answer)}}


class FakeOllama:
    """Answers /api/show with the model's capabilities and /api/chat with
    `answer`; keeps what it was asked."""

    def __init__(self, answer: Any = PASTA, capabilities: Any = ("vision",)) -> None:
        self.answer = answer
        self.capabilities = capabilities
        self.calls: list[tuple[str, dict[str, Any], float]] = []

    def __call__(self, url: str, body: dict[str, Any], timeout_s: float) -> Any:
        self.calls.append((url, body, timeout_s))
        if url.endswith("/api/show"):
            return {"capabilities": list(self.capabilities)}
        return reply(self.answer)

    def chats(self) -> list[dict[str, Any]]:
        return [body for url, body, _ in self.calls if url.endswith("/api/chat")]


def model_with(ollama: FakeOllama, **fields: Any) -> FoodPhotoModel:
    return FoodPhotoModel(
        "qwen3-vl:2b", timeout_s=480.0, threads=4, post=ollama, **fields
    )


def test_the_question_is_the_measured_one() -> None:
    assert SYSTEM_PROMPT == measured.SYSTEM_PROMPT
    assert QUESTION == measured.QUESTION
    assert ANSWER_SCHEMA == measured.ANSWER_SCHEMA
    assert NO_THINKING == measured.NO_THINKING
    assert (MAX_FOODS, MAX_GRAMS) == (measured.MAX_FOODS, measured.MAX_GRAMS)


def test_the_photo_goes_to_ollama_with_the_schema() -> None:
    ollama = FakeOllama()
    model = model_with(ollama, url="http://ollama:11434/")

    assert model.read(JPEG) == [FoodItem("cooked pasta", 180)]

    url, body, timeout_s = ollama.calls[-1]
    assert url == "http://ollama:11434/api/chat"
    assert timeout_s == 480.0
    assert body["model"] == "qwen3-vl:2b"
    assert body["messages"][0] == {"role": "system", "content": SYSTEM_PROMPT}
    assert body["messages"][1]["content"] == QUESTION
    assert base64.b64decode(body["messages"][1]["images"][0]) == JPEG
    assert body["format"] is ANSWER_SCHEMA
    assert body["stream"] is False
    assert body["options"] == {
        "temperature": 0,
        "seed": 0,
        "num_predict": 300,
        "num_thread": 4,
    }


def test_the_model_is_let_go_half_a_minute_after_an_answer() -> None:
    # Kept for good it left the server 666 MB, with no swap (docs/AI.md).
    ollama = FakeOllama()
    model_with(ollama).read(JPEG)
    assert ollama.chats()[0]["keep_alive"] == KEEP_LOADED == 30


def test_the_model_is_never_asked_for_calories() -> None:
    assert "Never give calories" in SYSTEM_PROMPT
    row = ANSWER_SCHEMA["properties"]["items"]["items"]
    assert set(row["properties"]) == {"name", "grams"}


def test_a_model_that_thinks_gets_an_empty_thinking_block() -> None:
    ollama = FakeOllama(capabilities=("completion", "vision", "thinking"))
    model_with(ollama).read(JPEG)

    body = ollama.chats()[0]
    assert body["think"] is False
    assert body["messages"][-1] == {"role": "assistant", "content": NO_THINKING}


def test_a_model_that_does_not_think_gets_none() -> None:
    ollama = FakeOllama(capabilities=("completion", "vision"))
    model_with(ollama).read(JPEG)

    body = ollama.chats()[0]
    assert "think" not in body
    assert [message["role"] for message in body["messages"]] == ["system", "user"]


def test_ollama_is_asked_once_whether_the_model_thinks() -> None:
    ollama = FakeOllama(capabilities=("thinking",))
    model = model_with(ollama)
    model.read(JPEG)
    model.read(JPEG)

    shows = [url for url, _, _ in ollama.calls if url.endswith("/api/show")]
    assert len(shows) == 1
    assert ollama.calls[0][1] == {"model": "qwen3-vl:2b"}
    assert all(body["think"] is False for body in ollama.chats())


def test_a_model_said_to_think_is_not_asked_about() -> None:
    ollama = FakeOllama()
    model_with(ollama, thinks=True).read(JPEG)

    assert [url.rsplit("/", 1)[-1] for url, _, _ in ollama.calls] == ["chat"]
    assert ollama.chats()[0]["messages"][-1]["content"] == NO_THINKING


def test_ollama_off_is_asked_again_at_the_next_photo() -> None:
    answers: list[Any] = [ModelUnavailableError("Ollama does not answer")]

    def post(url: str, body: dict[str, Any], timeout_s: float) -> Any:
        if answers:
            raise answers.pop()
        if url.endswith("/api/show"):
            return {"capabilities": ["thinking"]}
        return reply(PASTA)

    model = FoodPhotoModel("qwen3-vl:2b", timeout_s=1.0, threads=4, post=post)
    with pytest.raises(ModelUnavailableError):
        model.read(JPEG)
    assert model.thinks is None
    assert model.read(JPEG) == [FoodItem("cooked pasta", 180)]
    assert model.thinks is True


def test_only_names_and_whole_grams_are_kept() -> None:
    answer = {
        "items": [
            {"name": "  Cooked   PASTA ", "grams": 180.4, "calories": 250},
            {"name": "tomato sauce", "grams": "90"},  # grams not a number
            {"name": "", "grams": 50},  # no name
            {"name": 7, "grams": 50},  # name not words
            {"name": "bread", "grams": True},  # not a number either
            "olive oil",  # not a row
            {"name": "cheese"},  # no grams
            {"name": "basil", "grams": 2},
        ],
        "advice": "eat less",
    }
    assert parse_items(reply(answer)) == [
        FoodItem("cooked pasta", 180),
        FoodItem("basil", 2),
    ]


@pytest.mark.parametrize("grams", [0, 0.4, -5, 1500.6, 1501, 10**9, float("nan")])
def test_grams_outside_the_range_are_dropped(grams: float) -> None:
    answer = {"items": [{"name": "rice", "grams": grams}, {"name": "peas", "grams": 1}]}
    assert parse_items(reply(answer)) == [FoodItem("peas", 1)]


def test_the_ends_of_the_range_are_kept() -> None:
    answer = {"items": [{"name": "salt", "grams": 1}, {"name": "roast", "grams": 1500}]}
    assert parse_items(reply(answer)) == [FoodItem("salt", 1), FoodItem("roast", 1500)]


def test_a_food_said_twice_is_one_row() -> None:
    answer = {
        "items": [
            {"name": "potato", "grams": 10},
            {"name": "lettuce", "grams": 40},
            {"name": "Potato ", "grams": 120},
            {"name": "potato", "grams": 10},
        ]
    }
    assert parse_items(reply(answer)) == [
        FoodItem("potato", 120),
        FoodItem("lettuce", 40),
    ]


def test_at_most_eight_foods_after_the_doubles_are_merged() -> None:
    rows = [{"name": "potato", "grams": 10}] * 5
    rows += [{"name": f"food {n}", "grams": 10 + n} for n in range(12)]
    items = parse_items(reply({"items": rows}))

    assert len(items) == MAX_FOODS
    assert [item.name for item in items][:3] == ["potato", "food 0", "food 1"]


def test_a_long_or_odd_name_is_cut_and_cleaned() -> None:
    answer = {
        "items": [{"name": "x" * 90, "grams": 5}, {"name": "ri\x00ce\n", "grams": 5}]
    }
    first, second = parse_items(reply(answer))

    assert first.name == "x" * MAX_NAME_CHARS
    assert second.name == "ri ce"


def test_no_food_is_an_empty_list() -> None:
    assert parse_items(reply({"items": []})) == []


@pytest.mark.parametrize(
    "broken",
    [
        None,
        {},
        {"message": {}},
        {"message": {"content": "spaghetti with tomato"}},
        {"message": {"content": "[]"}},
        {"message": {"content": json.dumps({"foods": []})}},
        {"message": {"content": json.dumps({"items": "spaghetti"})}},
    ],
)
def test_a_broken_answer_is_no_answer_and_is_not_repeated(broken: Any) -> None:
    with pytest.raises(ModelUnavailableError) as raised:
        parse_items(broken)
    # What the model said never ends up in an error, so never in a log.
    assert "spaghetti" not in str(raised.value)
    assert raised.value.__cause__ is None
