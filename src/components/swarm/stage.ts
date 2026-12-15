import type { Pulse, Section } from "./audio";
import { VOICE } from "./clip";
import { MONO, TAU, alpha, clamp, hash, lerp, smooth } from "./kit";
import type { Hand } from "./roll";

/* ==========================================================================
   The stage: one canvas the size of the window, and on it the hundred
   cells, each drawing on a small canvas of its own.

   What it shows follows the music (audio.ts), section by section:

   prompt, build   The hive. Every agent turns up when it really signed in,
                   spins while it really worked, blinks when a check really
                   failed and opens into its cell when it really passed: the
                   run that made this page, played back in a minute.
   drop, drop2     The wall: all of them at once, dealt and re-dealt, and one
                   at a time thrown up to fill the window.
   lull            They go round as a flock, as the birds do on About, and
                   two of them have their quests read out: what each agent's
                   own sub-agent found it had been after, written first in
                   the machine's marks and then made out into words.
   crash           Nothing more is drawn. What is there tears and goes dark.
   ========================================================================== */

/** Where the video is to sit, in the window: the show puts it there. */
export interface Seat {
  x: number;
  y: number;
  w: number;
  h: number;
  on: boolean;
}

/** One colour for each kind of model in the swarm. */
const TIER: Record<Hand["model"], string> = {
  fable: "#ff2bd6",
  opus: "#ffd400",
  sonnet: "#00ffd0",
  haiku: "#f2f2f2",
};
const WRONG = "#ff3b30";

/** The machine's own writing, before it has been made out. */
const MARKS = "⠁⠃⠉⠙⠑⠋⠛⠓⠊⠚⠅⠇⠍⠝⠕⠏⠟⠗⠎⠞⠥⠧⠺⠭⠽⠵⣿⣷⣯⣟⡿⢿⣻⣽⣾";
/** How long each quest is left up in the lull (beats). */
const QUEST_BEATS = 16;

const GOLDEN = Math.PI * (3 - Math.sqrt(5));
/** The biggest the canvas for the one filling the window gets, in pixels. */
const MOST_PIXELS = 1_500_000;
/**
 * How long a frame may take to draw (milliseconds), so that there is one
 * for every refresh of the screen, and the least of it the cells get
 * whatever else is going on. The cells take turns, and each is owed the
 * same time: TURN of it every time round. One that takes longer than that
 * to draw waits until it is owed enough, so it is drawn less often and no
 * frame has to wait for it.
 */
const SPEND = 10;
const LEAST = 4;
const TURN = 2;
/** The video is never smaller than this: its player asks for 200 high. */
const SEAT_LEAST = 200;

/** Somewhere a cell draws. */
interface Sheet {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  /** How big it is, in CSS pixels: nothing until it has been drawn on. */
  w: number;
  h: number;
}

/*
 * Words are slow to draw at a size or a tilt they have not been drawn at
 * before, and fast at one they have: the browser keeps the letters it has
 * made. The cells push their words about freely, so every frame would be
 * new. Here a cell's words go from size to size and tilt to tilt in steps
 * too small to see on a picture that size, so that the same letters come
 * round again. The size a cell asks for and the scale it draws at are
 * taken together, as one size on the canvas: it is for that the letters
 * are made.
 */
const SIZE_STEP = Math.log(1.06);
const TILT_STEP = 0.03;
const stepped = (size: number) =>
  Math.exp(Math.round(Math.log(size) / SIZE_STEP) * SIZE_STEP);

/** A font as a cell asked for it, and its size apart from the rest. */
interface Asked {
  all: string;
  before: string;
  px: number;
  after: string;
}

function steady(ctx: CanvasRenderingContext2D) {
  const proto = CanvasRenderingContext2D.prototype;
  const font = Object.getOwnPropertyDescriptor(proto, "font");
  if (!font?.get || !font.set) return ctx;
  const write = font.set;
  // What the cell has asked for, which goes with its save() and restore();
  // and what the canvas has been given, which is changed only when needed.
  let asked: Asked = { all: "", before: "", px: 0, after: "" };
  let given = "";
  const kept: Asked[] = [];
  const give = (value: string) => {
    if (!value || value === given) return;
    given = value;
    write.call(ctx, value);
  };
  // A canvas that is given a new size forgets everything it was told.
  let width = 0;
  let height = 0;
  const check = () => {
    if (ctx.canvas.width === width && ctx.canvas.height === height) return;
    ({ width, height } = ctx.canvas);
    asked = { all: "", before: "", px: 0, after: "" };
    given = "";
    kept.length = 0;
  };

  Object.defineProperty(ctx, "font", {
    get: () => asked.all || font.get?.call(ctx),
    set: (value: string) => {
      const all = String(value);
      const parts = /^(.*?)(\d*\.?\d+)px(.*)$/.exec(all);
      const px = parts ? Number(parts[2]) : 0;
      asked =
        parts && px > 0
          ? { all, before: parts[1], px, after: parts[3] }
          : { all, before: "", px: 0, after: "" };
    },
  });
  ctx.save = () => {
    check();
    kept.push(asked);
    proto.save.call(ctx);
  };
  ctx.restore = () => {
    proto.restore.call(ctx);
    asked = kept.pop() ?? asked;
    // The canvas has gone back to the font it had then, whichever it was.
    given = "";
  };
  ctx.measureText = (text: string) => {
    check();
    give(asked.all);
    return proto.measureText.call(ctx, text);
  };
  for (const name of ["fillText", "strokeText"] as const) {
    const draw = proto[name];
    const ink = name === "fillText" ? "fillStyle" : "strokeStyle";
    ctx[name] = (text: string, x: number, y: number, most?: number) => {
      check();
      const at = ctx.getTransform();
      const wide = Math.hypot(at.a, at.b);
      const high = Math.hypot(at.c, at.d);
      // No size to go by, sheared, squashed flat, or inked with something
      // that has a place of its own (a gradient): drawn just as asked.
      if (
        !asked.px ||
        !(wide > 1e-6 && high > 1e-6) ||
        Math.abs(at.a * at.c + at.b * at.d) > 1e-3 * wide * high ||
        typeof ctx[ink] !== "string"
      ) {
        give(asked.all);
        if (most === undefined) draw.call(ctx, text, x, y);
        else draw.call(ctx, text, x, y, most);
        return;
      }
      // In the same place, at the size it comes to on the canvas, with
      // that and the tilt (and any squeeze) each on its step.
      const tilt = Math.round(Math.atan2(at.b, at.a) / TILT_STEP) * TILT_STEP;
      const cos = Math.cos(tilt);
      const sin = Math.sin(tilt);
      const squeeze = stepped(wide / high);
      const flip = at.a * at.d < at.b * at.c ? -1 : 1;
      const size = stepped(asked.px * high).toFixed(2);
      give(asked.before + size + "px" + asked.after);
      ctx.setTransform(
        cos * squeeze,
        sin * squeeze,
        -sin * flip,
        cos * flip,
        at.a * x + at.c * y + at.e,
        at.b * x + at.d * y + at.f,
      );
      const line = ctx.lineWidth;
      if (name === "strokeText") ctx.lineWidth = line * high;
      if (most === undefined) draw.call(ctx, text, 0, 0);
      else draw.call(ctx, text, 0, 0, (most * wide) / squeeze);
      if (name === "strokeText") ctx.lineWidth = line;
      ctx.setTransform(at);
    };
  }
  return ctx;
}

interface Host extends Sheet {
  hand: Hand;
  n: number;
  born: number;
  last: number;
  dead: boolean;
  /** In the hive: when it comes, when it opens, when it blinks (beats). */
  order: number;
  inBeat: number;
  passBeat: number;
  failBeats: number[];
  /** On the wall: which place it has been dealt. */
  slot: number;
  /** Where it is drawn now. */
  x: number;
  y: number;
  dw: number;
  dh: number;
  /** In the flock: which way it is going. */
  vx: number;
  vy: number;
  /**
   * What it takes to draw (ms), and how much time it is owed. Most of the
   * cost comes when a new picture is first used, so what the drawing took
   * is kept here until then.
   */
  cost: number;
  owed: number;
  drew: number;
}

export class Stage {
  /** Where the video should be this frame. */
  readonly seat: Seat = { x: 0, y: 0, w: 0, h: 0, on: false };

  private ctx: CanvasRenderingContext2D;
  private hosts: Host[];
  private W = 1;
  private H = 1;
  private scale = 1;
  private narrow = false;
  private cols = 10;
  private rows = 10;
  private tw = 1;
  private th = 1;
  private cursor = 0;
  /**
   * What the cells have taken of this frame, and what the rest of a frame
   * takes: the cells get what that leaves of SPEND.
   */
  private cells = 0;
  private rest = 3;
  private waiting: Host | null = null;
  private section: Section | "" = "";
  private era = -1;
  private last = 0;
  private flash = 0;
  private bloomed: Host[] = [];
  /** In the order they finished: the order they get the window in. */
  private byFinish: Host[];
  private soloed: Host | null = null;
  private soloSince = 0;
  /** The big canvas, for whichever one has the window, and who had it last. */
  private big: Sheet;
  private bigOf: Host | null = null;
  /** Whose quests are read out in the lull: different ones each visit. */
  private questers: Host[] = [];

  constructor(
    private canvas: HTMLCanvasElement,
    hands: Hand[],
    /** How long the real run took, in seconds. */
    private span: number,
    /** The words to finish on: who cooked, how long, how many went wrong. */
    private ledger: string,
    /** The page's own typeface, for the big words. */
    private family: string,
    /**
     * For people who have asked for less motion, or for no flashing: no
     * shaking, no flashes, no cell thrown up to fill the window, and the
     * cells' own pulsing turned well down.
     */
    private calm: boolean,
  ) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    this.ctx = ctx;
    const byArrival = [...hands].sort((a, b) => a.began - b.began);
    // The whole run goes by in the first sixty beats.
    const toBeat = (seconds: number) => 1 + (59 * seconds) / Math.max(1, span);
    this.hosts = hands.map((hand, n) => {
      const own = document.createElement("canvas");
      return {
        hand,
        n,
        canvas: own,
        ctx: steady(own.getContext("2d")!),
        w: 0,
        h: 0,
        born: -1,
        last: 0,
        dead: false,
        cost: 1,
        owed: 0,
        drew: 0,
        order: byArrival.indexOf(hand),
        inBeat: toBeat(hand.began),
        passBeat: toBeat(hand.passed),
        failBeats: hand.fails.map(toBeat),
        slot: n,
        x: 0,
        y: 0,
        dw: 0,
        dh: 0,
        vx: 0,
        vy: 0,
      };
    });
    this.byFinish = [...this.hosts].sort(
      (a, b) => a.hand.passed - b.hand.passed,
    );
    const big = document.createElement("canvas");
    this.big = { canvas: big, ctx: big.getContext("2d")!, w: 0, h: 0 };
    const questing = this.hosts.filter(
      (host) => host.hand.quest && host.hand.trail.length,
    );
    const from = Math.floor(Math.random() * Math.max(1, questing.length));
    this.questers = [0, 1]
      .map((k) => questing[(from + k * 37) % questing.length])
      .filter(Boolean);
    this.resize();
  }

  /** A cell's picture as it stands, copied onto another canvas. */
  snapshot(id: string, onto: HTMLCanvasElement) {
    const host = this.hosts.find((one) => one.hand.id === id);
    const ctx = onto.getContext("2d");
    if (!host || !ctx || !host.w || host.dead) return;
    ctx.drawImage(host.canvas, 0, 0, onto.width, onto.height);
  }

  resize() {
    const { canvas } = this;
    this.W = Math.max(1, canvas.clientWidth);
    this.H = Math.max(1, canvas.clientHeight);
    const sharp = Math.min(window.devicePixelRatio || 1, 2);
    this.scale = Math.min(sharp, Math.sqrt(4_000_000 / (this.W * this.H)));
    canvas.width = Math.round(this.W * this.scale);
    canvas.height = Math.round(this.H * this.scale);
    this.ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    this.narrow = this.W < 640;
    // A hundred places: ten by ten, or five across on a phone.
    this.cols = this.narrow ? 5 : 10;
    this.rows = Math.ceil(Math.max(100, this.hosts.length) / this.cols);
    this.tw = this.W / this.cols;
    this.th = this.H / this.rows;
  }

  /** One frame: where the music is, and what time it is (seconds). */
  frame(p: Pulse, now: number) {
    const { ctx, W, H } = this;
    const dt = clamp(now - this.last, 0, 0.1);
    this.last = now;
    const began = performance.now();
    this.cells = 0;
    /** Beats since this section began. */
    const sb = p.beat - (p.bar - p.sectionBar) * 4;
    if (p.section !== this.section) this.enter(p.section);
    this.soloed = null;

    if (p.section === "crash") {
      this.crash(p);
      this.seat.on = false;
      return;
    }

    ctx.save();
    if (!this.calm) {
      const far = (p.kick * 0.5 + p.snare) * p.heat * Math.min(W, H) * 0.012;
      ctx.translate((Math.random() - 0.5) * far, (Math.random() - 0.5) * far);
    }
    if (p.section === "prompt" || p.section === "build") this.hive(p, sb, now);
    else if (p.section === "lull") this.flock(p, sb, now, dt);
    else this.wall(p, sb, now, dt);
    ctx.restore();
    this.tear(p);
    this.shout(p, sb);
    this.status(p, sb);
    const rest = performance.now() - began - this.cells;
    this.rest = lerp(this.rest, clamp(rest, 0, SPEND), 0.1);
  }

  private enter(section: Section) {
    const { W, H } = this;
    const from = this.section;
    this.section = section;
    this.era = -1;
    if ((section === "drop" || section === "drop2") && !this.calm)
      this.flash = 1;
    if (section === "drop2")
      // Out of the middle, all at once.
      for (const host of this.hosts) {
        host.x = W / 2;
        host.y = H / 2;
        host.dw = 0;
        host.dh = 0;
      }
    if (section === "lull")
      // Off the wall, each its own way.
      for (const host of this.hosts) {
        const turn = hash(host.n * 97) * TAU;
        host.x += host.dw / 2;
        host.y += host.dh / 2;
        host.vx = Math.cos(turn) * 120;
        host.vy = Math.sin(turn) * 120;
      }
    if (from === "" && section !== "prompt")
      // Joined part of the way through: everyone is somewhere.
      for (const host of this.hosts) {
        host.x = hash(host.n) * W;
        host.y = hash(host.n + 500) * H;
      }
  }

  /* --- the cells ---------------------------------------------------------- */

  /**
   * Has one cell draw, this big: on its own canvas, or on the big one when
   * it has the window.
   */
  private paint(
    host: Host,
    w: number,
    h: number,
    p: Pulse,
    now: number,
    on: Sheet = host,
  ) {
    if (host.dead) return;
    w = Math.max(40, Math.round(w));
    h = Math.max(40, Math.round(h));
    if (on.w !== w || on.h !== h) {
      // No sharper than the stage it is shown on.
      const sharp = Math.min(this.scale, Math.sqrt(MOST_PIXELS / (w * h)));
      on.canvas.width = Math.max(1, Math.round(w * sharp));
      on.canvas.height = Math.max(1, Math.round(h * sharp));
      on.ctx.setTransform(
        on.canvas.width / w,
        0,
        0,
        on.canvas.height / h,
        0,
        0,
      );
      on.w = w;
      on.h = h;
    }
    if (host.born < 0) host.born = now;
    const c = on.ctx;
    const began = performance.now();
    c.save();
    try {
      host.hand.cell.draw(c, {
        t: now - host.born,
        dt: clamp(now - host.last, 0, 0.1),
        w,
        h,
        beat: p.beat,
        kick: this.calm ? p.kick * 0.5 : p.kick,
        wob: this.calm ? 0.5 + (p.wob - 0.5) * 0.3 : p.wob,
        heat: p.heat,
        seed: host.n,
      });
      c.restore();
    } catch (error) {
      // One cell falling over does not stop the show: it goes dark.
      host.dead = true;
      on.w = 0;
      on.h = 0;
      console.warn(`swarm: cell ${host.hand.id} stopped`, error);
    }
    host.last = now;
    if (on === host) host.drew = performance.now() - began + 0.01;
  }

  /**
   * A cell's picture has been put on the stage since this time. If it was
   * a new one, what it cost is now known.
   */
  private used(host: Host, since: number) {
    const took = host.drew + performance.now() - since;
    host.drew = 0;
    host.cost = clamp(lerp(host.cost, took, 0.5), 0.2, 30);
    this.cells += took;
  }

  /** This frame's share of these draw, in turn. */
  private refresh(list: Host[], p: Pulse, now: number, except?: Host | null) {
    const share = Math.max(LEAST, SPEND - this.rest);
    let due = 0;
    // One that was too much for what was left of the last frame goes first.
    const first = this.waiting;
    this.waiting = null;
    if (first && first !== except && !first.dead) {
      this.paint(first, this.tw, this.th, p, now);
      due += first.cost;
    }
    for (let seen = 0; seen < list.length && due < share; seen++) {
      const host = list[this.cursor++ % list.length];
      if (host === except || host === first || host.dead) continue;
      // Nothing is saved up: it is never owed much more than it costs.
      host.owed = Math.min(host.owed + TURN, host.cost + TURN);
      if (host.owed < host.cost) continue;
      host.owed -= host.cost;
      if (due && due + host.cost > share) {
        // Too much for what is left of this frame: it goes first in the
        // next one, and the round goes on from there.
        this.waiting = host;
        break;
      }
      this.paint(host, this.tw, this.th, p, now);
      due += host.cost;
    }
  }

  /** A cell's picture, cut square from its middle. */
  private square(host: Host, x: number, y: number, size: number) {
    const { width, height } = host.canvas;
    if (!host.w || host.dead) return;
    const side = Math.min(width, height);
    const since = host.drew ? performance.now() : 0;
    this.ctx.drawImage(
      host.canvas,
      (width - side) / 2,
      (height - side) / 2,
      side,
      side,
      x,
      y,
      size,
      size,
    );
    if (since) this.used(host, since);
  }

  /* --- the hive ----------------------------------------------------------- */

  private hive(p: Pulse, sb: number, now: number) {
    const { ctx, W, H, hosts, narrow } = this;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);

    // The video is the middle of it: on a phone it sits above instead.
    const seat = this.seat;
    seat.h = Math.max(SEAT_LEAST, Math.min(H * 0.3, (W * 0.3 * 9) / 16));
    seat.w = Math.min(W - 16, (seat.h * 16) / 9);
    seat.x = (W - seat.w) / 2;
    seat.y = narrow ? H * 0.06 : (H - seat.h) / 2;
    seat.on = true;
    const cx = W / 2;
    const cy = narrow ? seat.y + seat.h + (H - seat.y - seat.h) / 2 : H / 2;
    const size = clamp(Math.min(W, H) * 0.06, 16, 64);
    const building = p.section === "build";
    const spin = p.beat * 0.025 + (building ? p.into * p.into * 2.5 : 0);
    const drawn = building ? 1 - 0.3 * smooth(0.55, 1, p.into) : 1;
    const inX = narrow ? size : seat.w / 2 + size * 0.9;
    const inY = narrow ? size : seat.h / 2 + size * 0.9;
    const outX = W * 0.48 - size / 2;
    const outY = (narrow ? (H - seat.y - seat.h) * 0.48 : H * 0.48) - size / 2;

    this.bloomed.length = 0;
    ctx.lineWidth = 1;
    for (const host of hosts) {
      if (p.beat < host.inBeat) continue;
      const share = Math.sqrt((host.order + 0.5) / hosts.length);
      const turn = host.order * GOLDEN + spin;
      const arrived = smooth(0, 0.6, p.beat - host.inBeat);
      const x = cx + Math.cos(turn) * lerp(inX, outX, share) * drawn * arrived;
      const y = cy + Math.sin(turn) * lerp(inY, outY, share) * drawn * arrived;
      const ink = TIER[host.hand.model];
      const open = p.beat >= host.passBeat;
      const grown = size * (open ? 1 + (this.calm ? 0 : 0.12) * p.kick : 0.6);
      host.x = x - grown / 2;
      host.y = y - grown / 2;
      host.dw = grown;
      host.dh = grown;

      // Its line back to whoever sent for it.
      ctx.strokeStyle = alpha(ink, open ? 0.12 : 0.3);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(x, y);
      ctx.stroke();

      if (open) {
        this.bloomed.push(host);
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, grown / 2, 0, TAU);
        ctx.clip();
        this.square(host, host.x, host.y, grown);
        ctx.restore();
        // Just opened: a ring goes out from it.
        const since = p.beat - host.passBeat;
        if (since < 1.5) {
          ctx.strokeStyle = alpha(ink, 1 - since / 1.5);
          ctx.beginPath();
          ctx.arc(x, y, grown / 2 + since * size * 0.5, 0, TAU);
          ctx.stroke();
        }
      } else {
        // Still at it: going round.
        const at = now * 7 + host.n;
        ctx.strokeStyle = ink;
        ctx.lineWidth = Math.max(1.5, size * 0.06);
        ctx.beginPath();
        ctx.arc(x, y, grown / 2, at, at + TAU * 0.68);
        ctx.stroke();
        ctx.lineWidth = 1;
        // A check that failed: it blinks for half a beat.
        if (host.failBeats.some((b) => p.beat >= b && p.beat - b < 0.5)) {
          ctx.fillStyle = WRONG;
          ctx.beginPath();
          ctx.arc(x, y, grown * 0.28, 0, TAU);
          ctx.fill();
        }
      }
    }
    if (narrow) {
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(cx, cy, size * (0.3 + 0.2 * p.kick), 0, TAU);
      ctx.fill();
    }
    this.refresh(this.bloomed, p, now);
    if (p.hole && building) {
      // The breath before the drop: only the video, and the words.
      ctx.fillStyle = "rgba(0,0,0,0.88)";
      ctx.fillRect(0, 0, W, H);
      this.centre();
    }
  }

  /* --- the wall ----------------------------------------------------------- */

  /** The video in the middle, as big as it goes: for the holes. */
  private centre() {
    const { W, H, seat } = this;
    seat.w = Math.max(
      (SEAT_LEAST * 16) / 9,
      Math.min(W * 0.62, (H * 0.5 * 16) / 9, W - 16),
    );
    seat.h = (seat.w * 9) / 16;
    seat.x = (W - seat.w) / 2;
    seat.y = (H - seat.h) * (this.narrow ? 0.3 : 0.36);
    seat.on = true;
  }

  /** Can be changed at any time, and is from the next frame. */
  setCalm(calm: boolean) {
    this.calm = calm;
    if (calm) this.flash = 0;
  }

  /** Which cell has the window to itself, how long it has had it (beats). */
  private solo(p: Pulse, sb: number): [Host, number] | null {
    if (this.calm || p.hole || !this.hosts.length) return null;
    const bar = Math.floor(sb / 4);
    const inBar = sb - bar * 4;
    let turn = -1;
    let since = 0;
    if (p.section === "drop") {
      // From the snare, for a beat.
      if (inBar >= 2 && inBar < 3) {
        turn = bar;
        since = inBar - 2;
      }
    } else if (bar % 2 === 1) {
      // Every other bar of the second drop, a new one each beat.
      turn = 16 + Math.floor(sb);
      since = sb % 1;
    } else if (Math.floor(inBar) % 2 === 1) {
      turn = 16 + Math.floor(sb);
      since = inBar % 1;
    }
    if (turn < 0) return null;
    // In the order they finished, a long step apart: none of them twice.
    const { byFinish } = this;
    for (let k = 0; k < byFinish.length; k++) {
      const host = byFinish[(turn * 37 + k) % byFinish.length];
      if (!host.dead) return [host, since];
    }
    return null;
  }

  /** A new deal: who has which place on the wall. */
  private deal(era: number) {
    const places = this.hosts
      .map((host) => host.n)
      .sort((a, b) => hash(a * 131 + era * 7919) - hash(b * 131 + era * 7919));
    places.forEach((n, slot) => {
      this.hosts[n].slot = slot;
    });
  }

  private wall(p: Pulse, sb: number, now: number, dt: number) {
    const { ctx, W, H, tw, th, cols, hosts, calm, seat, narrow } = this;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    const second = p.section === "drop2";
    const bar = Math.floor(sb / 4);
    // Dealt again every two bars, and in the second drop every bar.
    const era = second ? 100 + bar : Math.floor(bar / 2);
    if (era !== this.era) {
      this.era = era;
      this.deal(era);
    }
    const solo = this.solo(p, sb);
    this.soloed = solo?.[0] ?? null;
    this.soloSince = solo?.[1] ?? 0;
    /** How far the one with the window has been thrown up to fill it. */
    const up = !solo ? 0 : calm ? 1 : smooth(0, 0.16, solo[1]);
    // Behind one that fills the window the rest are not seen: they wait.
    if (up < 1) this.refresh(hosts, p, now, this.soloed);
    if (solo) {
      if (this.bigOf !== solo[0]) {
        this.bigOf = solo[0];
        this.big.ctx.clearRect(0, 0, this.big.w, this.big.h);
      }
      this.paint(solo[0], W, H, p, now, this.big);
    }

    // The last two bars: they go out, one by one.
    const dying = second ? smooth(56, 63.5, sb) : 0;
    const ease = 1 - Math.exp(-dt * 20);
    const cx = W / 2;
    const cy = H / 2;
    for (const host of hosts) {
      const row = Math.floor(host.slot / cols);
      let x = (host.slot % cols) * tw;
      let y = row * th;
      if (!calm) {
        // Rows sliding on the wobble, everything shoved out on the kick,
        // and on the snare a few rows jumping a place or two sideways.
        x += Math.sin(row * 0.9 + p.beat * Math.PI * 0.5) * p.wob * tw * 0.3;
        x = cx + (x + tw / 2 - cx) * (1 + 0.05 * p.kick) - tw / 2;
        y = cy + (y + th / 2 - cy) * (1 + 0.05 * p.kick) - th / 2;
        if (p.snare > 0.7 && hash(row * 31 + bar * 7) < 0.3)
          x +=
            (hash(row + bar) < 0.5 ? -1 : 1) *
            tw *
            (1 + Math.floor(hash(row * 3 + bar) * 2));
      }
      host.x = lerp(host.x, x, ease);
      host.y = lerp(host.y, y, ease);
      host.dw = lerp(host.dw, tw, ease);
      host.dh = lerp(host.dh, th, ease);
      if (up >= 1 || host === this.soloed || !host.w || host.dead) continue;
      if (dying && hash(host.n * 13) < dying) continue;
      const since = host.drew ? performance.now() : 0;
      ctx.drawImage(
        host.canvas,
        host.x + 0.5,
        host.y + 0.5,
        Math.max(1, host.dw - 1),
        Math.max(1, host.dh - 1),
      );
      if (since) this.used(host, since);
    }

    if (solo && this.big.w && !solo[0].dead) {
      // Thrown up from its place to the whole window, the rest going dark.
      const [host] = solo;
      ctx.fillStyle = `rgba(0,0,0,${0.85 * up})`;
      ctx.fillRect(0, 0, W, H);
      ctx.drawImage(
        this.big.canvas,
        lerp(host.x, 0, up),
        lerp(host.y, 0, up),
        lerp(host.dw, W, up),
        lerp(host.dh, H, up),
      );
    }

    if (p.hole) {
      ctx.fillStyle = "rgba(0,0,0,0.88)";
      ctx.fillRect(0, 0, W, H);
      this.centre();
      return;
    }
    // The video goes somewhere new each bar: a corner, or the middle.
    seat.h = Math.max(SEAT_LEAST, Math.min(H * 0.3, (W * 0.3 * 9) / 16));
    seat.w = Math.min(W - 16, (seat.h * 16) / 9);
    const edge = Math.min(W, H) * 0.04;
    const pick = Math.floor(hash(bar * 17 + (second ? 91 : 3)) * 5);
    const where = [
      [0, 0],
      [1, 0],
      [0.5, 0.5],
      [0, 1],
      [1, 1],
    ][(pick + (bar % 2)) % 5];
    // Clear of the keys in the top corner and the small print at the bottom.
    const top = Math.max(edge, 40);
    const foot = Math.max(edge, this.print() + 8);
    seat.x = narrow
      ? (W - seat.w) / 2
      : edge + where[0] * (W - seat.w - edge * 2);
    seat.y = top + where[1] * Math.max(0, H - seat.h - top - foot);
    seat.on = true;
  }

  /* --- the flock ---------------------------------------------------------- */

  private flock(p: Pulse, sb: number, now: number, dt: number) {
    const { ctx, W, H, hosts } = this;
    // Not wiped clean: each one leaves a little of itself behind.
    ctx.fillStyle = "rgba(0,0,0,0.2)";
    ctx.fillRect(0, 0, W, H);
    this.refresh(hosts, p, now);
    this.seat.on = false;

    const size = clamp(Math.min(W, H) * 0.055, 18, 48);
    // Round a figure of eight, and at the end all into the middle.
    const gather = smooth(22, 31, sb);
    const along = sb * 0.4;
    const tx = W / 2 + Math.sin(along) * W * 0.33 * (1 - gather);
    const ty = H / 2 + Math.sin(along * 2) * H * 0.24 * (1 - gather);
    const near = size * 1.5;
    const fast = Math.min(W, H) * (0.5 + 0.5 * gather);
    for (const host of hosts) {
      let ax = (tx - host.x) * (1.2 + 5 * gather);
      let ay = (ty - host.y) * (1.2 + 5 * gather);
      for (const other of hosts) {
        if (other === host) continue;
        const dx = host.x - other.x;
        const dy = host.y - other.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > near * near * 9) continue;
        // Keep off each other, and go the way the neighbours go.
        if (d2 < near * near && d2 > 0.01 && gather < 0.9) {
          const push = (near * near) / d2;
          ax += dx * push * 6;
          ay += dy * push * 6;
        }
        ax += (other.vx - host.vx) * 0.06;
        ay += (other.vy - host.vy) * 0.06;
      }
      host.vx += ax * dt;
      host.vy += ay * dt;
      const speed = Math.hypot(host.vx, host.vy) || 1;
      const kept = clamp(speed, fast * 0.3, fast) / speed;
      host.vx *= kept;
      host.vy *= kept;
      host.x += host.vx * dt;
      host.y += host.vy * dt;
      host.dw = size;
      host.dh = size;
      ctx.save();
      ctx.translate(host.x, host.y);
      ctx.rotate(Math.atan2(host.vy, host.vx));
      this.square(host, -size / 2, -size / 2, size * (1 - 0.6 * gather));
      ctx.restore();
    }
    this.vision(sb, now);
    if (p.hole) {
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(0, 0, W, H);
      this.centre();
    }
  }

  /**
   * Writes words on a grid of fixed places, wrapped to `wide`, with whatever
   * has not been made out yet left in the machine's marks: `made` is how
   * much of it has been, 0..1. Returns where the next line would go.
   */
  private write(
    text: string,
    x: number,
    y: number,
    px: number,
    ink: string,
    made: number,
    now: number,
    seed: number,
    wide: number,
  ) {
    const { ctx } = this;
    ctx.font = `500 ${px}px ${MONO}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    const step = ctx.measureText("M").width || px * 0.6;
    const most = Math.max(10, Math.floor(wide / step));
    const rows: string[] = [];
    let row = "";
    for (const word of text.split(" ")) {
      if (row && row.length + 1 + word.length > most) {
        rows.push(row);
        row = word;
      } else row = row ? `${row} ${word}` : word;
    }
    if (row) rows.push(row);
    // It comes clear from the left, with a ragged edge.
    const clear = made * (text.length + 10);
    const flicker = Math.floor(now * (this.calm ? 3 : 14));
    let at = 0;
    for (const line of rows) {
      ctx.fillStyle = "rgba(0,0,0,0.82)";
      ctx.fillRect(x - 5, y - px * 1.05, line.length * step + 10, px * 1.5);
      for (let j = 0; j < line.length; j++, at++) {
        if (line[j] === " ") continue;
        const out = at < clear - 10 * hash(seed + at * 17);
        ctx.fillStyle = out ? ink : alpha(ink, 0.55);
        ctx.fillText(
          out
            ? line[j]
            : MARKS[Math.floor(hash(seed + at * 131 + flicker) * MARKS.length)],
          x + (j + 0.5) * step,
          y,
        );
      }
      at++;
      y += px * 1.5;
    }
    ctx.textAlign = "start";
    return y;
  }

  /**
   * One agent's quest, read out: who it was and who went to look, what it
   * was after, the way it went (a step to the beat) and what it would say
   * for itself. It is tied by a line to wherever that agent is in the flock.
   */
  private vision(sb: number, now: number) {
    const { ctx, W, H, narrow, questers } = this;
    const turn = Math.floor(sb / QUEST_BEATS);
    const host = questers[turn];
    if (!host) return;
    const { hand } = host;
    const into = sb - turn * QUEST_BEATS;
    const ink = TIER[hand.model];
    const px = clamp(Math.min(W, H) * 0.019, 11, 15);
    const left = narrow ? 16 : W * 0.08;
    const wide = narrow ? W - 32 : Math.min(W * 0.52, 640);
    let y = narrow ? H * 0.12 : H * 0.26;

    ctx.strokeStyle = alpha(ink, 0.7);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(host.x, host.y, host.dw * 0.85, 0, TAU);
    ctx.moveTo(host.x, host.y);
    ctx.lineTo(left, y - px * 0.4);
    ctx.stroke();

    y = this.write(
      `agent ${hand.id} · ${hand.model}  >  sub-agent ${hand.id}.1`,
      left,
      y,
      px,
      ink,
      1,
      now,
      host.n,
      wide,
    );
    y = this.write(
      hand.quest,
      left,
      y + px * 0.5,
      px * 1.45,
      "#f2f2f2",
      clamp(into / 2),
      now,
      host.n + 1000,
      wide,
    );
    y += px * 0.7;
    const inset = left + px * 0.45;
    hand.trail.forEach((leg, i) => {
      const since = into - 2 - i;
      if (since >= 0) {
        const last = i === hand.trail.length - 1;
        const mid = y - px * 0.35;
        ctx.strokeStyle = ink;
        ctx.fillStyle = ink;
        ctx.lineWidth = 1.5;
        if (i > 0) {
          ctx.beginPath();
          ctx.moveTo(inset, mid - px * 1.5 + px * 0.4);
          ctx.lineTo(inset, mid - px * 0.4);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(inset, mid, px * 0.28, 0, TAU);
        if (last) ctx.fill();
        else ctx.stroke();
        this.write(
          leg,
          left + px * 1.5,
          y,
          px,
          "#f2f2f2",
          clamp(since / 0.8),
          now,
          host.n + 2000 + i * 64,
          wide - px * 1.5,
        );
      }
      y += px * 1.5;
    });
    if (into > 3.5 && hand.vision)
      this.write(
        hand.vision,
        left,
        y + px * 0.7,
        px,
        "#a8a8a8",
        clamp((into - 3.5) / 3),
        now,
        host.n + 4000,
        wide,
      );
  }

  /* --- the crash ---------------------------------------------------------- */

  private crash(p: Pulse) {
    const { ctx, W, H, canvas, calm } = this;
    // Nothing new: what was on the screen when it died, coming apart, and
    // then the dark, with the last words on it.
    const dark = smooth(0.38, 0.58, p.into);
    const tears = calm || dark >= 1 ? 0 : 1 + Math.floor(p.into * 12);
    for (let i = 0; i < tears; i++) {
      const y = Math.random() * H;
      const tall = 2 + Math.random() * H * 0.1;
      const across = (Math.random() - 0.5) * W * 0.3 * (0.3 + p.into);
      ctx.drawImage(
        canvas,
        0,
        y * this.scale,
        canvas.width,
        tall * this.scale,
        across,
        y,
        W,
        tall,
      );
    }
    ctx.fillStyle = `rgba(0,0,0,${dark >= 1 ? 1 : 0.03 + 0.4 * dark})`;
    ctx.fillRect(0, 0, W, H);
    if (dark >= 1) {
      const px = clamp(Math.min(W, H) * 0.018, 11, 15);
      ctx.font = `500 ${px}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = alpha("#f2f2f2", smooth(0.58, 0.7, p.into));
      ctx.fillText("the swarm crashed the PC. stream over.", W / 2, H / 2);
      ctx.fillStyle = alpha("#8a8a8a", smooth(0.7, 0.85, p.into));
      // On as many lines as it takes to fit across.
      const rows: string[] = [];
      for (const part of this.ledger.split(" · ")) {
        const last = rows[rows.length - 1];
        const both = `${last} · ${part}`;
        if (last && ctx.measureText(both).width <= W - 24)
          rows[rows.length - 1] = both;
        else rows.push(part);
      }
      rows.forEach((row, k) =>
        ctx.fillText(row, W / 2, H / 2 + px * (2 + k * 1.5)),
      );
      ctx.textAlign = "start";
      ctx.textBaseline = "alphabetic";
    }
  }

  /* --- over the top of it all --------------------------------------------- */

  /** On the snare, slabs of the picture pulled sideways; at a drop, a flash. */
  private tear(p: Pulse) {
    const { ctx, W, H, canvas, calm } = this;
    if (calm) return;
    if (p.snare > 0.6 && p.heat > 0.8 && !p.hole)
      for (let i = 0; i < 3; i++) {
        const y = Math.random() * H;
        const tall = 4 + Math.random() * H * 0.08;
        const across = (Math.random() - 0.5) * W * 0.12 * p.snare;
        ctx.drawImage(
          canvas,
          0,
          y * this.scale,
          canvas.width,
          tall * this.scale,
          across,
          y,
          W,
          tall,
        );
      }
    if (this.flash > 0.02) {
      // Once at each drop, and not again.
      ctx.save();
      ctx.globalCompositeOperation = "difference";
      ctx.fillStyle = `rgba(255,255,255,${this.flash})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      this.flash *= 0.8;
    }
  }

  /** Words as big as the window is wide, on one line. */
  private banner(text: string, y: number, most: number) {
    const { ctx, W } = this;
    ctx.font = `900 100px ${this.family}`;
    const wide = ctx.measureText(text).width || 1;
    const px = Math.min(most, (100 * W * 0.9) / wide);
    ctx.font = `900 ${px}px ${this.family}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff";
    ctx.fillText(text, W / 2, y);
    ctx.textAlign = "start";
    ctx.textBaseline = "alphabetic";
  }

  private shout(p: Pulse, sb: number) {
    const { H, seat } = this;
    const under = seat.y + seat.h;
    const y = under + (H - under) * 0.48;
    const most = (H - under) * 0.5;
    if (p.section === "build" && !p.hole) {
      // The order, spelled out a letter to the half beat before the drop.
      const letters = Math.floor((sb - 26) * 2) + 1;
      if (letters > 0) this.banner("MEGACOOK".slice(0, letters), y, most);
      return;
    }
    if (!p.hole || p.section === "prompt") return;
    const which =
      p.section === "build"
        ? 0
        : p.section === "drop"
          ? 1 + Math.floor(sb / 16)
          : p.section === "lull"
            ? 5
            : 6 + Math.floor(sb / 16);
    // What is said in each hole, a word at a time, is with the video's
    // own moments for them (clip.ts): before the first drop, four times in
    // it, before the second, and four times in that.
    const words = VOICE[which % VOICE.length].says.split(" ");
    // A word to the half beat: every hole is the last two beats of sixteen.
    const into = ((sb % 16) + 2) % 16;
    const said = clamp(Math.floor(into * 2) + 1, 1, words.length);
    this.banner(words.slice(0, said).join(" "), y, most);
  }

  /** How big the small print is, and how far up from the bottom it comes. */
  private printSize() {
    return clamp(Math.min(this.W, this.H) * 0.016, 10, 13);
  }
  private print() {
    return Math.max(12, this.H * 0.02) + this.printSize() * 1.5 * 3;
  }

  /** The small print, bottom left: who is on, and what they said. */
  private status(p: Pulse, sb: number) {
    const { ctx, W, H, hosts } = this;
    const px = this.printSize();
    ctx.font = `500 ${px}px ${MONO}`;
    ctx.textBaseline = "alphabetic";
    const lines: [string, string, number][] = [];
    if (p.section === "prompt" || p.section === "build") {
      const here = hosts.filter((host) => p.beat >= host.inBeat).length;
      const done = this.bloomed.length;
      lines.push([
        `agents ${here}/${hosts.length}  cooking ${here - done}  done ${done}`,
        "#f2f2f2",
        1,
      ]);
    } else if (this.soloed) {
      const { hand } = this.soloed;
      lines.push([`agent ${hand.id} · ${hand.model}`, TIER[hand.model], 1]);
      lines.push([hand.cell.title, "#f2f2f2", 1]);
      // What it was after, made out while it has the window.
      const said = hand.quest || hand.remark;
      if (said) lines.push([said, "#a8a8a8", clamp(this.soloSince / 0.7)]);
    }
    const left = Math.max(12, W * 0.015);
    const step = ctx.measureText("M").width || px * 0.6;
    const most = Math.max(10, Math.floor((W - left * 2) / step));
    let y = H - Math.max(12, H * 0.02) - (lines.length - 1) * px * 1.5;
    for (const [text, ink, made] of lines) {
      // One line each: anything longer is cut short.
      const fit = text.length > most ? `${text.slice(0, most - 1)}…` : text;
      this.write(fit, left, y, px, ink, made, this.last, y, W);
      y += px * 1.5;
    }
  }
}
