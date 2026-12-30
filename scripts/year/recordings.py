#!/usr/bin/env python3
"""The recordings that the music of the film is made from: fetches them, and gets them ready.

There is no music in them, only single notes, singers holding one vowel, and birds.
score.py makes the music, and runs this by itself the first time.

    python3 scripts/year/recordings.py    # into .cache/year/score

Which notes, where they are in files that are much bigger, and how far each is out of
tune was measured once, and is in recordings.json. Needs numpy, scipy, numba and
pyworld, and ffmpeg on the PATH.

Strings, harp, horn, drums and bells: single notes, trimmed and tuned.
    VSCO 2: Community Edition, by Versilian Studios (versilian-studios.com/vsco-community).
    CC0: "you can do whatever you want with these samples".
Piano: single notes, trimmed and tuned.
    Fuchs & Möhr Felt Piano, by Tom Guder. "License public domain".
    (polyphone.io/en/soundfonts/pianos/683-fuchs-mohr-felt-piano)
Voices: held notes, taken apart into pitch, colour and breath, and sung again from that.
    VocalSet: A Singing Voice Dataset, by Julia Wilkins, Prem Seetharaman, Alison Wahl and
    Bryan Pardo, 2018 (doi.org/10.5281/zenodo.1442513). CC BY 4.0: it has to be credited.
Birds: cut, and the rumble under them taken out.
    US National Park Service, public domain, with credit "where appropriate": a dawn chorus,
    a western meadowlark and an American robin in Yellowstone by Jennifer Jerrett (the last
    two for the MSU Acoustic Atlas too), and a hermit thrush in Yosemite.
    (nps.gov/yell/learn/photosmultimedia/soundlibrary.htm, nps.gov/subjects/sound/gallery.htm)

Everything else that can be heard is made in players.py, out of nothing.
"""

import io
import json
import os
import subprocess
import time
import urllib.request
import zipfile
from concurrent.futures import ProcessPoolExecutor

import numba
import numpy as np
import pyworld
from scipy import signal

HERE = os.path.dirname(os.path.abspath(__file__))
KEPT = os.path.join(HERE, "..", "..", ".cache", "year", "score")
SR = 48000

VSCO = "https://s3.amazonaws.com/VersilianStudios/VSCO-2.1-XRNI-20170216.zip"
FELT = (
    "https://drive.usercontent.google.com/download"
    "?id=1XbIZgTdKoR2KxIyKM-CkEweS3HI4ieHu&export=download&confirm=t"
)
# (A copy of the dataset, as it was on 29 June 2025.)
VOCALSET = (
    "https://huggingface.co/datasets/Bill13579/vocalset-mirror/resolve/"
    "00fa241c9c941d8f6b1c5e640a1111e0e67a3815/data/train-0000{}-of-00006.parquet"
)
PARKS = "https://www.nps.gov/nps-audiovideo/legacy/mp3/"
BIRDS = {
    "dawn": "imr/avElement/yell-YELLDawnChorus.mp3",
    "meadowlark": "imr/avElement/yell-YELLWEME20150425ms.mp3",
    "thrush": "nri/avElement/nri-HermitThrushYOSE.mp3",
    "robin": "imr/avElement/yell-YELLAMRO20160506SM3.mp3",
}


def get(url: str, first: int = 0, size: int | None = None) -> tuple[bytes, int]:
    """A file, or only so many bytes of it; and how long all of it is."""
    said = {"User-Agent": "Mozilla/5.0"}
    if size is not None:
        said["Range"] = f"bytes={first}-{first + size - 1}"
    for wait in (1, 3, 9, 27):
        try:
            ask = urllib.request.Request(url, headers=said)
            with urllib.request.urlopen(ask, timeout=120) as answer:
                if size is None:
                    got = answer.read()
                    return got, len(got)
                if answer.status == 206:
                    got = answer.read()
                    if len(got) == size:
                        return got, int(answer.headers["Content-Range"].split("/")[1])
        except OSError:
            pass
        time.sleep(wait)
    raise SystemExit(f"Could not get {url}")


class Far(io.RawIOBase):
    """A file somewhere else, of which only what is looked at gets fetched."""

    def __init__(self, url: str):
        self.url, self.at, self.long = url, 0, get(url, 0, 1)[1]

    def readable(self) -> bool:
        return True

    def seekable(self) -> bool:
        return True

    def tell(self) -> int:
        return self.at

    def seek(self, to: int, whence: int = 0) -> int:
        self.at = (0, self.at, self.long)[whence] + to
        return self.at

    def readinto(self, into) -> int:
        n = max(0, min(len(into), self.long - self.at))
        if n:
            into[:n] = get(self.url, self.at, n)[0]
        self.at += n
        return n


def far_zip(url: str) -> zipfile.ZipFile:
    return zipfile.ZipFile(io.BufferedReader(Far(url), 1 << 22))


def heard(file: bytes, sides: int = 2) -> np.ndarray:
    """Any sound file, as numbers."""
    said = f"ffmpeg -v error -i - -ac {sides} -ar {SR} -f f32le -".split()
    out = subprocess.run(said, input=file, capture_output=True, check=True).stdout
    return np.frombuffer(out, np.float32).reshape(-1, sides)


def level(x: np.ndarray, over: int) -> np.ndarray:
    """How loud it is around each moment."""
    return np.sqrt(np.convolve((x**2).mean(1), np.ones(over) / over, "same"))


class Shelf:
    """The notes of one instrument, end to end in one file, and where each of them is."""

    def __init__(self, name: str):
        self.name, self.sound, self.notes, self.long = name, [], [], 0

    def add(self, x: np.ndarray, loud: float, pitch: float, layer: str = "", **also) -> None:
        full = 0.95 / np.abs(x).max()
        self.sound.append((x * full * 32767).round().astype(np.int16))
        note = {"pitch": pitch, "layer": layer, "first": self.long, "long": len(x)}
        self.notes.append({**note, "loud": float(loud * full), **also})
        self.long += len(x)

    def keep(self) -> None:
        np.save(os.path.join(KEPT, f"{self.name}.npy"), np.concatenate(self.sound))
        with open(os.path.join(KEPT, f"{self.name}.json"), "w") as f:
            json.dump(self.notes, f)
        print(f"  {self.name}: {len(self.notes)}", flush=True)


def instrument(name: str, said: dict, box: zipfile.ZipFile) -> None:
    """Every note cut to where it starts, and how loud it is once it is going."""
    shelf = Shelf(name)
    files = zipfile.ZipFile(io.BytesIO(box.read(said["from"] + ".xrni")))
    for file, *note in said["notes"]:
        x = heard(files.read(f"SampleData/{file}"))
        if said["how"] == "noise":
            e = np.abs(x).max(1)
            x = x[max(0, int(np.argmax(e > e.max() * 0.03)) - 96) :]
            shelf.add(x, np.sqrt((x[: int(0.3 * SR)] ** 2).mean()), *note)
        elif said["how"] == "struck":
            e = level(x, 480)
            first = max(0, int(np.argmax(e > e.max() * 0.05)) - 96)
            shelf.add(x[first:][: 4 * SR], e.max(), *note)
        else:
            e = level(x, 480)
            first = max(0, int(np.argmax(e > e.max() * 0.03)) - 240)
            x, e = x[first:][: 13 * SR], e[first:][: 13 * SR]
            most = np.percentile(e, 90)
            going = int(np.argmax(e > 0.55 * most))
            until = len(e) - int(np.argmax(e[::-1] > 0.35 * most))
            loud = np.sqrt((x[going : going + 3 * SR] ** 2).mean())
            shelf.add(x, loud, *note, going=going, until=until)
    shelf.keep()


def piano(said: dict[str, list[float]], box: zipfile.ZipFile) -> None:
    """Every key from the second C up, played gently and played firmly."""
    shelf = Shelf("piano")
    for layer, pitches in said.items():
        for key, pitch in enumerate(pitches, 24):
            x = heard(box.read(f"{layer}/{layer[0]}{key}.wav"))
            e = level(x.mean(1, keepdims=True), 240)
            x = x[max(0, int(np.argmax(e > e.max() * 0.1)) - 144) :][: 9 * SR].copy()
            # One side of some is the other upside down, and they would vanish on a phone.
            if np.corrcoef(x[:SR, 0], x[:SR, 1])[0, 1] < 0.15:
                x = np.repeat(x[:, [int(np.argmax((x**2).sum(0)))]], 2, 1)
            end = int(1.2 * SR)
            x[-end:] *= np.linspace(1, 0, end)[:, None] ** 2
            x[:96] *= np.linspace(0, 1, 96)[:, None]
            loud = np.sqrt((x[int(0.01 * SR) : int(0.36 * SR)] ** 2).mean())
            shelf.add(x, loud, pitch, layer)
    shelf.keep()


@numba.njit
def unpack(packed, long):
    """Snappy: either so many bytes as they are, or so many over again from so far back."""
    out = np.empty(long, np.uint8)
    i = o = 0
    while i < len(packed):
        tag = np.int64(packed[i])
        kind, n = tag & 3, tag >> 2
        more = (n - 59 if n >= 60 else 0) if kind == 0 else (1, 2, 4)[kind - 1]
        said = 0
        for j in range(more):
            said |= np.int64(packed[i + 1 + j]) << (8 * j)
        i += 1 + more
        if kind == 0:
            n = (said if more else n) + 1
            out[o : o + n] = packed[i : i + n]
            i += n
            o += n
        else:
            if kind == 1:
                said |= (tag >> 5) << 8
                n = (n & 7) + 3
            for _ in range(n + 1):
                out[o] = out[o - said]
                o += 1
    return out


def held(where: list, cuts: list) -> list[tuple]:
    """A singer's held notes, taken apart by WORLD every 5 ms: pitch, colour, and breath."""
    file, first, size, unpacked, skip, long, about = where
    packed = np.frombuffer(get(VOCALSET.format(file), first, size)[0], np.uint8)
    x = heard(unpack(packed, unpacked)[skip : skip + long].tobytes(), 1)[:, 0].astype(float)
    about = about and 440 * 2 ** ((about - 69) / 12)
    low, high = (0.7 * about, 1.42 * about) if about else (330, 900)
    pitch, t = pyworld.harvest(x, SR, f0_floor=low, f0_ceil=high, frame_period=5.0)
    pitch = pyworld.stonemask(x, pitch, t, SR)
    colour = np.maximum(pyworld.cheaptrick(x, pitch, t, SR, fft_size=2048), 1e-16)
    breath = pyworld.d4c(x, pitch, t, SR, fft_size=2048)
    out = []
    for a, b in cuts:
        p = pitch[a:b]
        one = (
            np.where(p > 0, p, np.median(p[p > 0])),
            pyworld.code_spectral_envelope(colour[a:b].copy(), SR, 70),
            pyworld.code_aperiodicity(breath[a:b].copy(), SR),
        )
        out.append(tuple(v.astype(np.float32) for v in one))
    return out


def singers(files: dict, takes: list) -> None:
    """Every held note that is used, under its number in recordings.json."""
    cuts = {name: [(a, b) for n, a, b in takes if n == name] for name in files}
    with ProcessPoolExecutor(max(1, os.cpu_count() // 2)) as many:
        done = dict(zip(files, map(iter, many.map(held, files.values(), cuts.values()))))
    out = {}
    for i, (name, _, _) in enumerate(takes):
        out[f"{i} pitch"], out[f"{i} colour"], out[f"{i} breath"] = next(done[name])
    np.savez(os.path.join(KEPT, "singers.npz"), **out)
    print(f"  singers: {len(takes)}", flush=True)


def birds() -> None:
    above = signal.butter(4, 1100, "high", fs=SR, output="sos")
    sung = {name: heard(get(PARKS + file)[0]).mean(1) for name, file in BIRDS.items()}
    out = {name: signal.sosfilt(above, x).astype(np.float32) for name, x in sung.items()}
    np.savez(os.path.join(KEPT, "birds.npz"), **out)
    print(f"  birds: {len(out)}", flush=True)


def table() -> dict:
    with open(os.path.join(HERE, "recordings.json")) as f:
        return json.load(f)


def ready() -> None:
    """Fetches and prepares whatever is not there yet."""
    os.makedirs(KEPT, exist_ok=True)
    there = lambda file: os.path.exists(os.path.join(KEPT, file))
    said = table()
    if not there("birds.npz"):
        birds()
    if not there("singers.npz"):
        singers(said["files"], said["takes"])
    missing = {name: one for name, one in said["orchestra"].items() if not there(f"{name}.json")}
    if missing:
        box = far_zip(VSCO)
        for name, one in missing.items():
            instrument(name, one, box)
    if not there("piano.json"):
        piano(said["piano"], far_zip(FELT))


if __name__ == "__main__":
    ready()
