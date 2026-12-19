import { raceRelay } from "./relay";
import { validFrame } from "./steering";
import type { Race, Signal } from "@/lib/pairing/lobby";
import { idleDisplay, pad, type Pad, type Readout } from "./shared";

// Start LAN-only. If local discovery fails, both peers gather additional
// addresses via STUN. The discovery service never carries controller data.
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
) {
  const localOnly = mode === "local";
  const abort = new AbortController();
  let input = pad();
  let channel: RTCDataChannel | undefined, peer: RTCPeerConnection | undefined;
  let deadline = 0,
    discover = false,
    nonce = "",
    connecting = false,
    answering = false;
  let direct = -Infinity,
    relayed = -Infinity,
    stamp = 0;
  let fallbackAt = performance.now() + 2200;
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
      if (!packet || packet[0] <= stamp || performance.now() - direct < 900) return;
      stamp = packet[0];
      relayed = performance.now();
      changed(packet[1] as Readout);
    },
  );
  function publish(recover = false) {
    if (!localOnly && performance.now() - direct >= 900 && performance.now() >= fallbackAt) {
      recovery ||= recover;
      relay.changed();
    }
    if (channel?.readyState !== "open" || channel.bufferedAmount > 1024) return;
    channel.send(JSON.stringify(frame(recover)));
  }
  function clear() {
    input = pad();
    publish();
  }
  async function connect() {
    if (connecting || abort.signal.aborted || document.hidden) return;
    connecting = true;
    deadline = Infinity;
    const liveRelay = performance.now() - relayed < 1000;
    if (!liveRelay && !localOnly) clear();
    channel = undefined;
    peer?.close();
    peer = undefined;
    if (!window.RTCPeerConnection) {
      fallbackAt = 0;
      changed(idleDisplay("Linking via server"));
      connecting = false;
      return;
    }
    if (!liveRelay) changed(idleDisplay(discover ? "Trying another route" : "Connecting"));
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
              fallbackAt = direct + 900;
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
          deadline = performance.now() + 1800;
          if (performance.now() - relayed > 900) {
            if (!localOnly) clear();
            changed(idleDisplay("Reconnecting"));
          }
        }
      };
      const sdp = await describe(local, await local.createOffer());
      if (abort.signal.aborted) return;
      if (!sdp.includes("a=candidate:")) {
        deadline = performance.now() + (discover ? 4000 : 100);
        if (performance.now() - relayed > 1000)
          changed(idleDisplay(discover ? "No network route" : "Finding a route"));
        return;
      }
      if (performance.now() - relayed > 900) changed(idleDisplay("Waiting for laptop"));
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
        if (performance.now() - relayed > 1000) changed(idleDisplay("Retrying setup"));
      }
    } finally {
      discover = true;
      connecting = false;
    }
  }
  void connect();
  let nextHeartbeat = 0;
  const timer = setInterval(
    () => {
      const now = performance.now();
      if (document.hidden) return;
      // Repeat the latest controls quickly on the direct channel only.
      // Do not raise the server polling rate when WebRTC is unavailable.
      if (mode === "boxing") {
        if (now < nextHeartbeat) {
          if (channel?.readyState === "open" && now - direct < 900) publish();
          return;
        }
        nextHeartbeat = now + 90;
      }
      if (localOnly) {
        if (now > deadline) void connect();
        else if (channel?.readyState === "open") publish();
        return;
      }
      if (now - relayed < 1000 && now - direct >= 900) {
        // Keep relaying while retrying direct discovery after a stale offer.
        if (now > deadline) void connect();
        if (channel?.readyState === "open") publish();
        void relay.tick(100);
        return;
      }
      if (now >= fallbackAt && now - direct >= 900) {
        void relay.tick(170);
        if (relayed !== -Infinity) {
          relayed = -Infinity;
          changed(idleDisplay("Reconnecting"));
        }
      }
      if (now > deadline) void connect();
      else if (channel?.readyState === "open") publish();
    },
    localOnly ? 40 : mode === "boxing" ? 34 : 100,
  );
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
          if (performance.now() - relayed > 900) changed(idleDisplay("Linking controls"));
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
          if (!document.hidden && performance.now() - direct >= 900) relay.changed();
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
) {
  const abort = new AbortController();
  const links = new Map<
    string,
    { nonce: string; peer: RTCPeerConnection; channel?: RTCDataChannel; last: number; stage: LinkStage }
  >();
  const fallback = ids.map(() => ({ stamp: 0, last: -Infinity }));
  const fallbackAt = performance.now() + 2200;
  function apply(i: number, v: unknown) {
    if (!validFrame(v)) return;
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
        if (performance.now() - (links.get(ids[i])?.last ?? -Infinity) < 900) return;
        slot.last = packet[1][5] ? performance.now() : -Infinity;
        apply(i, packet[1]);
      });
    },
  );
  function reset(i: number) {
    Object.assign(pads[i], pad());
    localInput?.(i, false);
  }
  async function accept(i: number, offer: Signal) {
    const player = ids[i],
      old = links.get(player);
    if (old?.nonce === offer.nonce) return;
    old?.peer.close();
    if (performance.now() - fallback[i].last > 900) reset(i);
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
        if (links.get(player) === entry) {
          if (performance.now() - fallback[i].last > 900) reset(i);
          entry.last = -Infinity;
        }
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
        performance.now() - (links.get(ids[i])?.last ?? -Infinity) >= 900)) return;
    // A slow exchange can straddle the next poll. Keep just one pending
    // sample so a controller press needn't wait another full polling period.
    if (fighting) relay.changed();
    else void relay.tick(48);
  }, 50);
  let before = "";
  const timer = setInterval(() => {
    const list = ids.map((id, i): LinkStage => {
      if (keyboard[i]) return "Connected";
      const link = links.get(id);
      const age = link ? performance.now() - link.last : Infinity;
      // Acknowledge only fresh direct inputs. Otherwise one-way links can
      // keep the phone waiting forever while the laptop hears nothing.
      if (age < 900 && link?.channel?.readyState === "open" && link.channel.bufferedAmount < 1024)
        link.channel.send(JSON.stringify(status(i)));
      const serverAge = performance.now() - fallback[i].last;
      if (age > 360 && serverAge > 450) reset(i);
      if (age < 900) return "Connected";
      if (serverAge < 1200) return "Via server";
      if (performance.now() > fallbackAt + 4000) return "Server retry";
      if (!link) return "Waiting for phone";

      if (link.channel || link.peer.iceConnectionState === "failed") return "Retrying";
      return link.stage;
    });
    if (
      !localInput &&
      !document.hidden &&
      performance.now() >= fallbackAt &&
      list.some((stage) => stage !== "Connected")
    )
      void relay.tick(list.includes("Via server") ? 90 : 300);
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
      if (link?.channel?.readyState === "open" && performance.now() - link.last < 900) {
        if (link.channel.bufferedAmount < 1024) link.channel.send(JSON.stringify(status(i)));
      } else if (performance.now() - fallback[i].last < 1200) relay.changed();
    },
    metrics: () => Promise.all(ids.flatMap((id,i) => {
      if (keyboard[i]) return [];
      const link = links.get(id);
      const timing = link && performance.now()-link.last < 900 ? directTiming(link.peer)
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
