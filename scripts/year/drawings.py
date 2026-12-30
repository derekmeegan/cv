#!/usr/bin/env python3
"""Draw what the birds in the film on /2026 make when it is not a photograph.

pictures.py makes a picture of birds from a photograph. Some of what the film
needs was never photographed, or has to be drawn by exactly as many of us as
there were at the time: 236 for a book in the year 79, 1,434 for a church in
1882. Those are drawn here. They are the same kind of file (see
src/lib/year/picture.ts), only not always for 8,300 birds.

    python3 scripts/year/drawings.py              # every drawing
    python3 scripts/year/drawings.py stencil      # only this one

In the film the year and a sentence are under the picture, so what matters is
kept above y = -0.45, and away from the sides.

Needs numpy, scipy and pillow.
"""

from __future__ import annotations

import json
import os
import sys
import urllib.request

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.interpolate import CubicSpline
from scipy.ndimage import distance_transform_edt, gaussian_filter, median_filter
from scipy.spatial import cKDTree

import days
import pictures
from pictures import BIRDS, H, HERE, KEPT, OUT, SEEN, TALL, W, WIDE

# The color of birds that are drawn and not photographed. (The film gives them
# its own, from whatever sky they are on.)
PALE = np.array([0.95, 0.94, 0.9])

# How far to each side something goes that is written: as far as the words under
# it start from the middle (src/lib/year/film.css), in a film that hangs its
# pictures 1.045 times as big.
SIDES = 0.86 / 1.045

# Every place in a picture, as the engine counts it: 2 across and 2.5 up, with
# nothing in the middle.
ACROSS, UP = np.meshgrid(
    (np.arange(W) + 0.5) / W * 2 - 1, 1.25 - (np.arange(H) + 0.5) / W * 2
)


def smooth(a: float, b: float, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def cloud(size: float, seed: int) -> np.ndarray:
    """Something uneven: patches about so big, 0 in the middle, mostly within 2."""
    v = gaussian_filter(np.random.default_rng(seed).normal(size=(H, W)), size * W / 2)
    return (v - v.mean()) / v.std()


def part(name: str, file: str, box: tuple[int, int, int, int], size: tuple[int, int]) -> np.ndarray:
    """Part of a photograph, so big, from 0 to 1."""
    photo = pictures.original(name, {"file": file}).crop(box).resize(size, Image.LANCZOS)
    return np.asarray(photo).astype(np.float32) / 255


def crop(name: str, file: str, at: tuple[int, int, int]) -> np.ndarray:
    """As much of it as fits the film, as big as it will be published."""
    left, top, wide = at
    return part(name, file, (left, top, left + wide, top + round(wide * 1.25)), (WIDE, TALL))


def small(photo: np.ndarray, size=(W, H)) -> np.ndarray:
    """And as big as it is looked at."""
    made = Image.fromarray(np.round(photo * 255).astype(np.uint8))
    return np.asarray(made.resize(size, Image.LANCZOS)).astype(np.float32) / 255


def under_words(photo: np.ndarray, where=1.0, top=1.25, foot=-1.25) -> np.ndarray:
    """Darker toward the bottom, where the year and the sentence are."""
    down = np.linspace(top, foot, len(photo))[:, None, None]
    return photo * (1 - 0.62 * smooth(-0.08, -0.78, down) * where)


def publish(name: str, photo: np.ndarray, quality=86) -> None:
    made = Image.fromarray(np.round(np.clip(photo, 0, 1) * 255).astype(np.uint8))
    made.save(os.path.join(OUT, f"{name}.webp"), quality=quality, method=6)


def reach(name: str, at: tuple[int, int, int], box: tuple[int, int, int, int]) -> None:
    """How far a photograph goes that goes on past the film's frame: for src/data/film.ts."""
    left, top, wide = at
    k = wide / 2
    across = [round((x - left) / k - 1, 3) for x in (box[0], box[2])]
    up = [round(1.25 - (y - top) / k, 3) for y in (box[3], box[1])]
    print(name, [across[0], up[0], across[1], up[1]])


def place(x, y) -> np.ndarray:
    """From where the engine counts to where it is looked at, in pixels."""
    return np.stack([(np.asarray(x) + 1) / 2 * W, (1.25 - np.asarray(y)) / 2 * W], 1)


def franklin(size: float) -> ImageFont.FreeTypeFont:
    """The site's own typeface, in bold: Libre Franklin, under the Open Font License."""
    path = os.path.join(KEPT, "LibreFranklin.ttf")
    if not os.path.exists(path):
        os.makedirs(KEPT, exist_ok=True)
        file = "https://raw.githubusercontent.com/google/fonts/main/ofl/librefranklin/LibreFranklin%5Bwght%5D.ttf"
        with urllib.request.urlopen(file, timeout=60) as answer:
            whole = answer.read()
        with open(path, "wb") as f:
            f.write(whole)
    face = ImageFont.truetype(path, size)
    face.set_variation_by_axes([700])
    return face


def fill(worth: np.ndarray, there: np.ndarray, n: int, turns: int, seed: int) -> np.ndarray:
    """n more points among some that are there already, which stay where they are."""
    points = np.concatenate([there, pictures.spread(worth, n, 0, seed)])
    ys, xs = np.nonzero(worth > 0.004)
    every = np.stack([xs + 0.5, ys + 0.5], 1).astype(np.float32)
    much = worth[ys, xs]
    for _ in range(turns):
        _, own = cKDTree(points).query(every, workers=-1)
        mass = np.maximum(np.bincount(own, much, len(points)), 1e-9)
        at = np.stack([np.bincount(own, much * every[:, k], len(points)) / mass for k in (0, 1)], 1)
        moves = (np.arange(len(points)) >= len(there)) & (mass > 1e-9)
        points[moves] = at[moves]
    return points


def earthset() -> None:
    """Everyone, in the Earth, over the edge of the Moon.

    Four of us photographed it in April 2026. Every bird is in the Earth and
    none is on the Moon, because that is where we were; so the Moon has to be
    there already, as a photograph, before the birds open. That is
    earthset-moon.webp: the same picture with no Earth in it.

    The side of the Earth where it is night is black in the photograph. The
    birds there are lit a little, as cities are. The ground gets darker toward
    the bottom, in both, for the words.

    In a window wider than the film there is more of it: all of what they took,
    from one side to the other (earthset-wide.webp, earthset-moon-wide.webp).
    """
    file = "https://www.nasa.gov/wp-content/uploads/2026/04/art002e009288orig-1.jpg"
    left, top, wide = (1501, 1010, 2140)
    # Where the Earth is, measured on the original.
    x, y, r = 2571, 2500, 928

    def away(across: int, down: int, left=left, wide=wide) -> np.ndarray:
        """How far from the middle of it, if its edge is 1."""
        gy, gx = np.mgrid[0:down, 0:across] + 0.5
        k = wide / across
        return np.hypot(gx * k + left - x, gy * k + top - y) / r

    def horizon(seen: np.ndarray, lit: float) -> np.ndarray:
        """What is sky. The Moon is brown, and the Earth is not. It starts, in
        each column, at the first place that is lit and brown, below where the
        Earth is widest or so."""
        brown = gaussian_filter(seen[..., 0] - seen[..., 2], 2) > 0.012
        ground = brown & (gaussian_filter(seen @ SEEN, 1.5) > lit)
        ground[: round((y - 0.45 * r - top) * W / wide)] = False
        edge = median_filter(np.argmax(ground, 0), 31)
        return np.arange(H)[:, None] < edge

    def twice(photo: np.ndarray, sky: np.ndarray, far: np.ndarray) -> list[np.ndarray]:
        """With the Earth, and without.

        The sky is black but not quite, and speckled. Smoothed, in both, it packs
        better, and nothing shows where the Earth is not."""
        size = photo.shape[1::-1]
        sky = Image.fromarray((sky * 255).astype(np.uint8)).resize(size, Image.LANCZOS)
        sky = np.asarray(sky)[..., None].astype(np.float32) / 255
        far = far[..., None]
        even = np.stack([gaussian_filter(photo[..., k] * sky[..., 0], 9) for k in range(3)], -1)
        even /= np.maximum(gaussian_filter(sky[..., 0], 9), 0.05)[..., None]
        photo += (even - photo) * sky * smooth(1.03, 1.09, far)
        none = np.median(even[(sky[..., 0] == 1) & (far[..., 0] > 1.3)], 0)
        photo += (none - photo) * sky * smooth(1.15, 1.4, far)
        photo = under_words(photo, 1 - sky)
        return [photo, photo + (none - photo) * sky]

    photo = crop("earthset", file, (left, top, wide))
    seen = small(photo)
    bright = seen @ SEEN
    sky = horizon(seen, 0.16)
    earth = sky & (away(W, H) < 1)
    much = earth * (0.16 + np.clip(gaussian_filter(bright, 1), 0, 1) ** 0.75)
    at = pictures.spread(much / much.max(), BIRDS, 50, 1)
    at = at[pictures.rows(at)]
    colour = pictures.colours(seen, at, 1.5, 0.03)
    i, j = (np.clip(at[:, k].astype(int), 0, m - 1) for k, m in ((1, H), (0, W)))
    lit = np.random.default_rng(3).uniform(0.55, 1, (BIRDS, 1))
    dark = 1 - smooth(0.03, 0.12, gaussian_filter(bright, 1.1)[i, j])[:, None]
    colour = np.maximum(colour, np.array([0.7, 0.54, 0.33]) * lit * dark)
    size = 0.73 + 0.1 * dark[:, 0]
    pictures.pack("earthset", at, size, pictures.rooms(at), colour)

    for name, one in zip(("earthset", "earthset-moon"), twice(photo, sky, away(WIDE, TALL))):
        publish(name, one)
    print("earthset", BIRDS, "birds,", int(dark.sum()), "of them where it is night")

    whole = pictures.original("earthset", {"file": file}).width
    box = (0, top, whole, top + round(wide * 1.25))
    size = (round(TALL * whole / (box[3] - top)), TALL)
    photo = part("earthset", file, box, size)
    # (Away from the middle there is less light on the ground.)
    sky = horizon(small(photo, (round(H * size[0] / TALL), H)), 0.07)
    both = twice(photo, sky, away(*size, left=0, wide=whole))
    for name, one in zip(("earthset-wide", "earthset-moon-wide"), both):
        publish(name, one, 82)
    reach("earthset-wide", (left, top, wide), box)


def hand() -> np.ndarray:
    """How far it is from every place to a hand, the wrist of it at WRIST.

    A left hand, flat on a wall, as whoever it belongs to sees it. Each finger is
    circles along the bones, joined up; and where one part of it meets another
    the corner is filled in a little, as skin does. Less than nothing is inside.
    """
    long = 1.0  # from the wrist to the end of the middle finger, or so
    x, y = (ACROSS - WRIST[0]) / long, (UP - WRIST[1]) / long

    def limb(*joints: tuple[float, float, float]) -> np.ndarray:
        """Joints are where, and how thick."""
        near = np.full(x.shape, 9.0)
        for (ax, ay, ar), (bx, by, br) in zip(joints, joints[1:]):
            dx, dy = bx - ax, by - ay
            t = np.clip(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1)
            near = np.minimum(near, np.hypot(x - ax - t * dx, y - ay - t * dy) - (ar + t * (br - ar)))
        return near

    def join(a: np.ndarray, b: np.ndarray, fill: float) -> np.ndarray:
        h = np.clip(0.5 + 0.5 * (b - a) / fill, 0, 1)
        return b + (a - b) * h - fill * h * (1 - h)

    arm = limb((0.0, -0.6, 0.165), (0.0, -0.18, 0.148), (0.0, 0.0, 0.142), (0.01, 0.16, 0.18))
    palm = join(
        limb((-0.05, 0.10, 0.13), (-0.125, 0.27, 0.095), (-0.150, 0.44, 0.070)),
        limb((0.04, 0.12, 0.13), (0.085, 0.30, 0.125), (0.135, 0.47, 0.070)),
        0.05,
    )
    knuckles = limb((-0.150, 0.44, 0.070), (-0.055, 0.50, 0.068), (0.045, 0.515, 0.068), (0.135, 0.47, 0.070))
    palm = join(palm, knuckles, 0.05)
    palm = np.minimum(palm, limb((-0.06, 0.2, 0.12), (0.0, 0.4, 0.12)))
    fingers = [
        limb((-0.155, 0.43, 0.058), (-0.222, 0.585, 0.047), (-0.262, 0.675, 0.044), (-0.297, 0.752, 0.037)),
        limb((-0.062, 0.49, 0.061), (-0.103, 0.70, 0.052), (-0.124, 0.825, 0.048), (-0.139, 0.925, 0.040)),
        limb((0.040, 0.505, 0.062), (0.047, 0.74, 0.054), (0.051, 0.87, 0.049), (0.053, 0.975, 0.041)),
        limb((0.138, 0.47, 0.062), (0.187, 0.68, 0.053), (0.212, 0.80, 0.048), (0.230, 0.895, 0.040)),
        limb((0.07, 0.12, 0.10), (0.215, 0.255, 0.072), (0.325, 0.365, 0.056), (0.408, 0.470, 0.043)),
    ]
    whole = join(arm, palm, 0.10)
    for finger, fill in zip(fingers, (0.022, 0.022, 0.022, 0.022, 0.075)):
        whole = join(whole, finger, fill)
    return whole * long


WRIST = (-0.06, -0.13)


def stencil() -> None:
    """A hand on the wall of a cave, with paint blown round it.

    Nobody is where the hand was. The paint is thickest against it, and thins
    out all round into nothing, unevenly, so that the whole of it can be turned
    about the wrist and never shows an edge.
    """
    off = hand()
    # As far as it was blown: a rough round, a little smaller on the right.
    x, y = ACROSS - 0.02, UP - 0.33
    way = np.arctan2(y, x)
    reach = 0.83 - 0.04 * np.cos(way) + 0.03 * np.sin(3 * way + 1) + 0.02 * np.sin(5 * way)
    out = np.hypot(x, y / np.where(y > 0, 0.96, 0.94)) / reach + 0.05 * cloud(0.09, 7)
    blown = np.exp(-((np.maximum(off, 0) / 0.2) ** 1.35))
    blown *= np.clip(1 + 0.30 * cloud(0.075, 5) + 0.14 * cloud(0.022, 6), 0.25, 1.8)
    blown *= (1 - smooth(0.55, 0.92, out)) * (off > 0.007)
    blown[blown < 0.03] = 0
    # And specks, that went further: anywhere, but fewer the further it is.
    specks = np.exp(-np.maximum(off, 0) / 0.13) * (1 - smooth(0.5, 1.12, out))
    specks *= (off > 0.015) * smooth(-0.47, -0.36, UP)

    few = 1100
    at = pictures.spread(blown / blown.max(), BIRDS - few, 60, 1)
    at = np.concatenate([at, pictures.spread(specks / specks.max(), few, 0, 2)])
    size = np.where(np.arange(BIRDS) < BIRDS - few, 1.0, 0.86)
    order = pictures.rows(at)
    at, size = at[order], size[order]
    i, j = (np.clip(at[:, k].astype(int), 0, m - 1) for k, m in ((1, H), (0, W)))
    # Rust where it is thick, and ochre where it is not.
    roll = np.random.default_rng(6).random(BIRDS)
    thin = np.clip(off[i, j] / 0.30 + 0.22 * cloud(0.06, 8)[i, j] + 0.5 * (roll - 0.5), 0, 1)[:, None]
    rust, red, ochre = (np.array(c) for c in ([0.38, 0.11, 0.06], [0.60, 0.22, 0.10], [0.70, 0.40, 0.17]))
    colour = np.where(thin < 0.5, rust + (red - rust) * thin * 2, red + (ochre - red) * (thin * 2 - 1))
    pictures.pack("stencil", at, size, pictures.rooms(at), colour)
    print("stencil", BIRDS, "birds; the wrist is at", WRIST)


def church() -> None:
    """The church as it is now, twice: as a line, and as itself.

    1,434 of us, as many as there were when it was started in 1882, draw only its
    outline (church-outline.birds). It is traced from the photograph, a tower at
    a time, in masks/church-lines.json: the farthest first, and where they are on
    the photograph when it is 1,920 pixels wide. Whatever is behind something
    nearer is left out, and a little beside it too, so that it is clear which is
    in front.

    church.birds is everybody. The first 1,434 of them are the outline, exactly
    where they were; the rest fill it in.

    church-wide.webp and church-tall.webp are for a window of another shape.
    """
    file = (
        "https://commons.wikimedia.org/wiki/Special:FilePath/"
        "Fachada%20de%20la%20Sagrada%20Familia%20-%202026%20-%20a.jpg?width=1920"
    )
    left, top, wide = at = (485, 250, 1200)
    photo = crop("church", file, at)
    publish("church", under_words(photo))
    # There is more of it on both sides, and more above and below.
    for name, box in (
        ("church-wide", (0, top, 1920, top + 1500)),
        ("church-tall", (left, 0, left + wide, 2560)),
    ):
        more = part("church", file, box, (box[2] - box[0], box[3] - box[1]))
        ends = [1.25 - (down - top) / wide * 2 for down in (box[1], box[3])]
        publish(name, under_words(more, 1.0, *ends), 82)
        reach(name, at, box)
    k = W / wide
    with open(os.path.join(HERE, "masks", "church-lines.json")) as f:
        shapes = json.load(f)

    seen_so_far = np.zeros((H, W), bool)
    runs = []
    for shape in reversed(shapes):
        lines = [(np.array(line, float) - (left, top)) * k for line in shape["lines"]]
        clear = distance_transform_edt(~seen_so_far) if seen_so_far.any() else np.full((H, W), 99.0)
        for line in lines + [(np.array(line, float) - (left, top)) * k for line in shape.get("inside", [])]:
            # Every quarter of a pixel along it, wherever it can be seen.
            far = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(line, axis=0).T))])
            along = np.arange(0, far[-1], 0.25)
            run = np.stack([np.interp(along, far, line[:, c]) for c in (0, 1)], 1)
            i, j = (np.clip(run[:, c].astype(int), 0, m - 1) for c, m in ((1, H), (0, W)))
            runs.append(run[(clear[i, j] > 15) & (run[:, 1] < H)])
        if len(lines) > 2:  # (the star: only lines)
            continue
        inside = Image.new("L", (W, H))
        edge = np.concatenate([lines[0], *(line[::-1] for line in lines[1:])])
        ImageDraw.Draw(inside).polygon([tuple(p) for p in edge], fill=255)
        seen_so_far |= np.asarray(inside) > 0
    # Dealt out evenly along all of it, and fewer toward the foot, which fades.
    line = np.concatenate(runs[::-1])
    up = 1.25 - line[:, 1] / W * 2
    much = np.cumsum(smooth(-0.45, -0.2, up))
    few = 1434
    line = line[np.searchsorted(much, (np.arange(few) + 0.5) / few * much[-1])]
    line = line + np.random.default_rng(1).normal(0, 0.45, line.shape)
    chalk = np.tile([0.96, 0.95, 0.92], (few, 1))
    pictures.pack("church-outline", line, np.full(few, 1.2), np.full(few, 0.01), chalk)

    seen = small(photo)
    mask = gaussian_filter(seen_so_far.astype(np.float32), 0.8)
    said = {**pictures.USUAL, "behind": 0, "floor": 0.34, "edge": 0.7, "detail": 1.4, "gamma": 0.8}
    much = pictures.worth(seen, mask, said) * smooth(-0.45, -0.18, UP)
    at = fill(much / much.max(), line, BIRDS - few, 50, 1)
    at[few:] = at[few:][pictures.rows(at[few:])]
    # Much of the stone is in the shade, and has to show on a blue sky.
    colour = pictures.colours(seen, at, 1.9, 0)
    light = (colour @ SEEN)[:, None]
    colour = np.clip(colour * (0.46 + 0.54 * light) / np.maximum(light, 0.12), 0, 1)
    colour[:few] = colour[:few] * 0.4 + chalk * 0.6
    size = np.concatenate([np.full(few, 1.2), np.full(BIRDS - few, 0.95)])
    pictures.pack("church", at, size, pictures.rooms(at), colour)
    print("church", BIRDS, "birds,", few, "of them in the outline")


def record(name: str, time: str, birds: int) -> None:
    """The time it took someone to run a marathon, as wide as the words under it.

    1,739 of us for the first record, and everybody for the one there is now: in
    the same place and just as big, so that one turns into the other. Its figures
    are all as wide as each other, so the colons never move.
    """
    fine, even = 3, ["tnum"]
    face = franklin(800 * SIDES * W * fine / franklin(800).getlength(time, features=even))
    _, top, _, foot = face.getbbox("0", features=even)
    start = (W * fine - face.getlength(time, features=even)) / 2
    middle = (1.25 - 0.3) / 2 * W * fine
    page = Image.new("L", (W * fine, H * fine))
    ImageDraw.Draw(page).text(
        (start, middle - (top + foot) / 2), time, font=face, fill=255, features=even
    )
    page = np.asarray(page.resize((W, H), Image.BOX)).astype(np.float32) / 255
    # In from the edge by half of the room each has, so that they end where it does.
    room = np.sqrt((page > 0.5).sum() / birds)
    within = distance_transform_edt(page > 0.5)
    at = pictures.spread(np.where(within > room * 0.3, 1.0, 0.0), birds, 60, 1)
    at = at[pictures.rows(at)]
    size = 1.25 if birds < BIRDS else 1
    pictures.pack(name, at, np.full(birds, size), np.full(birds, 0.008), np.tile(PALE, (birds, 1)))
    print(name, birds, "birds, one every", round(float(room) / W * 2, 4))


def rings() -> None:
    """Next year: a ring for each of its days, where this year's Earths were.

    In the file they are in the order of the days, so that some of them can be lit.
    """
    great = 213  # the second of August; the first of January is 0
    cell = (days.WIDE - 2 * days.SIDE) / days.ACROSS
    each = np.diff(np.round(np.linspace(0, BIRDS, 366)).astype(int))
    roll = np.random.default_rng(1)
    at, size = [], []
    for day, n in enumerate(each):
        down, along = divmod(day, days.ACROSS)
        x = (days.SIDE + (along + 0.5) * cell) / (WIDE / 2) - 1
        y = 1.25 - (days.TOP + (down + 0.5) * cell) / (WIDE / 2)
        turn = (np.arange(n) / n + roll.random()) * 2 * np.pi
        r = 0.36 * cell / (WIDE / 2) * np.ones(n)
        r = r + roll.normal(0, 0.0005, n)
        at.append(np.stack([x + r * np.cos(turn), y + r * np.sin(turn)], 1))
        size.append(np.full(n, 0.84))
    at, size = np.concatenate(at), np.concatenate(size)
    colour = np.tile(PALE, (BIRDS, 1))
    pictures.pack("rings", place(*at.T), size, np.full(BIRDS, 0.004), colour)
    first = int(each[:great].sum())
    print("rings: the second of August is birds", first, "to", first + int(each[great]) - 1)


def line_through(points: np.ndarray, step: float) -> np.ndarray:
    """A line as a hand would draw it through some points, as many more points."""
    far = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(points, axis=0).T))])
    along = np.arange(0, far[-1], step)
    if len(points) < 3:
        return np.stack([np.interp(along, far, points[:, k]) for k in (0, 1)], 1)
    return CubicSpline(far, points)(along)


def evenly(lines: list[np.ndarray], n: int) -> np.ndarray:
    """n points, as far from each other all the way along some lines."""
    fine = [line_through(line, 0.0005) for line in lines]
    every = np.concatenate(fine)
    return every[((np.arange(n) + 0.5) / n * len(every)).astype(int)]


def spiral() -> None:
    """A book, rolled up. There were 236 of us in the year 79.

    It is one sheet, wound four times: its edge at the near end, and then what
    can be seen of the outside of it, with a step where the sheet ends. It has
    been crushed a little, as they were.
    """
    birds, wound = 236, 146
    near, along = np.array([-0.46, 0.16]), np.array([1.02, 0.34])
    ahead = along / np.hypot(*along)
    up = np.array([-ahead[1], ahead[0]])
    round_once = 400
    a = np.linspace(0, 1, 4 * round_once)
    turn = 8 * np.pi * (a - 1) + 0.5
    r = 0.4 * (0.1 + 0.9 * a)
    r *= 1 + 0.04 * np.cos(2 * turn + 0.6) + 0.024 * np.cos(3 * turn + 2)
    sheet = r[:, None] * (0.72 * np.cos(turn)[:, None] * ahead + np.sin(turn)[:, None] * up)
    outside = sheet[-round_once:]
    top, foot = (outside @ up).argmax(), (outside @ up).argmin()
    body = [outside[[k, k]] + np.outer([0, 1], along) for k in (top, foot, -1)]
    # At the far end, as much of the edge as is not behind the rest.
    end = outside + along
    body += [end[foot:], end[: top + 1]] if top < foot else [end[foot : top + 1]]
    at = near + np.concatenate([evenly([sheet], wound), evenly(body, birds - wound)])
    size = np.where(np.arange(birds) < wound, 1.5, 1.75)
    pictures.pack("spiral", place(*at.T), size, np.full(birds, 0.02), np.tile(PALE, (birds, 1)))
    print("spiral", birds, "birds")


# The letters of a Greek book, as it was written about 200 BC: one height, no
# small ones, round ones smaller than the rest and hung from the top. Drawn for
# this, a stroke at a time in the order a pen makes them: across and up from the
# left end of the line it stands on, in heights of a letter.
STROKES = {
    "Α": "0,0 .22,.5 .46,1 | .4,1 .7,.52 .98,0 | .2,.36 .76,.38",
    "Ε": ".74,.86 .5,.99 .2,.86 .06,.5 .18,.14 .46,.01 .76,.12 | .1,.52 .72,.54",
    "Ζ": ".06,.98 .8,1 | .78,.98 .04,.03 | .04,.02 .86,0",
    "Η": ".08,1 .06,0 | .08,.54 .8,.56 | .8,1 .82,0",
    "Ι": ".08,1 .07,0",
    "Κ": ".08,1 .07,0 | .74,1 .4,.62 .1,.46 | .26,.54 .5,.3 .84,0",
    "Λ": "0,0 .22,.5 .46,1 | .4,1 .7,.52 .98,0",
    "Μ": ".04,0 .12,.5 .2,1 | .19,1 .34,.5 .6,.24 .86,.5 1,1 | 1,1 1.08,.5 1.18,0",
    "Ν": ".07,0 .07,1 | .07,1 .42,.54 .82,.05 | .82,1.04 .82,.04",
    "Ξ": ".04,1 .76,1 | .14,.54 .66,.55 | .02,.03 .82,.02",
    "Ο": ".36,.96 .12,.84 .06,.58 .2,.3 .44,.28 .64,.48 .6,.8 .34,.96",
    "Π": ".12,1 .1,0 | 0,1 .98,1 | .82,1 .8,.5 .84,.16 .98,.04",
    "Ρ": ".1,1 .09,.3 .08,-.26 | .08,.98 .42,1 .62,.8 .5,.56 .12,.46",
    "Ϲ": ".7,.86 .46,.98 .18,.86 .06,.56 .18,.24 .44,.12 .72,.24",
    "Τ": "0,1 .94,1 | .47,1 .46,0",
    "Υ": "0,1 .2,.72 .44,.5 | .9,1 .62,.7 .44,.46 .43,0",
    "Φ": ".56,1.24 .55,-.28 | .56,.9 .16,.8 .04,.54 .24,.28 .56,.22 .9,.3 1.08,.56 .94,.8 .56,.9",
    "Χ": ".04,1 .42,.52 .86,0 | .86,1 .44,.5 0,0",
    "Ω": ".2,.96 .04,.62 .12,.2 .34,.12 .52,.3 .55,.66 | .55,.62 .6,.26 .8,.12 1.02,.24 1.06,.62 .88,.96",
}


def greek() -> None:
    """Some of the book that was read this year without opening it: PHerc. 1667.

    It is five lines from near the end of it (column 17), "We will inquire into
    something, but we will not grasp it, if in some way we depart from ourselves
    and from nature", in the words and the lines that it has in "Complete virtual
    unwrapping and reading of a rolled Herculaneum papyrus" (Angelotti and
    others, 2026). The start of the first line is lost, and so it is here. The
    letters are not a copy of any picture: see above.

    There are no spaces in it: Greek was written without them. Each line starts a
    little to the left of the one before, as they often do in books like this.
    """
    lines = [
        "   ΟΙΖΗΤΗϹΟ",
        "ΜΕΝΤΙΑΛΛΟΥΧΕΞΟ",
        "ΜΕΝΕΑΝΤΡΟΠΟΝΤΙ",
        "ΝΑΕΑΥΤΩΝΑΠΟϹΤΩ",
        "ΜΕΝΚΑΙΤΗϹΦΥϹΕΩϹ",
    ]
    tall, apart, fine = 0.0995, 0.255, 3
    roll = np.random.default_rng(5)
    page = Image.new("L", (W * fine, H * fine))
    pen = ImageDraw.Draw(page)
    for i, line in enumerate(lines):
        dip = 0
        x, y = -0.005 - SIDES + 0.008 * (4 - i), 0.33 + apart * (2 - i) - tall / 2
        for letter in line:
            if letter == " ":
                x += 0.9 * tall
                continue
            strokes = [
                np.array([p.split(",") for p in stroke.split()], float)
                for stroke in STROKES[letter].split("|")
            ]
            wide = max(s[:, 0].max() for s in strokes)
            lean, big = roll.normal(0, 0.025), tall * roll.normal(1, 0.03)
            drop = roll.normal(0, 0.03)
            # A reed runs dry, and is dipped again every eight letters or so.
            dip = 0 if dip > roll.integers(6, 10) else dip + 1
            for s in strokes:
                s = s + roll.normal(0, 0.014, s.shape)
                s = line_through(s, 0.012)
                s = np.stack([0.95 * s[:, 0] + lean * s[:, 1], s[:, 1] - lean * s[:, 0] + drop], 1)
                goes = np.gradient(s, axis=0)
                down = np.abs(goes[:, 1]) / np.maximum(np.hypot(*goes.T), 1e-6)
                along = np.linspace(0, 1, len(s))
                thick = (0.062 + 0.022 * down) * (1.12 - 0.026 * dip) * (1.12 - 0.24 * along)
                for (px, py), r in zip(place(*(s * big + (x, y)).T) * fine, thick * big / 2 * W * fine):
                    pen.ellipse((px - r, py - r, px + r, py + r), fill=int(255 - 7 * dip))
            x += (wide + 0.285 + roll.normal(0, 0.02)) * big
    ink = np.asarray(page.resize((W, H), Image.BOX)).astype(np.float32) / 255
    # What is not there any more: a few specks of it, and patches that are worn.
    ink *= smooth(-2.35, -2.0, cloud(0.012, 7)) * (0.55 + 0.45 * smooth(-1.6, -0.6, cloud(0.07, 8)))
    at = pictures.spread(ink, BIRDS, 45, 1)
    at = at[pictures.rows(at)]
    dark = np.tile([0.063, 0.07, 0.094], (BIRDS, 1))
    pictures.pack("greek", at, np.full(BIRDS, 0.62), np.full(BIRDS, 0.005), dark)
    print("greek", BIRDS, "birds")


DRAWINGS = {
    "earthset": earthset,
    "stencil": stencil,
    "church": church,
    "record-1908": lambda: record("record-1908", "2:55:18", 1739),
    "record-2026": lambda: record("record-2026", "1:59:30", BIRDS),
    "rings": rings,
    "spiral": spiral,
    "greek": greek,
}

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for name in sys.argv[1:] or DRAWINGS:
        DRAWINGS[name]()
