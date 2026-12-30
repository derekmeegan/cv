"use client";

import Image from "next/image";
import * as React from "react";

import { clamp } from "@/lib/fledge/math";
import {
  ACROSS,
  center,
  COUNT,
  DOWN,
  facing,
  home,
  LAST,
  nameOf,
  seen,
  SHEET,
  sheetFor,
  turning,
  WALL,
} from "@/lib/year/calendar";
import { photographOf } from "@/lib/year/picture";

import { useStore, useYear } from "./store";

/** Something that happened this year, and on which day of it. */
export interface Happening {
  id: string;
  day: number;
  name: string;
  line: string;
}

const SIDES = {
  in: "you’re in this one.",
  edge: "you’re right on the edge of this one.",
  behind: "you’re on the far side.",
};
/** How long it stays on a day when something happened; and on the first. */
const STAYS = { busy: 2.2, first: 2.4 };
/** How far the globe has to be pushed for a day to go by, in halves of it. */
const PUSH = 0.24;

const percent = (v: number) => `${(v * 100).toFixed(4)}%`;
const say = (day: number) => {
  const { date, month } = nameOf(day);
  return `${month} ${date}`;
};

/** Where on the wall a day is, for a style. */
const cell = (day: number) => ({
  left: percent((day % ACROSS) / ACROSS),
  top: percent(Math.floor(day / ACROSS) / DOWN),
  width: percent(1 / ACROSS),
  height: percent(1 / DOWN),
});

/**
 * The whole Earth, every day of the year, to run a finger along. The one under
 * it comes up big, and turns; and says what day it was, and what happened.
 * Left alone, the year goes by itself.
 */
export function Days({
  events,
  shows,
  credit,
}: {
  events: Happening[];
  shows: string;
  credit: React.ReactNode;
}) {
  const store = useStore();
  const live = useYear((s) => s.live);
  const open = useYear((s) => s.open) === "days";
  const [day, setDay] = React.useState(0);
  const [playing, setPlaying] = React.useState(true);
  /** Somebody has hold of it. */
  const [held, setHeld] = React.useState(false);
  const wall = React.useRef<HTMLDivElement>(null);
  /** Where the globe was taken hold of, and on which day. */
  const taken = React.useRef<{ x: number; day: number } | null>(null);
  const timer = React.useRef(0);

  const there = center(day) !== null;
  const shown = seen(day);
  const today = events.filter((event) => event.day === day);
  const { date, month } = nameOf(day);

  // (Not before there is anything to turn: it would send for it.)
  const wanted = live && (open || day > 0);
  React.useEffect(() => {
    if (wanted) store.flock?.turnTo(shown, there);
  }, [wanted, store, shown, there]);

  // On to the next, for as long as nobody minds.
  const going = live && open && playing && !held && day < LAST;
  const stays = day === 0 ? STAYS.first : today.length ? STAYS.busy : 0;
  React.useEffect(() => {
    if (!going) return;
    const long = turning(seen(day), seen(day + 1)) + stays;
    const next = setTimeout(() => setDay(day + 1), long * 1000);
    return () => clearTimeout(next);
  }, [going, day, stays]);

  React.useEffect(() => () => clearTimeout(timer.current), []);
  const hold = () => {
    clearTimeout(timer.current);
    setHeld(true);
  };
  const letGo = (after: number) => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setHeld(false), after);
  };
  const to = (next: number) => {
    hold();
    setDay(clamp(Math.round(next), 0, COUNT - 1));
  };

  /** To whichever is under the pointer. */
  const point = (e: React.PointerEvent) => {
    const { left, top, width, height } = wall.current!.getBoundingClientRect();
    const across = Math.floor(((e.clientX - left) / width) * ACROSS);
    const down = Math.floor(((e.clientY - top) / height) * DOWN);
    to(clamp(down, 0, DOWN - 1) * ACROSS + clamp(across, 0, ACROSS - 1));
  };
  /** The globe goes with whatever pushes it: to the right is on through the year. */
  const push = (e: React.PointerEvent) => {
    if (!taken.current) return;
    const half = e.currentTarget.clientWidth / 2;
    to(taken.current.day + (e.clientX - taken.current.x) / half / PUSH);
  };
  const drop = () => {
    taken.current = null;
    letGo(5000);
  };

  // (Where someone is, is only known once a script has looked at their clock.)
  const [east, setEast] = React.useState<number | null>(null);
  React.useEffect(() => setEast(home()), []);
  const side = east === null ? null : facing(day, east);
  const words = there
    ? side && `Going by your clock, ${SIDES[side]}`
    : day > LAST
      ? "Not there yet, when this was made."
      : "The camera missed this day.";

  const [row, i] = [Math.floor(shown / ACROSS), shown % ACROSS];

  return (
    <div
      className="yr-days-in"
      data-stuck="days"
      data-open={open || !live || undefined}
      onFocus={(e) => !(e.target as Element).closest("button") && hold()}
      onBlur={() => letGo(800)}
    >
      <div className="yr-days-lay">
        <div
          className="yr-globe"
          data-none={!there || undefined}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            taken.current = { x: e.clientX, day };
            hold();
          }}
          onPointerMove={push}
          onPointerUp={drop}
          onPointerCancel={drop}
        >
          {/* Where nothing can be made to turn, they are only swapped. */}
          {!live && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={sheetFor(row)}
              alt=""
              loading="lazy"
              draggable={false}
              style={{
                width: percent(SHEET.across),
                left: percent(-(i % SHEET.across)),
                top: percent(-Math.floor(i / SHEET.across)),
              }}
            />
          )}
        </div>

        <div className="yr-days-wall">
          <div
            ref={wall}
            className="yr-days-all"
            style={{ aspectRatio: `${ACROSS} / ${DOWN}` }}
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              if (e.pointerType !== "mouse")
                e.currentTarget.setPointerCapture(e.pointerId);
              point(e);
            }}
            onPointerMove={(e) => {
              if (
                e.pointerType === "mouse" ||
                e.currentTarget.hasPointerCapture(e.pointerId)
              )
                point(e);
            }}
            onPointerUp={(e) => e.pointerType !== "mouse" && letGo(6000)}
            onPointerCancel={() => letGo(2500)}
            onPointerLeave={(e) => e.pointerType === "mouse" && letGo(1500)}
          >
            <div className="yr-days-pic">
              <Image
                src={photographOf("days")}
                alt={shows}
                width={1200}
                height={1500}
                sizes="(min-aspect-ratio: 4/3) 56vw, 114vw"
                className="yr-photo"
                data-photo="days"
                style={{
                  width: percent(1 / WALL.width),
                  left: percent(-WALL.left / WALL.width),
                  top: percent(-WALL.top / WALL.height),
                }}
              />
            </div>
            <ol
              className="yr-marks"
              aria-label="Days on which something here happened"
            >
              {events.map((event) => (
                <li key={event.id} style={cell(event.day)}>
                  {/* (With a keyboard one gets to them by the slider, below.) */}
                  <a
                    href={`#${event.id}`}
                    tabIndex={live ? -1 : undefined}
                    onClick={(e) => {
                      // A thumb was only pointing at it: there is a link beside
                      // the globe, big enough to be meant.
                      const { pointerType } = e.nativeEvent as PointerEvent;
                      if (pointerType && pointerType !== "mouse")
                        e.preventDefault();
                    }}
                  >
                    <span className="yr-sr-only">
                      {say(event.day)}: {event.name}
                    </span>
                  </a>
                </li>
              ))}
            </ol>
            <i className="yr-here" style={cell(day)} />
            <input
              type="range"
              className="yr-steps"
              min={0}
              max={COUNT - 1}
              step={1}
              value={day}
              aria-label="Day of the year"
              aria-valuetext={[
                say(day),
                ...today.map(({ name }) => name),
                ...(there ? [] : [words]),
              ].join(". ")}
              onChange={(e) => to(Number(e.target.value))}
            />
          </div>
          <p className="yr-days-cap">
            {credit}
            {live && (
              <button
                type="button"
                className="yr-sight"
                onClick={() => {
                  if (day >= LAST) setDay(0);
                  setPlaying(day >= LAST || !playing);
                  letGo(0);
                }}
              >
                {day >= LAST ? "Play it again" : playing ? "Pause" : "Play"}
              </button>
            )}
          </p>
        </div>

        <div className="yr-day">
          <p className="yr-date">
            {month} <b>{date}</b>
          </p>
          {today.map(({ id, name, line }) => (
            <p key={id}>
              <a href={`#${id}`}>
                <b>{name}</b> <span>{line}</span>
              </a>
            </p>
          ))}
          {words && <p className="yr-few">{words}</p>}
        </div>
      </div>
    </div>
  );
}
