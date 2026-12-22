"use client";

import * as React from "react";

import {
  clock,
  HOUSE,
  initials,
  type Place,
  put,
  type Row,
  type Run,
  top,
} from "@/lib/fledge/board";

const NAME = "fledge:name";

/**
 * The best of them, and somewhere to put your own. Nothing at all, if there is
 * no board to be had. `onBusy`: somebody is at it, so there is no hurry.
 */
export function Board({
  run,
  ticket,
  onBusy,
}: {
  run: Run;
  ticket: string;
  onBusy: () => void;
}) {
  const [rows, setRows] = React.useState<Row[] | null>(null);
  const [place, setPlace] = React.useState<Place | null>(null);
  const [sorry, setSorry] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [name, setName] = React.useState(() => {
    try {
      return initials(localStorage.getItem(NAME) ?? "");
    } catch {
      return "";
    }
  });
  const input = React.useRef<HTMLInputElement>(null);
  const busy = React.useRef(onBusy);
  React.useEffect(() => {
    busy.current = onBusy;
  });

  React.useEffect(() => {
    let over = false;
    void top().then((rows) => {
      if (over || !rows) return;
      setRows(rows);
      busy.current();
    });
    return () => {
      over = true;
    };
  }, []);

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (sending) return;
    if (!name) return input.current?.focus();
    setSending(true);
    setSorry("");
    onBusy();
    const done = await put({ ...run, name }, ticket);
    setSending(false);
    busy.current();
    if (!done.place || !done.rows)
      return setSorry(done.sorry ?? "That did not get through. Try again?");
    setRows(done.rows);
    setPlace(done.place);
    try {
      localStorage.setItem(NAME, name);
    } catch {
      // Nowhere to keep it.
    }
  };

  if (!rows) return null;
  const line = (row: Row, at: number) => (
    <li key={at} data-you={place?.at === at || undefined}>
      <span>{at.toLocaleString("en")}</span>
      <span>{row.name}</span>
      <span>{row.lights}</span>
      <span>{clock(row.seconds)}</span>
    </li>
  );
  return (
    <div className="fledge-board">
      <ol aria-label="The best so far: lights, and how long it took">
        {rows.map((row, i) => line(row, i + 1))}
        {place && place.at > rows.length
          ? line({ ...run, name }, place.at)
          : null}
      </ol>
      {place ? (
        <p role="status">
          {place.at === 2
            ? `Second only to ${HOUSE.name}.`
            : `Number ${place.at.toLocaleString("en")} of ${place.of.toLocaleString("en")}.`}
        </p>
      ) : (
        <form onSubmit={send}>
          <input
            ref={input}
            value={name}
            onChange={(event) => {
              setName(initials(event.target.value));
              setSorry("");
              onBusy();
            }}
            aria-label="Your initials"
            placeholder="AAA"
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
          />
          <button type="submit" disabled={sending}>
            {sending ? "Adding…" : "Add your score"}
          </button>
          {sorry ? <p role="alert">{sorry}</p> : null}
        </form>
      )}
    </div>
  );
}
