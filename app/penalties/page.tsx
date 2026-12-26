"use client";
import { ArcadeLoader } from "../arcade-loader";
import { useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { teams } from "../profile/guest";
import { victor, opponent, simulate, type Shootout } from "./kick";
const Match = dynamic(() => import("./match"), { ssr: false, loading: () => <ArcadeLoader/> });
export default function Practice() {
  const router = useRouter();
  const [board, setBoard] = useState<Shootout>({ turn: 0, locked: [false, true], results: [] });
  const [id] = useState(() =>
    typeof window === "undefined"
      ? "volley"
      : (teams.Penalties.find((p) => p === new URLSearchParams(location.search).get("bot")) ?? "volley"),
  );
  const [game, reset] = useState(0);
  return (
    <Match
      key={game}
      host
      screen={1}
      practice
      short={game > 0}
      board={board}
      players={[
        { id: "a", bot: id, name: "You", color: "yellow" },
        { id: "b", cpu: true, name: "CPU", color: "green", bot: id === "mitts" ? "flare" : "mitts" },
      ]}
      busy={false}
      error=""
      send={(action, seat, aim) => {
        if (action === "finish") {
          router.push("/games/football");
          return;
        }
        if (action === "rematch") {
          reset((n) => n + 1);
          setBoard({ turn: 0, locked: [false, true], results: [] });
          return;
        }
        if (action === "nextKick") {
          setBoard({ turn: board.turn + 1, results: board.results, locked: [false, true] });
          return;
        }
        if (!aim || board.last) return;
        const shot = board.turn % 2 ? opponent(true, "Pro") : aim,
          dive = board.turn % 2 ? aim : opponent(false, "Pro");
        const { result } = simulate(shot, dive);
        const results = [...board.results, result];
        setBoard({
          ...board,
          results,
          winner: victor(results),
          last: { shot, dive, result },
          locked: [true, true],
        });
      }}
    />
  );
}
