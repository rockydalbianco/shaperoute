"""A ski resort's weather during MET Norway's pause (TASK-616, review of
#2556): the resorts' page never obeys the pause the outings do. One failure
gives its 503, as before; asked again a moment later, with MET Norway back,
the page has its weather, both «Next 24 hours» and «Next 7 days». MET
Norway here is a fake, on a clock that does not move."""

from __future__ import annotations

from test_personal_bests import database  # noqa: F401  (the bests' fixture)
from test_resort_weather import FakeMet, fresh
from test_ski_resorts_api import _weather_client

from shaperoute_api.db import Database
from shaperoute_api.resort_weather import WeatherUnavailable


def test_a_resort_after_a_failure_is_asked_again(
    database: Database,  # noqa: F811
) -> None:
    busy = WeatherUnavailable("MET Norway answered 429", retry_after="600")
    met = FakeMet([fresh(), busy])
    client = _weather_client(database, met)
    # The base is answered, the top is refused: a 503, as before.
    down = client.get("/ski-resorts/aaa1/weather")
    assert down.status_code == 503
    # At once again: the top is asked again, and both are there.
    again = client.get("/ski-resorts/aaa1/weather")
    assert again.status_code == 200, again.text
    body = again.json()
    assert body["stale"] is False
    assert body["base"]["hours"] and body["top"]["hours"]
    assert body["base"]["days"] and body["top"]["days"]
    assert met.asked == [
        (46.55, 11.75, 1200, None),
        (46.55, 11.75, 2500, None),
        (46.55, 11.75, 2500, None),
    ]
