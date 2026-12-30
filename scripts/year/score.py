#!/usr/bin/env python3
"""The music of the film of the year (/2026/film), worked out from what happens in it.

It is one long rise. The tune has nine notes, A G B, D C E, G F# A, and the bass under
it climbs a step with each: C D E, F G A, B C D. Every scene is one of those steps, held
for as long as the scene lasts; next year adds two more, E and F#, and the white after
the eclipse is where they were going: G. On the last page everyone sings all nine in one
breath, and ends on the chord that the film began with.

    python3 scripts/year/score.py    # writes public/sound/2026.m4a

Nothing is placed by hand: when things happen comes from src/data/film.ts, by way of
cues.mjs, and if the film changes the music does too. The first time, it has to fetch
the recordings it is made from (see recordings.py, which also says whose they are); how
everybody plays is in players.py. Everything it keeps is in .cache/year/score.

Needs numpy, scipy, numba and pyworld, and node and ffmpeg on the PATH.
"""

import json
import os
import subprocess
import wave
from types import SimpleNamespace

import numpy as np

import recordings
from players import EVERYONE, Band, Stretch, ease, limit, loud, loudness, peaks
from recordings import HERE, KEPT, SR

OUT = os.path.join(HERE, "..", "..", "public", "sound", "2026.m4a")

TUNE = [69, 67, 71, 74, 72, 76, 79, 78, 81]
BASS = [36, 38, 40, 41, 43, 45, 47, 48, 50]
WHITE_KEYS = (0, 2, 4, 7, 9, 11)  # but for the F, which is saved up

# What each group is turned up or down by, and each scene, so that the film keeps rising.
GROUP = {"piano": 3.0, "strings": -1.0, "voices": 1.0, "wings": 0.0, "low": -1.0}
SCENE = {
    "earth": -4.0,
    "hand": -4.1,
    "cow": -0.3,
    "scroll": -3.6,
    "church": -7.0,
    "runner": -3.6,
    "red": -3.0,
    "water": -1.6,
    "bomb": -7.7,
    "turn": 0.0,
    "month": -1.9,
    "eclipse": -1.0,
    "born": 0.0,
    "last": -5.7,
}
LOUD = -15.0  # LUFS, for all of it
MOST = -1.75  # decibels: a little room, because turning it into an m4a adds some


# ---- What happens when

YEARS = {
    -65800: "hand",
    -8000: "cow",
    79: "scroll",
    1882: "church",
    1908: "runner",
    2002: "red",
    1945: "bomb",
}


class Part(SimpleNamespace):
    """A shot of the film, or a scene. Whatever it has nothing of is None."""

    def __getattr__(self, name):
        return None


def scenes(film: dict) -> list[Part]:
    """The film's shots, put together into scenes: a year, say, and the return from it."""
    shots = [Part(**s) for s in film["scenes"]]
    out, i = [], 0
    while i < len(shots):
        s, j = shots[i], i + 1
        one = Part(starts=s.starts, stars=[])
        if i == 0:
            one.kind, one.opens, one.fills = "earth", s.opens, s.back
        elif s.year and s.year < 2026:
            while not shots[j].later:
                j += 1
            now = shots[j]
            few = "hand" if s.birds == 1 else "cow" if s.birds < 20 else "scroll"
            one.kind = YEARS.get(s.year, few)
            one.year, one.birds, one.back, one.marked = s.year, s.birds, s.turns, s.marked
            one.home, one.opens, one.says = now.counts, now.opens, now.says
            one.arrive = now.forms or [now.counts[0], now.counts[1] + 1.5]
            if s.flash:
                one.flash = s.flash
                one.quiet = s.flash + min(1.1, 0.42 * (one.home[0] - s.flash))
            j += 1
            while j < len(shots) and shots[j].year == 2026:
                j += 1
        elif s.still:
            while j < len(shots) and not shots[j].year:
                j += 1
            unheard = [d["at"] - 0.1 for d in s.drops if d.get("unheard")]
            one.kind, one.still, one.breaks = "water", min([s.still, *unheard]), s.breaks
            one.drops = [d for d in s.drops if not d.get("unheard")]
        elif s.year:
            one.kind, one.turn = "turn", s.turns
        elif s.picture == "eclipse":
            one.kind, one.gather, one.light = "eclipse", s.forms, s.light
            while not shots[j].born:
                one.light = shots[j].light or one.light
                j += 1
        elif s.born:
            one.kind, one.born = "born", s.born
        elif j == len(shots):
            one.kind, one.fills, one.waves, one.wave = (
                "last",
                s.forms,
                s.waves or [],
                s.wave or 0.95,
            )
        else:
            one.kind, one.nth = "month", sum(o.kind == "month" for o in out)
        out.append(one)
        i = j
    for a, b in zip(out, [*out[1:], None]):
        a.next, a.ends = b, b.starts if b else film["long"]
    # A light that flares is a star.
    for s in shots:
        light = s.light if s.light and s.picture != "eclipse" else []
        for (_, a), (t, b), (_, c) in zip(light, light[1:], light[2:]):
            if a < b >= c:
                next(one for one in out if one.starts <= t < one.ends).stars.append(t)
    return out


def stretches(film: dict, story: list) -> list[Stretch]:
    """The film between its silences: after the flash, on the lake, and while the Sun is gone."""
    silences = []
    for s in story:
        if s.flash:
            silences.append((s.flash, s.quiet, 0.006))
        if s.kind == "water":
            first = s.drops[0]["at"]
            silences.append((min(s.still, first - 1.5), first - 0.002, 1.2))
        if s.kind == "eclipse":
            bead = s.light[0][0]
            silences.append((max(s.gather[1] + 2.2, bead - 2.2), bead - 0.95, 0.8))
    out, t = [], 0.0
    for starts, ends, fades in sorted(silences):
        out.append(Stretch(t, starts, fades))
        t = ends
    return [*out, Stretch(t, film["long"] - 0.05, 0.7)]


# ---- Ways of saying it


def fader(*points):
    """Turned up and down: (second, decibels), and straight from one to the next."""
    return lambda t: loud(np.interp(t, *zip(*points)))


def slide(*points):
    """The same for how open their mouths are, from 0 (oo) to 1 (ah)."""
    return lambda t: np.interp(t, *zip(*points))


def line(
    notes, singers, comes, goes, sex=None, pan=0.0, weight=1.0, eases=0.09, fades=0.25, level=None
):
    """What so many of a choir sing: [(second, pitch), ...], and when each comes in and stops."""
    when = lambda t: t if callable(t) else lambda dice: t
    return {
        "notes": notes, "singers": singers, "comes": when(comes), "goes": when(goes), "sex": sex,
        "pan": pan, "weight": weight, "eases": eases, "fades": fades, "level": level,
    }  # fmt: skip


def coming(a, b):
    """One at a time between two moments, more of them towards the end."""
    return lambda dice: a + (b - a) * dice.random() ** 0.7


def leaving(a, b, late=0.5):
    """One at a time, some lines later than others (0 to 1)."""
    last = 0.28 * (1 - late)
    return lambda dice: a + (b - a) * min(1, 0.03 + 0.97 * (0.72 * dice.random() ** 0.9 + last))


def fewer(level, a, b, birds):
    """And everybody at once, down to so many of them."""
    left = lambda t: (birds / EVERYONE) ** np.clip((t - a) / (b - a), 0, 1)
    return lambda t: level(t) * np.sqrt(left(t))


def spin(band, start, stop, high, low, count, db):
    """The figures of the year going round: soft plucks, slowing down until it stops."""
    dice = np.random.default_rng(int(start * 100))
    keys = [p for p in range(28, 100) if p % 12 in WHITE_KEYS]
    for i in range(count):
        u = (i + 0.5) / count
        t = start + (stop - start) * (1 - (1 - u) ** 0.55)
        about = high + (low - high) * u
        pitch = min(keys, key=lambda p: abs(p - about - dice.normal(0, 1)))
        level = db + dice.normal(0, 1.2) + 2 * u
        if t < band.during(t).starts or t > band.stretches[-1].ends - 0.15:
            continue
        if pitch >= 80:
            band.harp(pitch, t, level + 1, 1.2)
        elif i % 3:
            band.pluck(pitch, t, level, lasts=0.35)
        else:
            band.piano(pitch, t, level, 0.9)


def how_far(year):
    """How long ago, from 0.2 to 1, counted the way the years go by."""
    return np.clip(np.log(max(3, 2026 - year) / 15) / np.log(67800 / 15), 0.2, 1)


def back(band, s, turn):
    """The years go back, and everyone flies off."""
    a, b = s.back
    far = how_far(s.year)
    spin(band, a, b, 86, 86 - 46 * far, int(7 + 17 * far * min(1.6, (b - a) / 1.2)), -35)
    near = lambda t: EVERYONE * np.interp(t, [a - 0.15, a + 0.25, b + 0.2], [0.05, 0.8, 0.01])
    band.wings(a - 0.15, b + 0.2, near, -25.5, 0.35, 40 + turn, (0, (-0.6, 0.6)[turn % 2]))


def home(band, s, turn, db, counts=True):
    """The years since count up, and everyone flies in."""
    a, b = s.home
    full = s.arrive[1]
    when = [a - 0.1, a + 0.5 * (b - a), b + 0.1, full + 0.4]
    near = lambda t: EVERYONE * np.interp(t, when, [0.02, 1, 0.55, 0])
    band.wings(a - 0.1, full + 0.4, near, db, 0.28, 60 + turn, ((-0.7, 0.7)[turn % 2], 0))
    if counts:
        far = how_far(s.year)
        spin(band, a, b - 0.06, 84 - 44 * far, 88, int(8 + 14 * far), -33)


def under(band, parts, away, gone, less, rings=0.4):
    """Strings under a photograph, swelling as it opens: (who, pitch, pan, db, from, full by)."""
    end = away + 0.55 * (gone - away)
    for who, pitch, pan, db, start, full in parts:
        levels = [
            (start, db - less),
            (full, db),
            (max(full + 0.05, away - 0.2), db - 2),
            (end, -50),
        ]
        eases = max(0.05, min(0.5, (full - start) * 0.7))
        band.bow(who, pitch, start, end, levels, pan, eases=eases, rings=rings)


def rolled(band, t, notes, lasts, apart=0.0025):
    """A chord on the piano, the loudest note first and the others just after it."""
    for i, (pitch, db) in enumerate(notes):
        band.piano(pitch, t + apart * i, db, lasts)


# ---- The scenes


def earth(band, s):
    """All of us from the Moon, and one voice in front. G with an A in it: how it ends, too."""
    a, b = s.opens
    fills, full = s.fills
    away, gone = s.next.back
    levels = [(0, 0), (1.6, 1), (full - 1, -3), (5.4, -7)]
    band.one([(0, 57)], 0, 5.4, -20.5, levels, hall=0.4, cave=0.2, eases=0.045)

    level = fader(
        (0, -17), (fills, -11), (full, -5), (a - 0.4, -4), (b + 0.3, 2.5), (away, 1), (gone, -3)
    )
    mouth = slide((0, 0), (a - 0.1, 0.1), (b, 1), (away, 0.9), (gone, 0.35))
    comes = lambda much: coming(0, full * much)
    goes = lambda late: leaving(away, gone, late)
    parts = [
        line([(0, 50), (a, 43)], 14, 0, goes(0)),
        line([(0, 55), (a, 50)], 13, comes(0.4), goes(0.1)),
        line([(0, 59), (a, 55)], 13, comes(0.6), goes(0.2)),
        line([(0, 62), (a, 59)], 12, comes(0.7), goes(0.3), "m"),
        line([(0, 62)], 12, comes(0.8), goes(0.4), "f"),
        line([(0, 67)], 13, comes(0.8), goes(0.5)),
        line([(0, 69)], 14, comes(0.5), goes(0.2), weight=1.15),
        line([(0, 71), (a, 74)], 13, coming(fills, full), goes(0.8)),
        line([(a, 79)], 11, coming(a - 0.2, b), goes(1), eases=0.6),
    ]
    band.sing(parts, level, mouth, -18.5, spread=1, hall=0.75, far=0.8)
    before = lambda t: level(t) * ease((a + 0.6 - t) / 1.2)
    after = lambda t: fewer(level, away, gone, s.next.birds)(t) * ease((t - a + 0.6) / 1.2)
    band.many([50, 55, 59, 62, 67, 69, 71], EVERYONE, 0, a + 0.6, before, slide((0, 0)), -28, 0.7)
    chord = [43, 50, 55, 59, 62, 67, 69, 74, 79]
    band.many(chord, EVERYONE, a - 0.6, gone + 0.2, after, mouth, -27, 0.7)

    levels = [(0, -43), (full, -33), (a, -31), (a + 0.5, -60)]
    for who, pitch, pan in (("cellos", 50, 0.35), ("violas", 62, 0.15), ("violins", 81, -0.4)):
        band.bow(who, pitch, 0, a + 0.5, levels, pan, hall=0.55, eases=1.2)
    parts = [
        ("basses", 31, 0.2, -28, a, b),
        ("basses", 43, 0.2, -28, a, b),
        ("cellos", 43, 0.4, -26, a, b),
        ("cellos", 50, 0.35, -26, a, b),
        ("violas", 59, 0.15, -26, a, b),
        ("violas", 67, 0.1, -27, a, b),
        ("violins", 74, -0.35, -26, a, b),
        ("violins", 83, -0.45, -28, a, b),
        ("violins", 86, -0.3, -30, a + 0.2, b + 0.4),
    ]
    under(band, parts, away, gone, 9)
    chord = [(31, -21), (43, -20), (50, -23), (62, -24), (69, -24), (74, -22), (81, -23)]
    rolled(band, a, chord, 7)

    near = lambda t: (
        EVERYONE * np.interp(t, [0.2, fills, full, a, a + 2], [0.03, 0.12, 0.35, 0.3, 0])
    )
    band.wings(0.2, a + 2, near, -31, 0.5, 1)
    band.bird([(0.55, 0.7), (0.75, 1), (0.95, 0.8)], -31, 2)


def hand(band, s):
    """One voice, for one bird, and nearly nothing else. Then everybody, like breath on a wall."""
    a, b = s.back
    counts, lands = s.home
    full = s.arrive[1]
    away, gone = s.next.back
    back(band, s, 0)
    x = a + 0.5 * (b - a)
    levels = [(x, -5), (b, 1), (b + 1, -3)]
    band.one([(x, 57)], x, b + 1, -22, levels, eases=0.6, fades=0.55)
    t = b + 1.45 + (counts - 0.3 - (b + 1.45)) * np.array([0, 0.4, 0.52])
    band.breath(t[0] - 0.55, t[0] - 0.02, -40, out=False, alone=True)
    levels = [(t[0], -0.3), (t[0] + 0.5, 1.7), (t[2], 1.7), (counts - 0.12, -0.8)]
    notes = [*zip(t, (57, 55, 59))]
    band.one(notes, t[0], counts - 0.12, -20.5, levels, eases=0.14, fades=0.75)
    band.breath(counts - 0.55, counts - 0.03, -37, out=False, alone=True)
    band.breath(counts - 0.02, full + 0.4, -23)

    level = fader(
        (counts, -24), (lands - 0.3, -9), (lands + 0.05, -2.5), (full, 1.5), (away, -2), (gone, -7)
    )
    mouth = slide((counts, 0.1), (lands, 0.4), (full, 0.95), (away, 0.8), (gone, 0.2))
    comes = coming(counts, lands)
    goes = lambda late: leaving(away, gone, late)
    moves = lands + 0.7
    parts = [
        line([(counts, 48)], 12, comes, goes(0)),
        line([(counts, 55)], 12, comes, goes(0.2)),
        line([(counts, 60), (moves, 59)], 10, comes, goes(0.3)),
        line([(counts, 64), (moves, 62)], 11, comes, goes(0.4)),
        line([(counts, 67)], 11, comes, goes(0.5)),
        line([(counts, 69)], 16, comes, goes(0.1), weight=1.25),
        line([(counts, 69), (moves, 74)], 11, comes, goes(0.9)),
        line([(lands + 0.6, 76)], 10, coming(lands + 0.5, full), goes(1), eases=0.6),
    ]
    band.sing(parts, level, mouth, -16.5, spread=1, hall=0.75, far=0.7)
    chord = [48, 55, 59, 62, 64, 67, 69, 69, 74, 76]
    level = fewer(level, away, gone, s.next.birds)
    band.many(chord, EVERYONE, counts, gone, level, mouth, -25, 0.7)
    on, late = counts + 0.1, lands + 0.3
    parts = [
        ("basses", 36, 0.2, -28, on, lands),
        ("cellos", 48, 0.4, -27, on, lands),
        ("cellos", 55, 0.35, -28, on, lands),
        ("violas", 64, 0.15, -28, on, late),
        ("violas", 67, 0.1, -29, on, late),
        ("violins", 69, -0.3, -28, on, late),
        ("violins", 76, -0.4, -29, lands, full),
        ("violins", 83, -0.35, -32, lands, full),
    ]
    under(band, parts, away, gone, 14)
    rolled(band, lands, [(36, -22), (48, -21), (55, -24), (64, -24), (69, -20)], 6)
    band.piano(76, moves, -24, 5)
    home(band, s, 0, -23)


def cow(band, s):
    """Seven voices, for seven birds. She only raises an eyebrow; the chord softens at her name."""
    counts, lands = s.home
    opens = (s.opens or [lands + 0.5])[0]
    away, gone = s.next.back
    back(band, s, 1)
    b = s.back[1]
    t = b - 0.3 + (counts - b + 0.35) * np.array([0, 0.34, 0.46, 0.76])
    dice = np.random.default_rng(7)
    named = next((at for at, *_ in s.says if at > lands + 0.6), opens + 1)
    seven = [
        ("f5", -0.75), ("m2", 0.6), ("f3", -0.35), ("m7", 0.25), ("f2", 0.8), ("m4", -0.1),
        ("m5", -0.55),
    ]  # fmt: skip
    for i, (who, pan) in enumerate(seven[: max(3, min(7, s.birds))]):
        man = who[0] == "m"
        late = dice.normal(0, 0.04, 4)
        late[0] += 0.06 * i
        stop = counts + 0.3 + dice.uniform(-0.1, 0.2)
        band.one(
            [(t[k] + late[k], TUNE[k] - 12 * man) for k in range(4)],
            t[0] + late[0] - 0.02, stop, -29.5 if man else -29,
            [(t[0], -1), (t[3], 1), (counts + 0.3, -2)], f"{who}_long_pp",
            mouth=0.6 + 0.08 * (i % 4), pan=pan, hall=0.4, cave=0.08, airy=1.1,
            shaking=30, unsteady=6, eases=0.12, fades=0.35,
        )  # fmt: skip
    for pitch, db in ((38, -20), (50, -20), (62, -22), (67, -21)):
        band.pluck(pitch, lands, db)
    band.piano(50, lands, -26, 1.6)
    band.piano(67, lands, -25, 1.6)
    band.pluck(67, opens, -21.5)
    band.pluck(69, opens + 0.17, -20.5)
    band.pluck(57, opens + 0.17, -26)

    level = fader(
        (counts, -28), (lands, -10), (named, -7), (named + 0.6, -5), (away, -8), (gone, -14)
    )
    mouth = slide((counts, 0), (lands, 0.15), (named + 0.6, 0.55), (gone, 0.1))
    comes = coming(counts, lands)
    goes = lambda late: leaving(away, gone, late)
    parts = [
        line([(counts, 50)], 10, comes, goes(0)),
        line([(counts, 57)], 10, comes, goes(0.3)),
        line([(counts, 62)], 10, comes, goes(0.5)),
        line([(counts, 67), (named + 0.12, 66)], 12, comes, goes(0.9), weight=1.1),
        line([(counts, 69)], 10, comes, goes(0.8)),
    ]
    band.sing(parts, level, mouth, -17.5)
    level = fewer(level, away, gone, s.next.birds)
    band.many([50, 57, 62, 69], EVERYONE, counts, gone, level, mouth, -27)
    home(band, s, 1, -24.5, counts=False)
    for pitch, db in ((50, -26), (66, -24), (69, -27)):
        band.piano(pitch, named + 0.12, db, 2.5)
    for who, pitch, pan, on in (("cellos", 50, 0.3, named - 0.1), ("violas", 66, 0.05, named)):
        levels = [(on, -46), (named + 0.8, -32), (away + 0.3, -48)]
        band.bow(who, pitch, on, away + 0.3, levels, pan, eases=0.5)


def scroll(band, s):
    """236 voices wind the tune around itself; then everyone writes it out, a stroke at a time."""
    a, b = s.back
    counts, lands = s.home
    full = s.arrive[1]
    away, gone = s.next.back
    back(band, s, 2)
    starts = a + 0.35 * (b - a)
    long = counts - starts + 0.4
    step = long / 9.5
    level = fader(
        (starts, -14), (starts + 0.5 * long, -4), (counts, -1.5), (lands, -3), (lands + 0.2, -14)
    )
    parts = []
    for i, (sex, singers, pan) in enumerate(
        (("f", 19, -0.55), ("m", 18, 0.5), ("f", 17, 0.3), ("m", 17, -0.35))
    ):
        on = starts + i * step * 1.05
        notes = [
            (on + step * at, pitch - 12 * (sex == "m"))
            for at, pitch in zip((0, 1.5, 2, 3.5, 5, 5.5), TUNE)
        ]
        parts.append(line(notes, singers, on, lands + 0.05, sex, pan, eases=0.18))
    mouth = slide((starts, 0.15), (counts, 0.6), (lands, 0.4))
    band.sing(parts, level, mouth, -16.8, spread=0.4)
    band.many([52, 59, 64, 67, 71], s.birds, starts, lands, level, slide((0, 0.1)), -35)
    for who, pitch, pan, on, some, most in (
        ("cellos", 40, 0.3, b - 0.2, -35, -29),
        ("violas", 52, 0.1, b + 0.3, -37, -30),
    ):
        levels = [(on, -46), (counts, some), (lands - 0.1, most)]
        band.bow(who, pitch, on, lands, levels, pan, eases=0.6)

    level = fader(
        (counts, -24), (lands - 0.3, -9), (lands + 0.04, -2), (full, 0.5), (away, -2), (gone, -8)
    )
    mouth = slide((counts, 0.1), (lands, 0.4), (full, 0.9), (away, 0.7), (gone, 0.2))
    comes = coming(counts, lands)
    goes = lambda late: leaving(away, gone, late)
    moves = lands + 0.6
    parts = [
        line([(counts, 52)], 12, comes, goes(0)),
        line([(counts, 59)], 12, comes, goes(0.2)),
        line([(counts, 62), (moves, 64)], 10, comes, goes(0.3)),
        line([(counts, 66), (moves, 67)], 11, comes, goes(0.5)),
        line([(counts, 71)], 16, comes, goes(0.6), weight=1.2),
        line([(counts, 71), (moves, 74)], 11, comes, goes(0.9)),
        line([(moves, 78)], 10, coming(moves - 0.1, full), goes(1), eases=0.6),
    ]
    band.sing(parts, level, mouth, -16, far=0.6)
    chord = [52, 59, 64, 67, 71, 71, 74, 78]
    level = fewer(level, away, gone, s.next.birds)
    band.many(chord, EVERYONE, counts, gone, level, mouth, -25, 0.6)
    on = counts + 0.1
    parts = [
        ("basses", 40, 0.2, -28, on, lands),
        ("cellos", 40, 0.4, -27, on, lands),
        ("cellos", 52, 0.35, -28, on, lands),
        ("violas", 59, 0.15, -28, on, lands),
        ("violas", 67, 0.1, -28, on, lands + 0.4),
        ("violins", 71, -0.3, -27, on, lands + 0.2),
        ("violins", 78, -0.4, -30, lands + 0.3, full),
    ]
    under(band, parts, away, gone, 13)
    rolled(band, lands, [(40, -20), (52, -21), (59, -23), (71, -19)], 5)
    strokes = [
        64, 67, 71, 74, 78, 76, 71, 74, 79, 78, 74, 71,
        76, 78, 83, 78, 79, 74, 76, 71, 78, 83, 79, 86,
    ]  # fmt: skip
    before = int((lands - counts - 0.2) / 0.13)
    count = int((full + 0.6 - lands) / 0.13) + before
    for i in range(count):
        db = -31 + 4 * np.sin(np.pi * i / count) + (0 if i % 5 else 1.5)
        play = band.piano if i % 2 else band.harp
        play(strokes[i % len(strokes)], lands + (i - before) * 0.13, db, 1.4)
    home(band, s, 2, -23.5, counts=False)


def church(band, s):
    """Only the outline of the chord, for only the outline. Then everyone fills it in."""
    a, b = s.back
    counts, lands = s.home
    opens, opened = s.opens
    away, gone = s.next.back
    back(band, s, 3)
    t = b - 0.35 + (counts - b + 0.5) * np.array([0, 0.2, 0.27, 0.5, 0.68, 0.75])
    level = fader(
        (b - 0.5, -17), (b + 0.3, -7), (counts, -3), (opens - 0.25, 1), (opens + 0.02, -6)
    )
    until = opens + 0.04
    top = [*zip(t, TUNE), (counts + 0.12, 74), (lands, 72)]
    low = [(b, 53), (counts + 0.12, 55), (lands, 48)]
    parts = [
        line(top, 28, b - 0.5, until, "f", -0.2),
        line([(t, pitch - 12) for t, pitch in top], 26, b - 0.5, until, "m", 0.2),
        line(low, 16, b - 0.45, until, "m"),
    ]
    band.sing(parts, level, slide((b, 0.25), (counts, 0.5), (lands, 0.7)), -15.8)
    mouth = slide((b, 0.1), (lands, 0.5))
    band.many([53, 60, 65, 72], s.birds, b - 0.4, until, level, mouth, -30, 0.6)
    for who, pitch, pan, on, eases, levels in (
        ("cellos", 41, 0.35, b - 0.2, 0.6, [(b, -44), (counts, -34), (opens - 0.05, -24)]),
        ("violins", 84, -0.4, b + 0.4, 0.8, [(b, -52), (counts, -39), (opens - 0.05, -28)]),
        ("violas", 60, 0.1, counts - 0.3, 0.4, [(counts - 0.3, -48), (opens - 0.05, -25)]),
        ("violins", 72, -0.3, counts - 0.1, 0.4, [(counts - 0.1, -48), (opens - 0.05, -25)]),
    ):
        band.bow(who, pitch, on, until, levels, pan, eases=eases)

    level = fader((opens - 0.4, -14), (opens + 0.03, 0), (opened, 1.5), (away, -1.5), (gone, -8))
    mouth = slide((opens - 0.3, 0.4), (opens, 0.85), (opened, 1), (away, 0.9), (gone, 0.3))
    moves = opens + 0.55 * (opened - opens)
    lines = [
        ([(opens, 41)], 13),
        ([(opens, 53)], 13),
        ([(opens, 57), (moves, 60)], 12),
        ([(opens, 62), (moves, 65)], 12),
        ([(opens, 65), (moves, 67)], 12),
        ([(opens, 69)], 14),
        ([(opens, 72)], 13),
        ([(opens, 74), (moves, 77)], 17),
        ([(opens, 74), (moves, 81)], 13),
    ]
    parts = [
        line(notes, singers, coming(opens - 0.25, opens), leaving(away, gone, i / 8),
             weight=1.15 if i == 7 else 1, eases=0.07)
        for i, (notes, singers) in enumerate(lines)
    ]  # fmt: skip
    band.sing(parts, level, mouth, -16, spread=1, far=0.45)
    chord = [41, 53, 57, 60, 65, 69, 72, 74, 77, 81]
    level = fewer(level, away, gone, s.next.birds)
    band.many(chord, EVERYONE, counts + 0.2, gone, level, mouth, -25, 0.6)
    strings = [
        ("basses", 29, 0.2, -23),
        ("basses", 41, 0.2, -25),
        ("cellos", 41, 0.4, -24),
        ("cellos", 53, 0.35, -25),
        ("cellos", 60, 0.3, -26),
        ("violas", 57, 0.15, -26),
        ("violas", 65, 0.1, -26),
        ("violins", 69, -0.25, -26),
        ("violins", 77, -0.35, -24),
        ("violins", 81, -0.45, -24),
        ("violins", 89, -0.4, -28),
    ]
    under(band, [(*one, opens - 0.03, opened) for one in strings], away, gone, 3)
    for pitch, db in ((53, -25), (60, -26), (69, -27)):
        band.horn(pitch, opens, away, db)
    chord = [
        (74, -21.5),
        (41, -21.5),
        (69, -24),
        (29, -23),
        (53, -24),
        (62, -25),
        (57, -26),
        (65, -26),
        (81, -25),
    ]
    rolled(band, opens, chord, 5.5, 0.003)
    rolled(band, moves, [(60, -21), (77, -18), (84, -21)], 4, 0.005)
    band.drum(opens, -25, 41)
    home(band, s, 3, -22)


def runner(band, s):
    """On its toes. Then two runners, and their steps are as much quicker as the record is.

    It was 2:55:18, in London in 1908, and it is 1:59:30.
    """
    b = s.back[1]
    counts, lands = s.home
    away, gone = s.next.back
    back(band, s, 4)
    quicker = (2 * 3600 + 55 * 60 + 18) / (3600 + 59 * 60 + 30)
    dice = np.random.default_rng(5)
    step = 0.214
    steps = [55, 67, 62, 72, 67, 74, 72, 67, 60, 72, 67, 76, 74, 72, 67, 74]
    t, i = b - 0.3, 0
    while t < lands - 0.02:
        u = np.clip((t - counts) / (lands - counts), 0, 1)
        pitch = steps[i % 16] + (12 if u > 0.5 and i % 2 else 0)
        db = -25.5 + 4 * u + (0 if i % 4 else 2.5) + dice.normal(0, 0.8)
        band.pluck(pitch, t, db, lasts=0.35, pan=(-0.35, 0.35)[i % 2])
        if i % 2 == 0:
            band.piano(pitch, t, -26.5 + 4 * u, 0.5)
        t += step * (1 - u * (1 - 1 / quicker))
        i += 1
    step /= quicker
    steps = [67, 74, 72, 79, 74, 84, 79, 72, 86, 79, 84, 91, 86, 84, 79, 74]
    for second, (pan, late, less) in enumerate(((-0.5, 0, 0), (0.5, step / 2, -1))):
        t, i = lands + late, 0
        while t < away + 0.6 * (gone - away):
            u = np.clip((t - away) / (gone - away), 0, 1)
            pitch = steps[(i + 3 * second) % 16] - 5 * second
            pitch -= pitch % 12 not in (0, 2, 4, 5, 7, 9, 11)
            db = -24 + less + (0 if i % 4 else 2.5) - 22 * u + dice.normal(0, 0.7)
            who = "violins" if pitch >= 62 else "violas"
            band.short(who, pitch, t, db, pan, 0.15, 0.1, 0.32)
            if i % 2 == second:
                band.piano(pitch, t, -25 + less - 16 * u, 0.5, pan * 0.7)
            if i % 4 == 0:
                band.pluck(pitch - 12, t, -25 - 18 * u, lasts=0.4, pan=pan)
            t += step
            i += 1

    level = fader(
        (b, -20), (counts, -12), (lands - 0.05, -6), (lands + 0.02, -4), (lands + 1, -2),
        (away, -3), (gone, -10),
    )  # fmt: skip
    mouth = slide((b, 0.2), (counts, 0.4), (lands, 0.6), (lands + 1, 0.85), (gone, 0.2))
    comes = coming(counts, lands)
    goes = lambda late: leaving(away, gone, late)
    beat = (counts - b) / 5
    top = [
        (b + beat * at, p) for at, p in zip((0, 1, 1.6, 2.4, 3.6, 4.2), (72, 72, 76, 79, 78, 76))
    ]
    parts = [
        line([*top, (lands, 72)], 20, b - 0.1, goes(0.7), "f"),
        line([(b, 60), (counts, 62), (lands, 60)], 18, b - 0.1, goes(0.3), "m"),
        line([(counts, 67)], 15, comes, goes(0.5), "f"),
        line([(counts, 55)], 14, comes, goes(0.1), "m"),
        line([(counts, 74), (lands, 77)], 14, comes, goes(0.9), "f"),
        line([(lands, 79)], 12, coming(lands - 0.1, lands + 0.1), goes(1), "f"),
    ]
    band.sing(parts, level, mouth, -17.5, hall=0.5)
    level = fewer(level, away, gone, s.next.birds)
    band.many([55, 60, 62, 67, 72, 77, 79], EVERYONE, counts, gone, level, mouth, -26)
    rolled(band, lands, [(72, -20.5), (43, -21), (55, -21.5), (79, -21)], 1.6, 0)
    band.pluck(43, lands, -19, "cellos")
    band.pluck(31, lands, -20, "basses")
    parts = [
        ("cellos", 43, 0.3, -28, lands, lands + 0.3),
        ("violas", 60, 0.1, -29, lands, lands + 0.3),
        ("violins", 84, -0.4, -30, lands, lands + 0.8),
    ]
    under(band, parts, away, gone, 4)
    home(band, s, 4, -23.5, counts=False)


def red(band, s):
    """A second chord, half a step above the first, sung by 1,500. Then they stop, one by one."""
    b = s.back[1]
    most = max(birds for _, birds in s.marked)
    starts = s.marked[0][0]
    all_of = [t for t, birds in s.marked if birds == most]
    full, stops = all_of[0], all_of[-1]
    clean, left = next((t, max(birds, 1)) for t, birds in s.marked if t > stops)
    end = s.ends
    still = s.next.still or end + 2.4
    back(band, s, 5)

    level = fader(
        (b - 0.4, -17),
        (full, -4),
        (stops, -3),
        (clean, -1.5),
        (clean + 1, 0.5),
        (end, -2),
        (still, -26),
    )
    mouth = slide((b, 0.2), (stops, 0.5), (clean + 0.6, 0.95), (end, 0.7), (still, 0))
    goes = lambda dice: end + (still - end) * (0.1 + 0.72 * dice.random())
    third = coming(clean - 0.3, clean + 0.4)
    parts = [
        line([(b, 45)], 13, b - 0.4, goes),
        line([(b, 52)], 13, b - 0.4, goes),
        line([(b, 57)], 12, b - 0.4, goes, "m"),
        line([(b, 64)], 14, b - 0.3, goes, "f"),
        line([(b, 69)], 14, b - 0.3, goes, "f"),
        line([(b + 0.4, 76)], 15, b + 0.1, goes, "f", weight=1.2),
        line([(clean - 0.1, 61)], 10, third, goes, "m", eases=0.6),
        line([(clean - 0.1, 73)], 12, third, goes, "f", eases=0.6),
        line([(clean, 71)], 10, coming(clean, clean + 0.8), goes, "f", eases=0.7),
    ]
    band.sing(parts, level, mouth, -17)

    # From 1,500 to 92, by the same proportion in each moment.
    fall = np.log(left / most)
    share = lambda t: np.exp(fall * np.clip((t - stops) / (clean - stops), 0, 1))
    stop = lambda dice: (
        stops + (clean - stops) * min(1, np.log(max(dice.random(), left / most)) / fall)
    )
    theirs = fader((starts - 0.1, -26), (full, -1), (stops, 0), (clean, -1), (clean + 0.3, -30))
    dark = slide((starts, 0.2), (stops, 0.75), (clean, 0.4))
    comes = coming(starts - 0.1, full)
    parts = [
        line([(starts - 0.1, pitch)], 9, comes, stop, sex, fades=0.35)
        for pitch, sex in ((58, "m"), (63, "m"), (65, "m"), (70, "f"), (75, "f"))
    ]
    band.sing(parts, theirs, dark, -19, far=0.35)
    others = s.birds - most
    band.many([57, 64, 69, 76], others, b - 0.4, still, level, mouth, -27)
    less = lambda t: theirs(t) * np.sqrt(share(t))
    band.many([58, 63, 70, 75], most, starts, clean + 0.3, less, dark, -27)

    gives = stops + 0.6 * (clean - stops)
    for who, pitch, pan, late, until in (
        ("violas", 63, 0.2, 0, 0.3),
        ("violins", 70, -0.3, 0.1, 0.4),
    ):
        levels = [(starts + late, -52), (full, -33), (stops, -32), (gives, -50)]
        band.bow(f"{who} trembling", pitch, starts + late, clean - until, levels, pan, eases=0.6)
    levels = [(b - 0.2, -44), (stops, -33), (clean + 0.5, -28), (end, -31), (end + 1.4, -54)]
    band.bow("cellos", 45, b - 0.2, end + 1.4, levels, 0.35, eases=0.7)
    for who, pitch, pan, on, db, less, eases in (
        ("violas", 61, 0.1, clean - 0.2, -28, -32, 0.5),
        ("violins", 76, -0.3, clean - 0.2, -28, -32, 0.5),
        ("violins", 85, -0.45, clean, -32, -34, 0.6),
    ):
        levels = [(on, -50), (on + 0.9, db), (end, less), (end + 1.2, -54)]
        band.bow(who, pitch, on, end + 1.2, levels, pan, eases=eases)
    rolled(band, clean, [(45, -20), (57, -22), (61, -23), (69, -23), (76, -20)], 4)


# White, gold, coral and blue: G, B, D and A.
COLOURS = [((1, 0.93, 0.8), 7), ((1, 0.66, 0.2), 11), ((1, 0.38, 0.26), 2), ((0.3, 0.62, 1), 9)]


def water(band, s):
    """Nothing at all. Then one drop, one note, one ring going out; and more, until a chord."""
    end = s.next.flash or s.ends + 1
    for i, drop in enumerate(s.drops):
        t, hard, near = drop["at"], drop["hard"], drop["near"]
        off = lambda one: sum((a - b) ** 2 for a, b in zip(one[0], drop["colour"]))
        note = min(COLOURS, key=off)[1]
        pitch = note + (60 if near >= 0.6 else 72 if near > -1.2 else 84)
        far = np.clip(-near / 2.6, 0, 1)
        pan = float(np.clip(drop["across"] * 0.75, -0.9, 0.9))
        db = -26.5 + 13 * (hard - 0.6) - 5 * far + (0 if i else 3)
        band.piano(pitch, t, db, 6, pan, 0.5 + 0.5 * far, 0.4)
        band.harp(pitch, t, db - 5, 5, pan, 0.5 + 0.5 * far, 0.35)
        if pitch + 12 <= 100:
            band.harp(pitch + 12, t, db - 14, 3, pan, 0.7, 0.4)
        lasts = min(3.4, s.breaks + 1 - t)
        if lasts < 0.7:
            continue
        # The ring: a few voices, the middle one first and the ones at the sides last.
        parts = []
        for k in range(3 + i):
            side = (k + 0.5) / (3 + i) * 2 - 1
            w = abs(side)
            shape = [0, 0.1 + 0.2 * w, 0.32 + 0.36 * w, 1]
            parts.append(
                line([(t, pitch if pitch <= 79 else pitch - 12)], 1, t + 0.02 + 0.26 * w, t + lasts,
                     pan=float(np.clip(pan + side, -1, 1)), eases=0.2, fades=0.5,
                     level=lambda at, t=t, lasts=lasts, shape=shape: np.interp(
                         (at - t) / lasts, shape, [0, 1, 0.5, 0]))
            )  # fmt: skip
        mouth = slide((t, 0.1), (t + 0.9, 0.6), (t + lasts, 0.3))
        db = -29 + 7 * (hard - 0.6) - 3 * far + (0 if i else 2)
        band.sing(parts, None, mouth, db, 0.05, 0.7, 0.35, shaking=16, far=0.7)

    grows = s.drops[min(3, len(s.drops) - 1)]["at"]
    last = s.drops[-1]["at"]
    level = fader(
        (grows, -36), (grows + 0.45 * (last - grows), -18), (last, -6), (s.breaks, 0), (end, -1)
    )
    mouth = slide((grows, 0.05), (last, 0.7), (s.breaks, 1), (end, 0.8))
    comes = coming(grows, last + 0.3)
    chord = [
        (47, 10),
        (55, 11),
        (59, 10),
        (62, 11),
        (67, 13),
        (69, 9),
        (71, 12),
        (74, 12),
        (79, 12),
    ]
    parts = [line([(grows, pitch)], n, comes, end + 0.3, eases=1.1) for pitch, n in chord]
    band.sing(parts, level, mouth, -16.5, 1, 0.8, 0.1, far=0.7)
    band.many([47, 55, 59, 62, 67, 71, 74, 79], EVERYONE, grows, end, level, mouth, -25, 0.7)
    for who, pitch, pan, db in (
        ("basses", 35, 0.2, -30),
        ("cellos", 47, 0.35, -26),
        ("violas", 62, 0.1, -27),
        ("violins", 74, -0.3, -27),
        ("violins", 79, -0.35, -27),
        ("violins", 86, -0.4, -29),
    ):
        levels = [(last - 0.9, -54), (s.breaks, db), (end, db)]
        band.bow(who, pitch, last - 0.9, end + 0.2, levels, pan, eases=0.8)
    a = s.breaks
    near = lambda t: EVERYONE * np.interp(t, [a - 0.05, a + 0.12, end], [0.1, 1, 0.6])
    band.wings(a - 0.05, end + 0.1, near, -24, 0.25, 70)


def bomb(band, s):
    """Stops dead. Then something enormous a long way off, and birds with nowhere to land.

    When the year opens, the plainest chord there is, and a small note for every day of it: the
    scale goes up and down again once in every row of them, as the globe goes round.
    """
    counts, lands = s.home
    opens, opened = s.opens or (lands + 0.5, lands + 1.7)
    quiet, end = s.quiet, s.ends
    spin(band, *s.back, 88, 44, 15, -32)
    # (Somebody used to sing here. Without this, other people would sing the rest of it.)
    band.dice += 1
    long = max(2.5, min(lands + 1.5, opens - 1.5) - quiet)
    for i, (pitch, db) in enumerate(((31, -41), (34, -44))):
        shape = [(0, 0), (0.7, 0.5), (1.2, 1), (long * 0.6, 0.45), (long - 0.5 * i, 0)]
        t, lasts = quiet + 0.05 + 0.5 * i, long - 0.6 * i
        band.strike("rubbed drum", pitch, t, lasts, db, "low", 0, 0.3, 0.8, shape, 0.4, soft=0.05)
    for pitch, after, db, skip, soft, shape in (
        (33, 0, -43, 2, 0.035,
         [(0, 0), (0.8, 0.6), (1.2, 1), (long * 0.65, 0.35), (long, 0)]),
        (40, 0.3, -44, 5, 0.05,
         [(0, 0), (0.7, 0.5), (1.1, 1), (long * 0.5, 0.35), (long - 0.4, 0)]),
    ):  # fmt: skip
        t, lasts = quiet + after, long - after
        band.strike(
            "timpani roll", pitch, t, lasts, db, "low", 0, 0.2, 1, shape, 0.4, skip=skip, soft=soft
        )
    when = [quiet + 0.7, quiet + 1.2, quiet + 1.5, quiet + 1.9, counts - 0.1, counts + 0.3]
    near = lambda t: 40 * np.interp(t, when, [0, 0.5, 0.15, 0.8, 0.6, 0])
    band.wings(quiet + 0.7, counts + 0.3, near, -24, 0.3, 300, (-0.4, 0.5), 0.5)
    when = [counts, lands, max(lands + 0.4, opens - 3.4), opens - 0.6, opens + 0.4]
    all_near = lambda t: EVERYONE * np.interp(t, when, [0.03, 0.4, 0.45, 0.25, 0])
    band.wings(counts, opens + 0.4, all_near, -27, 0.35, 61, (0.5, -0.3))

    # C and F sharp, hollow, and one line that cannot decide between F sharp and F.
    level = fader(
        (counts + 0.2, -24), (lands + 0.6, -3), (opens - 1, -2), (opens - 0.35, -9), (opens, -30)
    )
    until, wait = opens - 0.2, opens - lands
    first, then = coming(counts + 0.2, lands), coming(lands, lands + 0.6)
    turns = [(lands + 0.3, 66), (lands + 0.45 * wait, 65), (lands + 0.72 * wait, 66)]
    parts = [
        line([(counts + 0.2, 60)], 5, first, until, "m", eases=0.8, fades=0.2),
        line([(counts + 0.2, 66)], 5, first, until, "f", eases=0.8, fades=0.2),
        line(turns, 4, then, until, "f", eases=0.8, fades=0.2),
        line([(lands, 54)], 3, then, until, "m", eases=0.8, fades=0.2),
    ]
    band.sing(
        parts, level, slide((counts, 0), (opens, 0.15)), -30.5, hall=0.9, cave=0.3, shaking=34,
        far=0.9, loose=0.12, bright=0,
    )  # fmt: skip
    turns = [(lands + 0.1, 66), (lands + 0.4 * wait, 65), (lands + 0.66 * wait, 66)]
    levels = [(lands, -6), (lands + 1.2, 0), (opens - 1, 0), (opens - 0.35, -9)]
    band.one(
        turns, lands + 0.1, opens - 0.35, -27.5, levels, "f5_long_pp", mouth=0.12, pan=-0.2,
        hall=0.9, cave=0.4, shaking=24, unsteady=7, eases=0.6, fades=0.4,
    )  # fmt: skip
    for who, pitch, pan, db in (("violas", 66, 0.3, -40), ("violins", 72, -0.4, -41)):
        levels = [(lands, -60), (lands + 1.2, db), (opens - 1, db), (opens - 0.25, -58)]
        band.bow(f"{who} trembling", pitch, lands, opens - 0.25, levels, pan, 0.6, 0.8)
    band.breath(opens - 0.6, opens - 0.02, -33, out=False)

    dice = np.random.default_rng(351)
    scale = [p for p in range(60, 108) if p % 12 in WHITE_KEYS]
    days, across = 351, 21
    rows = int(np.ceil(days / across))
    until = opens + min(2.8, 0.72 * (end - opens))
    for i in range(days):
        row, x = divmod(i, across)
        z = (row + x / across) / rows
        t = opens + (until - opens) * z + (abs(dice.normal(0, 0.006)) if i else 0)
        up = round(20 - 13 * (row / rows) + 4.5 * np.sin(2 * np.pi * x / across))
        pitch = scale[int(np.clip(up, 0, len(scale) - 1))]
        pan = (x - 10) / 11
        db = -34 + 2 * np.sin(np.pi * z) + dice.normal(0, 1.2)
        if i % 3 == 0:
            band.harp(pitch, t, db, 1.4, pan, 0.45)
        elif i % 3 == 1:
            band.piano(pitch, t, db, 1, pan, 0.45)
        else:
            band.pluck(pitch, t, db - 2, lasts=0.4, pan=pan, hall=0.45)

    dies = end - 1.1
    level = fader(
        (opens - 0.05, -16), (opens + 0.12, -4), (opened, 0), (dies - 0.4, -1.5), (end + 0.1, -22)
    )
    mouth = slide((opens, 0.35), (opened, 1), (dies, 0.8), (end, 0.3))
    comes = coming(opens - 0.06, opens + 0.1)
    goes = lambda dice: dies - 0.4 + dice.random() * (end - dies + 0.1)
    chord = [(48, 13), (55, 13), (60, 12), (64, 13), (67, 14), (72, 14), (76, 14)]
    parts = [line([(opens, p)], n, comes, goes, eases=0.16, fades=0.4) for p, n in chord]
    band.sing(parts, level, mouth, -15, spread=1, far=0.6)
    band.many([p for p, _ in chord], EVERYONE, opens - 0.05, end, level, mouth, -24, 0.6)
    for who, pitch, pan, db in (
        ("basses", 36, 0.2, -27),
        ("cellos", 48, 0.4, -25),
        ("cellos", 55, 0.35, -27),
        ("violas", 64, 0.15, -27),
        ("violins", 72, -0.3, -27),
        ("violins", 76, -0.4, -27),
        ("violins", 84, -0.35, -31),
    ):
        levels = [(opens, db - 6), (opened, db), (dies - 0.3, db - 1), (end - 0.1, -52)]
        band.bow(who, pitch, opens, end - 0.1, levels, pan, eases=0.14)
    for pitch in (48, 55, 64):
        band.horn(pitch, opens + 0.05, dies, -27, "v2", 0.35)
    chord = [(76, -20), (48, -19), (36, -20), (72, -22), (64, -22), (60, -23), (55, -23)]
    rolled(band, opens, chord, 6)


# D, G/D, C/E, A7/E, D/F# and D9/F#: the top of them climbs A B C C# D E, two to a scene,
# and none of them is home.
NEXT = [
    (50, 57, 64, 69),
    (50, 55, 67, 71),
    (52, 55, 67, 72),
    (52, 57, 67, 73),
    (54, 57, 69, 74),
    (54, 60, 69, 76),
]


def turn(band, s):
    """The year turns, on the ninth note, alone. Then next year, leaning forward all the way."""
    lands = s.turn[1]
    parts = [s]
    while parts[-1].next and parts[-1].next.kind == "month":
        parts.append(parts[-1].next)
    end = parts[-1].ends
    at = []
    for one in parts:
        starts = lands if one is s else one.starts
        at += [starts, 0.5 * (starts + one.ends)]
    at.append(end)
    n = len(at) - 1
    chords = [NEXT[i] if i < len(NEXT) else NEXT[len(NEXT) - 2 + i % 2] for i in range(n)]

    band.strike(
        "ratchet", 64, lands - 0.012, 0.05, -30, "strings", 0, 0.35, 0.2, rings=0.03, skip=0.225
    )
    band.piano(81, lands, -21, 6, 0, 0.6, 0.45)
    band.harp(81, lands, -24, 6, 0, 0.6, 0.45)
    band.harp(93, lands, -30, 5, 0, cave=0.45)
    band.piano(69, lands, -29, 6, 0, 0.6, 0.45)

    # Everybody, on one line each, and they all stop at once when it goes dark.
    on = lands + 0.55
    soon = at[min(2, n)]
    level = fader((on, -22), (at[1], -11), (soon, -7.5), (at[-2], -3), (end - 0.05, -1), (end, -2))
    mouth = slide((lands, 0.05), (soon, 0.3), (end, 0.95))
    goes = lambda dice: end - 0.04 + 0.05 * dice.random()
    voices = [
        line([(t, chord[k]) for t, chord in zip(at, chords)], singers,
             coming(on, at[1] + late), goes, sex, weight=weight, eases=eases, fades=0.12)
        for k, singers, late, sex, weight, eases in (
            (0, 13, 0.6, "m", 1, 0.7),
            (1, 12, 0.6, "m", 1, 0.7),
            (2, 13, 0.8, "f", 1, 0.7),
            (3, 20, 0, "f", 1.2, 0.6),
        )
    ]  # fmt: skip
    band.sing(voices, level, mouth, -17, spread=1, glide=0.1)
    band.dice += 1  # (And here.)
    for i, (low, tenor, alto, top) in enumerate(chords):
        a, b, last = at[i], at[i + 1], i == n - 1
        if i:
            swell = lambda t, a=a, b=b: (
                level(t) * ease((t - a + 0.05) / 0.12) * ease((b + 0.06 - t) / 0.1)
            )
            chord = [low, tenor, alto, top, top + 12]
            until = b if last else b + 0.05
            band.many(chord, EVERYONE, a - 0.05, until, swell, mouth, -26)
        for who, pitch, pan, db in (
            ("basses", low - 12, 0.2, -34),
            ("cellos", low, 0.35, -31),
            ("violas", alto, 0.1, -32),
            ("violins", top, -0.25, -30),
            ("violins", top + 12, -0.4, -33),
        ):
            if i == 0 and who != "violins":
                continue
            db += 9 * ((i + 0.5) / n - 0.8)
            levels = [(a, db - (1.5 if i else 12)), (b, db + 1.5)]
            stop, rings = (b - 0.02, 0.08) if last else (b, 0.12)
            eases = 0.09 if i else 0.6
            band.bow(who, pitch, max(a, on), stop, levels, pan, eases=eases, rings=rings)

    # The first beat in the film, but for the runners' feet: about 0.6 s, and always a whole
    # number of them to a chord. Four notes to each, climbing in sixes, so that it is always
    # reaching over the next one.
    dice = np.random.default_rng(27)
    beats = []
    for i in range(n):
        count = max(1, round((at[i + 1] - at[i]) / 0.61))
        long = (at[i + 1] - at[i]) / count
        beats += [(at[i] + (at[i + 1] - at[i]) * k / count, long, i) for k in range(count)]
    step = 0
    for k, (t, long, i) in enumerate(beats):
        u = (t - lands) / (end - lands)
        db = -29.5 + 9 * u
        low = chords[i][0]
        keys = [p for p in range(62, 100) if p % 12 in {q % 12 for q in chords[i]}]
        if k:
            band.piano(low - 12, t, db + 1, 0.8)
            band.pluck(low, t, db - 2, "cellos", 0.4)
        if i >= 2:
            band.pluck(low - 12, t, db - 1, "basses", 0.4)
        for z in range(4):
            pitch = keys[min(len(keys) - 1, int(2 + 9 * u) + step % 6)]
            step += 1
            much = -33.5 + 9 * u + (0 if z else 2) + dice.normal(0, 0.7)
            then = t + z * long / 4
            if k or z:
                play = band.piano if step % 2 else band.harp
                play(pitch, then, much, 0.8, (-0.45, 0.35, -0.2, 0.5)[z])
            if i >= 4:
                who = "violins" if pitch >= 67 else "violas"
                lower = pitch - 12 if pitch - 12 >= 55 else pitch
                band.short(who, lower, then, much + 3, (0.4, -0.3, 0.2, -0.4)[z])


def star(band, t, less, pan):
    """A star that has exploded: everybody at once, bright, on E and B, and gone in a second."""
    level = lambda at: (
        np.exp(-np.maximum(0, at - t) / 0.36)
        * ease((at - t + 0.012) / 0.03)
        * ease((t + 1.6 - at) / 0.4)
    )
    chord = [64, 71, 76, 83, 88]
    mouth = slide((0, 0.95))
    # (The same people each time: it is the same light.)
    band.many(chord, EVERYONE, t - 0.004, t + 1.6, level, mouth, -21.5 + less, 0.8, 0.5, seed=983)
    for pitch, db in ((88, -32), (95, -33)):
        band.strike("glockenspiel", pitch, t, 3.2, db + less, "piano", pan, 0.8, 0.6, rings=1)
    for pitch, db in ((76, -26), (83, -27), (88, -23), (95, -26), (100, -30)):
        band.harp(pitch, t, db + less, 3, pan, 0.8, 0.6)
    for pitch, db in ((64, -29), (76, -27), (88, -26), (95, -30)):
        band.piano(pitch, t, db + less, 3, pan, 0.8, 0.6)


def month(band, s):
    """Four notes up, for a door opening. And if a star explodes, the same light again later on."""
    for i, pitch in enumerate((78, 81, 86, 90) if s.nth else (76, 79, 84, 88)):
        t = s.starts + 0.045 * i
        band.harp(pitch, t, -26 + 1.5 * s.nth + 0.6 * i, 3, (-0.5, 0.4, -0.2, 0.6)[i], 0.6)
        band.piano(pitch, t, -27 + 1.5 * s.nth, 3)
    for i, t in enumerate(s.stars[:4]):
        star(band, t, -1.5 * i, (-0.35, 0.35)[i % 2])


# Who sings after the light comes back: after how long, who, from when to when, where, how loud.
MORNING = [
    (0.25, "meadowlark", 2.05, 3.75, -0.45, 0),
    (1.2, "thrush", 1.1, 2.9, 0.4, 0),
    (2.0, "meadowlark", 11.6, 13.3, 0.6, -3),
    (3.05, "thrush", 4.9, 6.9, -0.6, 0),
    (4.25, "robin", 7.9, 13.6, 0.15, -4),
    (5.55, "meadowlark", 20.95, 22.7, -0.2, -2),
]


def eclipse(band, s):
    """One day, alone. The others fly to it and are the black Sun, and all of it stops. Light."""
    a, b = s.gather
    bead = s.light[0][0]
    white = max(s.light, key=lambda one: (one[1], -one[0]))[0]
    end = s.next.ends
    day = s.stars[0] if s.stars else s.starts + 0.11
    band.piano(81, day, -20.5, 5, 0, 0.6, 0.45)
    band.harp(81, day, -23.5, 5, 0, 0.6, 0.45)
    band.harp(93, day, -31, 4, 0, cave=0.45)

    long = b - a
    beats = max(3, round(long / 0.5))
    x = np.linspace(0, 1, beats + 1)
    at = a + long * (1.35 * x - 0.35 * x**2)
    low = ((66, 69), (66, 72), (69, 74), (72, 74), (74, 78))
    high = (78, 81, 84, 86, 90)
    for i in range(beats):
        t, k = at[i], min(4, int(i / beats * 5))
        db = -25.5 + 9.5 * i / beats
        band.piano(42, t, db, 1)
        band.pluck(54, t, db - 1, "cellos", 0.5)
        band.pluck(42, t, db - 1, "basses", 0.5)
        for j, pitch in enumerate((low[k][0], low[k][1], high[k], low[k][1])):
            who = "violins" if pitch >= 67 else "violas"
            then = t + j * (at[i + 1] - t) / 4
            band.short(who, pitch, then, db + 2 + (0 if j else 2), (-0.4, 0.3, -0.2, 0.4)[j])
    level = fader((a, -24), (a + 0.5 * long, -9), (b - 0.03, 0))
    mouth = slide((a, 0.1), (b, 0.95))
    comes = coming(a, a + 0.7 * long)
    parts = [
        line([*zip((a, a + 0.3 * long, a + 0.6 * long, a + 0.85 * long), pitches)], singers, comes,
             b - 0.02, sex, fades=0.05)
        for pitches, singers, sex in (
            ((54, 54, 54, 54), 12, None),
            ((57, 57, 60, 60), 12, None),
            ((62, 62, 62, 62), 12, "m"),
            ((66, 69, 69, 69), 12, "f"),
            ((69, 72, 72, 74), 13, None),
            ((74, 74, 78, 78), 14, None),
            ((78, 81, 81, 84), 11, None),
        )
    ]  # fmt: skip
    band.sing(parts, level, mouth, -21.5)
    band.many([54, 57, 60, 62, 66, 69, 72, 74, 78], EVERYONE, a, b, level, mouth, -30)
    for who, pitch, pan, db in (
        ("basses", 42, 0.2, -28),
        ("cellos", 54, 0.35, -28),
        ("violas", 60, 0.1, -29),
        ("violas", 66, 0.1, -29),
        ("violins", 74, -0.3, -28),
        ("violins", 81, -0.4, -28),
        ("violins", 86, -0.4, -30),
    ):
        on = a + 0.1 * long
        levels = [(on, -50), (a + 0.55 * long, db - 9), (b - 0.05, db + 1)]
        band.bow(who, pitch, on, b - 0.02, levels, pan, eases=0.6, rings=0.06)
    near = lambda t: (
        EVERYONE * np.interp(t, [a - 0.1, a + 0.8 * long, b - 0.03, b + 0.1], [0.05, 1, 0.9, 0])
    )
    band.wings(a - 0.1, b + 0.1, near, -25, 0.25, 77, (-0.4, 0.2))
    band.breath(bead - 0.85, bead + 0.03, -33, out=False)

    # As much louder as it is lighter, until it is white.
    top = max(much for _, much in s.light)
    grows = [
        (t, -7.5 - 26.5 * (1 - (much / top) ** 0.42)) for t, much in s.light if bead < t <= white
    ]
    grows = fader((bead, -34), *grows)
    level = lambda t: grows(np.minimum(t, white))
    levels = [(bead, -2), (bead + 0.6, 0), (white, 2), (white + 1.4, -6)]
    notes = [(bead, 62), (white - 0.02, 71)]
    band.one(notes, bead, white + 1.4, -20, levels, mouth=0.9, eases=0.2, fades=0.9)
    stops = white - 0.07
    for pitch, pan, db in ((86, -0.4, -23), (93, 0.4, -28), (90, -0.2, -27)):
        levels = [(bead, -46), (bead + 0.5, db - 13), (white - 0.05, db - 3)]
        band.bow("violins", pitch, bead, stops, levels, pan, eases=0.25, rings=0.06)
    band.piano(93, bead, -27, 4, 0.1, 0.6, 0.3)
    band.harp(98, bead, -28, 4, -0.1, 0.6, 0.3)
    chord = [50, 54, 57, 62, 66, 69, 72, 74, 78, 81]
    mouth = slide((bead, 0.1), (white, 1))
    comes = coming(bead, white - 0.5)
    parts = [line([(bead, p)], 10, comes, white - 0.11, eases=0.5, fades=0.06) for p in chord]
    band.sing(parts, level, mouth, -14, spread=1)
    band.many(chord, EVERYONE, bead, white - 0.05, level, mouth, -21.5, 0.6)
    for who, pitch, pan, db in (
        ("basses", 38, 0.2, -23),
        ("cellos", 50, 0.35, -22),
        ("violas", 60, 0.1, -23),
        ("violas", 66, 0.1, -23),
        ("violins", 74, -0.25, -22),
        ("violins", 78, -0.3, -22),
    ):
        levels = [(bead + 0.4, -46), (white - 0.05, db - 3)]
        band.bow(who, pitch, bead + 0.4, stops, levels, pan, eases=0.5, rings=0.06)
    shape = [(0, 0), (0.8, 0.25), (1.58, 1), (1.62, 0)]
    band.strike("timpani roll", 38, white - 1.6, 1.62, -23, "low", 0, 0.4, 0, shape, 0.05, skip=3)

    # And G, for the first time since the film began, with everyone in it.
    level = fader(
        (white, -5.6), (white + 0.55, -5.6), (white + 1.4, -10), (white + 2.6, -12.5),
        (end - 0.4, -15.5), (end + 0.1, -24),
    )  # fmt: skip
    mouth = slide((white, 0.9), (white + 1.5, 0.75), (end, 0.2))
    comes = coming(white - 0.12, white)
    goes = lambda dice: white + 1 + (end - white - 0.9) * dice.random() ** 0.8
    chord = {43: 0.4, 50: 0.6, 55: 0.7, 59: 0.8, 62: 1, 67: 1.2, 71: 1.3, 74: 1.4, 79: 1.4, 83: 1.1}
    parts = [
        line([(white, p)], 18 if p >= 67 else 9, comes, goes, weight=1.15 if p >= 79 else 1,
             eases=0.05, fades=0.8)
        for p in chord
    ]  # fmt: skip
    band.sing(parts, level, mouth, -12, spread=1, far=0.4)
    band.many(list(chord.items()), EVERYONE, white - 0.05, end + 0.05, level, mouth, -19.5, 0.6)
    for who, pitch, pan, db in (
        ("basses", 31, 0.2, -19),
        ("basses", 43, 0.2, -21),
        ("cellos", 43, 0.4, -19),
        ("cellos", 50, 0.35, -20.5),
        ("cellos", 59, 0.3, -21.5),
        ("violas", 62, 0.15, -21),
        ("violas", 67, 0.1, -21),
        ("violins", 74, -0.25, -20.5),
        ("violins", 79, -0.35, -20),
        ("violins", 83, -0.45, -20),
        ("violins", 91, -0.4, -19.5),
        ("violins", 95, -0.35, -20.5),
        ("violins", 98, 0.35, -22),
    ):
        levels = [
            (white, db - 6.7), (white + 0.5, db - 6.2), (white + 1.4, db - 11),
            (end - 0.4, db - 15.5), (end + 0.1, -52),
        ]  # fmt: skip
        band.bow(who, pitch, white - 0.02, end + 0.1, levels, pan, eases=0.04, rings=0.4)
    for pitch in (43, 50, 55, 62, 67):
        band.horn(pitch, white + 0.004, white + 2, -28 if pitch == 67 else -26, "v4", 0.12)
    notes = [
        (79, -26), (83, -28), (43, -25), (74, -28), (86, -29), (31, -26),
        (71, -29), (67, -29), (62, -30), (50, -29), (55, -30), (59, -30),
    ]  # fmt: skip
    rolled(band, white, notes, 5, 0.002)
    band.drum(white + 0.006, -26, 31)
    when = [white - 0.4, white, white + 0.8, white + 1.2, white + 2.8]
    all_near = lambda t: EVERYONE * np.interp(t, when, [0.1, 0.6, 1, 0.7, 0])
    band.wings(white - 0.4, white + 2.8, all_near, -24, 0.22, 78)
    band.birdsong(white - 0.05, end + 1.2, -25.5, MORNING)
    # The light spreading: a harp, faster and faster.
    for i, pitch in enumerate((50, 57, 62, 66, 69, 72, 74, 78, 81, 84, 86, 90, 93, 96, 98)):
        t = white - (white - bead) * (1 - (i + 1) / 16) ** 1.35
        band.harp(pitch, t, -37 + 9 * i / 15, 1.6)


def born(band, s):
    """130 who were not here before: thirteen small new voices, ten birds each, above everybody."""
    a, b = s.born["from"], s.born["until"]
    pitches = (83, 81, 86, 88, 86, 91, 90, 93, 91, 95, 93, 98, 98)
    pans = (-0.7, 0.6, -0.3, 0.4, 0, 0.7, -0.5, 0.25, -0.15, 0.55, -0.6, 0.1, 0)
    count = max(3, min(13, round(s.born["birds"] / 10)))
    dice = np.random.default_rng(130)
    for i, pitch, pan in zip(range(count), pitches, pans):
        t = a + (b - a) * i / (count - 1)
        more = 2 if i < 3 else 0
        db = -22.5 + dice.normal(0, 1) + more
        band.strike("glockenspiel", pitch, t, 3, db, "piano", pan, 0.45, 0.15, rings=0.8)
        band.harp(pitch, t, -25 + more, 2, pan)
        sung = pitch - 12 if pitch > 86 else pitch
        band.one(
            [(t + 0.03, sung)], t + 0.02, min(s.ends + 0.5, t + 2.4), -30,
            [(t, 0), (t + 0.6, 0), (t + 2.4, -9)], "f5_long_straight", mouth=0.45, pan=pan,
            hall=0.5, cave=0.15, airy=1.4, shaking=5, unsteady=5, small=1.24, eases=0.08, fades=1,
        )  # fmt: skip


def last(band, s):
    """The tune, whole: nine notes, everybody, and the climb of the whole film under them.

    The hand waves on the fourth and on the seventh. And then home: D, C, D7, G.
    """
    a, end = s.starts, s.ends - 0.75
    first = s.waves[0] if s.waves else a + 2
    second = s.waves[1] if len(s.waves) > 1 else first + s.wave
    ninth = second + s.wave
    cell = first - a - 0.12
    t = [
        a + 0.12, a + 0.12 + 0.5 * cell, a + 0.12 + 0.68 * cell,
        first, first + 0.5 * (second - first), first + 0.67 * (second - first),
        second, second + 0.55 * s.wave, ninth,
    ]  # fmt: skip
    walk = [ninth + 0.32 * i for i in range(4)]
    level = fader(
        (a - 0.3, -8), (first, -3.5), (second, -2), (ninth, -1), (walk[3] + 0.25, -0.5),
        (end - 0.55, -5), (end - 0.05, -30),
    )  # fmt: skip
    mouth = slide((a, 0.4), (first, 0.8), (second, 0.95), (ninth, 1), (end, 0.7))
    alto = [64, 59, 62, 62, 64, 67, 67, 69, 69, 72, 72, 71]
    tenor = [55, 55, 55, 57, 60, 60, 62, 62, 66, 67, 69, 69]
    bass = [*(p + 12 for p in BASS[:8]), 50, 52, 54, 55]
    when = [*t[:8], *walk]
    parts = [
        line([*zip(t, TUNE)], 30, a - 0.05, end, "f", weight=1.25, fades=0.12),
        line(
            [(at, p - 12) for at, p in zip(t, TUNE)], 26, a - 0.05, end, "m", weight=1.1, fades=0.12
        ),
        line([*zip(when, alto)], 18, a - 0.05, end, "f", fades=0.12),
        line([*zip(when, tenor)], 17, a - 0.05, end, "m", fades=0.12),
        line([*zip(when, bass)], 18, a - 0.05, end, "m", fades=0.12),
    ]
    band.sing(parts, level, mouth, -14.5, spread=1, far=0.45, glide=0.1)

    lowest = [*BASS[:8], 38, 40, 42, 31]
    under_it = [*bass[:11], 43]
    inner = [*zip(tenor[:8], alto[:8]), (66, 69), (67, 72), (69, 72), (62, 71)]
    top = [*TUNE, 81, 81, 81]
    for i, (on, off) in enumerate(zip(when, [*when[1:], end])):
        final = i == len(when) - 1
        db = -24 + 2 * min(i, 8) / 8
        low, up, (x, y), high = lowest[i], under_it[i], inner[i], top[i]
        swell = lambda at, on=on, off=off, final=final: (
            level(at)
            * ease((at - on + 0.04) / 0.14)
            * (1 if final else ease((off + 0.12 - at) / 0.16))
        )
        chord = [low, up, x, y, high, high - 12]
        band.many(chord, EVERYONE, on - 0.04, off + (0 if final else 0.12), swell, mouth, -23, 0.55)
        for who, pitch, pan, much in (
            ("basses", low if low >= 31 else low + 12, 0.2, db),
            ("cellos", up, 0.35, db - 1),
            ("violas", x, 0.15, db - 2),
            ("violas", y, 0.05, db - 2),
        ):
            levels = [(on, much), (off, much + 0.5)]
            if final:
                levels = [
                    (on, much),
                    (on + 0.4, much + 0.5),
                    (end - 0.5, much - 4),
                    (end + 0.1, -48),
                ]
            band.bow(who, pitch, on, off, levels, pan, eases=0.07, rings=0.16)
        if i < 9:
            until = off if i < 8 else end
            for pitch, pan, much in ((high, -0.3, db), (high + 12, -0.42, db - 3)):
                levels = [(on, much), (until, much + 0.5)]
                if i == 8:
                    levels = [
                        (on, much), (walk[3] + 0.4, much + 1), (end - 0.5, much - 4),
                        (end + 0.1, -48),
                    ]  # fmt: skip
                band.bow("violins", pitch, on, until, levels, pan, eases=0.07, rings=0.16)
            band.piano(high, on, db + 1, until - on + 1.4)
            band.piano(high + 12, on, db - 4, until - on + 1.4)
        band.piano(low, on, db, off - on + 1)
        if off - on > 0.45 or i >= 8:
            band.piano(x, on + 0.004, db - 4, off - on + 1)
            band.piano(y, on + 0.006, db - 4, off - on + 1)
    band.piano(50, walk[3] + 0.004, -21, 4)
    band.piano(62, walk[3] + 0.006, -22, 4)
    band.horn(55, walk[3], end - 0.4, -25, "v2", 0.2)
    band.horn(62, walk[3], end - 0.4, -26, "v2", 0.2)
    band.drum(ninth, -23, 38)
    when = [a - 0.4, a + 0.6, s.fills[1], end - 1.5, end - 0.3]
    near = lambda at: EVERYONE * np.interp(at, when, [0.1, 0.8, 0.3, 0.15, 0])
    band.wings(a - 0.4, end, near, -28, 0.35, 91)


PLAYED = {
    one.__name__: one
    for one in (
        earth, hand, cow, scroll, church, runner, red, water, bomb, turn, month, eclipse, born, last
    )
}  # fmt: skip


# ---- All of it


def ride(story, long):
    """Each scene as loud as it should be, moved from one to the next while little is sounding."""
    points = [(0, SCENE["earth"])]
    for a, b in zip(story, story[1:]):
        if b.kind != "born":
            t = b.back[1] if b.back else b.starts
            points += [(t - 0.5, SCENE[a.kind]), (t + 0.3, SCENE[b.kind])]
    return loud(np.interp(np.arange(long) / SR, *zip(*points)))


def mix(film, story, band) -> np.ndarray:
    long = round(film["long"] * SR)
    out = np.zeros((long, 2), np.float32)
    while band.stretches:
        s = band.stretches.pop(0)
        for group, x in s.finish().items():
            out[s.first : s.first + s.long] += x * loud(GROUP[group]).astype(np.float32)
    out *= ride(story, long)[:, None].astype(np.float32)
    gain = loud(LOUD - loudness(out))
    for _ in range(3):
        done = out * gain * limit(out * gain, MOST)[:, None]
        off = loudness(done) - LOUD
        if abs(off) < 0.03:
            break
        gain *= loud(-off)
    return done


def write(path: str, x: np.ndarray) -> None:
    """As a WAV, with 24 bits to a sample."""
    whole = (np.clip(x.astype(float), -1, 1 - 2**-23) * 8388607).round().astype("<i4")
    with wave.open(path, "wb") as f:
        f.setnchannels(2)
        f.setsampwidth(3)
        f.setframerate(SR)
        f.writeframes(whole.reshape(-1, 1).view(np.uint8).reshape(-1, 4)[:, :3].tobytes())


if __name__ == "__main__":
    recordings.ready()
    cues = ["node", "--no-warnings", os.path.join(HERE, "cues.mjs")]
    film = json.loads(subprocess.run(cues, stdout=subprocess.PIPE, check=True).stdout)
    story = scenes(film)
    band = Band(stretches(film, story))
    for s in story:
        PLAYED[s.kind](band, s)
        print(f"{s.starts:6.1f}  {s.kind}", flush=True)
    done = mix(film, story, band)
    kept = os.path.join(KEPT, "2026.wav")
    write(kept, done)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    said = "-c:a aac -b:a 256k -movflags +faststart".split()
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", kept, *said, OUT], check=True)
    top = 20 * np.log10(peaks(done).max())
    print(f"{len(done) / SR:.1f} s, {loudness(done):.1f} LUFS, and at most {top:.1f} dB")
