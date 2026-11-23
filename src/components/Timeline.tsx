"use client";

import { useCallback, useRef } from "react";

interface TimelineProps {
  min: number;
  max: number;
  value: number;
  onChange: (year: number) => void;
  disabled?: boolean;
  /** When set, the true year is marked and the gap to the guess is drawn. */
  actual?: number | null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function Timeline({
  min,
  max,
  value,
  onChange,
  disabled = false,
  actual = null,
}: TimelineProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const revealed = actual != null;

  const percentFor = (year: number) => ((year - min) / (max - min)) * 100;

  const yearFromClientX = useCallback(
    (clientX: number) => {
      const track = trackRef.current;
      if (!track) return value;
      const rect = track.getBoundingClientRect();
      const ratio = rect.width === 0 ? 0 : (clientX - rect.left) / rect.width;
      return clamp(Math.round(min + ratio * (max - min)), min, max);
    },
    [max, min, value],
  );

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    draggingRef.current = true;
    try {
      // Capture keeps the drag alive outside the track; it must never block the guess itself.
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ignored: dragging still works through the element's own move events.
    }
    event.currentTarget.focus();
    onChange(yearFromClientX(event.clientX));
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || !draggingRef.current) return;
    // A mouse that reports no buttons held has been released somewhere we never saw.
    if (event.pointerType === "mouse" && event.buttons === 0) {
      endDrag(event);
      return;
    }
    onChange(yearFromClientX(event.clientX));
  };

  const endDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;

    const steps: Record<string, number> = {
      ArrowLeft: -1,
      ArrowDown: -1,
      ArrowRight: 1,
      ArrowUp: 1,
      PageDown: -10,
      PageUp: 10,
    };

    if (event.key in steps) {
      event.preventDefault();
      onChange(clamp(value + steps[event.key], min, max));
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      onChange(min);
    }
    if (event.key === "End") {
      event.preventDefault();
      onChange(max);
    }
  };

  const decades: number[] = [];
  for (let year = Math.ceil(min / 10) * 10; year <= max; year += 10) decades.push(year);

  const guessPercent = percentFor(value);
  const actualPercent = revealed ? percentFor(actual) : 0;
  const gapLeft = Math.min(guessPercent, actualPercent);
  const gapWidth = Math.abs(guessPercent - actualPercent);

  return (
    <div className="w-full">
      <div
        ref={trackRef}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label="Year"
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={`${value}`}
        aria-disabled={disabled || undefined}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
        onKeyDown={handleKeyDown}
        className={`relative h-24 w-full rounded-sm outline-none ${
          disabled ? "cursor-default" : "cursor-ew-resize"
        } focus-visible:ring-2 focus-visible:ring-accent/40`}
      >
        {/* Axis */}
        <div className="absolute left-0 top-[58px] h-px w-full bg-ink/20" />

        {decades.map((year) => (
          <div
            key={year}
            className={`absolute top-[58px] w-px -translate-x-1/2 ${
              year % 50 === 0 ? "h-2.5 bg-ink/35" : "h-1.5 bg-ink/20"
            }`}
            style={{ left: `${percentFor(year)}%` }}
          />
        ))}

        {/* How far off the guess was */}
        {revealed && gapWidth > 0 && (
          <div
            className="absolute top-[57px] h-0.5 bg-accent/70"
            style={{ left: `${gapLeft}%`, width: `${gapWidth}%` }}
          />
        )}

        {/* The guess sits above the axis: label, then a needle down to the line. */}
        <div
          className="absolute top-0 -translate-x-1/2 text-center transition-[left] duration-75 ease-out"
          style={{ left: `${guessPercent}%` }}
        >
          <div
            className={`font-serif text-[1.75rem] leading-none tabular-nums transition-colors ${
              revealed ? "text-ink-faint" : "text-accent"
            }`}
          >
            {value}
          </div>
          <div
            className={`mx-auto mt-2 h-[22px] w-0.5 transition-colors ${
              revealed ? "bg-ink-faint" : "bg-accent"
            }`}
          />
        </div>

        {/* The truth hangs below the axis, so it can never be confused with the guess. */}
        {revealed && (
          <div
            className="animate-rise absolute top-[58px] h-6 w-0.5 -translate-x-1/2 bg-ink"
            style={{ left: `${actualPercent}%` }}
          />
        )}
      </div>

      <div className="mt-2 flex items-center justify-between text-[10px] tabular-nums text-ink-faint">
        <span>{min}</span>
        {!disabled && <span className="smallcaps">Drag, or use the arrow keys</span>}
        <span>{max}</span>
      </div>
    </div>
  );
}
