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
import { bare, isMark, lettersFor, turnsOf } from "@/lib/stream/lexicon";
import {
  type Grip,
  GRIPS,
  HEAVIEST,
  sceneAt,
  span,
  token,
  type Token,
} from "@/lib/stream/mind";
import { Painter } from "@/lib/stream/paint";
import { Stage, type Touched } from "@/lib/stream/stage";
import { type Ask, Claude, type Said, wordsOf } from "@/lib/stream/voice";

/** Words a second, and how long a comma and a full stop are, in words. */
const PACE = 2.6;
const COMMA = 0.7;
const STOP = 1.8;
/** Words kept to look back over; past this the oldest are let go. */
const KEPT = 1200;
/** How far a word is dragged, in pixels, to turn once or to double. */
const TURN_PX = 24;
const WEIGH_PX = 110;
const UNDOS = 40;

interface Hold {
  from: number;
  to: number;
  grip: Grip;
  letter: number;
  /** What was held, as it was, and everything else it could be. */
  was: Token[];
  options: Said[][];
  turned: number;
}

interface Past {
  tokens: Token[];
  /** Words newer than this were said since, and stay when it is undone. */
  since: number;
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

/** `ask` is another way to reach Claude than this site's own server. */
export function Stream({ ask }: { ask?: Ask }) {
  const [, redraw] = React.useReducer((n: number) => n + 1, 0);
  const words = React.useRef<HTMLDivElement>(null);
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const picture = React.useRef<HTMLDivElement>(null);
  const it = React.useRef({
    tokens: [] as Token[],
    past: [] as Past[],
    phrase: 0,
    waiting: [] as Said[],
    /** Seconds until the next word. */
    rest: 0.4,
    /** The word the picture is of: the last one, or one scrolled back to. */
    gaze: -1,
    following: true,
    playing: true,
    hold: null as Hold | null,
    writing: false,
    seen: new Set<number>(),
  }).current;
  const voice = React.useRef<Claude>(null);
  const stage = React.useRef<Stage>(null);
  const [grip, setGrip] = React.useState<Grip>("word");
  const [over, setOver] = React.useState<
    (Touched & { px: number; py: number }) | null
  >(null);
  const [plant, setPlant] = React.useState<{ x: number; y: number } | null>(
    null,
  );
  const [draft, setDraft] = React.useState<string | null>(null);
  it.writing = plant !== null || draft !== null;

  /* --- what is the case ----------------------------------------------------- */

  const look = React.useCallback(
    (fresh?: number) => {
      if (it.following) it.gaze = it.tokens.length - 1;
      it.gaze = clamp(it.gaze, -1, it.tokens.length - 1);
      const scene = sceneAt(it.tokens, it.gaze);
      it.seen = new Set(scene.seen.map((s) => s.id));
      stage.current?.show(scene, fresh);
      redraw();
    },
    [it],
  );

  const change = React.useCallback(
    (to: Token[], before = it.tokens) => {
      const last = Math.max(
        0,
        ...before.map((t) => t.id),
        ...to.map((t) => t.id),
      );
      it.past.push({ tokens: before, since: last });
      if (it.past.length > UNDOS) it.past.shift();
      it.tokens = to;
      it.waiting = [];
    },
    [it],
  );

  const undo = React.useCallback(() => {
    const past = it.past.pop();
    if (!past) return;
    it.hold = null;
    it.tokens = [...past.tokens, ...it.tokens.filter((t) => t.id > past.since)];
    look();
  }, [it, look]);

  const answer = React.useCallback((kind: Answer, what: string) => {
    voice.current?.answer(kind, what);
  }, []);

  const spoken = React.useCallback(
    () => it.tokens.filter((t) => t.weight > 0).map((t) => t.text),
    [it],
  );

  /* --- holding words ---------------------------------------------------------- */

  /** Shows the held words as they are after being turned or weighed. */
  const reshape = React.useCallback(
    (hold: Hold, turned: number, weigh: (w: number) => number) => {
      const said = hold.options[turned];
      const now = it.tokens.slice(hold.from, hold.to + 1);
      const same = hold.options[0] === said;
      const weight = now.find((t) => !isMark(t.text))?.weight ?? 1;
      const next = (
        turned === hold.turned
          ? now
          : same
            ? hold.was.map((t) => ({ ...t, weight }))
            : said.map((s, i) => ({
                ...token({ ...s, hand: true }, hold.was[0].phrase),
                // A word that is turned keeps its place in the picture.
                ...(said.length === hold.was.length
                  ? { id: hold.was[i].id, place: hold.was[i].place }
                  : {}),
                weight,
              }))
      ).map((t) => (isMark(t.text) ? t : { ...t, weight: weigh(t.weight) }));
      it.tokens = [
        ...it.tokens.slice(0, hold.from),
        ...next,
        ...it.tokens.slice(hold.to + 1),
      ];
      hold.to = hold.from + next.length - 1;
      hold.turned = turned;
      look(next.find((t) => !isMark(t.text))?.id);
    },
    [it, look],
  );

  /** Lets go, and lets the stream know if anything was done. */
  const letGo = React.useCallback(() => {
    const hold = it.hold;
    if (!hold) return;
    it.hold = null;
    setDraft(null);
    const now = it.tokens.slice(hold.from, hold.to + 1);
    const text = (list: Token[]) =>
      list
        .filter((t) => !isMark(t.text))
        .map((t) => t.text)
        .join(" ");
    const weigh = (list: Token[]) =>
      list.find((t) => !isMark(t.text))?.weight ?? 1;
    const [a, b] = [weigh(hold.was), weigh(now)];
    if (text(now) === text(hold.was) && a === b) return look();
    change(it.tokens, [
      ...it.tokens.slice(0, hold.from),
      ...hold.was,
      ...it.tokens.slice(hold.to + 1),
    ]);
    if (b === 0) answer("erase", text(now));
    else if (text(now) !== text(hold.was)) answer("change", text(now));
    else answer(b > a ? "grow" : "shrink", text(now));
    look();
  }, [it, look, change, answer]);

  const pickUp = React.useCallback(
    (at: number, by: Grip, letter = 0) => {
      letGo();
      const { tokens } = it;
      if (!tokens[at] || isMark(tokens[at].text)) return null;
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
        ...{ from, to, was, options, turned: 0 },
        grip: by,
        letter: by === "letter" ? spot : -1,
      };
      redraw();
      return it.hold;
    },
    [it, letGo],
  );

  const turn = React.useCallback(
    (by: number) => {
      const hold = it.hold;
      if (!hold || !by) return;
      const many = hold.grip === "phrase" || hold.grip === "sentence";
      let to = hold.turned + by;
      if (many) {
        to = Math.max(0, to);
        const mark = hold.was[hold.was.length - 1];
        while (hold.options.length <= to)
          hold.options.push([
            ...voice.current!.instead(
              hold.was.map((t) => t.text),
              it.tokens.slice(0, hold.from).map((t) => t.text),
            ),
            ...(isMark(mark.text) ? [{ text: mark.text }] : []),
          ]);
      } else {
        const n = hold.options.length;
        to = ((to % n) + n) % n;
      }
      reshape(hold, to, (w) => w);
    },
    [it, reshape],
  );

  const weigh = React.useCallback(
    (how: (w: number) => number) => {
      if (it.hold) reshape(it.hold, it.hold.turned, how);
    },
    [it, reshape],
  );

  const rewrite = (text: string) => {
    const hold = it.hold;
    setDraft(null);
    if (!hold) return;
    const said = wordsOf(text);
    if (!said.length) return weigh(() => 0);
    const ending = hold.was[hold.was.length - 1].text;
    if (isMark(ending) && !isMark(said[said.length - 1])) said.push(ending);
    hold.options.push(said.map((t) => ({ text: t, hand: true })));
    reshape(hold, hold.options.length - 1, (w) => w || 1);
    // A word or two may be meant as a thing. A whole sentence is only talk.
    if (said.filter((w) => !isMark(w)).length < 3)
      for (let i = hold.from; i <= hold.to; i++)
        it.tokens[i] = { ...it.tokens[i], typed: true };
    letGo();
    words.current?.focus({ preventScroll: true });
  };

  /** Forgets everything after what is held, and carries on from there. */
  const goOn = () => {
    const at = it.hold?.to;
    if (at === undefined) return;
    letGo();
    change(it.tokens.slice(0, at + 1));
    // (There is nothing to remark on, but what was coming no longer follows.)
    voice.current?.forget();
    it.following = true;
    it.playing = true;
    look();
  };

  const stir = () => voice.current?.stir();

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
        it.playing = !it.playing;
        redraw();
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
  const mark = (id: number, how: Partial<Token>) => {
    change(it.tokens.map((t) => (t.id === id ? { ...t, ...how } : t)));
  };

  /** Every mention of a thing that the picture can still see, struck out. */
  const rubOut = (thing: Touched) => {
    const keys = new Set([thing.id]);
    let tokens = it.tokens;
    // An older mention would bring it straight back.
    for (let i = 0; i < 12; i++) {
      const struck = new Set(keys);
      tokens = tokens.map((t) => (struck.has(t.id) ? { ...t, weight: 0 } : t));
      const again = sceneAt(tokens, it.gaze).seen.find(
        (s) => s.key === thing.key,
      );
      if (!again) break;
      keys.add(again.id);
    }
    change(tokens);
    answer("erase", thing.text);
    look();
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
        if (went > 60) answer("smear", "");
        return;
      }
      const [dx, dy] = [last.x - at.x, last.y - at.y];
      const x = carried.x + dx;
      const y = carried.y + dy;
      if (last.x < 0 || last.x > 1 || last.y < 0 || last.y > 1)
        return rubOut(carried);
      mark(carried.id, { place: { x, y } });
      const upright = Math.abs(dy) > Math.abs(dx);
      answer(
        upright ? (dy < 0 ? "up" : "down") : dx < 0 ? "left" : "right",
        carried.text,
      );
      look();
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
    const phrase = ++it.phrase;
    const made = said.map((t) => token({ text: t, hand: true }, phrase, true));
    // Whichever of the words the painter knows goes where the finger was.
    const shown = sceneAt(made, made.length - 1).seen[0]?.id;
    const main = made.find((t) => t.id === shown) ?? made[made.length - 1];
    main.place = { x: at.x, y: clamp(at.y + 0.06, 0, 0.98) };
    main.weight = 1.3;
    const end = it.tokens[it.tokens.length - 1];
    const comma =
      end && !isMark(end.text) ? [token({ text: "," }, phrase)] : [];
    change([...it.tokens, ...comma, ...made]);
    it.following = true;
    answer("place", said.join(" "));
    look(main.id);
  };

  /* A wheel over a thing makes it more, or less, and its word with it. */
  React.useEffect(() => {
    const el = canvas.current!;
    let now: { thing: Touched; from: number; before: Token[] } | null = null;
    let timer = 0;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      if (it.hold || !stage.current) return;
      const box = el.getBoundingClientRect();
      const thing =
        now?.thing ??
        stage.current.at(
          (event.clientX - box.left) / box.width,
          (event.clientY - box.top) / box.height,
        );
      if (!thing) return;
      const is = it.tokens.find((t) => t.id === thing.id);
      if (!is) return;
      now ??= { thing, from: is.weight, before: it.tokens };
      const weight = clamp(is.weight - event.deltaY * 0.003, 0.3, HEAVIEST);
      it.tokens = it.tokens.map((t) =>
        t.id === thing.id ? { ...t, weight } : t,
      );
      look();
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!now) return;
        const { from, before, thing: done } = now;
        now = null;
        // Words said since it began are not part of what would be undone.
        const known = new Set(before.map((t) => t.id));
        const since = it.tokens.filter((t) => !known.has(t.id));
        change(it.tokens, [...before, ...since]);
        const to = it.tokens.find((t) => t.id === done.id)?.weight ?? from;
        answer(to > from ? "grow" : "shrink", done.text);
      }, 450);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", wheel);
      window.clearTimeout(timer);
    };
  }, [it, look, change, answer]);

  /* --- time passing --------------------------------------------------------------- */

  const painter = React.useRef<Painter>(null);

  React.useEffect(() => {
    const el = canvas.current!;
    const box = picture.current!;
    voice.current = new Claude(ask);
    const seeing = (stage.current = new Stage());
    // Without WebGL it shows the model instead of the painting.
    let plain: CanvasRenderingContext2D | null = null;
    try {
      painter.current = new Painter(el);
    } catch (error) {
      console.warn("Not painted:", error);
      plain = el.getContext("2d");
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      it.playing = false;
      // Something to look at, all the same.
      while (it.tokens.length < 40) say();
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

    function say() {
      if (!it.waiting.length) {
        it.waiting = voice.current!.next(spoken());
        it.phrase++;
      }
      const said = it.waiting.shift();
      // Nothing yet: Claude is thinking.
      if (!said) return void (it.rest = 0.12);
      const end = it.tokens[it.tokens.length - 1];
      // Two stops in a row, or one before anything has been said, is a slip.
      if (isMark(said.text) && (!end || isMark(end.text))) return;
      const one = token(said, it.phrase);
      it.tokens = [...it.tokens, one];
      if (it.tokens.length > KEPT) {
        const gone = KEPT / 4;
        it.tokens = it.tokens.slice(gone);
        it.gaze -= gone;
        it.past = [];
      }
      const pause = isMark(one.text)
        ? /[.?!]/.test(one.text)
          ? STOP
          : COMMA
        : 0.7 + one.text.length * 0.06;
      it.rest += pause / PACE;
      look(one.id);
    }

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

      const talking = it.playing && !it.hold && !it.writing;
      if (talking) {
        it.rest -= dt;
        if (it.rest <= 0) say();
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
      voice.current?.forget();
      painter.current = null;
    };
  }, [it, look, spoken, ask]);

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
              <button onClick={goOn}>Go on from here</button>
              <button onClick={letGo} aria-label="Let go">
                <Check className="size-4" />
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => {
                  stir();
                  it.playing = !playing;
                  redraw();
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
            {hold
              ? "Drag it up or down to turn it into something else, sideways to make it matter more or less. Or just type."
              : "Take hold of any word, or anything in the picture. Touch an empty part of the picture to put something there."}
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
