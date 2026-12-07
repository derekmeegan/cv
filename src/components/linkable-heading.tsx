import React from "react";

import { cn } from "@/lib/utils";

interface Props extends React.HTMLAttributes<HTMLHeadingElement> {
  as: "h2" | "h3";
  id: string;
  /**
   * The heading holds a link of its own. A link can't sit inside another, so
   * its words are not made a link to it: it can still be linked to by its id.
   */
  hasLink?: boolean;
}

/**
 * A subheading that links to itself, so a section can be shared as
 * page#id: click it and the page goes to it. Styles are in globals.css.
 */
export function LinkableHeading({
  as: Heading,
  id,
  hasLink,
  className,
  children,
  ...props
}: Props) {
  return (
    <Heading id={id} className={cn("linkable-heading", className)} {...props}>
      {hasLink ? (
        children
      ) : (
        <a href={`#${id}`} className="heading-link">
          {children}
        </a>
      )}
    </Heading>
  );
}
