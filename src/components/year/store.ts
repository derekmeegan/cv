import * as React from "react";

/**
 * What the page and the flock tell each other. The words are on the page
 * whatever happens; this is only for the few things that change what can be
 * pressed.
 */

export type Kind =
  | "open"
  | "wait"
  | "came"
  | "days"
  | "turn"
  | "end"
  | "lot"
  | "rest";

export interface State {
  /** The flock is flying, and standing in for the photographs. */
  live: boolean;
  /** Which thing we are at, if any; and which part of the page. */
  at: string | null;
  kind: Kind;
  /** Which picture has come together, and opened. */
  open: string | null;
  /** It is all there to be seen, with no words over it yet. */
  clear: boolean;
  /** Asked to see the birds, and not the photographs. */
  birds: boolean;
  /** Someone has put a hand through them, and knows that they can. */
  swept: boolean;
}

const START: State = {
  live: false,
  at: null,
  kind: "open",
  open: null,
  clear: true,
  birds: false,
  swept: false,
};

export class Store {
  state = START;
  private heard = new Set<() => void>();
  /** Set by whatever is flying the flock, while it is. */
  flock: Flock | null = null;

  hear = (tell: () => void) => {
    this.heard.add(tell);
    return () => void this.heard.delete(tell);
  };

  set(news: Partial<State>) {
    const { state } = this;
    const same = (Object.keys(news) as (keyof State)[]).every(
      (key) => news[key] === state[key],
    );
    if (same) return;
    this.state = { ...state, ...news };
    for (const tell of this.heard) tell();
  }
}

/** What can be asked of the flock. */
export interface Flock {
  /** To show itself, or the photograph. */
  seeBirds(birds: boolean): void;
  /** To show something the page isn't at; or nothing, and go back to where it is. */
  peek(id: string | null): void;
  /** To turn the globe to a day of the year; and whether there is a picture of it. */
  turnTo(day: number, there: boolean): void;
  /** To stay as it is, while something else has the window. */
  hold(on: boolean): void;
}

const Context = React.createContext<Store>(new Store());
export const YearProvider = Context.Provider;

export function useYear<T extends string | boolean | null>(
  pick: (state: State) => T,
) {
  const store = React.useContext(Context);
  return React.useSyncExternalStore(
    store.hear,
    () => pick(store.state),
    () => pick(START),
  );
}

export const useStore = () => React.useContext(Context);
