import { test } from "node:test";
import assert from "node:assert/strict";
import {
  boutInputs,
  ordering,
  decoder,
  encoder,
  readBout,
  validBout,
} from "../../app/boxing/wire";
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

test("restore upgrades old fighter fields without losing the round or saved totals", () => {
  const current = match();
  current.round = 2;
  current.players[0].hp = 48;
  current.stats[0].landed = 4;
  const legacy = JSON.parse(JSON.stringify(current));
  for (const p of legacy.players) {
    delete p.aim;
    delete p.hand;
    delete p.fatigue;
    delete p.held;
    delete p.connected;
    delete p.counterWindow;
    delete p.countering;
  }
  const packet = { boxing: legacy, seq: 7, epoch: 1, waiting: "" };
  assert.deepEqual(readBout(packet)?.boxing, current);
  delete legacy.stats;
  assert.deepEqual(readBout(packet)?.boxing.stats, match().stats);
  legacy.players[0].counterWindow = null;
  assert.equal(readBout(packet), null);
});

test("reconnecting a phone never replays a released host key or phone tap", () => {
  const host = encoder(),
    phone = encoder();
  const controls = boutInputs([host.sample, phone.sample]);
  host.press("Jab");
  host.press(null);
  phone.press("Cross");
  phone.press(null);
  assert.deepEqual(controls.inputs(), ["Jab", "Cross"]);
  phone.press("Uppercut");
  phone.press(null);
  controls.baseline();
  assert.deepEqual(controls.inputs(), [null, null]);
  host.press("Jab");
  host.press(null);
  phone.press("Block");
  controls.baseline();
  assert.deepEqual(controls.inputs(), [null, "Block"]);
  host.press("Jab");
  host.press(null);
  assert.deepEqual(controls.inputs(), ["Jab", "Block"]);
});

import { combat } from "../../app/boxing/combat";
test("releasing and tapping the same phone button between ticks queues one new jab", () => {
  const phone = encoder(),
    source = boutInputs([phone.sample]),
    m = match();
  m.phase = "fight";
  phone.press("Jab");
  for (let n = 0; n < 43; n++) {
    if (n === 15) {
      phone.press(null);
      phone.press("Jab");
      phone.press(null);
    }
    combat(m, source.inputs(), 1 / 60, [], source.fresh);
  }
  assert.equal(m.stats[0].thrown, 2);
});
test("a legacy strike restored during its windup still faces the opponent", () => {
  const m = match();
  m.phase = "fight";
  combat(m, ["Jab"], 1 / 60);
  const old = JSON.parse(JSON.stringify(m));
  delete old.players[0].aim;
  const restored = readBout({
    boxing: old,
    epoch: 1,
    seq: 1,
    waiting: "",
  })!.boxing;
  for (let t = 0; t < 9; t++) combat(restored, [], 1 / 60);
  assert.equal(restored.players[1].hp, 91);
});

import { cornerCue } from "../../app/boxing/network";
test("the corner only confirms contact after a successful punch", () => {
  const p = match().players[0];
  p.action = "Jab";
  assert.equal(cornerCue(p), "Jab");
  p.elapsed = 0.1;
  assert.equal(cornerCue(p), "Recovery");
  p.connected = true;
  assert.equal(cornerCue(p), "Landed");
  p.action = null;
  assert.equal(cornerCue(p), "");
});
