"use client";

import * as React from "react";

import { PAPER, wordsOn } from "@/lib/year/ink";

import { Hint } from "./hint";
import { useYear } from "./store";
import { catchUp, go, type Entry } from "./year";

/** How far a finger can slip and still have been put down in one place. */
const SLIP = 8;

/**
 * Along the bottom: the index, and every wait there is on one line, from the
 * shortest to the longest, each nought as long as the last. Run a thumb along
 * it and the page goes with it; and so do we, from all of us down to one.
 */
export function Foot({ things }: { things: Entry[] }) {
  const at = useYear((s) => s.at);
  const kind = useYear((s) => s.kind);
  const here = things.findIndex(({ id }) => id === at);
  const line = React.useRef<HTMLDivElement>(null);
  /** The one under the thumb, or the pointer. */
  const [over, setOver] = React.useState<number | null>(null);
  const holding = React.useRef(false);
  /** Where a finger came down on it, until it is plain what it is there for:
   * most of them are only going to scroll. */
  const landed = React.useRef<{ x: number; y: number } | null>(null);
  const tapped = React.useRef(false);
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => setReady(true), []);

  const nearest = (x: number) => {
    const { left, width } = line.current!.getBoundingClientRect();
    const to = (x - left) / width;
    let best = 0;
    things.forEach((thing, i) => {
      if (Math.abs(thing.at - to) < Math.abs(things[best].at - to)) best = i;
    });
    return best;
  };

  const drag = (e: React.PointerEvent) => {
    const i = nearest(e.clientX);
    setOver(i);
    if (landed.current) {
      const across = Math.abs(e.clientX - landed.current.x);
      const up = Math.abs(e.clientY - landed.current.y);
      if (across < SLIP || across < up) return;
      landed.current = null;
      holding.current = true;
      go(things[i].id);
    } else if (holding.current && i !== over) go(things[i].id);
  };
  const letGo = () => {
    holding.current = false;
    landed.current = null;
    setOver(null);
  };

  const shown = over ?? here;
  const thing = things[shown];

  // Where there is none of them, it is at the last one that has gone by. (And
  // before the first there is the start.)
  const done = things.filter(({ next }) => !next).length;
  const by =
    here >= 0
      ? here
      : kind === "open"
        ? -1
        : (kind === "days" || kind === "turn" ? done : things.length) - 1;

  return (
    <div
      className="yr-foot"
      style={wordsOn(PAPER) as React.CSSProperties}
      data-sky="always"
      data-kind={kind}
    >
      <a href="#all" className="yr-index" data-index>
        Index
      </a>
      {ready && (
        <div
          ref={line}
          className="yr-rail"
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            const i = nearest(e.clientX);
            setOver(i);
            tapped.current = false;
            if (e.pointerType === "touch") {
              landed.current = { x: e.clientX, y: e.clientY };
              return;
            }
            e.currentTarget.setPointerCapture(e.pointerId);
            holding.current = true;
            go(things[i].id);
          }}
          onPointerMove={drag}
          onPointerUp={(e) => {
            const from = landed.current;
            if (from)
              tapped.current =
                Math.hypot(e.clientX - from.x, e.clientY - from.y) < SLIP;
            letGo();
          }}
          // (A finger that was only put down to stop the page gets as far as
          // that, and there is no click.)
          onClick={(e) => {
            if (tapped.current) go(things[nearest(e.clientX)].id);
            tapped.current = false;
          }}
          onPointerCancel={letGo}
          onPointerLeave={() => holding.current || setOver(null)}
        >
          {things.map((one, i) => (
            <i
              key={one.id}
              style={{ left: `${one.at * 100}%` }}
              data-next={one.next || undefined}
              data-here={i === shown || undefined}
            />
          ))}
          {thing && over !== null && (
            <output
              className="yr-over"
              // (As far to the left of it as it is along: so never outside.)
              style={{
                left: `${thing.at * 100}%`,
                transform: `translateX(${-thing.at * 100}%)`,
              }}
              data-side={thing.at > 0.5 ? "left" : "right"}
              aria-hidden
            >
              <b>{thing.wait}</b> {thing.name}
            </output>
          )}
          {/* For a keyboard, or a screen reader: the same line, in steps. */}
          <input
            type="range"
            className="yr-steps"
            min={-1}
            max={things.length - 1}
            step={1}
            value={by}
            aria-label="How long we waited"
            aria-valuetext={
              by < 0 ? "The start" : `${things[by].wait}. ${things[by].name}`
            }
            onChange={(e) => {
              const to = things[Number(e.target.value)];
              if (to) go(to.id);
              else window.scrollTo({ top: 0, behavior: "instant" });
            }}
            onKeyDown={(e) => {
              // (It has moved the page, and Tab is to go on from there.)
              if (e.key === "Tab" && !e.shiftKey && by >= 0) catchUp();
            }}
          />
        </div>
      )}
      <Hint />
    </div>
  );
}
