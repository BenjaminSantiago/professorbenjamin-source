"use client";
import { useEffect, useMemo, useRef, useState } from "react";

export default function ColorCyclingTitle({
  text = "PROFESSORBENJAMIN.BIZ",
  intervalMs = 150,
  className = "",
}) {
  const letters = useMemo(() => [...text], [text]);
  const [tick, setTick] = useState(0);
  const timerRef = useRef(null);

  useEffect(() => {
    timerRef.current = setInterval(() => setTick((t) => t + 1), intervalMs);
    return () => clearInterval(timerRef.current);
  }, [intervalMs]);

  return (
    <span aria-label={text} className={`color-cycle-title ${className}`}>
      {letters.map((ch, i) => {
        const colorIndex = (i + tick) % 3;
        const displayChar = ch === " " ? "\u00A0" : ch;

        return (
          <span key={i} className={`color-cycle-letter color-cycle-${colorIndex}`}>
            {displayChar}
          </span>
        );
      })}
    </span>
  );
}
