"use client";

import * as React from "react";
import {
  ArrowDown,
  Check,
  ChevronDown,
  ChevronUp,
  Minus,
  Pause,
  Play,
  Plus,
  Undo2,
} from "lucide-react";

import type { Answer } from "@/lib/stream/fragments";
import {
  bare,
  isMark,
  lettersFor,
  motifOf,
  turnsOf,
} from "@/lib/stream/lexicon";
import { canGoBackTo } from "@/lib/stream/host";
import { type Did, newId, type Op, type Word as Told } from "@/lib/stream/log";
import {
  type Grip,
  GRIPS,
  HEAVIEST,
  sceneAt,
  span,
  type Token,
} from "@/lib/stream/mind";
import { Painter } from "@/lib/stream/paint";
import { alone, Room, together } from "@/lib/stream/room";
import { settle } from "@/lib/stream/settle";
import { Stage, type Touched } from "@/lib/stream/stage";
import type { Ask } from "@/lib/stream/teller";
import { Rambler, type Said, wordsOf } from "@/lib/stream/voice";

/** How far a word is dragged, in pixels, to turn once or to double. */
const TURN_PX = 24;
const WEIGH_PX = 110;
const UNDOS = 40;

/** How long a change that somebody else made is pointed out. */
const NOTICED_MS = 2600;
/** How long a remark stays. */
const REMARK_MS = 6000;

interface Hold {
  from: number;
  to: number;
  grip: Grip;
  letter: number;
  /** What was held, as it was, and everything else it could be. */
  was: Token[];
  options: Said[][];
  turned: number;
  /** The same as options, once they have been seen. */
  settled: Told[][];
  /** What it was made to weigh, if it was. */
  weight: number | null;
  /** What it is turned into was typed. */
  typed: boolean;
  id: string;
}

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));
const heavy = (weight: number) =>
  weight === 1
    ? undefined
    : {
        fontWeight: Math.round(clamp(400 + (weight - 1) * 230, 200, 860)),
        fontSize: `${clamp(1 + (weight - 1) * 0.22, 0.8, 1.45)}em`,
      };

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

/** Which letter of a word is under the pointer. */
function letterAt(el: Element, x: number): number {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let n = 0;
  for (let node = walk.nextNode(); node; node = walk.nextNode())
    for (let i = 0; i < (node.textContent ?? "").length; i++, n++) {
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      if (x <= range.getBoundingClientRect().right) return n;
    }
  return Math.max(0, n - 1);
}

const Word = React.memo(function Word(props: {
  at: number;
  text: string;
  weight: number;
  hand: boolean;
  seen: boolean;
  lit: boolean;
  /** Somebody else has just done something to it. */
  theirs: boolean;
  held: boolean;
  letter: number;
  before?: string;
  after?: string;
}) {
  const { at, text, weight, held, letter, before, after } = props;
  const dial = before !== undefined;
  return (
    <span
      data-i={at}
      className={dial ? "str-word str-dial" : "str-word"}
      data-seen={props.seen || undefined}
      data-hand={props.hand || undefined}
      data-lit={props.lit || undefined}
      data-theirs={props.theirs || undefined}
      data-held={held || undefined}
      data-struck={weight === 0 || undefined}
      data-before={before}
      data-after={after}
      style={heavy(weight)}
    >
      {held && letter >= 0 ? (
        <>
          {text.slice(0, letter)}
          <mark>{text[letter]}</mark>
          {text.slice(letter + 1)}
        </>
      ) : (
        text
      )}
    </span>
  );
});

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
    hold: null as Hold | null,
    writing: false,
    seen: new Set<string>(),
  }).current;
  const room = React.useRef<Room>(null);
  const rambler = React.useRef<Rambler>(null);
  const stage = React.useRef<Stage>(null);
  const [grip, setGrip] = React.useState<Grip>("word");
  const [over, setOver] = React.useState<
    (Touched & { px: number; py: number }) | null
  >(null);
  const [plant, setPlant] = React.useState<{ x: number; y: number } | null>(
    null,
  );
  const [remark, setRemark] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState<string | null>(null);
  it.writing = plant !== null || draft !== null;

  /* --- what is the case ----------------------------------------------------- */

  const look = React.useCallback(
    (fresh?: string) => {
      if (it.following) it.gaze = it.tokens.length - 1;
      it.gaze = clamp(it.gaze, -1, it.tokens.length - 1);
      const scene = sceneAt(it.tokens, it.gaze);
      it.seen = new Set(scene.seen.map((s) => s.id));
      stage.current?.show(scene, fresh);
      redraw();
    },
    [it],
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
      const { hold } = it;
      if (hold) {
        const op = room.current.doing;
        const ids =
          op?.k === "swap"
            ? op.words.map((_, i) => `${op.id}.${i}`)
            : hold.was.map((t) => t.id);
        hold.from = it.tokens.findIndex((t) => t.id === ids[0]);
        hold.to = it.tokens.findIndex((t) => t.id === ids[ids.length - 1]);
        if (hold.from < 0 || hold.to < hold.from) {
          // Somebody else has had it out of our hands.
          it.hold = null;
          room.current.doing = null;
          setDraft(null);
          return refold(fresh);
        }
      }
      look(fresh);
    },
    [it, look],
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

  const undo = React.useCallback(() => {
    const of = it.past.pop();
    if (!of) return;
    it.hold = null;
    room.current?.do({ k: "undo", id: newId(), of });
    refold();
  }, [it, refold]);

  /* --- holding words ---------------------------------------------------------- */

  /** What has been done to what is held, as something to do. */
  const deed = (hold: Hold): Op | null => {
    const { was, options, turned, weight, typed, id } = hold;
    const said = options[turned];
    if (turned === 0) {
      if (weight === null) return null;
      const words = was
        .filter((t) => !isMark(t.text))
        .map((t) => [t.id, { weight }]);
      return { k: "set", id, words: Object.fromEntries(words) };
    }
    // Each thing it could be has a place to be in, found the first time.
    const settled = (hold.settled[turned] ??= settle(
      it.tokens.slice(0, hold.from),
      said.map(({ text }) => ({ text, hand: true, ...(typed && { typed }) })),
    ));
    const old = was.find((t) => !isMark(t.text))?.weight || 1;
    const words = settled.map((word) =>
      isMark(word.text) ? word : { ...word, weight: weight ?? old },
    );
    if (words.length === was.length)
      // (Where somebody put it, it stays.)
      return {
        ...{ k: "set", id },
        words: Object.fromEntries(was.map((t, i) => [t.id, words[i]])),
      };
    const [from, to] = [was[0].id, was[was.length - 1].id];
    return { k: "swap", id, from, to, words };
  };

  /** Shows the held words as they are after being turned or weighed. */
  const reshape = (hold: Hold) => {
    room.current!.doing = deed(hold);
    refold();
    const held = it.tokens.slice(hold.from, hold.to + 1);
    look(held.find((t) => !isMark(t.text))?.id);
  };

  /** Lets go, and lets everybody know if anything was done. */
  const letGo = () => {
    const hold = it.hold;
    if (!hold) return;
    const op = room.current!.doing;
    const now = it.tokens.slice(hold.from, hold.to + 1);
    it.hold = null;
    room.current!.doing = null;
    setDraft(null);
    const text = (list: Token[]) =>
      list
        .filter((t) => !isMark(t.text))
        .map((t) => t.text)
        .join(" ");
    const weigh = (list: Token[]) =>
      list.find((t) => !isMark(t.text))?.weight ?? 1;
    const [a, b] = [weigh(hold.was), weigh(now)];
    const turned = text(now) !== text(hold.was);
    if (!op || (!turned && a === b)) return refold();
    const kind: Answer =
      b === 0 ? "erase" : turned ? "change" : b > a ? "grow" : "shrink";
    change({ ...op, did: [kind, text(now)] } as Op);
  };

  const pickUp = (at: number, by: Grip, letter = 0) => {
    const id = it.tokens[at]?.id;
    letGo();
    const { tokens } = it;
    // (Letting go may have moved it along.)
    at = tokens.findIndex((t) => t.id === id);
    if (at < 0 || isMark(tokens[at].text)) return null;
    const { from, to } = span(tokens, at, by);
    const was = tokens.slice(from, to + 1);
    const one = tokens[at];
    const spot = clamp(letter, 0, one.text.length - 1);
    const options: Said[][] =
      by === "letter"
        ? lettersFor(one.text, spot).map((text) => [{ text }])
        : by === "word"
          ? turnsOf(one.text, one.turns).map((text) => [{ text }])
          : [was];
    it.hold = {
      ...{
        from,
        to,
        was,
        options,
        turned: 0,
        settled: [],
        weight: null,
        typed: false,
      },
      ...{ grip: by, id: newId() },
      letter: by === "letter" ? spot : -1,
    };
    redraw();
    return it.hold;
  };

  const turn = (by: number) => {
    const hold = it.hold;
    if (!hold || !by) return;
    const many = hold.grip === "phrase" || hold.grip === "sentence";
    let to = hold.turned + by;
    if (many) {
      to = Math.max(0, to);
      const mark = hold.was[hold.was.length - 1];
      rambler.current ??= new Rambler();
      while (hold.options.length <= to)
        hold.options.push([
          ...rambler.current.instead(
            hold.was.map((t) => t.text),
            it.tokens.slice(0, hold.from).map((t) => t.text),
          ),
          ...(isMark(mark.text) ? [{ text: mark.text }] : []),
        ]);
    } else {
      const n = hold.options.length;
      to = ((to % n) + n) % n;
    }
    hold.turned = to;
    reshape(hold);
  };

  const weigh = (how: (w: number) => number) => {
    const hold = it.hold;
    if (!hold) return;
    const is = it.tokens
      .slice(hold.from, hold.to + 1)
      .find((t) => !isMark(t.text));
    hold.weight = how(is?.weight ?? 1);
    reshape(hold);
  };

  const rewrite = (text: string) => {
    const hold = it.hold;
    setDraft(null);
    if (!hold) return;
    const said = wordsOf(text);
    if (!said.length) return weigh(() => 0);
    const ending = hold.was[hold.was.length - 1].text;
    if (isMark(ending) && !isMark(said[said.length - 1])) said.push(ending);
    hold.options.push(said.map((t) => ({ text: t, hand: true })));
    hold.turned = hold.options.length - 1;
    // A word or two may be meant as a thing. A whole sentence is only talk.
    hold.typed = said.filter((w) => !isMark(w)).length < 3;
    reshape(hold);
    letGo();
    words.current?.focus({ preventScroll: true });
  };

  /** Forgets everything after what is held, and carries on from there. */
  const goOn = () => {
    const at = it.hold?.to ?? -1;
    letGo();
    const after = it.tokens[at]?.id;
    if (!after) return;
    it.following = true;
    play(true);
    change({ k: "cut", id: newId(), after });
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

  /** A drag that began on a word: up and down turns it, sideways weighs it. */
  const onWordDown = (event: React.PointerEvent) => {
    stir();
    const el = (event.target as Element).closest?.("[data-i]");
    if (event.button !== 0 || (event.target as Element).closest("input"))
      return;
    if (!el) return letGo();
    const at = Number(el.getAttribute("data-i"));
    const already = it.hold && at >= it.hold.from && at <= it.hold.to;
    // A finger on a loose word may only want to scroll. It picks the word up
    // by tapping it (onWordTap), and drags it after that.
    if (event.pointerType !== "mouse" && !already) return;
    const sameLetter =
      grip !== "letter" || it.hold?.letter === letterAt(el, event.clientX);
    if (!already || !sameLetter) pickUp(at, grip, letterAt(el, event.clientX));
    if (!it.hold) return;
    event.preventDefault();
    words.current?.focus({ preventScroll: true });

    const [x0, y0] = [event.clientX, event.clientY];
    const weights = it.hold.was.map((t) => t.weight);
    const start = weights.find((w) => w !== 1) ?? weights[0];
    let way: "turn" | "weigh" | null = null;
    let turned = 0;
    const move = (e: PointerEvent) => {
      const [dx, dy] = [e.clientX - x0, e.clientY - y0];
      if (!way && Math.hypot(dx, dy) > 6)
        way = Math.abs(dy) > Math.abs(dx) ? "turn" : "weigh";
      if (way === "turn") {
        const to = Math.round(dy / TURN_PX);
        turn(to - turned);
        turned = to;
      } else if (way === "weigh") {
        const w = clamp(start + dx / WEIGH_PX, 0, HEAVIEST);
        weigh(() => (w < 0.15 ? 0 : w));
      }
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (way) letGo();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  const onWordTap = (event: React.MouseEvent) => {
    const el = (event.target as Element).closest?.("[data-i]");
    if (!el || it.hold || it.writing) return;
    // (A mouse has had its say by now: this is a finger.)
    if ((event.nativeEvent as PointerEvent).pointerType === "mouse") return;
    pickUp(
      Number(el.getAttribute("data-i")),
      grip,
      letterAt(el, event.clientX),
    );
  };

  const regrip = (to: Grip) => {
    setGrip(to);
    const hold = it.hold;
    if (hold) pickUp(hold.from, to, Math.max(0, hold.letter));
  };

  const onKey = (event: React.KeyboardEvent) => {
    if (event.target instanceof HTMLInputElement) return;
    stir();
    const { key } = event;
    if ((event.metaKey || event.ctrlKey) && key === "z") {
      event.preventDefault();
      return undo();
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const hold = it.hold;
    const used = () => event.preventDefault();
    const step = (by: 1 | -1) => {
      if (!hold) return;
      if (hold.grip === "letter") {
        const to = hold.letter + by;
        if (to >= 0 && to < it.tokens[hold.from].text.length)
          return pickUp(hold.from, "letter", to);
      }
      let at = by > 0 ? hold.to + 1 : hold.from - 1;
      while (it.tokens[at] && isMark(it.tokens[at].text)) at += by;
      if (it.tokens[at]) pickUp(at, hold.grip, by > 0 ? 0 : 99);
    };
    if (!hold) {
      if (key === " ") {
        used();
        play(!it.playing);
      } else if (key.startsWith("Arrow") || key === "Enter") {
        used();
        let at = it.gaze;
        while (it.tokens[at] && isMark(it.tokens[at].text)) at--;
        pickUp(at, grip);
      }
      return;
    }
    if (key === "Escape") letGo();
    else if (key === "ArrowUp") turn(-1);
    else if (key === "ArrowDown") turn(1);
    else if (key === "ArrowLeft") step(-1);
    else if (key === "ArrowRight") step(1);
    else if (key === "Backspace" || key === "Delete") {
      weigh(() => 0);
      letGo();
    } else if (key === "Enter") setDraft(heldText());
    else if (/^[\p{L}\p{N}]$/u.test(key)) setDraft(key);
    else return;
    used();
  };

  const heldText = () => {
    const hold = it.hold;
    if (!hold) return "";
    return it.tokens
      .slice(hold.from, hold.to + 1)
      .reduce((s, t) => s + (isMark(t.text) || !s ? "" : " ") + t.text, "");
  };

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
    letGo();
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
        const i = thing ? it.tokens.findIndex((t) => t.id === thing.id) : -1;
        if (carried && i >= 0) {
          pickUp(i, "word");
          setGrip("word");
          words.current
            ?.querySelector(`[data-i="${i}"]`)
            ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
          words.current?.focus({ preventScroll: true });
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
      if (it.hold || !stage.current || !room.current) return;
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
    const live = (room.current = new Room(
      ask ? alone(ask) : together,
      (theirs) => {
        const ids = theirs.flatMap((op) =>
          op.k === "set"
            ? Object.keys(op.words)
            : op.k === "swap" || op.k === "put"
              ? op.words.map((_, i) => `${op.id}.${i}`)
              : [],
        );
        if (ids.length) {
          it.theirs = new Set(ids);
          window.clearTimeout(notice);
          notice = window.setTimeout(() => {
            it.theirs = new Set();
            redraw();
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
      (why) => {
        setRemark(why);
        window.setTimeout(() => setRemark(null), REMARK_MS);
      },
    ));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // Something to look at, all the same.
      it.playing = live.playing = false;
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
        const by = live.now();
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
      live.close();
      painter.current = null;
    };
  }, [it, look, refold, ask]);

  /* Keeps up with the last word, unless somebody has scrolled back. */
  React.useLayoutEffect(() => {
    const el = words.current;
    if (el && it.following && !it.hold) el.scrollTop = el.scrollHeight;
  });

  const onScroll = () => {
    const el = words.current!;
    if (it.hold) return;
    const end = el.scrollHeight - el.clientHeight - el.scrollTop;
    const following = end < 30;
    if (following && it.following) return;
    it.following = following;
    if (!following) {
      // The picture is of the last word that is still in view.
      const bottom = el.getBoundingClientRect().bottom - 20;
      const all = el.querySelectorAll("[data-i]");
      let [lo, hi] = [0, all.length - 1];
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (all[mid].getBoundingClientRect().top < bottom) lo = mid;
        else hi = mid - 1;
      }
      it.gaze = Number(all[lo]?.getAttribute("data-i") ?? it.gaze);
    }
    look();
  };

  /* --- all of it -------------------------------------------------------------------- */

  const { tokens, hold, playing } = it;
  const single = hold && (hold.grip === "word" || hold.grip === "letter");
  const option = (by: number) => {
    if (!hold || !single) return undefined;
    const n = hold.options.length;
    return hold.options[(hold.turned + by + n) % n][0].text;
  };

  return (
    <div className="str-piece">
      <div className="str-side" onKeyDown={onKey}>
        <div
          ref={words}
          className="str-words"
          role="group"
          tabIndex={0}
          aria-label="The stream. Arrow keys take hold of a word: up and down turn it, left and right move along, typing replaces it, Backspace strikes it out, Escape lets go. Space stops and starts the stream."
          onPointerDown={onWordDown}
          onClick={onWordTap}
          onScroll={onScroll}
        >
          <div className="str-flow">
            <p>
              {tokens.map((t, i) => {
                const held = !!hold && i >= hold.from && i <= hold.to;
                if (held && draft !== null)
                  return i === hold.from ? (
                    <input
                      key="rewrite"
                      className="str-rewrite"
                      aria-label="Say this instead"
                      autoFocus
                      value={draft}
                      maxLength={300}
                      onChange={(e) => setDraft(e.target.value)}
                      onBlur={() => draft !== null && rewrite(draft)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") rewrite(draft);
                        if (e.key === "Escape") setDraft(null);
                      }}
                    />
                  ) : null;
                if (isMark(t.text)) return <span key={t.id}>{t.text}</span>;
                return (
                  <React.Fragment key={t.id}>
                    {i > 0 ? " " : null}
                    <Word
                      at={i}
                      text={t.text}
                      weight={t.weight}
                      hand={t.hand}
                      seen={it.seen.has(t.id)}
                      lit={over?.id === t.id}
                      theirs={it.theirs.has(t.id)}
                      held={held}
                      letter={held ? hold.letter : -1}
                      before={held ? option(-1) : undefined}
                      after={held ? option(1) : undefined}
                    />
                  </React.Fragment>
                );
              })}
              {playing && !hold ? <span className="str-caret" /> : null}
            </p>
          </div>
        </div>

        <div className="str-tools">
          {hold ? (
            <>
              <button onClick={() => turn(-1)} aria-label="Turn it back">
                <ChevronUp className="size-4" />
              </button>
              <button onClick={() => turn(1)} aria-label="Turn it on">
                <ChevronDown className="size-4" />
              </button>
              <button
                onClick={() => weigh((w) => clamp(w - 0.4, 0.3, HEAVIEST))}
                aria-label="Make it matter less"
              >
                <Minus className="size-4" />
              </button>
              <button
                onClick={() => weigh((w) => clamp(w + 0.4, 0.3, HEAVIEST))}
                aria-label="Make it matter more"
              >
                <Plus className="size-4" />
              </button>
              <button onClick={() => setDraft(heldText())}>Rewrite</button>
              <button
                onClick={() => {
                  weigh((w) => (w ? 0 : 1));
                  letGo();
                }}
              >
                {tokens[hold.from]?.weight === 0 ? "Bring back" : "Strike out"}
              </button>
              {canGoBackTo(tokens[hold.to], room.current?.log ?? []) ? (
                <button onClick={goOn}>Go on from here</button>
              ) : null}
              <button onClick={letGo} aria-label="Let go">
                <Check className="size-4" />
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => {
                  stir();
                  play(!playing);
                }}
                aria-label={playing ? "Stop the stream" : "Start the stream"}
              >
                {playing ? (
                  <Pause className="size-4" />
                ) : (
                  <Play className="size-4" />
                )}
              </button>
              <span
                className="str-grips"
                role="group"
                aria-label="Take hold of"
              >
                {GRIPS.map((g) => (
                  <button
                    key={g}
                    aria-pressed={grip === g}
                    onClick={() => regrip(g)}
                  >
                    {g[0].toUpperCase() + g.slice(1)}
                  </button>
                ))}
              </span>
              <button
                onClick={undo}
                disabled={!it.past.length}
                aria-label="Undo"
              >
                <Undo2 className="size-4" />
              </button>
              {it.following ? null : (
                <button
                  onClick={() => {
                    it.following = true;
                    look();
                  }}
                >
                  <ArrowDown className="size-4" /> Now
                </button>
              )}
            </>
          )}
          <p className="str-hint">
            {remark
              ? remark
              : hold
                ? "Drag it up or down to turn it into something else, sideways to make it matter more or less. Or just type."
                : `${room.current?.byItself ? "" : "Everybody here has this one stream, and sees what you do to it. "}Take hold of any word, or anything in the picture. Touch an empty part of the picture to put something there.`}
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
          onPointerLeave={() => setOver(null)}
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
