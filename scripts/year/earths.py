#!/usr/bin/env python3
"""The same Earths as days.py, bigger: for turning round by hand on the page.

One sheet for each row of days.py (one turn of the globe, 21 days), seven across
and three down, so that only the part of the year someone is looking at has to be
fetched. And where on Earth the middle of each picture is, because then the page
can turn the globe smoothly from one day to the next, and not just swap them.

    python3 scripts/year/days.py && python3 scripts/year/earths.py

Writes public/images/2026/days/<row>.avif and src/data/days.json. Needs numpy and
pillow. The pictures are NASA EPIC Team's: see days.py.
"""

import json
import os
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta

import numpy as np
from PIL import Image

from days import ACROSS, DAYS, FIRST, HERE, KEPT, STARTS, get, globe

SIZE = 384
WIDE, TALL = 7, 3
QUALITY = 38
OUT = os.path.join(HERE, "..", "..", "public", "images", "2026", "days")
DATA = os.path.join(HERE, "..", "..", "src", "data", "days.json")
WHERE = os.path.join(KEPT, "where.json")


def middle(day: date) -> list[float]:
    """Where the camera was over, for the picture that days.py took from a day."""
    taken = json.loads(get(f"/api/natural/date/{day}"))
    turned = STARTS - 360 / ACROSS * (day - FIRST).days
    best = min(
        (one["centroid_coordinates"] for one in taken),
        key=lambda at: abs((at["lon"] - turned + 180) % 360 - 180),
    )
    return [round(best["lon"], 1), round(best["lat"], 1)]


if __name__ == "__main__":
    days = sorted(date.fromisoformat(name[:10]) for name in os.listdir(DAYS))
    where = json.load(open(WHERE)) if os.path.exists(WHERE) else {}
    new = [day for day in days if str(day) not in where]
    with ThreadPoolExecutor(4) as many:
        where |= zip(map(str, new), many.map(middle, new))
    with open(WHERE, "w") as f:
        json.dump(where, f)

    count = (date(FIRST.year + 1, 1, 1) - FIRST).days
    every = [str(FIRST + timedelta(days=i)) for i in range(count)]
    with open(DATA, "w") as f:
        json.dump([where.get(day) for day in every], f, separators=(",", ":"))
        f.write("\n")

    os.makedirs(OUT, exist_ok=True)
    size = 0
    for row in range(-(-count // ACROSS)):
        sheet = np.zeros((TALL * SIZE, WIDE * SIZE, 3))
        for i, day in enumerate(every[row * ACROSS : (row + 1) * ACROSS]):
            path = os.path.join(DAYS, f"{day}.jpg")
            if not os.path.exists(path):
                continue
            y, x = (SIZE * v for v in divmod(i, WIDE))
            sheet[y : y + SIZE, x : x + SIZE] = globe(path, SIZE)
        to = os.path.join(OUT, f"{row}.avif")
        made = (np.clip(sheet, 0, 1) * 255).astype(np.uint8)
        Image.fromarray(made).save(to, quality=QUALITY, speed=4)
        size += os.path.getsize(to)
    print(len(where), "days,", round(size / 1e6, 2), "MB")
