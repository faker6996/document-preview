"use client";

import { type PointerEvent, useCallback, useEffect, useRef, useState } from "react";
import { Maximize, Minus, Plus, RotateCw } from "lucide-react";
import { useDocumentPreviewConfig } from "../context";
import { useFocusInDialog } from "../hooks/useFocusInDialog";
import { cn } from "../lib/cn";
import { clampImageZoom, fitImageScale, MAX_IMAGE_ZOOM, MIN_IMAGE_ZOOM, rotatedSize, type Size, stepImageZoom } from "../lib/image-zoom";
import { FocusRing } from "./FocusRing";
import { IconButton } from "./IconButton";
import { ViewerMessage } from "./ViewerMessage";

const FIT_CLASSES = {
  // Dialog: clamp to the screen minus overlay padding, viewer header and the frame padding.
  dialog: {
    frame: "min-h-80 min-w-[min(32rem,calc(100vw-2rem))]",
    image: "max-h-[calc(100dvh-13rem)] max-w-[calc(100vw-5rem)]",
  },
  fullscreen: { frame: "h-full w-full", image: "max-h-[calc(100dvh-8rem)] max-w-full" },
  inline: { frame: "h-full w-full min-h-87.5", image: "max-h-[70vh] max-w-full" },
} as const;

export type ImageFit = keyof typeof FIT_CLASSES;

/** Space around the image, matching the `p-4 pb-16` of the fitted layout (toolbar at the bottom). */
const STAGE_PADDING = { x: 32, y: 80 };

/** Explicit view chosen by the user; null = fitted by CSS. `frame` freezes the dialog size while zooming. */
type ImageView = { fit: ImageFit; scale: number; rotation: number; frame: Size };
type Anchor = { contentX: number; contentY: number; viewX: number; viewY: number };

export function ImagePreview({
  url,
  alt,
  fit,
  onLoad,
  onRenderError,
}: {
  url: string;
  alt: string;
  fit: ImageFit;
  onLoad?: () => void;
  onRenderError?: () => void;
}) {
  const { t } = useDocumentPreviewConfig();
  const frameRef = useRef<HTMLDivElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const anchorRef = useRef<Anchor | null>(null);
  const dragRef = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [natural, setNatural] = useState<Size>({ width: 0, height: 0 });
  const [fittedScale, setFittedScale] = useState(1);
  const [storedView, setView] = useState<ImageView | null>(null);
  // Entering or leaving fullscreen changes the stage: start again from the fitted view.
  const view = storedView?.fit === fit ? storedView : null;
  const scale = view?.scale ?? fittedScale;
  const ready = status === "ready";
  useFocusInDialog(frameRef, ready);

  // The fitted size comes from CSS; measure it so the percentage is the real one.
  useEffect(() => {
    const image = imageRef.current;
    if (!ready || view || !image || !natural.width || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setFittedScale(image.clientWidth / natural.width || 1));
    observer.observe(image);
    return () => observer.disconnect();
  }, [natural.width, ready, view]);

  const updateView = useCallback(
    (change: (current: { scale: number; rotation: number }, stage: Size) => { scale: number; rotation: number }, pointer?: { x: number; y: number }) => {
      const frame = frameRef.current;
      if (!frame || !natural.width) return;
      const rect = frame.getBoundingClientRect();
      const viewX = pointer ? pointer.x - rect.left : rect.width / 2;
      const viewY = pointer ? pointer.y - rect.top : rect.height / 2;
      setView((stored) => {
        const current = stored?.fit === fit ? stored : null;
        const size = current?.frame ?? { width: rect.width, height: rect.height };
        const before = { scale: current?.scale ?? fittedScale, rotation: current?.rotation ?? 0 };
        const next = change(before, { width: size.width - STAGE_PADDING.x, height: size.height - STAGE_PADDING.y });
        const ratio = next.rotation === before.rotation ? next.scale / before.scale : 1;
        // Keep the point under the cursor in place.
        anchorRef.current = {
          contentX: (frame.scrollLeft + viewX) * ratio,
          contentY: (frame.scrollTop + viewY) * ratio,
          viewX,
          viewY,
        };
        return { fit, frame: size, ...next };
      });
    },
    [fit, fittedScale, natural.width],
  );
  const zoomTo = useCallback(
    (next: (scale: number) => number, pointer?: { x: number; y: number }) =>
      updateView((current) => ({ ...current, scale: clampImageZoom(next(current.scale)) }), pointer),
    [updateView],
  );
  const rotate = () =>
    updateView((current, stage) => {
      const rotation = (current.rotation + 90) % 360;
      return { rotation, scale: fitImageScale(rotatedSize(natural, rotation), stage) };
    });

  useEffect(() => {
    const frame = frameRef.current;
    const anchor = anchorRef.current;
    anchorRef.current = null;
    if (!frame || !anchor) return;
    frame.scrollLeft = anchor.contentX - anchor.viewX;
    frame.scrollTop = anchor.contentY - anchor.viewY;
  }, [view]);

  // Ctrl/⌘ + wheel (also trackpad pinch) and two-finger pinch. Native listeners: React's are passive.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || !ready) return;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const delta = Math.max(-60, Math.min(60, event.deltaY));
      zoomTo((value) => value * Math.exp(-delta * 0.008), { x: event.clientX, y: event.clientY });
    };
    let pinchDistance = 0;
    const distance = ([a, b]: TouchList | Touch[]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length === 2) pinchDistance = distance(event.touches);
    };
    const onTouchMove = (event: TouchEvent) => {
      if (event.touches.length !== 2 || !pinchDistance) return;
      event.preventDefault();
      const [a, b] = Array.from(event.touches);
      const next = distance(event.touches);
      const ratio = next / pinchDistance;
      pinchDistance = next;
      zoomTo((value) => value * ratio, { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 });
    };
    frame.addEventListener("wheel", onWheel, { passive: false });
    frame.addEventListener("touchstart", onTouchStart, { passive: true });
    frame.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => {
      frame.removeEventListener("wheel", onWheel);
      frame.removeEventListener("touchstart", onTouchStart);
      frame.removeEventListener("touchmove", onTouchMove);
    };
  }, [ready, zoomTo]);

  // Touch scrolls natively; the mouse drags.
  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!view || event.pointerType !== "mouse" || event.button !== 0) return;
    const frame = event.currentTarget;
    dragRef.current = { x: event.clientX, y: event.clientY, left: frame.scrollLeft, top: frame.scrollTop };
    frame.setPointerCapture(event.pointerId);
  };
  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    event.currentTarget.scrollLeft = drag.left - (event.clientX - drag.x);
    event.currentTarget.scrollTop = drag.top - (event.clientY - drag.y);
  };
  const endDrag = () => {
    dragRef.current = null;
  };

  if (status === "error") return <ViewerMessage message={t("renderFailed")} error className="min-h-60 min-w-[min(22rem,calc(100vw-2rem))]" />;

  const box = view ? rotatedSize({ width: natural.width * scale, height: natural.height * scale }, view.rotation) : null;
  return (
    <div className={cn("relative bg-muted/30 select-none", FIT_CLASSES[fit].frame)} style={view && fit === "dialog" ? view.frame : undefined}>
      <div
        ref={frameRef}
        tabIndex={0}
        role="region"
        aria-label={alt}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={(event) => (view ? setView(null) : zoomTo((value) => (value < 1 ? 1 : 2), { x: event.clientX, y: event.clientY }))}
        className={cn(
          "peer thin-scrollbar flex overflow-auto p-4 pb-16 outline-hidden",
          view ? "absolute inset-0 cursor-grab active:cursor-grabbing" : cn("h-full w-full", FIT_CLASSES[fit].frame),
        )}
      >
        <div className="relative m-auto shrink-0" style={box ?? undefined}>
          <img
            ref={imageRef}
            src={url}
            alt={alt}
            draggable={false}
            onLoad={(event) => {
              const { naturalWidth, naturalHeight, clientWidth, clientHeight } = event.currentTarget;
              // SVG files without a size report 0.
              setNatural({ width: naturalWidth || clientWidth, height: naturalHeight || clientHeight });
              setStatus("ready");
              onLoad?.();
            }}
            onError={() => {
              setStatus("error");
              onRenderError?.();
            }}
            style={
              view
                ? {
                    position: "absolute",
                    left: "50%",
                    top: "50%",
                    width: natural.width * scale,
                    height: natural.height * scale,
                    maxWidth: "none",
                    transform: `translate(-50%, -50%) rotate(${view.rotation}deg)`,
                  }
                : undefined
            }
            className={cn("block shadow-md transition-opacity duration-150", !view && cn("h-auto w-auto object-contain", FIT_CLASSES[fit].image), ready ? "opacity-100" : "opacity-0")}
          />
        </div>
      </div>
      <FocusRing className="peer-focus-visible:block" />

      {ready ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-3">
          <div className="pointer-events-auto inline-flex items-center gap-0.5 rounded-full border border-border bg-card px-1.5 py-1 text-xs text-muted-foreground shadow-md">
            <IconButton label={t("zoomOut")} className="size-7 rounded-full" disabled={scale <= MIN_IMAGE_ZOOM} onClick={() => zoomTo((value) => stepImageZoom(value, -1))}>
              <Minus className="size-3.5" />
            </IconButton>
            <button
              type="button"
              onClick={() => zoomTo(() => 1)}
              title={t("actualSize")}
              aria-label={`${Math.round(scale * 100)}%, ${t("actualSize")}`}
              className="h-7 w-12 rounded-full text-center text-foreground tabular-nums transition-colors hover:bg-accent focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            >
              {Math.round(scale * 100)}%
            </button>
            <IconButton label={t("zoomIn")} className="size-7 rounded-full" disabled={scale >= MAX_IMAGE_ZOOM} onClick={() => zoomTo((value) => stepImageZoom(value, 1))}>
              <Plus className="size-3.5" />
            </IconButton>
            <span className="mx-1 h-4 w-px bg-border" />
            <IconButton label={t("rotate")} className="size-7 rounded-full" onClick={rotate}>
              <RotateCw className="size-3.5" />
            </IconButton>
            <IconButton label={t("fitToWindow")} className="size-7 rounded-full" disabled={!view} onClick={() => setView(null)}>
              <Maximize className="size-3.5" />
            </IconButton>
          </div>
        </div>
      ) : (
        <div role="status" className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
          {t("loading")}
        </div>
      )}
    </div>
  );
}
