import { useEffect, useState } from "react";
import type { Race } from "@/lib/pairing/lobby";

type Access = { race: Race; endpoint: string; bearer: string };
async function request(
  { endpoint, bearer }: Omit<Access, "race">,
  body: object,
  signal: AbortSignal,
) {
  const response = await fetch(endpoint, {
    method: endpoint.includes("?player=") ? "POST" : "PATCH",
    signal,
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + bearer,
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw Error("Vote unavailable");
}

export function Vote({
  access,
  seat,
  host = false,
}: {
  access: Access;
  seat?: string;
  host?: boolean;
}) {
  const { race, endpoint, bearer } = access;
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState(false);
  const open = race.votes !== undefined;
  const agreed = seat && race.votes?.includes(seat);
  useEffect(() => {
    if (!host || open) return;
    let disposed = false;
    let requestController: AbortController;
    let timer: number;
    async function announce() {
      requestController = new AbortController();
      const timeout = window.setTimeout(() => requestController.abort(), 6000);
      try {
        await request(
          { endpoint, bearer },
          { action: "decision", race: race.id },
          requestController.signal,
        );
      } catch {
        if (!disposed) timer = window.setTimeout(announce, 2500);
      } finally {
        clearTimeout(timeout);
      }
    }
    void announce();
    return () => {
      disposed = true;
      requestController.abort();
      clearTimeout(timer);
    };
  }, [host, open, endpoint, bearer, race.id]);
  async function vote() {
    setBusy(true);
    fail(false);
    try {
      await request(
        access,
        { action: "vote", seatId: seat, race: race.id, yes: !agreed },
        AbortSignal.timeout(6000),
      );
    } catch {
      fail(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="bout-vote">
      {seat ? (
        <button disabled={!open || busy} onClick={vote}>
          {agreed ? "Undo vote" : "Rematch"}
        </button>
      ) : (
        <b>Vote on your phone</b>
      )}
      <span role="status">
        {error
          ? "Vote failed. Try again."
          : !open
            ? "Opening votes…"
            : (race.votes?.length ?? 0) + " / 2 votes"}
      </span>
    </div>
  );
}
