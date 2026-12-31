"use client";

import type { ReactNode } from "react";
import { AlertCircle, FileText } from "lucide-react";
import { cn } from "../lib/cn";

/** Centred icon + text used for errors, empty states and unsupported files. */
export function ViewerMessage({
  message,
  error = false,
  action,
  className,
}: {
  message: string;
  error?: boolean;
  action?: ReactNode;
  className?: string;
}) {
  const Icon = error ? AlertCircle : FileText;
  return (
    <div
      role={error ? "alert" : undefined}
      className={cn("flex h-full min-h-full w-full flex-col items-center justify-center gap-3 px-6 py-10 text-center", className)}
    >
      <div className="flex size-12 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <Icon className="size-6" />
      </div>
      <div className="max-w-xl text-sm text-muted-foreground">{message}</div>
      {action ? <div className="mt-1 flex flex-wrap items-center justify-center gap-2">{action}</div> : null}
    </div>
  );
}
