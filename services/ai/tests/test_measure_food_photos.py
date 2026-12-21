"""The parts of the food-photo measure that need no model (TASK-489 M1)."""

from __future__ import annotations

import json
from typing import Any

from measure_food_photos import (
    ANSWER_SCHEMA,
    MAX_FOODS,
    NO_THINKING,
    Item,
    parse_items,
    request_body,
    score,
    summary,
)


def reply(answer: Any) -> dict[str, Any]:
    return {"message": {"content": json.dumps(answer)}}


def test_request_sends_the_photo_and_asks_for_the_schema() -> None:
    body = request_body("qwen3-vl:2b", "QUJD", threads=4)

    assert body["model"] == "qwen3-vl:2b"
    assert body["messages"][1]["images"] == ["QUJD"]
    assert body["format"] is ANSWER_SCHEMA
    assert body["stream"] is False
    assert body["options"]["temperature"] == 0
    assert body["options"]["num_thread"] == 4
    assert body["options"]["num_gpu"] == 0
    assert "think" not in body
    assert len(body["messages"]) == 2


def test_the_graphics_card_is_used_only_when_asked() -> None:
    body = request_body("m", "QUJD", threads=4, gpu_layers=-1)

    assert "num_gpu" not in body["options"]


def test_a_thinking_model_is_told_to_answer_at_once() -> None:
    body = request_body("qwen3-vl:2b", "QUJD", threads=4, thinks=True)

    assert body["think"] is False
    assert body["messages"][-1] == {"role": "assistant", "content": NO_THINKING}
    assert body["messages"][1]["images"] == ["QUJD"]


def test_the_prompt_never_asks_for_calories() -> None:
    body = request_body("m", "QUJD", threads=4)

    assert "Never give calories" in body["messages"][0]["content"]
    assert set(ANSWER_SCHEMA["properties"]["items"]["items"]["properties"]) == {
        "name",
        "grams",
    }


def test_parse_keeps_only_name_and_whole_grams() -> None:
    items = parse_items(
        reply(
            {
                "items": [
                    {"name": "  Cooked   Pasta ", "grams": 180.4, "kcal": 284},
                    {"name": "tomato sauce", "grams": 90},
                ]
            }
        )
    )

    assert items == [Item("cooked pasta", 180), Item("tomato sauce", 90)]


def test_parse_drops_rows_that_are_not_a_food_with_grams() -> None:
    items = parse_items(
        reply(
            {
                "items": [
                    {"name": "", "grams": 50},
                    {"name": "bread", "grams": 0},
                    {"name": "rice", "grams": 5000},
                    {"name": "egg", "grams": "two"},
                    {"name": "milk", "grams": True},
                    {"name": 7, "grams": 30},
                    "olive oil",
                    {"name": "cheese", "grams": 30},
                ]
            }
        )
    )

    assert items == [Item("cheese", 30)]


def test_parse_keeps_at_most_eight_foods_and_short_names() -> None:
    rows = [{"name": f"food {index} " + "x" * 80, "grams": 10} for index in range(12)]

    items = parse_items(reply({"items": rows}))

    assert items is not None
    assert len(items) == MAX_FOODS
    assert all(len(item.name) <= 40 for item in items)


def test_parse_says_none_for_a_broken_answer() -> None:
    assert parse_items({"message": {"content": "pasta, 180 g"}}) is None
    assert parse_items(reply({"foods": []})) is None
    assert parse_items(reply({"items": "pasta"})) is None
    assert parse_items({}) is None


def test_parse_of_no_food_is_an_empty_list() -> None:
    assert parse_items(reply({"items": []})) == []


PLATE = [
    {"accept": ["pasta", "spaghetti"], "grams": 200, "main": True},
    {"accept": ["tomato"], "grams": 100},
    {"accept": ["parmesan", "cheese"]},
]


def test_score_counts_found_foods_and_gram_errors() -> None:
    result = score(
        [Item("cooked spaghetti", 150), Item("tomato sauce", 120), Item("basil", 5)],
        PLATE,
    )

    assert result.main_found is True
    assert (result.foods_found, result.foods_expected) == (2, 3)
    assert result.invented == 1
    assert result.gram_errors == (0.25, 0.2)


def test_score_says_when_the_main_food_is_missed() -> None:
    result = score([Item("cheese", 20), Item("rice", 180)], PLATE)

    assert result.main_found is False
    assert result.foods_found == 1
    assert result.invented == 1
    assert result.gram_errors == ()


def test_score_gives_one_answer_to_one_food_only() -> None:
    result = score(
        [Item("pasta", 100), Item("pasta", 100)],
        [{"accept": ["pasta"], "grams": 100, "main": True}],
    )

    assert result.foods_found == 1
    assert result.invented == 1


def test_score_of_a_photo_without_food() -> None:
    nothing = score([], [])
    made_up = score([Item("soup", 300)], [])

    assert nothing.main_found is None and nothing.invented == 0
    assert made_up.main_found is None and made_up.invented == 1


def test_summary_adds_up_the_photos() -> None:
    rows = [
        {
            "photo": "a.jpg",
            "seconds": 40.0,
            "broken": False,
            "main_found": True,
            "invented": 1,
            "gram_errors": (0.25, 0.2),
        },
        {
            "photo": "b.jpg",
            "seconds": 20.0,
            "broken": True,
            "main_found": False,
            "invented": 0,
            "gram_errors": (),
        },
        {
            "photo": "c.jpg",
            "seconds": 30.0,
            "broken": False,
            "main_found": None,
            "invented": 2,
            "gram_errors": (0.5,),
        },
        {"photo": "d.jpg", "error": "Ollama does not answer"},
    ]

    assert summary(rows) == {
        "photos": 4,
        "not_read": 1,
        "broken": 1,
        "main_right": 1,
        "main_asked": 2,
        "invented": 3,
        "grams_median_error": 0.25,
        "seconds_median": 30.0,
        "seconds_max": 40.0,
    }


def test_summary_of_nothing_read() -> None:
    assert summary([{"photo": "a.jpg", "error": "x"}])["seconds_median"] is None
