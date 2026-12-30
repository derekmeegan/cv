#!/usr/bin/env python3
"""The whole Earth, once a day, for as much of 2026 as there is.

NASA's EPIC camera sits a million miles off, between here and the Sun, and has
photographed the sunlit side of the Earth a dozen or so times a day since 2015.
This takes one from every day of the year, each with the globe turned a little
further round than the last, and hangs them in rows of twenty-one: so that along
a row it turns once, and down a column is one side of it, leaning with the
seasons. Days with nothing on them are days the camera missed, or that had not
happened yet.

    python3 scripts/year/days.py      # .cache/year/days.png, for pictures.py

Needs numpy and pillow. The pictures are NASA EPIC Team's, free to use with credit
(epic.gsfc.nasa.gov/about). Each has been brightened a little.
"""

import json
import os
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
KEPT = os.path.join(HERE, "..", "..", ".cache", "year")
DAYS = os.path.join(KEPT, "days")
FROM = "https://epic.gsfc.nasa.gov"
FIRST = date(2026, 1, 1)

ACROSS = 21
STARTS = 20  # degrees east, in the middle of the globe on the first of January
WIDE, TALL = 1200, 1500
SIDE, TOP = 72, 92
SKY = np.array([4, 4, 8]) / 255


def get(path: str) -> bytes:
    for wait in (1, 3, 9, 27):
        try:
            ask = urllib.request.Request(FROM + path, headers={"User-Agent": "Mozilla/5.0"})
            return urllib.request.urlopen(ask, timeout=60).read()
        except OSError:
            time.sleep(wait)
    raise SystemExit(f"Could not get {path}")


def fetch(day: date) -> None:
    """The picture from that day with the globe turned nearest to how it should be."""
    path = os.path.join(DAYS, f"{day}.jpg")
    if os.path.exists(path):
        return
    taken = json.loads(get(f"/api/natural/date/{day}"))
    turned = STARTS - 360 / ACROSS * (day - FIRST).days
    best = min(
        taken,
        key=lambda one: abs((one["centroid_coordinates"]["lon"] - turned + 180) % 360 - 180),
    )
    with open(path, "wb") as f:
        f.write(get(f"/archive/natural/{day:%Y/%m/%d}/jpg/{best['image']}.jpg"))


def globe(path: str, size: int) -> np.ndarray:
    """Only the Earth, so many pixels across, whatever distance it was taken from."""
    whole = Image.open(path).convert("RGB")
    ys, xs = np.nonzero(np.asarray(whole).sum(2) > 45)
    (left, right), (top, foot) = (np.percentile(v, [0.05, 99.95]) for v in (xs, ys))
    x, y, r = (left + right) / 2, (top + foot) / 2, max(right - left, foot - top) / 2
    box = [round(v) for v in (x - r, y - r, x + r, y + r)]
    seen = np.asarray(whole.crop(box).resize((size, size), Image.LANCZOS)) / 255
    away = np.hypot(*(np.mgrid[0:size, 0:size] - (size - 1) / 2)) / (size / 2)
    return seen**0.86 * 1.06 * np.clip((1 - away) * size / 3, 0, 1)[..., None]


if __name__ == "__main__":
    os.makedirs(DAYS, exist_ok=True)
    there = [date.fromisoformat(d["date"]) for d in json.loads(get("/api/natural/all"))]
    there = sorted(d for d in there if d.year == FIRST.year)
    with ThreadPoolExecutor(6) as many:
        list(many.map(fetch, there))
    fine = 2
    cell = (WIDE - 2 * SIDE) / ACROSS * fine
    size = round(cell * 0.93)
    wall = np.zeros((TALL * fine, WIDE * fine, 3))
    for day in there:
        down, along = divmod((day - FIRST) // timedelta(days=1), ACROSS)
        x = round(SIDE * fine + (along + 0.5) * cell - size / 2)
        y = round(TOP * fine + (down + 0.5) * cell - size / 2)
        wall[y : y + size, x : x + size] = globe(os.path.join(DAYS, f"{day}.jpg"), size)
    made = np.clip(np.maximum(wall, SKY), 0, 1)
    Image.fromarray((made * 255).astype(np.uint8)).save(os.path.join(KEPT, "days.png"))
    print(len(there), "days, to", there[-1])
