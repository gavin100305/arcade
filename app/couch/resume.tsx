import { useEffect, useState } from "react";
import "./resume.css";

// Arm during a pause so the first unblocked render still holds the clock.
export function useResumeCountdown(blocked: boolean, enabled = true) {
  const [beat, setBeat] = useState(0);
  if (enabled && blocked && beat !== 3) setBeat(3);
  if (!enabled && beat) setBeat(0);
  useEffect(() => {
    if (!enabled || blocked || !beat) return;
    const timer = setTimeout(() => setBeat(beat - 1), 1000);
    return () => clearTimeout(timer);
  }, [blocked, beat, enabled]);
  return enabled && !blocked ? beat : 0;
}

export function ResumeCount({ beat }: { beat: number }) {
  return (
    <div className="arcade-resume" role="status" aria-atomic="true">
      <span>Get ready</span>
      <strong key={beat}>{beat}</strong>
    </div>
  );
}
