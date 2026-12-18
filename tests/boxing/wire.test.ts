import { test } from "node:test";
import assert from "node:assert/strict";
import { ordering, decoder, encoder, validBout } from "../../app/boxing/wire";
import { actions } from "../../app/boxing/combat";
import { match } from "../../app/boxing/rules";
test("compressed controller presses survive release and heartbeat repeats", () => {
  const from = encoder(),
    to = decoder();
  for (let n = 0; n < 150; n++) {
    const move = actions[n % actions.length];
    from.press(move);
    from.press(null);
    const p = from.sample();
    assert.equal(to(p.steer, p.gas), move);
    assert.equal(to(p.steer, p.gas), null);
  }
});
test("invalid snapshots cannot become a remote match", () => {
  const packet = { boxing: match(), seq: 2, waiting: "", epoch: 5 };
  assert.ok(validBout(packet));
  assert.ok(!validBout({ ...packet, boxing: { ...match(), players: [] } }));
  assert.ok(!validBout({ ...packet, seq: NaN }));
});

test("delayed snapshots cannot rewind a reconnected screen", () => {
  const accept = ordering(),
    packet = { boxing: match(), seq: 23, epoch: 5, waiting: "" };
  assert.ok(accept(packet));
  assert.equal(accept({ ...packet, seq: 22 }), false);
  assert.ok(accept({ ...packet, epoch: 6, seq: 1 }));
  assert.equal(accept({ ...packet, seq: 24 }), false);
});
