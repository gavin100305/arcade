import { ShieldHalf, ChevronsRight } from "lucide-react";
import type { Action } from "./combat";

// One glove silhouette, oriented along each punch's line of travel.
export function Technique({ action }: { action: Action }) {
  if (action === "Block") return <ShieldHalf strokeWidth={2.5} aria-hidden />;
  if (action === "Dodge")
    return <ChevronsRight strokeWidth={3.2} aria-hidden />;
  return (
    <svg viewBox="0 0 40 40" fill="currentColor" aria-hidden>
      {action === "Kick" ? (
        <g transform="rotate(-28 20 20)">
          <path d="M9 5h15v9H9zM9 16h15q3 7 10 9 4 1 4 6H7zM7 33h31v3H7z" />
          <path d="M0 10h6v3H0zm3 6h3v3H3z" />
        </g>
      ) : (
        <g
          transform={
            "rotate(" +
            { Jab: 0, Cross: -38, Uppercut: -90, Slam: 90 }[action] +
            " 20 20)"
          }
        >
          <path d="M13 12h5v17h-5q-2 0-2-2V14q0-2 2-2ZM20 12Q22 7 30 7q9 0 9 10v4q0 7-6 7h-4l-2-7-2 1 2 6h-7z" />
          <path d="M20 27q4-4 9-1l4 3q1 4-4 4h-4q-5 0-5-6M2 15h7v3H2zm-2 7h9v3H0z" />
        </g>
      )}
    </svg>
  );
}
