import { test } from "node:test";
import assert from "node:assert/strict";
import { cpu } from "../../app/dodgeball/ai";
import { match } from "../../app/dodgeball/match";
import { rally } from "../../app/dodgeball/rally";
import { validCourt } from "../../app/dodgeball/wire";

test("seeded opponents play complete matches via normal inputs and scale against a fixed Pro team", () => {
  const victories = [];
  for (const level of ["Rookie", "Pro", "Champion"] as const) {
    let won = 0,
      passes = 0,
      caught = 0,
      turnovers = 0;
    for (let seed = 1; seed <= 32; seed++) {
      const s = rally();
      for (let n = 0; n < 27000 && s.phase !== "finished"; n++) {
        const serial = s.serial;
        match(
          s,
          s.players.map((p, i) => cpu(s, i, i < 2 ? "Pro" : level, seed)),
        );
        if (s.serial !== serial) {
          passes += Number(s.event === "Pass");
          turnovers += Number(s.event === "Turnover");
        }
        if (n % 60 === 0) assert.ok(validCourt({ court: 1, state: s, waiting: "", epoch: Date.now(), seq: n }));
      }
      assert.equal(s.phase, "finished");
      caught += s.players.reduce((sum, p) => sum + p.catches, 0);
      if (s.winner === 1) won++;
    }
    assert.ok(passes > 0 && caught > 0);
    assert.equal(turnovers, 0);
    victories.push(won);
  }
  assert.ok(victories[0] < victories[1] && victories[1] < victories[2], victories.join("/"));
});
