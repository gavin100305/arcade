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
  assert.equal(restored.players[1].hp, 96);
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
test("a jab tapped over a held guard arrives once, then guard resumes", () => {
  const phone = encoder(),
    source = boutInputs([phone.sample]),
    m = match();
  m.phase = "fight";
  const tick = () => combat(m, source.inputs(), 1 / 60, [], source.fresh);
  phone.press("Block");
  tick();
  phone.press("Jab");
  phone.press("Block", true);
  tick();
  assert.equal(m.players[0].action, "Jab");
  for (let n = 0; n < 30; n++) tick();
  assert.equal(m.players[0].action, "Block");
  assert.equal(m.stats[0].thrown, 1);
  phone.press(null);
  tick();
  assert.equal(m.players[0].action, null);
});
test("legacy strikes near contact neither skip nor duplicate damage", () => {
  for (const elapsed of [8 / 60, 10 / 60]) {
    const m = match();
    m.phase = "fight";
    const old = JSON.parse(JSON.stringify(m));
    Object.assign(old.players[0], { action: "Jab", elapsed });
    delete old.players[0].aim;
    const restored = readBout({
      boxing: old,
      seq: 1,
      epoch: 1,
      waiting: "",
    })!.boxing;
    for (let i = 0; i < 12; i++) combat(restored, [], 1 / 60);
    assert.equal(restored.stats[0].landed, elapsed < 0.1596 ? 1 : 0);
  }
});
test("both gloves and corner cues reflect trades and a guard differs from a whiff", () => {
  for (const other of ["Jab", "Block"] as const) {
    const m = match();
    m.phase = "fight";
    for (let n = 0; n < 6; n++) combat(m, ["Jab", other], 1 / 60);
    const [a, b] = m.players;
    if (other === "Jab") {
      for (const p of [a, b]) {
        assert.equal(p.action, "Jab");
        assert.equal(cornerCue(p), "Landed");
      }
      for (let n = 0; n < 5; n++) combat(m, [], 1 / 60);
      assert.equal(a.action, null);
      assert.equal(a.hp, 96);
    } else assert.equal(cornerCue(a), "Blocked");
  }
});
test("returning to guard preserves a buffered follow-up but a fresh block cancels it", () => {
  for (const cancel of [false, true]) {
    const phone = encoder(),
      source = boutInputs([phone.sample]),
      m = match();
    m.phase = "fight";
    phone.press("Block");
    for (let i = 0; i < 46; i++) {
      if (i === 1 || i === 17) {
        phone.press("Jab");
        phone.press("Block", true);
      }
      if (cancel && i === 19) phone.press("Block");
      combat(m, source.inputs(), 1 / 60, [], source.fresh);
    }
    assert.equal(m.stats[0].thrown, cancel ? 1 : 2);
    assert.equal(m.players[0].action, "Block");
  }
});

test("an opening jab and cross in one phone update land once each", () => {
  const phone = encoder();
  const controls = boutInputs([phone.sample]);
  const state = match();
  state.phase = "fight";
  controls.baseline();
  phone.press("Jab");
  phone.press(null);
  phone.press("Cross");
  phone.press(null);
  for (let tick = 0; tick < 45; tick++) {
    const inputs = controls.inputs();
    assert.equal(inputs[0], ["Jab", "Cross"][tick] ?? null);
    combat(state, inputs, 1 / 60, [], controls.fresh);
  }
  assert.equal(state.stats[0].thrown, 2);
  assert.equal(state.stats[0].landed, 2);
  controls.baseline();
  assert.equal(controls.inputs()[0], null);
});

test("restore boxing format and reject invalid extended series", () => {
  const packet = { boxing: match(7), seq: 3, waiting: "", epoch: 3 };
  packet.boxing.round = 6;
  assert.equal(readBout(packet)?.boxing.bestOf, 7);
  assert.equal(readBout({ ...packet, boxing: { ...packet.boxing, bestOf: 4 } }), null);
  assert.equal(readBout({ ...packet, boxing: { ...packet.boxing, bestOf: 5 } }), null);
  const legacy = { ...match(), bestOf: undefined };
  assert.equal(readBout({ ...packet, boxing: legacy })?.boxing.bestOf, 3);
});
