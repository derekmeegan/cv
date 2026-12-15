import { BPM, SCORE, TOTAL_BEATS, pulseAt } from "./audio";
import type { Pulse, Section } from "./audio";

/* ==========================================================================
   The video: the stream the swarm is about, played in YouTube's own player
   from where it was put up. Nothing of it is kept on this site.

   The music leaves holes, and in each one something from the video is to be
   heard: VOICE says what, and where in the video it is said. The player is
   steered to be there as the hole opens. Sending it somewhere new makes it
   put its title up over the picture for a few seconds, so it is sent as
   seldom as can be, and straight after a hole; between holes that follow on
   in the video it is only hurried or held back. It is turned down under the
   music and up in the holes.

   Only two short stretches of the video are for this page (KEPT), and
   two passages next to them are never to be played at all (LEFT_OUT). The
   player is not trusted to be where it was sent (it can land short, by up
   to a couple of seconds): it is stopped before it is sent anywhere, and
   set going again only once it has said where it landed and that is clear
   of them (or sent on past them, still stopped, if it is not). It is
   neither seen nor heard until it has said it is in a kept stretch; and if
   it is ever found in or just short of a passage that is left out, it is
   stopped there.

   It is steered once a frame. A window that is covered is not drawn, though
   the music plays on, so it is steered by a timer as well; and if the music
   itself stops (the sound is taken away by a call, or the tab is put away)
   it waits. When it has had its last say it is taken off the page.

   If a browser will not let it start by itself, its own play button is
   there to press; and if a browser will not let it be heard unless it is
   pressed, it plays unheard until it is.
   ========================================================================== */

/**
 * Which video: the one on xQc's own channel where the swarm crashes his PC.
 * It starts where he gives the order: "start mass swarming", and then
 * "mega cooking".
 */
export const VIDEO = { id: "hchAxhGURCY", from: 215 };
/**
 * Where the player is put to begin with, before anything can be said to it:
 * a whole second (it takes no other), and far enough past the passage before
 * the order that landing short cannot take it in. As soon as it says it has
 * started, it is stopped and brought back to the start of the order.
 */
const START = 218;

/**
 * The ten holes, in order: which section and which four bars of it end in
 * the hole, the words the stage puts up, and the second of the video that
 * should be playing as the hole opens (from the video's own captions, just
 * before the first word).
 *
 * With a `lead`, the player is sent that many beats ahead: to `from` if
 * there is one, and otherwise to where it can play up to the hole at its
 * own speed. Without a lead it is left running on from the hole before.
 * Either way it is paced to come to its words as the hole opens.
 */
export const VOICE: {
  in: Section;
  phrase: number;
  says: string;
  at: number;
  lead?: number;
  from?: number;
}[] = [
  // "…these AI guys to start mega cooking on some cars."
  { in: "build", phrase: 1, says: "MEGA COOK", at: 225.62, lead: 24.4 },
  // "Okay, start mass swarming other chats for car designers." Sent to
  // where a quarter of its speed, which the player has, brings it in.
  {
    in: "drop",
    phrase: 0,
    says: "MASS SWARMING",
    at: 216.8,
    lead: 12.5,
    from: 215.14,
  },
  // "I want these teams…"
  { in: "drop", phrase: 1, says: "SUB-AGENTS", at: 221.3 },
  { in: "drop", phrase: 2, says: "MEGA COOKING", at: 225.62 },
  // "They're working. Not working."
  { in: "drop", phrase: 3, says: "NOT WORKING", at: 314.95, lead: 12.5 },
  // The whole order again, out of sight, to come out on "mega cooking".
  {
    in: "lull",
    phrase: 1,
    says: "MEGA COOK",
    at: 225.62,
    lead: 28.5,
    from: 215.14,
  },
  {
    in: "drop2",
    phrase: 0,
    says: "MASS SWARMING",
    at: 216.8,
    lead: 12.5,
    from: 215.14,
  },
  { in: "drop2", phrase: 1, says: "SWARMS OF AGENTS", at: 221.3 },
  { in: "drop2", phrase: 2, says: "MEGA SWARM", at: 225.62 },
  { in: "drop2", phrase: 3, says: "OVERCOOKED", at: 314.95, lead: 12.5 },
];

/**
 * The only stretches of the video this page plays: the order, with what he
 * goes on to say while the prompt is up, and "they're working, not
 * working". What comes just before the first and just after the second is
 * not for this page, and the rest of the video has nothing to do with it.
 * The first begins once the words before it are off the screen too: a
 * player that shows captions leaves a line up until the next one.
 */
const KEPT: [number, number][] = [
  [215.35, 232],
  [309.5, 317.2],
];
const kept = (second: number) =>
  KEPT.some(([from, to]) => second >= from && second <= to);
/** Kept now, and still in a moment (a tick, a message there and a paint). */
const SOON = 0.15;
const keptOn = (second: number, rate: number) =>
  kept(second) && kept(second + SOON * rate);

/**
 * The passages that are never played, seen or not: what comes just before
 * the order, and what comes just after "not working". It is stopped a
 * second short of one it is running towards.
 */
const LEFT_OUT: [number, number][] = [
  [212.3, 214.7],
  [319, 322.7],
];
const AHEAD = 1;
const nearing = (second: number) =>
  LEFT_OUT.some(([from, to]) => second > from - AHEAD && second < to);

const BEAT = 60 / BPM; // seconds
/** A hole is two beats, and the voice is left up a little past the end. */
const HOLE = 2;
const TAIL = 1.5;
/** It is back at its own speed this many beats before a hole. */
const RUN_UP = 1;

/** Each hole as a beat of the whole track: the last two of its four bars. */
const CUES = VOICE.map((voice) => {
  let first = 0;
  for (const section of SCORE) {
    if (section.name === voice.in) break;
    first += section.bars * 4;
  }
  return { ...voice, beat: first + voice.phrase * 16 + 14 };
});

/**
 * Where the video should be at this beat to say its piece in this hole on
 * time, and how fast it should be going there: at an even pace from where
 * it sets out to a little short of the hole, and from there as it is.
 */
function plan(which: number, beat: number): [second: number, pace: number] {
  const cue = CUES[which];
  const straight = cue.at - (cue.beat - beat) * BEAT;
  const last = CUES[which - 1];
  // Where it sets out from, and when: where it is sent, or where the hole
  // before let go of it.
  let b0 = cue.beat;
  let v0 = cue.at;
  if (cue.lead !== undefined) {
    b0 = cue.beat - cue.lead;
    v0 = cue.from ?? cue.at - cue.lead * BEAT;
  } else if (last) {
    b0 = last.beat + HOLE + TAIL;
    v0 = last.at + (HOLE + TAIL) * BEAT;
  }
  const b1 = cue.beat - RUN_UP;
  const v1 = cue.at - RUN_UP * BEAT;
  if (beat >= b1 || b1 <= b0) return [straight, 1];
  const pace = (v1 - v0) / ((b1 - b0) * BEAT);
  return [v0 + (beat - b0) * BEAT * pace, pace];
}

const PLAYER = "https://www.youtube-nocookie.com";
/** The speeds the player has, and the one of them nearest a pace. */
const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const nearest = (pace: number) =>
  SPEEDS.reduce((best, speed) =>
    Math.abs(speed - pace) < Math.abs(best - pace) ? speed : best,
  );
/** How loud it is under the music, and in the holes (out of 100). */
const UNDER = 28;
const OVER = 100;
/** About how long the player takes to get going again somewhere new. */
const LAG = 0.2;
/** What the player says it is doing. */
const UNSTARTED = -1;
const PLAYING = 1;
const PAUSED = 2;
const LOADING = 3;
const CUED = 5;

export class Clip {
  private player: HTMLIFrameElement | null = null;
  /** The visitor's own sound switch. */
  private muted = false;
  /** Has the player said anything yet (and when)? Until then nothing is known. */
  private heard = false;
  private heardAt = 0;
  private hello = 0;
  /** Where the video is taken to be: this second of it, at this time. */
  private head = START;
  private headAt = 0;
  private rate = 1;
  private playing = true;
  /** What the player last said it was doing: nothing yet. */
  private state = -2;
  /** Which hole it was last made ready for; when and where it was last sent. */
  private sought = -1;
  private soughtAt = 0;
  private aim = VIDEO.from;
  /** Has it said, since it was last sent, that it is where it may be? */
  private sure = false;
  /** Stopped where it was found: where it may not be. */
  private parked = false;
  /**
   * Sent, stopped, to this second, and not yet said where it landed: it is
   * set going only once it has, and how many times it has been sent on.
   */
  private held = false;
  private goal = START;
  private holds = 0;
  /** Has it been sent anywhere yet, from where it was put to begin with? */
  private begun = false;
  /** What it was last told, so it is only told again when that changes. */
  private loud = -1;
  private quiet = true;
  private shown = false;
  /** It stops rather than be heard, here, unless someone presses it. */
  private shy = false;
  private refusals = 0;
  private againAt = 0;
  private unmutedAt = 0;
  private pausedAt = 0;
  private askedAt = 0;
  /** When someone last clicked into it (it stops when clicked). */
  private pressedAt = -1e9;
  /** The music has stopped under it, and it is waiting for it. */
  private resting = false;
  /** A phone takes no notice of how loud it is told to be. */
  private deaf = false;
  /** The last beat that was a new one, and when; the last frame; the timer. */
  private beat = 0;
  private beatAt = 0;
  private frameAt = 0;
  private watch = 0;

  /** In this seat, to this clock: the beat the music is at now. */
  constructor(
    private seat: HTMLElement,
    private clock: () => number,
  ) {}

  /** Puts the player in its seat. Call from a click or a key. */
  start() {
    if (this.player) return;
    const player = document.createElement("iframe");
    const ask = new URLSearchParams({
      enablejsapi: "1",
      autoplay: "1",
      playsinline: "1",
      controls: "0",
      // No keys either: nothing but this page moves it about.
      disablekb: "1",
      rel: "0",
      // Not heard, and not seen, until it has said where it is.
      mute: "1",
      start: String(START),
      origin: window.location.origin,
    });
    player.src = `${PLAYER}/embed/${VIDEO.id}?${ask}`;
    player.allow = "autoplay; encrypted-media; picture-in-picture";
    player.title = "The stream";
    player.referrerPolicy = "strict-origin-when-cross-origin";
    player.style.visibility = "hidden";
    // The Tab key goes past it, to the keys in the corner.
    player.tabIndex = -1;
    player.addEventListener("load", () => {
      this.headAt = this.soughtAt = performance.now();
      // It says where it has got to only once it knows someone is asking,
      // and it can be slow to be ready to listen: it is asked until it
      // answers, less often after the first ten seconds.
      let asked = 0;
      this.hello = window.setInterval(() => {
        if (this.heard) window.clearInterval(this.hello);
        else if (++asked <= 40 || asked % 4 === 0)
          this.post({ event: "listening", id: 1, channel: "widget" });
      }, 250);
    });
    const agent = navigator.userAgent;
    this.deaf =
      /iP(hone|ad|od)/.test(agent) ||
      (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
    window.addEventListener("message", this.hear);
    window.addEventListener("blur", this.pressed);
    document.addEventListener("visibilitychange", this.looked);
    this.watch = window.setInterval(this.tick, 80);
    this.seat.append(player);
    this.player = player;
  }

  private post(message: object) {
    this.player?.contentWindow?.postMessage(JSON.stringify(message), PLAYER);
  }

  private say(func: string, ...args: unknown[]) {
    this.post({ event: "command", func, args });
  }

  private pause(now: number) {
    this.pausedAt = now;
    this.say("pauseVideo");
  }

  /** May it be playing: is the music going, with someone there to see? */
  private get free() {
    return !this.resting && !document.hidden;
  }

  /** Is it to stay stopped where it is: found where it may not be, or sent? */
  private get waits() {
    return this.parked || this.held;
  }

  /** The page loses the keys to the player when someone clicks into it. */
  private pressed = () => {
    if (document.activeElement === this.player)
      this.pressedAt = performance.now();
  };

  /** What the player says back: where it has got to, and if it is going. */
  private hear = (event: MessageEvent) => {
    if (event.origin !== PLAYER) return;
    if (event.source !== this.player?.contentWindow) return;
    let told: { event?: unknown; info?: unknown } | null;
    try {
      told = JSON.parse(String(event.data));
    } catch {
      return;
    }
    if (!told || typeof told !== "object") return;
    // It cannot play the video at all (taken down, or not to be shown
    // here): better no video than its apology flown about the stage.
    if (told.event === "onError") return this.stop();
    const info = told.info as
      | { currentTime?: unknown; playerState?: unknown }
      | null
      | undefined;
    if (!info || typeof info !== "object") return;
    const now = performance.now();
    if (!this.heard) {
      // Anything it was told before it was listening, it is told again.
      this.heard = true;
      this.heardAt = now;
      this.loud = -1;
      this.say("setPlaybackRate", this.rate);
      this.say("addEventListener", "onError");
      // The words that matter are put up by the stage: not the player's.
      this.say("unloadModule", "captions");
      this.say("setOption", "captions", "track", {});
    }
    if (typeof info.playerState === "number") this.did(info.playerState, now);
    // Straight after it has been sent somewhere, it may still say the old;
    // but sent stopped, it says where it landed once, straight away.
    if (
      typeof info.currentTime === "number" &&
      (this.held || now - this.soughtAt > 400)
    )
      this.found(info.currentTime, now);
    this.sound(now);
    this.show(now);
  };

  /** It says what it is doing. */
  private did(state: number, now: number) {
    if (this.playing) this.head = this.where(now);
    this.headAt = now;
    this.state = state;
    this.playing = state === PLAYING;
    if (state === PLAYING || state === LOADING) {
      // Set going by something else while it is meant to wait: it waits.
      if (!this.free || this.waits) {
        this.playing = false;
        this.pause(now);
      } else if (state === PLAYING && !this.begun) {
        // Started by itself, or pressed, from where it was put to begin
        // with: stopped, and brought back to the start of the order.
        this.send(VIDEO.from, now);
      }
      // The words that matter are put up by the stage: not the player's.
      if (state === PLAYING) this.say("unloadModule", "captions");
    } else if (state === PAUSED && this.free && !this.waits) {
      // Stopped, and not by this page. Straight after it was let be heard,
      // and not clicked, that is the browser refusing to have it heard
      // unasked: it goes on unheard (and is tried once more). Otherwise
      // someone has pressed it, and now it may be heard.
      if (now - this.pausedAt > 1000) {
        this.shy = now - this.pressedAt > 1000 && now - this.unmutedAt < 1500;
        this.refusals = this.shy ? this.refusals + 1 : 0;
        this.againAt = now + 4000;
      }
      this.sound(now);
      this.askedAt = now;
      this.say("playVideo");
    }
  }

  /** It says where it is. */
  private found(second: number, now: number) {
    // One that has not started has nowhere to be yet.
    if (![PLAYING, PAUSED, LOADING].includes(this.state)) return;
    this.head = second;
    this.headAt = now;
    if (this.held && !this.landed(second, now)) return;
    if (nearing(second)) {
      if (!this.parked) this.park(now);
      return;
    }
    if (this.parked) return;
    // Is that where it was sent (or a little short of it, and come on to
    // it since), or still where it was sent from? Anywhere else, it is not
    // seen or heard until it is somewhere kept.
    const since = (now - this.soughtAt) / 1000;
    const there =
      second >= this.aim - 0.3 && second <= this.aim + since * 2 + 0.6;
    this.sure = keptOn(second, this.rate) && (there || since > 1.2);
  }

  /**
   * Sent, stopped: is this where it landed? (Anything else is from before.)
   * Short, into or just before a passage that is left out, it is sent on
   * past it by as much again, still stopped; clear of them, it is set going.
   */
  private landed(second: number, now: number) {
    if (this.state !== PAUSED) return false;
    if (second < this.goal - 3 || second > this.goal + 0.05) return false;
    if (nearing(second)) {
      if (++this.holds <= 6) {
        this.aim = this.goal + (this.goal - second) + 0.25;
        this.seek(this.aim, now);
      }
      return false;
    }
    this.held = false;
    this.holds = 0;
    this.playing = true;
    this.askedAt = now;
    this.say("playVideo");
    return true;
  }

  /** Running into a passage that is left out: stopped where it is, unseen. */
  private park(now: number) {
    this.head = this.where(now);
    this.headAt = this.soughtAt = now;
    this.parked = true;
    this.held = false;
    this.playing = false;
    this.sure = false;
    this.sound(now);
    this.show(now);
    this.pause(now);
  }

  /** Heard only where it may be, and only if nothing says otherwise. */
  private sound(now: number) {
    if (!this.heard) return;
    const quiet = this.muted || !this.sure || this.shy || this.loud <= 0;
    if (quiet === this.quiet) return;
    this.quiet = quiet;
    if (!quiet) this.unmutedAt = now;
    this.say(quiet ? "mute" : "unMute");
  }

  /**
   * Seen only where it may be; or, if it has still not started by itself a
   * while after it was ready, so that its own button can be pressed (it
   * shows its picture then, not the video). Once pressed, it is out of
   * sight again until it is somewhere kept.
   */
  private show(now: number) {
    const waiting =
      this.heard &&
      (this.state === UNSTARTED || this.state === CUED) &&
      now - this.heardAt > 3000;
    const shown = this.sure || waiting;
    if (shown === this.shown || !this.player) return;
    this.shown = shown;
    this.player.style.visibility = shown ? "" : "hidden";
  }

  /** While nobody is looking nothing steers it, so it waits. */
  private looked = () => {
    if (document.hidden) this.pause(performance.now());
    else if (this.free && !this.waits) this.say("playVideo");
  };

  /** The second of the video that is taken to be playing now. */
  private where(now: number) {
    const gone = this.playing ? ((now - this.headAt) / 1000) * this.rate : 0;
    return this.head + gone;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    // Asked for, it is tried again even where the browser said no before.
    if (!muted) this.refusals = 0;
    this.sound(performance.now());
  }

  /** Once a frame: where the music is. */
  frame(p: Pulse) {
    const now = performance.now();
    this.frameAt = now;
    this.heed(p.beat, now);
    this.steerTo(p, now);
  }

  /** And a few times a second whatever happens, by its own clock. */
  private tick = () => {
    const now = performance.now();
    const beat = this.clock();
    this.heed(beat, now);
    // Should it stop saying where it is, that is reckoned.
    const at = this.where(now);
    if (this.playing && !this.parked && nearing(at)) this.park(now);
    if (!keptOn(at, this.rate)) this.sure = false;
    this.sound(now);
    this.show(now);
    if (now - this.frameAt < 120) return;
    this.steerTo(pulseAt(Math.min(beat, TOTAL_BEATS - 0.001)), now);
  };

  /** Is the music still going? If its clock has stopped, the video waits. */
  private heed(beat: number, now: number) {
    if (beat !== this.beat || !this.beatAt) {
      this.beat = beat;
      this.beatAt = now;
    }
    const resting = this.beat > 0 && now - this.beatAt > 600;
    if (resting === this.resting) return;
    this.resting = resting;
    if (resting) this.pause(now);
    else if (this.free && !this.waits) this.say("playVideo");
  }

  private steerTo(p: Pulse, now: number) {
    if (!this.player) return;
    const { beat } = p;
    // The next hole it has to be in time for, or the one it is in.
    const next = CUES.findIndex((cue) => beat < cue.beat + HOLE + TAIL);
    // It has had its last say: taken away, so that nothing is left on the
    // page that could be set going again.
    if (next < 0) return this.stop();
    if (!this.free) return;
    const cue = CUES[next];

    // Sent, stopped, and it has said nothing since: it says where it is only
    // when that changes, so it landed where it last said it was (the same
    // keyframe). And if that does not settle it, it is sent again.
    if (this.held && this.heard && now - this.soughtAt > 400) {
      this.landed(this.head, now);
      if (this.held && now - this.soughtAt > 1500) this.seek(this.goal, now);
    }

    const speaking = beat >= cue.beat;
    const [due, pace] = plan(next, beat);
    const since = now - this.soughtAt;
    let rate = 1;
    if (this.sought !== next) {
      // One that follows on is not sent anywhere: it is already on its way.
      if (cue.lead === undefined) this.sought = next;
      else if (beat >= cue.beat - cue.lead) {
        this.sought = next;
        // Sent, and set going at once at the speed nearest its pace.
        rate = nearest(pace);
        this.send(due, now, rate);
      } else if (this.parked && since > 1000) {
        // Before the first hole it only runs on from the start.
        this.send(VIDEO.from + beat * BEAT, now);
      }
    } else if (this.heard) {
      const off = this.where(now) - due;
      // Hopelessly out (it stalled, the show began part way through, or it
      // was put back at the start): sent again.
      if (
        (this.parked && since > 1000) ||
        (Math.abs(off) > 2 && since > 2500)
      ) {
        rate = speaking ? 1 : nearest(pace);
        this.send(due, now, rate);
      } else if (speaking) rate = 1;
      else if (since > 700) rate = this.steer(off, pace);
      else rate = this.rate;
    }
    if (rate !== this.rate) {
      this.head = this.where(now);
      this.headAt = now;
      this.rate = rate;
      this.say("setPlaybackRate", rate);
    }
    // Stopped when it should be going, and asking once was not enough.
    if (
      this.state === PAUSED &&
      !this.waits &&
      since > 1000 &&
      now - this.askedAt > 1000
    ) {
      this.askedAt = now;
      this.say("playVideo");
    }

    // Left to talk at the start, turned down as the music comes up, up
    // again in each hole; and not heard at all while it is out of sight,
    // while it is being run much faster or slower than he spoke, or in a
    // hole it has not got to its words for.
    let loud = UNDER;
    if (speaking || p.section === "prompt") loud = OVER;
    else if (rate < 0.75 || rate > 1.25) loud = 0;
    else if (p.section === "build") {
      const down = (OVER - UNDER) * Math.min(1, p.into * 1.6);
      loud = Math.round((OVER - down) / 8) * 8;
    } else if (p.section === "lull" || p.section === "crash") loud = 0;
    if (speaking && this.heard && Math.abs(this.where(now) - due) > 1) loud = 0;
    if (this.shy && this.refusals < 2 && now > this.againAt) this.shy = false;
    // Where it cannot be turned down, it is heard in full or not at all.
    if (this.deaf) loud = loud >= 64 ? OVER : 0;
    if (loud !== this.loud) {
      this.loud = loud;
      if (loud > 0) this.say("setVolume", loud);
    }
    this.sound(now);
  }

  /**
   * The speed to go at, being this far (seconds) ahead of where it should
   * be, when it should be going at this pace: the nearest the player has
   * on the side that brings it back (the next but one if it is a long way
   * out), kept until it is back, and then the pace itself if there is one.
   */
  private steer(off: number, pace: number) {
    const slower = SPEEDS.filter((speed) => speed < pace - 0.04);
    const faster = SPEEDS.filter((speed) => speed > pace + 0.04);
    const even = SPEEDS.find((speed) => Math.abs(speed - pace) <= 0.04);
    // Ahead, it wants the first of each pair; behind, the second.
    const near = [slower[slower.length - 1] ?? SPEEDS[0], faster[0] ?? 2];
    const far = [slower[slower.length - 2] ?? near[0], faster[1] ?? near[1]];
    const side = off > 0 ? 0 : 1;
    const out = Math.abs(off);
    if (out > 0.6) return far[side];
    if (out > 0.3 && this.rate === far[side]) return this.rate;
    if (out > 0.1) return near[side];
    if (even !== undefined && out < 0.04) return even;
    // Near enough. As it is, if that is still bringing it back; or, with
    // no speed that is the pace, to and fro between the two either side.
    if (this.rate === near[side]) return this.rate;
    if (even !== undefined) return even;
    return this.rate === near[1 - side] ? this.rate : near[side];
  }

  /**
   * Sends the player to this second of the video, to carry on from there
   * at this speed: out of sight and unheard until it says it has got there,
   * and not set going until it has said where it landed.
   */
  private send(to: number, now: number, speed = 1) {
    this.sure = false;
    this.parked = false;
    this.holds = 0;
    this.begun = true;
    this.sound(now);
    this.show(now);
    this.head = this.aim = to;
    this.seek(Math.max(0, to + LAG * speed), now);
  }

  /** Stopped, then sent: a stopped player stays stopped where it lands. */
  private seek(second: number, now: number) {
    this.held = true;
    this.goal = second;
    this.playing = false;
    this.headAt = this.soughtAt = now;
    this.pause(now);
    this.say("seekTo", second, true);
  }

  stop() {
    window.clearInterval(this.hello);
    window.clearInterval(this.watch);
    window.removeEventListener("message", this.hear);
    window.removeEventListener("blur", this.pressed);
    document.removeEventListener("visibilitychange", this.looked);
    this.player?.remove();
    this.player = null;
  }
}
