import React from "react";

import { cn } from "@/lib/utils";

interface Props extends React.HTMLAttributes<HTMLHeadingElement> {
  as: "h2" | "h3";
  id: string;
  /**
   * The heading holds a link of its own. A link can't sit inside another, so
   * the link to the heading follows its words instead of wrapping them.
   */
  hasLink?: boolean;
}

/**
 * A subheading that links to itself, so a section can be shared as
 * page#id. A "#" shows beside it on hover; styles are in globals.css.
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
        <>
          {children}
          <a
            href={`#${id}`}
            className="heading-link"
            aria-label="Link to this section"
          />
        </>
      ) : (
        <a href={`#${id}`} className="heading-link">
          {children}
        </a>
      )}
    </Heading>
  );
}
