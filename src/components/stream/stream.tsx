"use client";

import * as React from "react";
import { ArrowDown, Pause, Play, Undo2 } from "lucide-react";

import { bare, isMark, motifOf } from "@/lib/stream/lexicon";
import { wetSince } from "@/lib/stream/host";
import { type Did, newId, type Op, type Word as Told } from "@/lib/stream/log";
import { HEAVIEST, sceneAt, type Token } from "@/lib/stream/mind";
import { Painter } from "@/lib/stream/paint";
import { alone, Room, together } from "@/lib/stream/room";
import { settle } from "@/lib/stream/settle";
import { Stage, type Touched } from "@/lib/stream/stage";
import type { Ask } from "@/lib/stream/teller";
import { wordsOf, write } from "@/lib/stream/voice";

import { type Draft, Sheet } from "./sheet";

const UNDOS = 40;

/** How long the typing has to stop before the picture takes it up, */
const PAINT_MS = 350;
/** and before everybody else gets it: nobody has to see half a word. */
const SEND_MS = 1100;

/** How long a change that somebody else made is pointed out. */
const NOTICED_MS = 2600;
/** How long a remark stays. */
const REMARK_MS = 6000;

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));
/** Enough of a rub to do it again somewhere else: at most 30 parts of it. */
function fewer(rubs: number[]) {
  const n = rubs.length / 4;
  const size = Math.ceil(n / 30);
  const out: number[] = [];
  for (let i = 0; i < n; i += size) {
    let [dx, dy] = [0, 0];
    for (let j = i; j < Math.min(n, i + size); j++) {
      dx += rubs[j * 4 + 2];
      dy += rubs[j * 4 + 3];
    }
    out.push(rubs[i * 4], rubs[i * 4 + 1], dx, dy);
  }
  return out;
}

/**
 * With `ask`, which is some other way to reach Claude, the page has a stream
 * of its own. Otherwise it is the one that everybody has.
 */
export function Stream({ ask }: { ask?: Ask }) {
  const [, redraw] = React.useReducer((n: number) => n + 1, 0);
  const words = React.useRef<HTMLDivElement>(null);
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const picture = React.useRef<HTMLDivElement>(null);
  const it = React.useRef({
    /** All the words there are, and those that have been said by now. */
    all: [] as Token[],
    tokens: [] as Token[],
    /** What was done from here, for undoing. */
    past: [] as string[],
    /** What others have just touched. */
    theirs: new Set<string>(),
    /** The moment it was stopped at. */
    stopped: 0,
    /** The word the picture is of: the last one, or one scrolled back to. */
    gaze: -1,
    following: true,
    playing: true,
    /** There is something that can still be changed. */
    wet: false,
    /** What is being typed, before the draft of it is sent. */
    was: [] as Token[],
    /** The word that the caret is in. */
    at: null as string | null,
    lit: undefined as string | undefined,
    seen: new Set<string>(),
  }).current;
  const room = React.useRef<Room>(null);
  const old = React.useRef<HTMLSpanElement>(null);
  const live = React.useRef<HTMLSpanElement>(null);
  const sheet = React.useRef<Sheet>(null);
  const timers = React.useRef({ paint: 0, send: 0 }).current;
  const stage = React.useRef<Stage>(null);
  const [over, setOver] = React.useState<
    (Touched & { px: number; py: number }) | null
  >(null);
  const [plant, setPlant] = React.useState<{ x: number; y: number } | null>(
    null,
  );
  const remarked = React.useRef(0);
  const [remark, setRemark] = React.useState<string | null>(null);

  const say = React.useCallback((why: string) => {
    setRemark(why);
    window.clearTimeout(remarked.current);
    remarked.current = window.setTimeout(() => setRemark(null), REMARK_MS);
  }, []);

  /* --- what is the case ----------------------------------------------------- */

  /** Keeps to the last word, unless that would take the caret out of view. */
  const keepUp = React.useCallback(() => {
    const el = words.current;
    if (!el || !it.following) return;
    let by = el.scrollHeight - el.clientHeight - el.scrollTop;
    const caret = sheet.current?.caretBox();
    if (caret) {
      const { top, height } = el.getBoundingClientRect();
      by = Math.min(by, caret.top - top - height * 0.2);
    }
    if (by > 0) el.scrollTop += by;
  }, [it]);

  const look = React.useCallback(
    (fresh?: string) => {
      if (it.following) it.gaze = it.tokens.length - 1;
      it.gaze = clamp(it.gaze, -1, it.tokens.length - 1);
      const scene = sceneAt(it.tokens, it.gaze);
      it.seen = new Set(scene.seen.map((s) => s.id));
      stage.current?.show(scene, fresh);
      const since = wetSince(it.all, room.current?.now() ?? 0);
      const wet = it.tokens.findIndex((t) => t.at >= since);
      it.wet = wet >= 0;
      sheet.current?.show(it.tokens, wet < 0 ? it.tokens.length : wet, it);
      keepUp();
      redraw();
    },
    [it, keepUp],
  );

  /** Works the words out again, after anything was done to them. */
  const refold = React.useCallback(
    (fresh?: string) => {
      if (!room.current) return;
      const gaze = it.tokens[it.gaze]?.id;
      const count = it.tokens.length;
      it.all = room.current.words();
      const now = it.playing ? room.current.now() : it.stopped;
      const next = it.all.findIndex((t) => t.at > now);
      it.tokens = next < 0 ? it.all : it.all.slice(0, next);
      // What was looked at may be somewhere else in the list now, or gone.
      if (!it.following) {
        const at = it.tokens.findIndex((t) => t.id === gaze);
        it.gaze = at >= 0 ? at : it.gaze + it.tokens.length - count;
      }
      // Somebody else may have had what is being typed in out of our hands.
      const op = room.current.doing;
      const mine =
        op?.k === "swap" ? op.words.map((_, i) => `${op.id}.${i}`) : [];
      const ids = mine.length ? mine : (sheet.current?.draft?.ids ?? []);
      if (ids.some((id) => !it.all.some((t) => t.id === id))) {
        if (mine.length) room.current.doing = null;
        sheet.current?.drop();
        say("Somebody else got to that word first.");
        return refold(fresh);
      }
      look(fresh);
    },
    [it, look, say],
  );

  /** Does something, here at once and for everybody a moment later. */
  const change = React.useCallback(
    (op: Op, fresh?: string) => {
      it.past.push(op.id);
      if (it.past.length > UNDOS) it.past.shift();
      room.current?.do(op);
      refold(fresh);
    },
    [it, refold],
  );

  /* --- typing ---------------------------------------------------------------- */

  /** Puts in what has been typed so far, for this page alone. */
  const take = React.useCallback(() => {
    window.clearTimeout(timers.paint);
    const draft = sheet.current?.draft;
    if (!draft || !room.current) return;
    const { doing } = room.current;
    const before = doing?.k === "swap" ? doing : null;
    // What it stands for: the words that were there before any of this.
    const was: Token[] = [];
    for (const id of draft.ids)
      if (!before || !id.startsWith(`${before.id}.`)) {
        const token = it.all.find((t) => t.id === id);
        if (token) was.push(token);
      } else if (!was.includes(it.was[0])) was.push(...it.was);
    if (!was.length) return;
    it.was = was;
    const said = wordsOf(draft.raw);
    if (said.join(" ") === was.map((t) => t.text).join(" ")) {
      room.current.doing = null;
      sheet.current!.became(was.map((t) => t.id));
      return refold();
    }
    // A word that was there already is still that word, where it was.
    const known: Told[] = [...(before?.words ?? []), ...was];
    const words = said.map((text): Told => {
      const i = known.findIndex((w) => w.text === text);
      if (i < 0) return { text, hand: true };
      const [{ weight, place, home, hand }] = known.splice(i, 1);
      return { text, weight, place, home, hand };
    });
    const id = before?.id ?? newId();
    const at = it.all.findIndex((t) => t.id === draft.ids[0]);
    room.current.doing = {
      ...{ k: "swap", id, from: was[0].id, to: was[was.length - 1].id },
      words: settle(it.all.slice(0, at), words),
    };
    sheet.current!.became(words.map((_, i) => `${id}.${i}`));
    const old = new Set(was.map((t) => t.text));
    const fresh = said.findIndex((text) => !old.has(text) && !isMark(text));
    refold(fresh < 0 ? undefined : `${id}.${fresh}`);
  }, [it, refold, timers]);

  /** Lets everybody have it. */
  const send = React.useCallback(() => {
    window.clearTimeout(timers.send);
    take();
    const op = room.current?.doing;
    if (op?.k !== "swap" || !sheet.current?.draft) return;
    room.current!.doing = null;
    const texts = (list: { text: string }[]) =>
      list.map((w) => w.text).filter((text) => !isMark(text));
    const [had, has] = [texts(it.was), texts(op.words)];
    const gone = had.filter((text) => !has.includes(text));
    const did: Did = has.some((text) => !had.includes(text))
      ? ["change", write(has)]
      : ["erase", write(gone.length ? gone : had)];
    sheet.current.settle();
    change({ ...op, did });
  }, [it, change, take, timers]);

  const typed = React.useCallback(
    ({ raw }: Draft) => {
      room.current?.stir();
      window.clearTimeout(timers.paint);
      window.clearTimeout(timers.send);
      // The end of a word is as good as a pause.
      if (/[\s.,;:?!]$/.test(raw)) take();
      else timers.paint = window.setTimeout(take, PAINT_MS);
      timers.send = window.setTimeout(send, SEND_MS);
    },
    [take, send, timers],
  );

  const undo = React.useCallback(() => {
    if (sheet.current?.draft && room.current) {
      // It has not gone anywhere yet.
      window.clearTimeout(timers.paint);
      window.clearTimeout(timers.send);
      const { doing } = room.current;
      room.current.doing = null;
      sheet.current.drop();
      if (doing) return refold();
    }
    const of = it.past.pop();
    if (of) room.current?.do({ k: "undo", id: newId(), of });
    refold();
  }, [it, refold, timers]);

  /* The words themselves are not React's: see sheet.ts. */
  React.useEffect(() => {
    const paper = new Sheet(old.current!, live.current!, {
      typed,
      undo,
      left: send,
      at: (id) => {
        it.at = id;
        redraw();
      },
      no: say,
    });
    sheet.current = paper;
    return () => {
      paper.close();
      sheet.current = null;
    };
  }, [it, typed, undo, send, say]);

  /** Forgets everything after the caret, and carries on from there. */
  const goOn = () => {
    send();
    const after = it.at && it.tokens.some((t) => t.id === it.at) && it.at;
    if (!after) return;
    live.current?.blur();
    it.following = true;
    play(true);
    change({ k: "cut", id: newId(), after });
  };

  const onWords = (event: React.MouseEvent) => {
    room.current?.stir();
    const el = event.target as Element;
    if (live.current!.contains(el)) return;
    if (el.closest(".str-old .str-word"))
      say("Those have set. The dark ones can still be changed.");
    // Below the last word is the end of it.
    else if (!sheet.current?.focused && it.wet) sheet.current?.end();
  };

  /** Stopping it only stops it here. Everybody else is somewhere else. */
  const play = (on: boolean) => {
    if (!room.current || it.playing === on) return;
    if (!on) it.stopped = room.current.now();
    it.playing = room.current.playing = on;
    room.current.soon();
    refold();
  };

  const stir = () => room.current?.stir();

  /* --- touching the picture ---------------------------------------------------- */

  const spotOf = (event: { clientX: number; clientY: number }) => {
    const box = canvas.current!.getBoundingClientRect();
    return {
      x: (event.clientX - box.left) / box.width,
      y: (event.clientY - box.top) / box.height,
      px: event.clientX - box.left,
      py: event.clientY - box.top,
      box,
    };
  };

  /** Writes what was done to a thing on the word it came from. */
  const mark = (id: string, how: Partial<Told>, did: Did) =>
    change({ k: "set", id: newId(), words: { [id]: how }, did });

  /** Every mention of a thing that the picture can still see, struck out. */
  const rubOut = (thing: Touched) => {
    const keys = new Set([thing.id]);
    // An older mention would bring it straight back.
    for (let i = 0; i < 12; i++) {
      const left = it.tokens.map((t) =>
        keys.has(t.id) ? { ...t, weight: 0 } : t,
      );
      const again = sceneAt(left, it.gaze).seen.find(
        (s) => s.key === thing.key,
      );
      if (!again) break;
      keys.add(again.id);
    }
    change({
      ...{ k: "set", id: newId() },
      words: Object.fromEntries([...keys].map((id) => [id, { weight: 0 }])),
      did: ["erase", thing.text],
    });
  };

  const onPictureDown = (event: React.PointerEvent) => {
    if (event.button !== 0 || !stage.current) return;
    stir();
    event.preventDefault();
    live.current?.blur();
    setPlant(null);
    const at = spotOf(event);
    const thing = stage.current.at(at.x, at.y);
    const carried = thing?.thing ? thing : null;
    const el = canvas.current!;
    el.setPointerCapture(event.pointerId);
    let last = at;
    let went = 0;
    const rubs: number[] = [];
    if (carried) el.dataset.carrying = "";

    const move = (e: PointerEvent) => {
      const now = spotOf(e);
      went += Math.hypot(now.px - last.px, now.py - last.py);
      if (went > 5) {
        setOver(null);
        if (carried)
          stage.current!.held = {
            key: carried.key,
            x: carried.x + now.x - at.x,
            y: carried.y + now.y - at.y,
          };
        else {
          const aspect = now.box.width / now.box.height;
          const [dx, dy] = [now.x - last.x, now.y - last.y];
          painter.current?.rub(last.x, last.y, dx, dy, aspect);
          rubs.push(last.x, last.y, dx, dy);
        }
        stage.current!.look(now.x, now.y, 0.15, 0.7);
      }
      last = now;
    };
    const up = (e: PointerEvent) => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      delete el.dataset.carrying;
      if (!stage.current) return;
      stage.current.held = null;
      if (e.type === "pointercancel") return;
      if (went <= 5) {
        // Only a touch: on a thing it finds the word, on nothing it asks for one.
        if (carried) {
          if (!sheet.current?.select(carried.id))
            say("The word for that has set. It can still be moved.");
        } else setPlant({ x: at.x, y: at.y });
        return;
      }
      if (!carried) {
        if (went > 60)
          change({
            ...{ k: "smear", id: newId(), rubs: fewer(rubs) },
            did: ["smear", ""],
          });
        return;
      }
      const [dx, dy] = [last.x - at.x, last.y - at.y];
      const x = carried.x + dx;
      const y = carried.y + dy;
      if (last.x < 0 || last.x > 1 || last.y < 0 || last.y > 1)
        return rubOut(carried);
      const upright = Math.abs(dy) > Math.abs(dx);
      mark(carried.id, { place: { x, y } }, [
        upright ? (dy < 0 ? "up" : "down") : dx < 0 ? "left" : "right",
        carried.text,
      ]);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  };

  const onPictureOver = (event: React.PointerEvent) => {
    if (event.buttons || event.pointerType !== "mouse") return;
    const at = spotOf(event);
    const thing = stage.current?.at(at.x, at.y) ?? null;
    setOver(thing && { ...thing, px: at.px, py: at.py });
    if (it.lit !== thing?.id) {
      it.lit = thing?.id;
      look();
    }
  };

  const planted = (text: string) => {
    const at = plant;
    setPlant(null);
    const said = wordsOf(text).filter((w) => !isMark(w));
    if (!at || !said.length) return;
    const words: Told[] = said.map((text) => ({
      ...{ text, hand: true, typed: true },
    }));
    // Whichever of the words the painter knows goes where the finger was.
    const known = words.findLastIndex((w) => motifOf(w.text));
    const main = known < 0 ? words.length - 1 : known;
    words[main].place = { x: at.x, y: clamp(at.y + 0.06, 0, 0.98) };
    words[main].weight = 1.3;
    it.following = true;
    play(true);
    const id = newId();
    const op: Op = {
      ...{ k: "put", id, at: Math.round(room.current!.now()) },
      words: settle(it.tokens, words),
      did: ["place", said.join(" ")],
    };
    change(op, `${id}.${main}`);
  };

  /* A wheel over a thing makes it more, or less, and its word with it. */
  React.useEffect(() => {
    const el = canvas.current!;
    let now: { thing: Touched; from: number; weight: number } | null = null;
    let timer = 0;
    const done = () => {
      if (!now || !room.current) return;
      const { thing, from, weight } = now;
      const op = room.current.doing;
      now = null;
      room.current.doing = null;
      if (op)
        change({
          ...op,
          did: [weight > from ? "grow" : "shrink", thing.text],
        } as Op);
    };
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      if (sheet.current?.draft || !stage.current || !room.current) return;
      const box = el.getBoundingClientRect();
      const thing =
        now?.thing ??
        stage.current.at(
          (event.clientX - box.left) / box.width,
          (event.clientY - box.top) / box.height,
        );
      const is = thing && it.tokens.find((t) => t.id === thing.id);
      if (!is) return;
      now ??= { thing, from: is.weight, weight: is.weight };
      now.weight = clamp(now.weight - event.deltaY * 0.003, 0.3, HEAVIEST);
      const words = { [is.id]: { weight: now.weight } };
      const id = room.current.doing?.id ?? newId();
      room.current.doing = { k: "set", id, words };
      refold();
      window.clearTimeout(timer);
      timer = window.setTimeout(done, 450);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", wheel);
      window.clearTimeout(timer);
    };
  }, [it, refold, change]);

  /* --- time passing --------------------------------------------------------------- */

  const painter = React.useRef<Painter>(null);

  React.useEffect(() => {
    const el = canvas.current!;
    const box = picture.current!;
    const seeing = (stage.current = new Stage());
    // Without WebGL it shows the model instead of the painting.
    let plain: CanvasRenderingContext2D | null = null;
    try {
      painter.current = new Painter(el);
    } catch (error) {
      console.warn("Not painted:", error);
      plain = el.getContext("2d");
    }
    let notice = 0;
    const here = (room.current = new Room(
      ask ? alone(ask) : together,
      (theirs) => {
        const ids = theirs.flatMap((op) =>
          op.k === "set"
            ? Object.keys(op.words)
            : op.k === "swap" || op.k === "put"
              ? op.words.flatMap((w, i) =>
                  w.hand === false ? [] : [`${op.id}.${i}`],
                )
              : [],
        );
        if (ids.length) {
          it.theirs = new Set(ids);
          window.clearTimeout(notice);
          notice = window.setTimeout(() => {
            it.theirs = new Set();
            look();
          }, NOTICED_MS);
        }
        for (const op of theirs)
          if (op.k === "smear") {
            const { width, height } = box.getBoundingClientRect();
            for (let i = 0; i + 3 < op.rubs.length; i += 4) {
              const [x, y, dx, dy] = op.rubs.slice(i, i + 4);
              painter.current?.rub(x, y, dx, dy, width / height);
              seeing.look(x + dx, y + dy, 0.15, 0.7);
            }
          }
        refold(ids[0]);
      },
      say,
    ));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // Something to look at, all the same.
      it.playing = here.playing = false;
      it.stopped = Infinity;
    }

    const size = () => {
      const { width, height } = box.getBoundingClientRect();
      if (width < 2 || height < 2) return;
      seeing.resize(width / height);
      painter.current?.resize(width, height, window.devicePixelRatio || 1);
      if (plain) [el.width, el.height] = [width, height];
    };
    const watch = new ResizeObserver(size);
    watch.observe(box);
    size();

    let last = 0;
    let slow = 16;
    let effort = 1;
    let frame = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const gap = last ? now - last : 16;
      last = now;
      const dt = Math.min(0.1, gap / 1000);
      // Fewer strokes when it cannot keep up, more when it can.
      slow += (Math.min(gap, 200) - slow) * 0.05;
      effort = clamp(effort * (slow > 26 ? 0.98 : 1.01), 0.3, 1);

      if (it.playing) {
        // It does not wait for whoever is holding a word: it is everybody's.
        const by = here.now();
        let to = it.tokens.length;
        while (it.all[to] && it.all[to].at <= by) to++;
        if (to > it.tokens.length) {
          it.tokens = it.all.slice(0, to);
          look(it.tokens[to - 1].id);
        }
      }
      seeing.update(dt, !it.playing);
      seeing.draw();
      if (painter.current)
        painter.current.draw(seeing.canvas, seeing.news, dt, {
          time: now / 1000,
          storm: seeing.storm,
          effort: effort * (it.playing ? 1 : 0.6),
        });
      else plain?.drawImage(seeing.canvas, 0, 0, el.width, el.height);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      window.clearTimeout(notice);
      here.close();
      painter.current = null;
    };
  }, [it, look, refold, say, ask]);

  /* The keyboard of a phone covers the page and says nothing of it. */
  React.useEffect(() => {
    const view = window.visualViewport;
    const page = words.current!.closest<HTMLElement>(".str-page");
    if (!view || !page) return;
    const fit = () => {
      const keys =
        view.scale < 1.05 &&
        !!sheet.current?.focused &&
        view.height < document.documentElement.clientHeight - 120;
      page.style.height = keys ? `${view.height}px` : "";
      page.toggleAttribute("data-keys", keys);
      if (keys) window.scrollTo(0, 0);
      keepUp();
    };
    view.addEventListener("resize", fit);
    const el = live.current!;
    el.addEventListener("blur", fit);
    return () => {
      view.removeEventListener("resize", fit);
      el.removeEventListener("blur", fit);
    };
  }, [keepUp]);

  const onScroll = () => {
    const el = words.current!;
    const end = el.scrollHeight - el.clientHeight - el.scrollTop;
    const following = end < 30;
    if (following && it.following) return;
    it.following = following;
    if (!following) {
      // The picture is of the last word that is still in view.
      const bottom = el.getBoundingClientRect().bottom - 20;
      const all = el.querySelectorAll<HTMLElement>("[data-id]");
      let [lo, hi] = [0, all.length - 1];
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (all[mid].getBoundingClientRect().top < bottom) lo = mid;
        else hi = mid - 1;
      }
      const id = all[lo]?.dataset.id;
      const at = it.tokens.findIndex((t) => t.id === id);
      if (at >= 0) it.gaze = at;
    }
    look();
  };

  /* --- all of it -------------------------------------------------------------------- */

  const { tokens, playing } = it;
  /** So that a button does not take the caret away. */
  const stay = (event: React.PointerEvent) => event.preventDefault();

  return (
    <div className="str-piece">
      <div className="str-side">
        <div
          ref={words}
          className="str-words"
          onClick={onWords}
          onScroll={onScroll}
        >
          <div className="str-flow">
            <p>
              <span ref={old} className="str-old" />
              <span
                ref={live}
                className="str-live"
                role="textbox"
                aria-multiline="true"
                aria-label="The stream. Type into it anywhere."
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="done"
              />
              {playing ? <span className="str-caret" /> : null}
            </p>
          </div>
        </div>

        <div className="str-tools" onPointerDown={stay}>
          <button
            onClick={() => {
              stir();
              play(!playing);
            }}
          >
            {playing ? (
              <Pause className="size-4" />
            ) : (
              <Play className="size-4" />
            )}
            {playing ? "Pause" : "Play"}
          </button>
          <button onClick={undo} disabled={!it.past.length}>
            <Undo2 className="size-4" /> Undo
          </button>
          {it.at ? (
            <button onClick={goOn}>Go on from here</button>
          ) : it.following ? null : (
            <button
              onClick={() => {
                it.following = true;
                look();
              }}
            >
              <ArrowDown className="size-4" /> Now
            </button>
          )}
          <p className="str-hint" role="status">
            {remark ??
              (it.at
                ? "Type, and it is painted. “Go on from here” drops what comes after and carries on from your words."
                : !it.wet
                  ? "All of this has set. Press Play to catch up."
                  : `Touch the dark words and type. The pale ones have set.${
                      room.current?.byItself
                        ? ""
                        : " Everybody here has this one stream."
                    }`)}
          </p>
        </div>
      </div>

      <div ref={picture} className="str-picture">
        <canvas
          ref={canvas}
          role="img"
          aria-label={`A painting of ${
            tokens
              .filter((t) => it.seen.has(t.id))
              .map((t) => bare(t.text))
              .join(", ") || "nothing yet"
          }`}
          data-over={over?.thing || undefined}
          onPointerDown={onPictureDown}
          onPointerMove={onPictureOver}
          onPointerLeave={() => {
            setOver(null);
            it.lit = undefined;
            look();
          }}
        />
        {over && !plant ? (
          <span className="str-label" style={{ left: over.px, top: over.py }}>
            {bare(over.text)}
          </span>
        ) : null}
        {plant ? (
          <input
            className="str-plant"
            aria-label="Put something here"
            placeholder="a word, any word"
            autoFocus
            maxLength={60}
            style={{
              left: `min(${plant.x * 100}%, 100% - 194px)`,
              top: `min(${plant.y * 100}%, 100% - 40px)`,
            }}
            onBlur={(e) => planted(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key === "Escape") {
                e.currentTarget.value = "";
                setPlant(null);
              }
            }}
          />
        ) : null}
      </div>
    </div>
  );
}
