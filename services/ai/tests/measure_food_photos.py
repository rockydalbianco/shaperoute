"""Measure a vision model of Ollama on photos of meals (TASK-489, part M1).

Not a test: it needs Ollama running with the model pulled, the photos, and
minutes of CPU. For every photo the model is asked which foods it sees and
how many grams of each; the answer is checked against what was really on the
plate, so candidate models can be compared on the same photos (docs/AI.md).
The model never gives calories: the app works them out from its food table.

    python tests/measure_food_photos.py --photos ~/meals --model qwen3-vl:2b
    python tests/measure_food_photos.py --photos ~/meals --model qwen3-vl:2b \
        --model qwen3-vl:4b --threads 4 --out ~/meals/report.json

The photos stay outside the repository. Next to them, `plates.json` says what
each photo shows:

    [{"photo": "IMG_0412.jpg",
      "foods": [{"accept": ["pasta", "spaghetti"], "grams": 180, "main": true},
                {"accept": ["tomato"], "grams": 90}]}]

`accept` holds words one of which must be in the name the model gives;
`grams` is left out where nobody weighed. A photo with no food has an empty
`foods`. Photos are shrunk to 1024 px with macOS's `sips`, as the app will do
before sending them; without `sips` they are sent as they are.
"""

from __future__ import annotations

import argparse
import base64
import json
import shutil
import statistics
import subprocess
import tempfile
import time
import urllib.request
from collections.abc import Sequence
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

from shaperoute_ai.ollama import DEFAULT_URL, post_json
from shaperoute_ai.reading import ModelUnavailableError

# What the app will send: the long side of the photo, in pixels.
LONG_SIDE_PX = 1024
# The server keeps at most these foods of an answer, with grams in this range.
MAX_FOODS = 8
MIN_GRAMS = 1
MAX_GRAMS = 1500
MAX_NAME_CHARS = 40
# A reading may load the model first, and has a whole photo to look at.
TIMEOUT_S = 600.0
# Eight short rows of JSON; this only stops a runaway answer.
MAX_ANSWER_TOKENS = 300
# The production server has four shared vCPUs and no graphics card: the
# measure keeps every layer of the model on the CPU, also on a Mac.
SERVER_THREADS = 4
SERVER_GPU_LAYERS = 0
# A model that "thinks" spends the whole answer reasoning aloud and never gets
# to the list (qwen3-vl, 2026-12-02: 1200 tokens and no JSON, with `think`
# false too). An empty thinking block, already written, makes it answer.
NO_THINKING = "<think>\n\n</think>\n\n"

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


@dataclass(frozen=True)
class Item:
    """One food the model says it sees, with the grams it estimates."""

    name: str
    grams: int


@dataclass(frozen=True)
class PhotoScore:
    """How one answer compares with what was on the plate."""

    main_found: bool | None  # None: the plate has no main food (no food at all)
    foods_found: int
    foods_expected: int
    invented: int
    gram_errors: tuple[float, ...]  # |estimate - weighed| / weighed, per food


def model_options(threads: int, gpu_layers: int = SERVER_GPU_LAYERS) -> dict[str, Any]:
    # Temperature 0 and a fixed seed: the same photo, the same answer.
    options: dict[str, Any] = {
        "temperature": 0,
        "seed": 0,
        "num_predict": MAX_ANSWER_TOKENS,
        "num_thread": threads,
    }
    if gpu_layers >= 0:  # negative: Ollama decides, and the seconds mean nothing
        options["num_gpu"] = gpu_layers
    return options


def request_body(
    model: str,
    image_b64: str,
    threads: int,
    thinks: bool = False,
    gpu_layers: int = SERVER_GPU_LAYERS,
) -> dict[str, Any]:
    messages: list[dict[str, Any]] = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": QUESTION, "images": [image_b64]},
    ]
    body: dict[str, Any] = {
        "model": model,
        "messages": messages,
        "format": ANSWER_SCHEMA,
        "stream": False,
        "options": model_options(threads, gpu_layers),
    }
    if thinks:
        body["think"] = False
        messages.append({"role": "assistant", "content": NO_THINKING})
    return body


def parse_items(reply: Any) -> list[Item] | None:
    """The foods in Ollama's answer, as the server will keep them: a name and
    whole grams, nothing else. Rows that are not that are dropped; None when
    the answer is not the JSON object asked for."""
    try:
        rows = json.loads(reply["message"]["content"])["items"]
    except (KeyError, TypeError, ValueError):
        return None
    if not isinstance(rows, list):
        return None
    items: list[Item] = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        name, grams = row.get("name"), row.get("grams")
        if not isinstance(name, str) or isinstance(grams, bool):
            continue
        if not isinstance(grams, int | float):
            continue
        name = " ".join(name.split()).casefold()[:MAX_NAME_CHARS].strip()
        whole = round(grams)
        if name and MIN_GRAMS <= whole <= MAX_GRAMS:
            items.append(Item(name, whole))
    return items[:MAX_FOODS]


def score(items: Sequence[Item], foods: Sequence[dict[str, Any]]) -> PhotoScore:
    """Each expected food takes the first answer not yet taken whose name has
    one of its words; the answers nobody takes are invented."""
    taken: set[int] = set()
    found = 0
    main_found: bool | None = None
    errors: list[float] = []
    for food in foods:
        words = [str(word).casefold() for word in food["accept"]]
        match = next(
            (
                index
                for index, item in enumerate(items)
                if index not in taken and any(word in item.name for word in words)
            ),
            None,
        )
        if food.get("main"):
            main_found = match is not None
        if match is None:
            continue
        taken.add(match)
        found += 1
        weighed = food.get("grams")
        if weighed:
            errors.append(abs(items[match].grams - weighed) / weighed)
    return PhotoScore(
        main_found, found, len(foods), len(items) - len(taken), tuple(errors)
    )


def shrink(photo: Path, folder: Path) -> Path:
    """A JPEG copy with the long side at LONG_SIDE_PX, as the app sends it."""
    sips = shutil.which("sips")
    if sips is None:
        return photo
    small = folder / f"{photo.stem}.jpg"
    subprocess.run(
        [sips, "-Z", str(LONG_SIDE_PX), "-s", "format", "jpeg", str(photo)]
        + ["--out", str(small)],
        check=True,
        capture_output=True,
    )
    return small


def loaded_bytes(url: str, model: str) -> int | None:
    """The memory Ollama says the loaded model takes (GET /api/ps)."""
    try:
        with urllib.request.urlopen(f"{url.rstrip('/')}/api/ps", timeout=10) as answer:
            running = json.load(answer).get("models", [])
    except (OSError, ValueError):
        return None
    sizes = [entry.get("size") for entry in running if entry.get("name") == model]
    return sizes[0] if sizes and isinstance(sizes[0], int) else None


def thinks(url: str, model: str) -> bool:
    """Whether Ollama lists `thinking` among the model's capabilities."""
    try:
        shown = post_json(f"{url.rstrip('/')}/api/show", {"model": model}, 30.0)
    except ModelUnavailableError:
        return False
    capabilities = shown.get("capabilities") if isinstance(shown, dict) else None
    return isinstance(capabilities, list) and "thinking" in capabilities


def warm_up(url: str, model: str, threads: int, gpu_layers: int) -> None:
    """Load the model before the clock starts: a server keeps it loaded."""
    body = {
        "model": model,
        "messages": [{"role": "user", "content": "hi"}],
        "stream": False,
        "options": {**model_options(threads, gpu_layers), "num_predict": 1},
    }
    try:
        post_json(f"{url.rstrip('/')}/api/chat", body, TIMEOUT_S)
    except ModelUnavailableError:
        pass  # the first photo will say what is wrong


def measure(
    model: str,
    url: str,
    plates: Sequence[dict[str, Any]],
    folder: Path,
    threads: int,
    gpu_layers: int = SERVER_GPU_LAYERS,
) -> dict[str, Any]:
    rows: list[dict[str, Any]] = []
    thinking = thinks(url, model)
    warm_up(url, model, threads, gpu_layers)
    print(f"\nmodel {model}, {threads} threads")
    print(f"{'':1} {'photo':<22} {'s':>6} {'found':>5} {'made up':>7}  answer")
    with tempfile.TemporaryDirectory() as tmp:
        for plate in plates:
            small = shrink(folder / plate["photo"], Path(tmp))
            image = base64.b64encode(small.read_bytes()).decode("ascii")
            started = time.perf_counter()
            try:
                reply = post_json(
                    f"{url.rstrip('/')}/api/chat",
                    request_body(model, image, threads, thinking, gpu_layers),
                    TIMEOUT_S,
                )
            except ModelUnavailableError as exc:
                print(f"x {plate['photo']:<22} {exc}")
                rows.append({"photo": plate["photo"], "error": str(exc)})
                continue
            seconds = time.perf_counter() - started
            items = parse_items(reply)
            counts = reply if isinstance(reply, dict) else {}
            result = score(items or [], plate["foods"])
            said = ", ".join(f"{item.name} {item.grams} g" for item in items or [])
            mark = " " if result.main_found is not False and items is not None else "x"
            print(
                f"{mark} {plate['photo']:<22} {seconds:6.1f}"
                f" {result.foods_found}/{result.foods_expected:<3}"
                f" {result.invented:>7}  {said if items is not None else 'BROKEN'}"
            )
            rows.append(
                {
                    "photo": plate["photo"],
                    "seconds": round(seconds, 1),
                    "broken": items is None,
                    "prompt_tokens": counts.get("prompt_eval_count"),
                    "answer_tokens": counts.get("eval_count"),
                    "items": [asdict(item) for item in items or []],
                    **asdict(result),
                }
            )
    return {
        "model": model,
        "threads": threads,
        "gpu_layers": gpu_layers,
        "loaded_bytes": loaded_bytes(url, model),
        "photos": rows,
        "summary": summary(rows),
    }


def summary(rows: Sequence[dict[str, Any]]) -> dict[str, Any]:
    read = [row for row in rows if "error" not in row]
    with_main = [row for row in read if row["main_found"] is not None]
    errors = [error for row in read for error in row["gram_errors"]]
    seconds = [row["seconds"] for row in read]
    return {
        "photos": len(rows),
        "not_read": len(rows) - len(read),
        "broken": sum(row["broken"] for row in read),
        "main_right": sum(row["main_found"] for row in with_main),
        "main_asked": len(with_main),
        "invented": sum(row["invented"] for row in read),
        "grams_median_error": round(statistics.median(errors), 2) if errors else None,
        # The first photo also loads the model: it is in the max, not hidden.
        "seconds_median": round(statistics.median(seconds), 1) if seconds else None,
        "seconds_max": max(seconds) if seconds else None,
    }


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=(__doc__ or "").splitlines()[0])
    parser.add_argument("--photos", type=Path, required=True, help="folder of photos")
    parser.add_argument("--plates", type=Path, help="default: PHOTOS/plates.json")
    parser.add_argument("--model", action="append", required=True)
    parser.add_argument("--url", default=DEFAULT_URL)
    parser.add_argument("--threads", type=int, default=SERVER_THREADS)
    parser.add_argument(
        "--gpu-layers",
        type=int,
        default=SERVER_GPU_LAYERS,
        help="0: CPU only, as the server; -1: Ollama decides (answers only, not time)",
    )
    parser.add_argument("--only", help="substring of the photo's file name")
    parser.add_argument("--out", type=Path, help="write the whole report here, JSON")
    args = parser.parse_args(argv)

    plates_file = args.plates or args.photos / "plates.json"
    plates = [
        plate
        for plate in json.loads(plates_file.read_text(encoding="utf-8"))
        if args.only is None or args.only.casefold() in plate["photo"].casefold()
    ]
    reports = [
        measure(model, args.url, plates, args.photos, args.threads, args.gpu_layers)
        for model in args.model
    ]
    for report in reports:
        said = report["summary"]
        memory = report["loaded_bytes"]
        print(
            f"\n{report['model']}: main food right"
            f" {said['main_right']}/{said['main_asked']},"
            f" made up {said['invented']}, broken {said['broken']},"
            f" not read {said['not_read']};"
            f" grams off by {said['grams_median_error']} (median share);"
            f" seconds: median {said['seconds_median']}, max {said['seconds_max']};"
            f" loaded: {f'{memory / 1e9:.1f} GB' if memory else 'unknown'}"
        )
    if args.out:
        args.out.write_text(json.dumps(reports, indent=2), encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
