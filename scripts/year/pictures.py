#!/usr/bin/env python3
"""Turn photographs into pictures for the 8,300 birds on /2026.

Each photograph becomes two files in public/images/2026: the photograph itself,
cropped to 4 by 5 (<id>.webp), and where every bird goes to make it out of birds
(<id>.birds; the format is in src/lib/year/picture.ts).

There are more birds where there is more to see. Which is worked out the way an
engraver would: how bright the photograph is there (or how dark, for birds that
are ink on a pale sky), how much that stands out from what is round it, and
whether there is an edge. Then the birds are spread out by Lloyd's method: each
is moved to the middle of the part of the picture that is nearer to it than to
any other, over and over, until they are as evenly spaced as they can be.

    python3 scripts/year/pictures.py              # every picture
    python3 scripts/year/pictures.py moon cow     # only these
    python3 scripts/year/pictures.py trial.json   # one that is not in the list yet

Which photographs, how they are cropped and what is worth birds in them is in
pictures.json. Originals are kept in .cache/year. (days.png in there is made of
351 of them, by days.py.) A mask (masks/<id>.png, white for what matters) says
what is the subject and what is only behind it.

Some photographs had to be turned, or set on more of their own background, before
they were the right shape. Those have no "file" in pictures.json, only where they
are "from": what is in public/images/2026 is the original, and is left as it is.

Needs numpy, scipy and pillow.
"""

from __future__ import annotations

import json
import os
import sys
import urllib.request

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, sobel
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(ROOT, "public", "images", "2026")
KEPT = os.path.join(ROOT, ".cache", "year")

BIRDS = 8300
WIDE, TALL = 1200, 1500  # the photograph, in pixels
W, H = 960, 1200  # and what is looked at, to place the birds
SEEN = np.array([0.2126, 0.7152, 0.0722], np.float32)

# What can be said about a picture in pictures.json, and what is taken as read.
USUAL = dict(
    pale=True,  # birds are pale, on a dark sky; or ink, on a pale one
    behind=0.05,  # how much what is not the subject is worth
    floor=0.16,  # how much the emptiest part of the subject is worth
    gamma=0.9,  # below 1, brings up what is dim
    detail=1.0,  # how much is made of what stands out from what is near it
    edge=0.5,  # and of edges
    cut=None,  # dimmer than this is nothing at all (for things in space)
    colour=1.2,  # how strong the colours are, for birds
    lift=0.0,  # and how much lighter
    foot=None,  # [from, to]: fades out between these, down the picture (0 to 1)
    seed=1,
)


def original(name: str, said: dict) -> Image.Image:
    """The photograph, as it was published; fetched once."""
    if "path" in said:
        return Image.open(os.path.join(ROOT, said["path"])).convert("RGB")
    if "file" not in said:
        return Image.open(os.path.join(OUT, f"{name}.webp")).convert("RGB")
    end = os.path.splitext(said["file"].split("?")[0])[1].lower() or ".jpg"
    path = os.path.join(KEPT, name + end)
    if not os.path.exists(path):
        os.makedirs(KEPT, exist_ok=True)
        ask = urllib.request.Request(
            said["file"], headers={"User-Agent": "Mozilla/5.0 (pictures.py)"}
        )
        with urllib.request.urlopen(ask, timeout=120) as answer, open(path, "wb") as f:
            f.write(answer.read())
    return Image.open(path).convert("RGB")


def spread(worth: np.ndarray, n: int, turns: int, seed: int) -> np.ndarray:
    """n points, closer together where it is worth more."""
    h, w = worth.shape
    roll = np.random.default_rng(seed)
    p = worth.ravel() / worth.sum()
    first = roll.choice(p.size, size=n, p=p, replace=False)
    points = np.stack([first % w + roll.random(n), first // w + roll.random(n)], 1)
    ys, xs = np.nonzero(worth > 0.004)
    every = np.stack([xs + 0.5, ys + 0.5], 1).astype(np.float32)
    much = worth[ys, xs]
    for _ in range(turns):
        _, own = cKDTree(points).query(every, workers=-1)
        mass = np.bincount(own, much, n)
        at = np.stack(
            [np.bincount(own, much * every[:, k], n) for k in (0, 1)], 1
        ) / np.maximum(mass, 1e-9)[:, None]
        points = np.where(mass[:, None] > 0, at, points)
    return points


def worth(seen: np.ndarray, mask: np.ndarray, s: dict) -> np.ndarray:
    """How much each part of the picture is worth, in birds."""
    bright = seen @ SEEN
    if s["cut"] is not None:
        there = gaussian_filter((bright > s["cut"]).astype(np.float32), 3)
        mask = mask * (there > 0.3)
    v = bright if s["pale"] else 1 - bright
    inside = mask > 0.5
    lo, hi = np.percentile(v[inside], [3, 97])
    v = np.clip((v - lo) / max(hi - lo, 1e-3), 0, 1)
    out = np.clip(0.5 + s["detail"] * (v - gaussian_filter(v, 10)) * 2.2, 0, 1)
    soft = gaussian_filter(bright, 1.2)
    edge = np.hypot(sobel(soft, 0), sobel(soft, 1))
    edge = np.clip(edge / max(np.percentile(edge[inside], 97), 1e-4), 0, 1)
    f = s["floor"]
    much = f + (1 - f) * (0.45 * v ** s["gamma"] + 0.55 * v**0.5 * out**1.6)
    much = np.clip(much + 0.35 * s["edge"] * edge, 0, 1.2)
    much *= s["behind"] + (1 - s["behind"]) * np.clip(mask * 1.15 - 0.08, 0, 1)
    if s["foot"]:
        a, b = s["foot"]
        t = np.clip((np.linspace(0, 1, H) - a) / (b - a), 0, 1)
        much *= (1 - t * t * (3 - 2 * t))[:, None]
    return much


def rows(at: np.ndarray) -> np.ndarray:
    """Next to each other in the file if they are in the picture: it packs smaller."""
    row = np.floor(at[:, 1] / H * 80).astype(int)
    return np.lexsort((at[:, 0] * (1 - 2 * (row % 2)), row))


def rooms(at: np.ndarray) -> np.ndarray:
    """How much of the picture is nearer to each bird than to any other."""
    gy, gx = np.mgrid[0:H:2, 0:W:2]
    _, own = cKDTree(at).query(np.stack([gx.ravel(), gy.ravel()], 1), workers=-1)
    return np.sqrt(np.bincount(own, minlength=len(at)) * 4 / np.pi) / W * 2


def colours(seen: np.ndarray, at: np.ndarray, strong: float, lift: float) -> np.ndarray:
    """The colour of the photograph where each bird is."""
    x = np.clip(at[:, 0].astype(int), 0, W - 1)
    y = np.clip(at[:, 1].astype(int), 0, H - 1)
    soft = np.stack([gaussian_filter(seen[..., k], 1.1) for k in range(3)], -1)[y, x]
    grey = soft.mean(1, keepdims=True)
    return np.clip(grey + (soft - grey) * strong + lift, 0, 1)


def pack(name: str, at: np.ndarray, size, room, colour: np.ndarray) -> None:
    """The file, for however many birds. (src/lib/year/picture.ts reads it.)"""
    two = lambda v: np.round(np.clip(v, 0, 1) * 65535).astype("<u2").tobytes()
    one = lambda v: np.clip(np.round(v), 0, 255).astype(np.uint8).tobytes()
    up = 1.25 - at[:, 1] / W * 2
    with open(os.path.join(OUT, f"{name}.birds"), "wb") as f:
        f.write(two(at[:, 0] / W) + two((up + 2) / 4) + one(size * 100) + one(room * 2000))
        f.write(b"".join(one(colour[:, c] * 255) for c in range(3)))


def make(name: str, said: dict) -> None:
    s = {**USUAL, **said}
    whole = original(name, said)
    left, top, wide = s.get("at") or (0, 0, whole.width)
    box = (left, top, left + wide, top + round(wide * 1.25))
    if box[0] < 0 or box[1] < 0 or box[2] > whole.width or box[3] > whole.height:
        raise SystemExit(f"{name}: {box} is not all inside {whole.size}")
    photo = whole.crop(box).resize((WIDE, TALL), Image.LANCZOS)
    os.makedirs(OUT, exist_ok=True)
    if "file" in said or "path" in said:
        photo.save(os.path.join(OUT, f"{name}.webp"), quality=82, method=6)

    seen = np.asarray(photo.resize((W, H), Image.LANCZOS)).astype(np.float32) / 255
    path = os.path.join(HERE, "masks", f"{name}.png")
    mask = np.ones((H, W), np.float32)
    if os.path.exists(path):
        mask = Image.open(path).convert("L").resize((W, H), Image.LANCZOS)
        mask = np.asarray(mask).astype(np.float32) / 255

    much = worth(seen, mask, s)
    at = spread(much / much.max(), BIRDS, 50, s["seed"])
    at = at[rows(at)]
    x = np.clip(at[:, 0].astype(int), 0, W - 1)
    y = np.clip(at[:, 1].astype(int), 0, H - 1)

    size = np.clip((much[y, x] / much[y, x].mean()) ** 0.3, 0.75, 1.35)
    room = rooms(at)
    pack(name, at, size, room, colours(seen, at, s["colour"], s["lift"]))
    print(name, "from", f"{wide}px", "room", *np.round(np.percentile(room, [2, 50, 98]), 3))


if __name__ == "__main__":
    with open(os.path.join(HERE, "pictures.json")) as f:
        pictures = json.load(f)
    for name in sys.argv[1:] or pictures:
        if name.endswith(".json"):
            with open(name) as f:
                trial = json.load(f)
            make(trial["id"], trial["make"])
        else:
            make(name, pictures[name])
