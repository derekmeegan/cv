"""Everybody who plays in the music of the film of the year, for score.py to write for.

The instruments are recordings of single notes, sped up or slowed down a little to be the
note that is wanted. The singers are not recordings any more: how loud each overtone of a
voice is, how it shakes and how much breath is in it were measured from held notes, and are
sung again from that, on any note and for as long as it takes. Everybody at once really is
8,300 voices, added one by one. And wings are a puff of noise for each beat of each bird.

A pitch is a number: 60 is the middle C of a piano, 69 the A above it that orchestras tune
to, and one more is one key up. Loudness is in decibels, 0 being far too loud. When is
always in seconds of the film.
"""

import functools
import json
import os
from concurrent.futures import ThreadPoolExecutor

import numba
import numpy as np
import pyworld
from scipy import fft, signal
from scipy.ndimage import minimum_filter1d

from recordings import KEPT, SR, table

EVERYONE = 8300
GROUPS = ("piano", "strings", "voices", "wings", "low")
HANDS = ThreadPoolExecutor(max(1, os.cpu_count() // 2))
quick = numba.njit(nogil=True, fastmath=True, cache=True)


def loud(db):
    return 10 ** (np.asarray(db) / 20)


def hertz(pitch):
    return 440 * 2 ** ((np.asarray(pitch, float) - 69) / 12)


def ease(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def sides(pan):
    """How much of it is left and right, for a place from -1 to 1."""
    angle = (pan + 1) * np.pi / 4
    return np.cos(angle) * 2**0.5, np.sin(angle) * 2**0.5


def smooth(x, over: int):
    k = np.hanning(over)[1:-1]
    side = (over - 2) // 2
    return np.convolve(np.pad(x, (side, side), mode="edge"), k / k.sum(), "valid")


class Stretch:
    """A piece of the film with no silence in it. Not even an echo gets out of it into the next."""

    def __init__(self, starts: float, ends: float, fades: float):
        self.starts, self.ends, self.fades = starts, ends, fades
        self.first = round(starts * SR)
        self.long = round(ends * SR) - self.first
        blank = lambda: {g: np.zeros((self.long, 2), np.float32) for g in GROUPS}
        self.dry, self.hall, self.cave = blank(), blank(), blank()

    def finish(self) -> dict[str, np.ndarray]:
        """With the rooms it is in; and shut."""
        out = {}
        for g in GROUPS:
            x = self.dry[g]
            for sent, room in ((self.hall[g], hall()), (self.cave[g], cave())):
                if np.abs(sent).max() > 1e-7:
                    x = x + echo(sent, room)
            if g == "voices":
                x = dip(x, 950, 2.2, 0.8)
            elif g in ("low", "piano"):
                x = signal.sosfilt(signal.butter(2, 32, "high", fs=SR, output="sos"), x, axis=0)
            n = int(self.fades * SR)
            x[-n:] *= np.cos(np.linspace(0, np.pi / 2, n))[:, None] ** 2
            out[g] = x.astype(np.float32)
        return out


# ---- Instruments


@functools.cache
def kept(name: str) -> tuple[np.ndarray, list[dict]]:
    with open(os.path.join(KEPT, f"{name}.json")) as f:
        return np.load(os.path.join(KEPT, f"{name}.npy"), mmap_mode="r"), json.load(f)


def nearest(name: str, pitch: float, layer: str | None = None) -> dict:
    notes = kept(name)[1]
    some = [n for n in notes if layer in (None, n["layer"])]
    return min(some or notes, key=lambda n: abs(n["pitch"] - pitch))


@quick
def play(
    dry, hall, cave, sound, first, long, speed, at, n, shape, left, right, to_hall, to_cave, soft
):
    """A recording at some speed, under a shape that has a point for each millisecond."""
    l = r = 0.0
    for i in range(n):
        x = i * speed
        j = int(x)
        f = x - j
        o = at + i
        if j + 3 >= long or o >= dry.shape[0]:
            break
        k = i // 48
        e = shape[k] + (shape[min(k + 1, len(shape) - 1)] - shape[k]) * ((i - k * 48) / 48)
        a = first + j
        for c in range(2):
            y0 = float(sound[a - 1, c] if j > 0 else sound[a, c])
            y1, y2, y3 = float(sound[a, c]), float(sound[a + 1, c]), float(sound[a + 2, c])
            y = y1 + 0.5 * f * (
                y2 - y0 + f * (2 * y0 - 5 * y1 + 4 * y2 - y3 + f * (3 * (y1 - y2) + y3 - y0))
            )
            if c == 0:
                l += soft * (y - l)
            else:
                r += soft * (y - r)
        if o >= 0:
            for c, v in ((0, l * e * left), (1, r * e * right)):
                dry[o, c] += v
                hall[o, c] += v * to_hall
                cave[o, c] += v * to_cave


# ---- Singers


class Take:
    """One held note of one singer: its colour every 5 ms, and how it shakes and drifts."""

    def __init__(self, file: str, pitch, colour, breath):
        self.singer, *_, self.vowel = file.split("_")
        self.coded, self.breathy = colour, breath
        middle = np.median(pitch)
        self.pitch = round(69 + 12 * np.log2(middle / 440), 2)
        cents = 1200 * np.log2(pitch.astype(float) / middle)
        slow = smooth(cents, 103)
        self.shakes = np.clip(cents - slow, -150, 150)
        self.drifts = np.clip(slow - np.median(slow), -40, 40)
        self.much = self.shakes.std() + 1e-6
        self.long = len(pitch)

    @functools.cached_property
    def colour(self):
        return pyworld.decode_spectral_envelope(self.coded.astype(float), SR, 2048)

    @functools.cached_property
    def breath(self):
        return pyworld.decode_aperiodicity(self.breathy.astype(float), SR, 2048)

    @functools.cached_property
    def small(self):
        """The colour every 10 ms and up to 11 kHz, which is enough for one voice in a choir."""
        return np.sqrt(self.colour[::2, :470]).astype(np.float32)


@functools.cache
def takes() -> tuple[list[Take], dict[str, Take]]:
    """Those who sing together, and those who can be heard alone."""
    said = table()
    z = np.load(os.path.join(KEPT, "singers.npz"))
    every = [
        Take(file, *(z[f"{i} {part}"] for part in ("pitch", "colour", "breath")))
        for i, (file, _, _) in enumerate(said["takes"])
    ]
    # (Alone, the first note in the recording, if there are more in it.)
    alone = {}
    for (file, _, _), take in sorted(zip(said["takes"], every), key=lambda one: one[0][1]):
        alone.setdefault(file, take)
    return every[: said["together"]], alone


@quick
def overtones(colour, frame, pitch, shift, count, out):
    """How loud each overtone is, every 10 ms, in a voice of this colour on this note."""
    for j in range(len(pitch)):
        total = 0.0
        for k in range(count):
            f = (k + 1) * pitch[j]
            x = f / shift / (48000 / 2048)
            i = int(x)
            if i + 1 >= colour.shape[1] or f > 10500:
                out[j, k] = 0
                continue
            c = colour[frame[j]]
            out[j, k] = c[i] + (c[i + 1] - c[i]) * (x - i)
            total += out[j, k] ** 2
        out[j] /= np.sqrt(total + 1e-20)


@quick
def tone(out, pitch, tones, level, phase):
    """All of the overtones of a voice, added up."""
    for k in range(tones.shape[1]):
        c, s = np.cos(phase[k]), np.sin(phase[k])
        for j in range(len(pitch) - 1):
            a, b = tones[j, k] * level[j], tones[j + 1, k] * level[j + 1]
            if a < 1e-6 and b < 1e-6:
                continue
            for u in range(4):
                turn = 2 * np.pi * (k + 1) * (pitch[j] + (pitch[j + 1] - pitch[j]) * (u + 0.5) / 4)
                cw, sw = np.cos(turn / 48000), np.sin(turn / 48000)
                for i in range(120):
                    out[j * 480 + u * 120 + i] += (a + (b - a) * (u * 120 + i) / 480) * c
                    c, s = c * cw - s * sw, c * sw + s * cw
                r = 1.5 - 0.5 * (c * c + s * s)
                c *= r
                s *= r


@quick
def place(dry, hall, cave, y, at, late_left, late_right, left, right, near, to_hall, to_cave):
    """One voice somewhere in the room: duller if it is further away."""
    z = 0.0
    for i in range(len(y)):
        z += near * (y[i] - z)
        for c, o, v in ((0, at + i + late_left, z * left), (1, at + i + late_right, z * right)):
            if 0 <= o < dry.shape[0]:
                dry[o, c] += v
                hall[o, c] += v * to_hall
                cave[o, c] += v * to_cave


def tune(notes: list, t, glide: float):
    """The pitch at each moment, sliding into each note just as it is due."""
    out = np.full(len(t), float(notes[0][1]))
    for (_, a), (when, b) in zip(notes, notes[1:]):
        long = glide * (1 + 0.045 * abs(b - a))
        out += (b - a) * ease((t - (when - 0.7 * long)) / long)
    return out


def there_and_back(n: int, long: int, start: int):
    """Through a recording that is too short, forwards and backwards."""
    i = (np.arange(n) + start) % (2 * (long - 1))
    return np.where(i < long, i, 2 * (long - 1) - i)


def voice(notes, start, stop, level, mouth, dice, sex, shaking, glide, bright):
    """One of a choir."""
    together = takes()[0]
    middle = np.mean([pitch for _, pitch in notes])
    if not sex:
        sex = "f" if middle >= 62 or (middle >= 57 and dice.random() < 0.5) else "m"
    names = sorted({one.singer for one in together if one.singer[0] == sex})
    singer = names[dice.integers(len(names))]

    def singing(vowel):
        some = [one for one in together if one.singer == singer]
        some = next(x for v in (vowel, "o", "a") if (x := [one for one in some if one.vowel == v]))
        return min(some, key=lambda one: abs(one.pitch - middle) + dice.random() * 2)

    oo, ah = singing("u"), singing("a")
    n = int(np.ceil((stop - start) * SR / 480)) + 1
    t = start + np.arange(n) * 0.01

    def frames(take):
        long = min(take.long // 2 - 2, len(take.small) - 1, len(take.shakes[::2]) - 1)
        return there_and_back(n, long, dice.integers(0, max(1, long)))

    i, j = frames(oo), frames(ah)
    cents = oo.shakes[::2][i] * min(1, shaking / oo.much) + 0.35 * oo.drifts[::2][i]
    pitch = hertz(tune(notes, t, glide)) * 2 ** ((cents + dice.normal(0, 6)) / 1200)
    shift = 2 ** dice.normal(0, 0.055)
    count = int(min(64, max(4, 9500 / pitch.min())))
    tones, open_ = np.zeros((n, count)), np.zeros((n, count))
    overtones(oo.small, i, pitch, shift, count, tones)
    w = mouth(t)[:, None]
    if w.max() > 0:
        overtones(ah.small, j, pitch, shift, count, open_)
        tones = np.exp((1 - w) * np.log(tones + 1e-5) + w * np.log(open_ + 1e-5))
        tones /= np.sqrt((tones**2).sum(1))[:, None]
    tones = tones * np.arange(1, count + 1)[None, :] ** (bright / 6.02)
    y = np.zeros(n * 480)
    tone(y, pitch, tones, level(t).astype(float), dice.uniform(0, 2 * np.pi, count))
    return y


@functools.cache
def averages() -> dict[str, np.ndarray]:
    """What all the women, and all the men, sound like on average on oo and on ah, every 20 Hz."""
    out = {}
    for sex in "fm":
        for vowel in "ua":
            some = [t for t in takes()[0] if t.singer[0] == sex and t.vowel == vowel]
            logs = [np.log(t.small.mean(0) + 1e-9) for t in some]
            mean = np.exp(np.mean([x - x[10:60].mean() for x in logs], 0))
            y = np.interp(np.arange(600) * 20.0, np.arange(len(mean)) * SR / 2048, mean)
            out[sex + vowel] = y / np.sqrt((y[10:200] ** 2).mean())
    return out


LOOP = 2**18


@quick
def crowd(oo, ah, pitch, rate, depth, pan, late, level, dull, on_oo, on_ah, phase):
    """Each voice's overtones, and what its shaking does to them, put straight into the spectrum."""
    for v in range(len(pitch)):
        left, right = np.cos(pan[v]) * level[v], np.sin(pan[v]) * level[v]
        for k in range(1, int(min(26, 6500 / pitch[v])) + 1):
            f = pitch[v] * k
            i = int(f / 20)
            far = 1 / (1 + (f / dull[v]) ** 2)
            b = min(f * depth[v] / rate[v], 3.5)
            sizes = (
                1 - b * b / 4 + b**4 / 64 - b**6 / 2304,
                b / 2 - b**3 / 16 + b**5 / 384 - b**7 / 18432,
                b * b / 8 - b**4 / 96 + b**6 / 3072,
                b**3 / 48 - b**5 / 768 + b**7 / 30720,
            )
            for m in range(-3, 4):
                g = f + m * rate[v]
                at = int(g / (48000 / LOOP) + 0.5)
                if at <= 0 or at >= oo.shape[1]:
                    continue
                a = phase[v] * k * 7.13 + k * k * 1.7 + m * phase[v] * 3.3
                if m < 0 and m % 2:
                    a += 3.14159
                x = sizes[abs(m)] * far * np.exp(1j * a)
                y = x * np.exp(2j * np.pi * g * late[v])
                oo[0, at] += x * left * on_oo[i]
                oo[1, at] += y * right * on_oo[i]
                ah[0, at] += x * left * on_ah[i]
                ah[1, at] += y * right * on_ah[i]


# ---- Wings


@functools.cache
def puffs() -> np.ndarray:
    """Forty ways for one beat of a wing to sound."""
    dice = np.random.default_rng(5)
    out = np.zeros((40, int(SR * 0.075)))
    for one in out:
        n = int(SR * dice.uniform(0.045, 0.075))
        x = dice.normal(0, 1, n + 800)
        f = dice.uniform(420, 900)
        band = [f * 0.55, min(3600, f * dice.uniform(2.2, 3.6))]
        x = signal.sosfilt(signal.butter(2, band, "band", fs=SR, output="sos"), x)[800:]
        t = np.arange(n) / n
        x *= np.minimum(1, t / 0.16) ** 1.5 * np.exp(-3.4 * np.maximum(0, t - 0.16))
        x *= ease((1 - t) / 0.2)
        one[:n] = x / np.sqrt((x**2).sum() / SR / 0.05)
    return out


@quick
def beat(dry, hall, sounds, at, which, left, right, to_hall):
    for j in range(len(at)):
        for i in range(sounds.shape[1]):
            o = at[j] + i
            if 0 <= o < dry.shape[0]:
                for c, v in ((0, left[j]), (1, right[j])):
                    dry[o, c] += sounds[which[j], i] * v
                    hall[o, c] += sounds[which[j], i] * v * to_hall


@functools.cache
def birdsong() -> dict[str, np.ndarray]:
    z = np.load(os.path.join(KEPT, "birds.npz"))
    return {name: z[name] for name in z.files}


# ---- Rooms


def room(lasts: dict[int, float], late: float, long: float, seed: int, early: float, dull: float):
    """An echo: noise that dies away, sooner the higher it is, after a few walls nearer by."""
    dice = np.random.default_rng(seed)
    n = int(long * SR)
    t = np.arange(n) / SR
    f = fft.rfftfreq(n, 1 / SR)
    noise = fft.rfft(dice.normal(0, 1, (2, n)), axis=1)
    y = np.zeros((2, n))
    at = sorted(lasts)
    edges = [0, *(np.sqrt(a * b) for a, b in zip(at, at[1:])), SR / 2]
    for k, lo, hi in zip(at, edges, edges[1:]):
        band = 1 - ease((f - hi * 0.84) / (hi * 0.32))
        if lo:
            band *= ease((f - lo * 0.84) / (lo * 0.32 + 1e-9))
        y += fft.irfft(noise * band, n, axis=1) * np.exp(-6.91 * t / lasts[k])
    y *= ease(t / 0.045) * (1 - np.exp(-t / 0.02))
    late = int(late * SR)
    out = np.zeros((n + late, 2))
    out[late:] = y.T
    walls = np.zeros_like(out)
    for _ in range(26):
        d = 0.007 + 0.075 * dice.random() ** 1.2
        side = dice.integers(2)
        walls[int(d * SR), side] += (1 if dice.random() < 0.5 else -1) * 0.9 * np.exp(-d / 0.035)
    walls = signal.sosfilt(signal.butter(1, dull, fs=SR, output="sos"), walls, axis=0)
    same = lambda x: x / np.sqrt((x**2).sum(0).mean())
    return same(same(out) + 0.42 * early * same(walls)).astype(np.float32)


@functools.cache
def hall():
    lasts = {90: 2.1, 250: 2.5, 700: 2.4, 1600: 2.1, 3500: 1.6, 7000: 1.0}
    return room(lasts, 0.022, 3.6, 1, 1.0, 9000)


@functools.cache
def cave():
    lasts = {90: 3.0, 250: 4.8, 700: 4.6, 1600: 3.3, 3500: 1.7, 7000: 0.7}
    return room(lasts, 0.05, 6.5, 2, 0.5, 4000)


def echo(x, room):
    n = fft.next_fast_len(len(x) + len(room) - 1, real=True)
    both = fft.rfft(x, n, axis=0, workers=2) * fft.rfft(room, n, axis=0, workers=2)
    return fft.irfft(both, n, axis=0, workers=2)[: len(x)]


def dip(x, at: float, by: float, width: float):
    """A little less of what is around one pitch."""
    a = 10 ** (-by / 40)
    w = 2 * np.pi * at / SR
    q = np.sin(w) / (2 * width)
    b0 = 1 + q / a
    b = np.array([1 + q * a, -2 * np.cos(w), 1 - q * a]) / b0
    return signal.lfilter(b, [1, -2 * np.cos(w) / b0, (1 - q / a) / b0], x, axis=0)


# ---- And how loud it all is


def loudness(x) -> float:
    """In LUFS, which is how anyone who plays it back will measure it."""
    ears = [
        [
            1.53512485958697,
            -2.69169618940638,
            1.19839281085285,
            1,
            -1.69065929318241,
            0.73248077421585,
        ],
        [1, -2, 1, 1, -1.99004745483398, 0.99007225036621],
    ]
    power = (signal.sosfilt(np.array(ears), x.astype(float), axis=0) ** 2).sum(1)
    so_far = np.concatenate([[0], np.cumsum(power)])
    at = np.arange(0, len(x) - int(0.4 * SR) + 1, int(0.1 * SR))
    each = -0.691 + 10 * np.log10((so_far[at + int(0.4 * SR)] - so_far[at]) / int(0.4 * SR) + 1e-12)
    mean = lambda v: 10 * np.log10(np.mean(10 ** (v / 10)))
    each = each[each > -70]
    return float(mean(each[each > mean(each) - 10]))


def peaks(x):
    """The loudest it gets, between the samples too."""
    between = np.abs(signal.resample_poly(x, 4, 1, axis=0)).max(1)
    return np.maximum(between.reshape(-1, 4).max(1), np.abs(x).max(1))


@numba.njit(cache=True)
def let_go(gain, slow):
    out = gain.copy()
    now = 1.0
    for i in range(len(gain)):
        now = min(gain[i], 1 - (1 - now) * slow)
        out[i] = now
    return out


def held_down(x, under: float, ahead: float, lasts: float):
    """How much to turn it down, moment by moment, so that nothing is over so many decibels."""
    need = np.minimum(1, loud(under) / np.maximum(peaks(x), 1e-9))
    n = int(ahead * SR)
    gain = let_go(minimum_filter1d(need, 2 * n + 1), np.exp(-1 / (lasts * SR)))
    k = np.hanning(n + 2)[1:-1]
    gain = np.pad(gain, (n // 2, n - 1 - n // 2), mode="edge")
    return np.minimum(np.convolve(gain, k / k.sum(), "valid"), 1)


def limit(x, under: float):
    """A slow hand for most of it, and a quick one for what is left."""
    slow = held_down(x, under + 1.2, 0.03, 0.5)
    return slow * held_down(x * slow[:, None], under, 0.004, 0.12)


# ---- The band


class Band:
    """Everyone who plays, in the stretches of film they play in."""

    def __init__(self, stretches: list[Stretch]):
        self.stretches = stretches
        # For everything left to chance, so that it comes out the same every time.
        self.dice = 0

    def during(self, t: float) -> Stretch:
        return next((s for s in self.stretches if t < s.ends), self.stretches[-1])

    def strike(
        self,
        name,
        pitch,
        t,
        lasts,
        db,
        group="strings",
        pan=0.0,
        hall=0.25,
        cave=0.0,
        shape=None,
        rings=0.25,
        layer=None,
        skip=0.0,
        soft=1.0,
    ):
        """One note of anything that is hit, or plucked, or blown."""
        note = nearest(name, pitch, layer)
        speed = float(2 ** ((pitch - note["pitch"]) / 12))
        skip = int(skip * SR)
        n = int((lasts + rings) * SR)
        most = int((note["long"] - skip - 4) / speed)
        ms = np.arange(min(n, most) // 48 + 2) / 1000
        shape = shape or [(0, 0), (0.004, 1), (lasts, 1), (lasts + rings, 0)]
        e = np.interp(ms, *zip(*shape)).astype(np.float32)
        if most < n:
            fades = min(len(e), 400)
            e[-fades:] *= np.linspace(1, 0, fades) ** 1.5
        e[-4:] *= np.linspace(1, 0, 4)
        left, right = sides(pan)
        level = loud(db) / (note["loud"] * 32768)
        s = self.during(t)
        play(
            s.dry[group], s.hall[group], s.cave[group], kept(name)[0], note["first"] + skip,
            note["long"] - skip, speed, round(t * SR) - s.first, min(n, most), e,
            float(level * left), float(level * right), float(hall), float(cave), float(soft),
        )  # fmt: skip

    def piano(self, pitch, t, db, lasts=4.0, pan=None, hall=0.28, cave=0.0):
        pan = np.clip((pitch - 64) / 60, -0.5, 0.5) if pan is None else pan
        layer, group = "forte" if db > -19 else "mezzo", "piano" if pitch >= 43 else "low"
        self.strike("piano", pitch, t, lasts, db, group, pan, hall, cave, rings=0.5, layer=layer)

    def harp(self, pitch, t, db, lasts=3.0, pan=None, hall=0.4, cave=0.0):
        pan = np.clip((pitch - 70) / 50, -0.6, 0.6) if pan is None else pan
        self.strike("harp", pitch, t, lasts, db, "strings", pan, hall, cave, rings=0.8)

    def pluck(self, pitch, t, db, who=None, lasts=1.2, pan=None, hall=0.35):
        pan = np.clip((67 - pitch) / 70, -0.5, 0.5) if pan is None else pan
        low = ("cellos" if pitch >= 40 else "basses") if pitch < 57 else "violas"
        who, group = who or ("violins" if pitch >= 69 else low), "strings" if pitch >= 43 else "low"
        self.strike(f"{who} plucked", pitch, t, lasts, db, group, pan, hall, rings=0.3)

    def short(self, who, pitch, t, db, pan, lasts=0.1, rings=0.08, hall=0.3):
        """One short bow, bounced off the string."""
        self.strike(f"{who} short", pitch, t, lasts, db, "strings", pan, hall, rings=rings)

    def horn(self, pitch, t, until, db, layer="v3", eases=0.06):
        d = until - t
        shape = [(0, 0), (eases, 0.85), (min(1.2, d * 0.4), 1.1), (d - 0.25, 0.6), (d + 0.3, 0)]
        self.strike(
            "horn", pitch, t, d, db, "strings", -0.15, 0.5, shape=shape, rings=0.35, layer=layer
        )

    def drum(self, t, db, pitch=33):
        self.strike("timpani", pitch, t, 2.6, db, "low", hall=0.45, rings=0.6)
        self.strike("bass drum", 35, t, 1.2, db - 3, "low", hall=0.5, rings=0.2)

    def bow(self, who, pitch, start, stop, levels, pan=0.0, hall=0.35, eases=0.12, rings=0.35):
        """A section holding a note, as loud as [(second, dB), ...] says.

        There is a quiet recording of it and a loud one, and what is heard is somewhere between
        them. None lasts more than ten seconds, so a long note is handed over from one to another.
        """
        group = "low" if who == "basses" else "strings"
        s = self.during(start)
        left, right = sides(pan)
        both = []
        for layer in ("quiet", "loud"):
            note = nearest(who, pitch, layer)
            both.append((note, float(2 ** ((pitch - note["pitch"]) / 12))))
        good = min(9, *((note["until"] - note["going"]) / SR / v - 0.5 for note, v in both))
        t = start
        while t < stop - 1e-3:
            end = min(stop, t + good)
            begins, ends = t == start, end >= stop - 1e-3
            a, r = eases if begins else 0.5, rings if ends else 0.5
            n = int((end - t + r) * SR)
            ms = np.arange(n // 48 + 2) / 1000
            level = np.interp(t + ms, *zip(*levels))
            shape = ease(ms / a) * ease((end - t + r - ms) / r)
            if not begins:
                shape = np.where(ms < a, np.sqrt(ease(ms / a)), shape)
            force = np.clip((level + 27) / 14, 0, 1)
            for (note, speed), much in zip(both, (1 - force, force)):
                e = (loud(level) * shape * np.sqrt(much)).astype(np.float32)
                if e.max() < 1e-5:
                    continue
                g = 1 / (note["loud"] * 32768)
                play(
                    s.dry[group], s.hall[group], s.cave[group], kept(who)[0],
                    note["first"] + note["going"], note["long"] - note["going"], speed,
                    round(t * SR) - s.first, n, e, float(g * left), float(g * right),
                    float(hall), 0.0, 1.0,
                )  # fmt: skip
            t = end

    def sing(
        self,
        parts,
        level,
        mouth,
        db,
        spread=0.85,
        hall=0.6,
        cave=0.0,
        shaking=36.0,
        far=0.5,
        glide=0.13,
        loose=0.05,
        bright=1.5,
    ):
        """A choir. Each part is from line(), in score.py, and all of them come and go alone."""
        self.dice += 1
        seed = 1000 + self.dice
        first = min(p["comes"](np.random.default_rng(0)) for p in parts)
        s = self.during(max(first, 0))
        many = sum(p["weight"] ** 2 * p["singers"] for p in parts)
        each = loud(db) / np.sqrt(max(1, many))

        def one(job):
            i, k = job
            part, dice = parts[i], np.random.default_rng([seed, i, k])
            late = dice.normal(0, loose)
            on, off = part["comes"](dice), part["goes"](dice)
            if off - on < 0.12:
                return None
            eases = part["eases"] * dice.uniform(0.7, 1.5)
            fades = part["fades"] * dice.uniform(0.7, 1.4)
            start, stop = max(s.starts, on), min(off + fades, s.ends)
            if stop - start < 0.1:
                return None
            notes = [(t + (late if j else 0), pitch) for j, (t, pitch) in enumerate(part["notes"])]
            loudly = part["level"] or level
            mine = lambda t: loudly(t) * ease((t - on) / eases) * ease((off + fades - t) / fades)
            slides = glide * dice.uniform(0.8, 1.3)
            y = voice(notes, start, stop, mine, mouth, dice, part["sex"], shaking, slides, bright)
            pan = np.clip(part["pan"] + dice.uniform(-1, 1) * spread, -1, 1)
            away = dice.random() * far
            g = each * part["weight"] * dice.uniform(0.8, 1.2) * (1 - 0.35 * away)
            late = int(max(0, pan) * 24), int(max(0, -pan) * 24)
            left, right = (float(g * v) for v in sides(pan))
            return y, start, late, left, right, 1 - 0.62 * away, hall * (1 + 0.6 * away)

        jobs = [(i, k) for i, p in enumerate(parts) for k in range(p["singers"])]
        for done in HANDS.map(one, jobs):
            if done:
                y, start, late, left, right, near, to_hall = done
                at = int(start * SR) - s.first
                place(
                    s.dry["voices"], s.hall["voices"], s.cave["voices"], y, at, *late,
                    left, right, float(near), float(to_hall), float(cave),
                )  # fmt: skip

    def many(self, chord, how_many, start, stop, level, mouth, db, hall=0.5, cave=0.0, seed=None):
        """Thousands of voices, spread over a chord: pitches, or [(pitch, how much of it), ...]."""
        self.dice += seed is None
        dice = np.random.default_rng(self.dice if seed is None else seed)
        chord = np.array([(c, 1) if np.isscalar(c) else c for c in chord], float)
        chosen = dice.choice(len(chord), how_many, p=chord[:, 1] / chord[:, 1].sum())
        pitches = chord[chosen, 0]
        women = (pitches >= 62) | ((pitches >= 57) & (dice.random(how_many) < 0.5))
        spectra = np.zeros((2, 2, LOOP // 2 + 1), complex)
        for sex, some in (("f", pitches[women]), ("m", pitches[~women])):
            n = len(some)
            if n:
                away = dice.random(n)
                crowd(
                    *spectra,
                    hertz(some + dice.normal(0, 0.14, n)),
                    dice.uniform(4.6, 6.6, n),
                    dice.uniform(0.002, 0.013, n),
                    np.pi / 4 * (1 + dice.uniform(-1, 1, n)),
                    dice.uniform(-0.018, 0.018, n),
                    1 - 0.6 * away,
                    1200 + 5200 * (1 - away) ** 2,
                    averages()[sex + "u"],
                    averages()[sex + "a"],
                    dice.uniform(0, 2000 * np.pi, n),
                )
        oo, ah = (fft.irfft(x, LOOP, axis=1, workers=2).T for x in spectra)
        s = self.during(start)
        start, stop = max(start, s.starts), min(stop, s.ends)
        if stop - start < 0.05:
            return
        n = int((stop - start) * SR)
        ten = start + np.arange(0, n + 480, 480) / SR
        fine = np.arange(n) / 480
        e = np.interp(fine, np.arange(len(ten)), level(ten))[:, None]
        w = np.interp(fine, np.arange(len(ten)), mouth(ten))[:, None]
        i = (np.arange(n) + int(dice.integers(LOOP))) % LOOP
        same = lambda x: x[i] / np.sqrt((x**2).mean())
        y = (same(oo) * np.sqrt(1 - w) + same(ah) * np.sqrt(w)) * e * loud(db)
        edge = min(n // 2, 960)
        y[:edge] *= np.linspace(0, 1, edge)[:, None]
        y[-edge:] *= np.linspace(1, 0, edge)[:, None]
        self.put(s, "voices", y, start, hall, cave)

    def put(self, s: Stretch, group, y, start, hall, cave=0.0):
        at = int(start * SR) - s.first
        y = y[: s.long - at].astype(np.float32)
        for bus, much in ((s.dry, 1), (s.hall, hall), (s.cave, cave)):
            if much:
                bus[group][at : at + len(y)] += y * much

    def one(
        self,
        notes,
        start,
        stop,
        db,
        levels=((0, 0),),
        who="m5_long_pp",
        mouth=0.6,
        pan=0.0,
        hall=0.45,
        cave=0.3,
        airy=1.5,
        shaking=16.0,
        unsteady=9.0,
        small=1.0,
        eases=0.11,
        fades=0.8,
    ):
        """Somebody singing alone, close by: so with breath, and never quite steady."""
        dice = np.random.default_rng(self.dice)
        self.dice += 1
        level = lambda t: loud(np.interp(t, *zip(*levels)))
        mouth = mouth if callable(mouth) else lambda t, much=mouth: np.full(len(t), much)
        oo, ah = (takes()[1][f"{who}_{vowel}"] for vowel in "ua")
        n = int((stop - start) / 0.005) + 1
        t = start + np.arange(n) * 0.005
        i = 2 + there_and_back(n, oo.long - 4, dice.integers(0, 40))
        j = 2 + there_and_back(n, ah.long - 4, 0)

        # It starts to shake when a note has been held for a while, and each is reached from below.
        shakes = np.full(n, 0.35)
        for (on, _), (off, _) in zip(notes, [*notes[1:], (stop, 0)]):
            during = (t >= on) & (t < off)
            shakes[during] = 0.3 + 0.7 * ease((t[during] - on - 0.25) / 0.9)
        wander = lambda every: np.interp(
            np.arange(n) / every, np.arange(n // every + 3), dice.normal(0, 1, n // every + 3)
        )
        wobble = unsteady * wander(24) + 0.35 * unsteady * wander(5)
        for on, _ in notes:
            wobble -= 4.2 * unsteady * np.exp(-np.maximum(0, t - on) / 0.07) * (t >= on)
        cents = oo.shakes[i] * min(1.4, shaking / oo.much) * smooth(shakes, 43)
        cents = cents + 0.5 * oo.drifts[i] + wobble
        pitch = hertz(tune(notes, t, 0.13)) * 2 ** (cents / 1200)

        w = np.clip(mouth(t), 0, 1)[:, None]
        a, b = oo.colour[i], ah.colour[j]
        b = b * (oo.colour[i].sum(1).mean() / b.sum(1).mean())
        colour = np.exp((1 - w) * np.log(a + 1e-16) + w * np.log(b + 1e-16))
        breath = (1 - w) * oo.breath[i] + w * ah.breath[j]
        if small != 1:
            q = np.arange(1025) / small
            k = np.minimum(q.astype(int), 1023)
            f = np.minimum(q - k, 1)
            colour, breath = (x[:, k] * (1 - f) + x[:, k + 1] * f for x in (colour, breath))
        colour /= smooth(np.sqrt(colour.sum(1)), 103)[:, None] ** 2
        breath = np.clip(breath * airy, 1e-6, 1 - 1e-6)
        shape = [np.ascontiguousarray(x) for x in (colour, breath)]
        y = pyworld.synthesize(pitch, *shape, SR, 5.0)[: int((stop - start) * SR)]
        t = start + np.arange(len(y)) / SR
        y /= np.sqrt((y**2).mean()) + 1e-9
        y *= level(t) * ease((t - start) / eases) * ease((stop - t) / fades)
        s = self.during(start)
        late = int(max(0, pan) * 24), int(max(0, -pan) * 24)
        left, right = (float(loud(db) * v) for v in sides(pan))
        place(
            s.dry["voices"], s.hall["voices"], s.cave["voices"], y, round(start * SR) - s.first,
            *late, left, right, 1.0, float(hall), float(cave),
        )  # fmt: skip

    def breath(self, start, stop, db, out=True, alone=False):
        """Breathing in (it swells, and stops) or out (it blooms, and thins)."""
        self.dice += 1
        dice = np.random.default_rng(self.dice)
        n = int((stop - start) * SR)
        f = np.fft.rfftfreq(n, 1 / SR)
        throat = 0.5 * averages()["fa"] + 0.5 * averages()["ma"]
        throat = np.sqrt(np.interp(f, np.arange(600) * 20.0, throat) + 0.02)
        throat *= np.minimum(1, f / 500) ** 1.2 / (1 + (f / (4200 if out else 5200)) ** 4)
        noise = np.fft.rfft(dice.normal(0, 1, (1 if alone else 2, n)), axis=1)
        y = np.fft.irfft(noise * throat, n, axis=1).T
        y /= np.sqrt((y**2).mean())
        x = np.arange(n) / n
        if out:
            shape = ease(x / 0.3) * (1 - x) ** 1.2 * 1.9
        else:
            shape = ease(x / 0.8) * ease((1 - x) / 0.16)
        y = np.broadcast_to(y * shape[:, None] * loud(db), (n, 2))
        self.put(self.during(start), "voices", y, start, 0.5)

    def wings(self, start, stop, birds, db, near, seed, pan=(0.0, 0.0), width=1.0):
        """Everybody's wings; birds(t) is how many of them are close enough to be heard."""
        dice = np.random.default_rng(seed)
        ten = np.arange(start, stop, 0.01)
        beats = np.maximum(0, birds(ten)) * 5.2 * 0.01
        few = min(1, 26000 * (stop - start) / max(beats.sum(), 1))
        count = dice.poisson(beats * few)
        t = np.repeat(ten, count) + dice.random(count.sum()) * 0.01
        n = len(t)
        far = near + (1 - near) * dice.random(n) ** 0.5
        level = loud(db) * (near / far) * dice.uniform(0.5, 1.4, n) / np.sqrt(few) * 0.036
        u = (t - start) / (stop - start)
        where = pan[0] + (pan[1] - pan[0]) * u + width * dice.uniform(-1, 1, n)
        left, right = sides(np.clip(where, -1, 1))
        which = dice.integers(0, 40, n)
        s = self.during(start)
        at = (t * SR).astype(np.int64) - s.first
        beat(s.dry["wings"], s.hall["wings"], puffs(), at, which, level * left, level * right, 0.18)

    def bird(self, beats, db, seed):
        """One bird, close by: each beat of its wings, down and then up."""
        dice = np.random.default_rng(seed)
        s = self.during(beats[0][0])
        for t, hard in beats:
            for after, much in ((0, 1), (0.085, 0.42)):
                which = np.array([dice.integers(40)])
                left, right = sides(np.array([dice.uniform(-0.12, 0.12)]))
                g = loud(db) * hard * much * 0.8
                at = np.array([int((t + after + dice.normal(0, 0.004)) * SR) - s.first])
                beat(s.dry["wings"], s.hall["wings"], puffs(), at, which, g * left, g * right, 0.12)

    def birdsong(self, start, stop, db, alone):
        """Real birds, at dawn: all of them underneath, and a few alone, one after another."""
        s = self.during(start)
        stop = min(stop, s.ends)
        send = lambda y, t, db, pan, hall: place(
            s.dry["wings"], s.hall["wings"], s.cave["wings"], y.astype(float),
            round(t * SR) - s.first, int(max(0, pan) * 24), int(max(0, -pan) * 24),
            *(float(loud(db) * v) for v in sides(pan)), 1.0, hall, 0.0,
        )  # fmt: skip
        long = stop - start
        t = np.arange(int(long * SR)) / SR
        shape = np.interp(t, [0, 0.5, 1.8, long - 2.2, long], [0, 0.55, 1, 0.8, 0])
        for first, pan in ((18, -0.25), (40, 0.35)):
            y = birdsong()["dawn"][first * SR :][: len(t)]
            send(y / np.sqrt((y**2).mean()) * shape, start, db - 6, pan, 0.2)
        for after, name, a, b, pan, more in alone:
            t = start + after
            if t + 1 > stop:
                break
            y = birdsong()[name][int(a * SR) : int(b * SR)].astype(float)
            edge = min(len(y) // 3, int(0.05 * SR))
            y[:edge] *= np.linspace(0, 1, edge)
            y[-edge:] *= np.linspace(1, 0, edge)
            y /= np.sort(np.abs(y))[int(0.98 * len(y))]
            y *= ease((stop - t - np.arange(len(y)) / SR) / 1)
            send(y, t, db + 9 + more, pan, 0.45)
