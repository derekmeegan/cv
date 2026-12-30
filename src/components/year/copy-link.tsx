"use client";

import * as React from "react";

/** This thing's own address, to give to somebody. */
export function CopyLink({ id, of }: { id: string; of: string }) {
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2400);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    // (As a link it can also be opened, dragged, or kept, like any other.)
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!navigator.clipboard) return;
    e.preventDefault();
    const { origin, pathname } = window.location;
    try {
      await navigator.clipboard.writeText(`${origin}${pathname}#${id}`);
      setCopied(true);
    } catch {
      // Not allowed to: then at least go there, so the address can be copied.
      window.location.hash = id;
    }
  };

  return (
    <a href={`#${id}`} className="yr-copy" onClick={copy}>
      <span aria-live="polite">{copied ? "Copied" : "Copy link"}</span>
      <span className="yr-sr-only"> to {of}</span>
    </a>
  );
}
