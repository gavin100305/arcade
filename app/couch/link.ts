import { raceRelay } from "./relay";
import { validFrame } from "./steering";
import type { Race, Signal } from "@/lib/pairing/lobby";
import { idleDisplay, pad, type Pad, type Readout } from "./shared";

// Start discovery off-LAN immediately for remote seats. The discovery
// service never carries controller data.
export const DIRECT_MS = 240;
export const INPUT_MS = 450;
export const DISCONNECT_MS = 1600;
const SETUP_MS = 850;

function transmit(pipe: RTCDataChannel | undefined, message: string) {
  if (pipe?.readyState !== "open" || pipe.bufferedAmount > 1024) return;
  try {
    pipe.send(message);
  } catch {
    // A channel may close between the readyState check and the send.
    // Leave recovery to the heartbeat, including on a saturated channel.
  }
}

export function createPeer(discover: boolean) {
  return new RTCPeerConnection({
    iceServers: discover ? [{ urls: "stun:stun.l.google.com:19302" }] : [],
  });
}

export type LinkStage =
  | "Waiting for phone"
  | "Answering"
  | "Linking"
  | "Retrying"
  | "Connected"
  | "Via server"
  | "Server retry";

// Exchange complete descriptions once via the authenticated lobby.
// A missing heartbeat enables the authenticated HTTPS fallback per driver.
export async function directTiming(peer: RTCPeerConnection) {
  try {
    const stats = await peer.getStats();
    let ms: number | undefined;
    stats.forEach(item => {
      if (item.type === "candidate-pair" && item.nominated && item.state === "succeeded" &&
          Number.isFinite(item.currentRoundTripTime)) ms = Math.round(item.currentRoundTripTime * 1000);
    });
    if (ms !== undefined) return "Direct · " + ms + " ms";
  } catch { /* The peer can close while sampling. */ }
  return "Direct";
}

export async function describe(peer: RTCPeerConnection, description: RTCSessionDescriptionInit) {
  await peer.setLocalDescription(description);
  if (peer.iceGatheringState !== "complete")
    await new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer);
        peer.onicegatheringstatechange = null;
        resolve();
      };
      const timer = setTimeout(done, 3000);
      peer.onicegatheringstatechange = () => {
        if (peer.iceGatheringState === "complete") done();
      };
    });
  if (!peer.localDescription) throw Error("Controller closed");
  return peer.localDescription.sdp;
}

export async function send(url: string, bearer: string, method: string, data: object, signal: AbortSignal) {
  const request = new AbortController();
  const cancel = () => request.abort();
  if (signal.aborted) return;
  signal.addEventListener("abort", cancel);
  const timeout = setTimeout(cancel, 6000);
  try {
    const res = await fetch(url, {
      method,
      signal: request.signal,
      headers: { Authorization: "Bearer " + bearer, "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw Error("Reconnect the controller");
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener("abort", cancel);
  }
}

export function phoneLink(
  endpoint: string,
  bearer: string,
  race: string,
  changed: (state: Readout) => void,
  mode: "race" | "local" | "boxing" = "race",
  remote = false,
) {
  const localOnly = mode === "local";
  const abort = new AbortController();
  let input = pad();
  let channel: RTCDataChannel | undefined, peer: RTCPeerConnection | undefined;
  let deadline = 0,
    discover = remote,
    nonce = "",
    connecting = false,
    answering = false;
  let direct = -Infinity,
    relayed = -Infinity,
    stamp = 0;
  let fallbackAt = performance.now() + SETUP_MS;
  const fresh = () => channel?.readyState === "open" && performance.now() - direct < DIRECT_MS;
  const live = () => performance.now() - Math.max(direct, relayed) < DISCONNECT_MS;
  let recovery = false;
  let feedbackTimer: number | undefined;
  const frame = (recover: boolean) => [
    input.steer,
    input.gas,
    input.brake,
    input.drift,
    recover,
    !document.hidden,
    ...(input.tilt ? [true] : []),
  ];
  const relay = raceRelay(
    endpoint,
    bearer,
    race,
    () => {
      const data = frame(recovery);
      recovery = false;
      return data;
    },
    ([packet]) => {
      if (!packet || packet[0] <= stamp) return;
      stamp = packet[0];
      if (fresh()) return;
      relayed = performance.now();
      changed(packet[1] as Readout);
    },
  );
  function publish(recover = false) {
    if (!localOnly && !fresh() && performance.now() >= fallbackAt) {
      recovery ||= recover;
      relay.changed();
    }
    transmit(channel, JSON.stringify(frame(recover)));
  }
  function clear() {
    input = pad();
    publish();
  }
  async function connect() {
    if (connecting || abort.signal.aborted || document.hidden) return;
    connecting = true;
    deadline = Infinity;
    if (!live() && !localOnly) clear();
    channel = undefined;
    peer?.close();
    peer = undefined;
    if (!window.RTCPeerConnection) {
      fallbackAt = 0;
      changed(idleDisplay("Linking via server"));
      connecting = false;
      return;
    }
    if (!live()) changed(idleDisplay(discover ? "Trying another route" : "Connecting"));
    try {
      const local = (peer = createPeer(discover));
      const pipe = (channel = local.createDataChannel("kart", {
        ordered: true,
        // Boxing repeats the latest press sequence after release. A missing
        // packet need not hold the next block or sidestep behind a retry.
        ...(mode !== "race" && { maxRetransmits: 0 }),
      }));
      nonce =
        (discover ? "stun_" : "") +
        Array.from(crypto.getRandomValues(new Uint8Array(12)), (v) => v.toString(16).padStart(2, "0")).join("");
      pipe.onopen = () => {
        if (pipe === channel) {
          deadline = performance.now() + 2800;
          publish();
        }
      };
      pipe.onmessage = (e) => {
        if (pipe === channel && typeof e.data === "string" && e.data.length < 350) {
          deadline = performance.now() + 2800;
          try {
            const data = JSON.parse(e.data);
            if (
              data &&
              Number.isFinite(data.speed) &&
              Number.isFinite(data.rank) &&
              typeof data.label === "string" &&
              typeof data.power === "string" &&
              Number.isFinite(data.remaining)
            ) {
              direct = performance.now();
              fallbackAt = 0;
              recovery = false;
              changed(data);
            }
          } catch {
            /* Discard incomplete frames. */
          }
        }
      };
      pipe.onclose = () => {
        // Give the next lobby poll time to unmount a finished round.
        if (pipe === channel) {
          deadline = performance.now() + 600;
          fallbackAt = 0;
          if (!localOnly && !document.hidden) relay.changed();
        }
      };
      const sdp = await describe(local, await local.createOffer());
      if (abort.signal.aborted) return;
      if (!sdp.includes("a=candidate:")) {
        deadline = performance.now() + (discover ? 4000 : 100);
        if (!live())
          changed(idleDisplay(discover ? "No network route" : "Finding a route"));
        return;
      }
      if (!live()) changed(idleDisplay("Waiting for laptop"));
      await send(
        endpoint,
        bearer,
        "POST",
        { action: localOnly ? "localOffer" : "offer", race, nonce, sdp },
        abort.signal,
      );
      // The laptop can answer while the POST response is still in flight.
      if (deadline === Infinity) deadline = performance.now() + 12000;
    } catch {
      if (!abort.signal.aborted && deadline === Infinity) {
        deadline = performance.now() + 2000;
        if (!live()) changed(idleDisplay("Retrying setup"));
      }
    } finally {
      discover = true;
      connecting = false;
    }
  }
  void connect();
  let nextProbe = 0;
  const timer = setInterval(() => {
    if (document.hidden) return;
    const now = performance.now();
    if (now > deadline) void connect();
    if (channel?.readyState === "open") transmit(channel, JSON.stringify(frame(false)));
    if (localOnly || fresh() || now < fallbackAt) return;

    // Also cover a one-way outage: the host may still be hearing every
    // input and otherwise have no reason to send feedback over HTTPS.
    if (now >= nextProbe && channel?.readyState === "open") {
      transmit(channel, "feedback");
      nextProbe = now + 180;
    }
    void relay.tick(live() ? 90 : 170);
    if (!live() && Math.max(direct, relayed) > -Infinity) {
      direct = relayed = -Infinity;
      changed(idleDisplay("Reconnecting"));
    }
  }, mode === "boxing" ? 34 : 40);
  window.addEventListener("blur", clear);
  document.addEventListener("visibilitychange", clear);
  return {
    retry() {
      if (channel?.readyState !== "open" && !connecting) {
        fallbackAt = 0;
        deadline = 0;
        void connect();
      }
    },
    async answer(signal?: Signal) {
      if (!peer || !signal || signal.nonce !== nonce || answering || peer.signalingState !== "have-local-offer")
        return;
      answering = true;
      try {
        const local = peer;
        await local.setRemoteDescription({ type: "answer", sdp: signal.sdp });
        if (peer === local && !abort.signal.aborted && channel?.readyState !== "open") {
          deadline = performance.now() + (nonce.startsWith("stun_") ? 10000 : 4500);
          if (!live()) changed(idleDisplay("Linking controls"));
        }
      } catch {
        if (signal.nonce === nonce) deadline = 0;
      } finally {
        answering = false;
      }
    },
    drive(next: Pad, requestFeedback = false) {
      const recover = next.recover && !input.recover;
      input = next;
      publish(recover);
      // On the server route, request the host's response to a short press
      // without increasing the background heartbeat rate.
      if (requestFeedback && !localOnly && performance.now() - relayed < 1000) {
        clearTimeout(feedbackTimer);
        feedbackTimer = window.setTimeout(() => {
          if (!document.hidden && !fresh()) relay.changed();
        }, 86);
      }
    },
    dispose() {
      abort.abort();
      relay.dispose();
      clearTimeout(feedbackTimer);
      clearInterval(timer);
      clear();
      channel = undefined;
      peer?.close();
      window.removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", clear);
    },
  };
}

export function laptopLink(
  endpoint: string,
  bearer: string,
  race: string,
  ids: string[],
  pads: Pad[],
  status: (i: number) => Readout,
  online: (list: LinkStage[]) => void,
  keyboard: boolean[] = [],
  localInput?: (index: number, live: boolean) => void,
  fastFeedback?: () => boolean,
  release: (input: Pad) => void = (input) => Object.assign(input, pad()),
) {
  const abort = new AbortController();
  const links = new Map<
    string,
    { nonce: string; peer: RTCPeerConnection; channel?: RTCDataChannel; last: number; stage: LinkStage }
  >();
  const fallback = ids.map(() => ({ stamp: 0, last: -Infinity, feedbackUntil: 0 }));
  // Liveness survives a channel replacement. It must not extend the life
  // of held input or delay starting the backup route.
  const heard = ids.map(() => -Infinity);
  const fallbackAt = performance.now() + SETUP_MS;
  function apply(i: number, v: unknown) {
    if (!validFrame(v)) return;
    heard[i] = v[5] ? performance.now() : -Infinity;
    if (!v[5]) return reset(i);
    Object.assign(pads[i], {
      tilt: v[6] === true,
      steer: v[0],
      gas: v[1],
      brake: v[2],
      drift: v[3],
      recover: v[4] || pads[i].recover,
    });
  }
  const relay = raceRelay(
    endpoint,
    bearer,
    race,
    () => ids.map((_, i) => status(i)),
    (frames) => {
      frames.forEach((packet, i) => {
        const slot = fallback[i];
        if (!slot || !packet || packet[0] <= slot.stamp || !validFrame(packet[1])) return;
        slot.stamp = packet[0];
        if (performance.now() - (links.get(ids[i])?.last ?? -Infinity) < DIRECT_MS) return;
        slot.last = packet[1][5] ? performance.now() : -Infinity;
        apply(i, packet[1]);
      });
    },
    () => ids.flatMap((id, i) => !keyboard[i] &&
      (performance.now() - (links.get(id)?.last ?? -Infinity) >= DIRECT_MS ||
        performance.now() < fallback[i].feedbackUntil) ? [i] : []),
  );
  function reset(i: number) {
    release(pads[i]);
    localInput?.(i, false);
  }
  async function accept(i: number, offer: Signal) {
    const player = ids[i],
      old = links.get(player);
    if (old?.nonce === offer.nonce) return;
    old?.peer.close();
    if (!window.RTCPeerConnection) return;
    let peer: RTCPeerConnection;
    try {
      peer = createPeer(offer.nonce.startsWith("stun_"));
    } catch {
      return;
    }
    const entry = {
      nonce: offer.nonce,
      peer,
      stage: "Answering" as LinkStage,
      last: -Infinity,
      channel: undefined as RTCDataChannel | undefined,
    };
    links.set(player, entry);
    peer.ondatachannel = ({ channel }) => {
      if (channel.label !== "kart" || entry.channel) {
        channel.close();
        return;
      }
      entry.channel = channel;
      channel.onmessage = (e) => {
        if (links.get(player) !== entry || typeof e.data !== "string" || e.data.length > 90) return;
        if (e.data === "feedback") {
          fallback[i].feedbackUntil = performance.now() + 400;
          return;
        }
        try {
          const v = JSON.parse(e.data);
          if (!validFrame(v)) return;
          entry.last = v[5] ? performance.now() : -Infinity;
          fallback[i].last = -Infinity;
          apply(i, v);
          if (v[5]) localInput?.(i, true);
        } catch {
          /* Ignore malformed input. */
        }
      };
      channel.onclose = () => {
        if (links.get(player) === entry) entry.last = -Infinity;
      };
    };
    try {
      await peer.setRemoteDescription({ type: "offer", sdp: offer.sdp });
      const sdp = await describe(peer, await peer.createAnswer());
      if (links.get(player) !== entry) return;
      entry.stage = "Linking";
      await send(
        endpoint,
        bearer,
        "PATCH",
        { action: localInput ? "localAnswer" : "answer", race, player, nonce: offer.nonce, sdp },
        abort.signal,
      );
    } catch {
      // A lost HTTP response can follow a successfully delivered answer.
      if (entry.channel?.readyState === "open") return;
      peer.close();
      if (links.get(player) === entry) links.delete(player);
    }
  }
  // Only poll faster for a live relay while steering or exchanging punches.
  const analog = setInterval(() => {
    if (document.hidden) return;
    const fighting = fastFeedback?.();
    if (!fallback.some((slot, i) => (pads[i].tilt || fighting) && performance.now() - slot.last < 450 &&
        performance.now() - (links.get(ids[i])?.last ?? -Infinity) >= DIRECT_MS)) return;
    // A slow exchange can straddle the next poll. Keep just one pending
    // sample so a controller press needn't wait another full polling period.
    if (fighting) relay.changed(false);
    else void relay.tick(48);
  }, 50);
  let before = "";
  const timer = setInterval(() => {
    const now = performance.now();
    let poll = false, active = false;
    const list = ids.map((id, i): LinkStage => {
      if (keyboard[i]) return "Connected";
      const link = links.get(id);
      const direct = !!link && now - link.last < DIRECT_MS && link.channel?.readyState === "open";
      if (direct) transmit(link.channel, JSON.stringify(status(i)));
      if (!direct || now < fallback[i].feedbackUntil) {
        poll = true;
        active ||= now - heard[i] < DISCONNECT_MS;
      }
      if (now - heard[i] >= INPUT_MS) reset(i);
      if (direct) return "Connected";
      if (now - fallback[i].last < DISCONNECT_MS) return "Via server";
      if (now - heard[i] < DISCONNECT_MS) return "Connected";
      if (now > fallbackAt + 4000) return "Server retry";
      if (!link) return "Waiting for phone";
      if (link.channel || link.peer.iceConnectionState === "failed") return "Retrying";
      return link.stage;
    });
    if (!localInput && !document.hidden && poll && (active || now >= fallbackAt))
      void relay.tick(active ? 90 : 250);
    if (list.join() !== before) {
      before = list.join();
      online(list);
    }
  }, 100);
  return {
    // Send action transitions immediately, between the usual status heartbeats.
    feedback(i: number) {
      if (keyboard[i] || document.hidden || abort.signal.aborted) return;
      const link = links.get(ids[i]);
      if (link?.channel?.readyState === "open" && performance.now() - link.last < DIRECT_MS) {
        transmit(link.channel, JSON.stringify(status(i)));
      }
      if (!localInput && (performance.now() - fallback[i].last < INPUT_MS || performance.now() < fallback[i].feedbackUntil)) relay.changed();
    },
    metrics: () => Promise.all(ids.flatMap((id,i) => {
      if (keyboard[i]) return [];
      const link = links.get(id);
      const timing = link && performance.now()-link.last < DIRECT_MS ? directTiming(link.peer)
        : Promise.resolve(performance.now()-fallback[i].last < 900 ? relay.timing() : "Waiting");
      return [timing.then(value => "Phone " + (i+1) + " · " + value)];
    })),
    sync(offers: Race["offers"]) {
      ids.forEach((id, i) => {
        if (offers?.[id]) void accept(i, offers[id]);
      });
    },
    dispose() {
      abort.abort();
      relay.dispose();
      clearInterval(timer);
      clearInterval(analog);
      links.forEach((l) => l.peer.close());
      links.clear();
    },
  };
}
