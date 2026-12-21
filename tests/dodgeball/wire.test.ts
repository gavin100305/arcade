import { test } from "node:test";
import assert from "node:assert/strict";
import { input, rally } from "../../app/dodgeball/rally";
import { encoder, decoder, validCourt } from "../../app/dodgeball/wire";
import { validRelayData } from "../../lib/pairing/relay-data";
test("controller preserves partial deflection, throw style, aim, short taps and cancellation", () => {
  const enc = encoder(),
    dec = decoder();
  dec(enc(input()).steer, true);
  enc({ ...input(), defend: true });
  const word = enc({ ...input(), x: -0.33, z: 0.26, aim: -0.8, style: 3, fire: true }).steer;
  const u = dec(JSON.parse(JSON.stringify(word)));
  assert.ok(u.defend);
  assert.equal(u.style, 3);
  assert.ok(Math.abs(u.x + 0.33) < 0.04 && Math.abs(u.z - 0.26) < 0.04);
  assert.equal(u.aim, -0.8);
  assert.ok(dec(word).fire);
  assert.ok(!dec(word).fire);
  const cancel = enc({ ...input(), cancel: true }).steer;
  assert.ok(dec(cancel).cancel);
  assert.equal(dec(word).fire, false);
  dec(cancel, true);
  assert.ok(!dec(cancel).cancel);
});
test("new controller sequences survive wrap, repeats do not duplicate a charge", () => {
  const enc = encoder(),
    dec = decoder();
  for (let i = 0; i < 3000; i++) {
    const word = enc({ ...input(), catch: true }).steer;
    assert.ok(dec(word).catch);
    assert.ok(!dec(word).catch);
  }
});
test("only host sends court snapshots. Only displays send keyboard batches", () => {
  const frame = { court: 1, state: rally(), epoch: 4, seq: 2, waiting: "" };
  assert.ok(validCourt(frame));
  assert.ok(validRelayData("@1", frame));
  assert.ok(!validRelayData("@2", frame));
  assert.ok(!validRelayData("p2", frame));
  const keys = { keys: 1, epoch: 4, seq: 1, words: [0, 0.68, 0, 0] };
  assert.ok(validRelayData("@2", keys));
  assert.ok(!validRelayData("p1", keys));
  frame.state.balls[0].owner = 4;
  assert.ok(!validCourt(frame));
});
import { touchInput } from "../../app/dodgeball/drill";
test("coalesced phone releases retain aim, tablet edges survive motion and keyboard takeover", () => {
  const enc = encoder(),
    dec = decoder(),
    touch = touchInput();
  const fire = { ...input(), fire: true, aim: 1 },
    movement = { ...input(), x: 0.5 };
  enc(fire);
  const decoded = dec(enc(movement).steer);
  assert.ok(decoded.fire);
  assert.equal(decoded.aim, 1);
  touch.send(fire);
  touch.send(movement);
  assert.deepEqual(touch.sample(input()), { ...fire, x: 0.5 });
  touch.send(input());
  assert.deepEqual(touch.sample({ ...input(), x: -1 }), { ...input(), x: -1 });
  assert.ok(touch.sample(fire).fire);
  assert.ok(!touch.sample(input()).fire);
});
test("a cached keyboard throw style never blocks the next touch", () => {
  const touch = touchInput(),
    key = { ...input(), style: 2 };
  touch.sample(key);
  touch.send({ ...input(), fire: true, style: 1 });
  assert.equal(touch.sample(key).fire, true);
  assert.equal(touch.sample(key).fire, false);
});
test("phone reload at a high sequence maintains control without replaying old presses", () => {
  const encode = encoder(),
    read = decoder();
  let last = 0;
  for (let i = 0; i < 420; i++) {
    last = encode({ ...input(), catch: i < 37 }).steer;
    read(last);
  }
  read(0, true);
  const resume = encoder(last);
  assert.ok(!read(resume(input()).steer).catch);
  assert.ok(read(resume({ ...input(), fire: true }).steer).fire);
  assert.ok(!read(last).catch);
});
test("blur and zero-pad host restore cannot play a catch again on movement", () => {
  const send = encoder(),
    old = decoder();
  assert.ok(old(send({ ...input(), catch: true }).steer).catch);
  old(0, true);
  const host = decoder();
  host(JSON.parse(JSON.stringify(old.cursor())), true);
  host(0, true);
  host(0);
  const move = host(send({ ...input(), x: 1 }).steer);
  assert.equal(move.x, 1);
  assert.equal(move.catch, false);
  assert.ok(host(send({ ...input(), catch: true }).steer).catch);
});
