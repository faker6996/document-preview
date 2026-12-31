"use client";

import { type ButtonHTMLAttributes, forwardRef } from "react";
import { cn } from "../lib/cn";

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** Accessible name, also shown as tooltip. */
  label: string;
};

export const ICON_BUTTON_CLASS = cn(
  "inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors",
  "hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-40",
  "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
);

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { className, label, type = "button", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cn(ICON_BUTTON_CLASS, props["aria-pressed"] === true && "bg-accent text-foreground", className)}
      {...props}
    />
  );
});
