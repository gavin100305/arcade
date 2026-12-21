import type { Race, Signal } from "@/lib/pairing/lobby";
import { DIRECT_MS, directTiming, createPeer, describe, send } from "./link";

type Peer = {
  rtc: RTCPeerConnection;
  nonce: string;
  pipe?: RTCDataChannel;
  heard: number;
  acknowledged: boolean;
  applying?: boolean;
  received: number;
};

// Only the joining laptop originates offers. The room service derives the
// screen number from its display token, never from the sender's message.
export function screenPeers(
  endpoint: string,
  bearer: string,
  id: string,
  remote: boolean,
  targets: number[],
  receive: (screen: number, data: unknown) => boolean,
) {
  const peers = new Map<number, Peer>();
  const abort = new AbortController();
  let retryAt = 0;
  let attempts = 0;
  let sequence = 0;
  const current = (target: number, p: Peer) => peers.get(target) === p && !abort.signal.aborted;
  function attach(target: number, p: Peer, pipe: RTCDataChannel) {
    if (!current(target, p) || p.pipe || pipe.label !== "race") return pipe.close();
    p.pipe = pipe;
    pipe.onmessage = ({ data }) => {
      if (!current(target, p) || typeof data !== "string" || data.length > (remote ? 8192 : 256)) return;
      try {
        const [ack, seq, value] = JSON.parse(data);
        if (!Number.isSafeInteger(seq) || seq <= p.received) return;
        if (typeof ack !== "boolean" || !receive(target, value)) return;
        p.received = seq;
        p.heard = performance.now();
        p.acknowledged = ack;
        if (remote) retryAt = p.heard + 3500;
      } catch {
        /* A malformed message cannot extend the heartbeat. */
      }
    };
    pipe.onclose = () => {
      if (current(target, p) && remote) retryAt = performance.now() + 500;
    };
  }
  async function negotiate(target: number, offer?: Signal) {
    const discover = offer ? offer.nonce.startsWith("stun_") : true;
    const nonce =
      offer?.nonce ??
      (discover ? "stun_" : "") +
        Array.from(crypto.getRandomValues(new Uint8Array(12)), (v) => v.toString(16).padStart(2, "0")).join("");
    let p: Peer | undefined;
    try {
      const rtc = createPeer(discover);
      const previous = peers.get(target);
      p = { rtc, nonce, heard: -Infinity, received: 0, acknowledged: false };
      peers.set(target, p);
      previous?.rtc.close();
      if (offer) {
        const entry = p;
        rtc.ondatachannel = ({ channel }) => attach(target, entry, channel);
        await rtc.setRemoteDescription({ type: "offer", sdp: offer.sdp });
      } else {
        // A newer state supersedes a lost one. Don't retransmit old poses.
        attach(target, p, rtc.createDataChannel("race", { ordered: false, maxRetransmits: 0 }));
      }
      const sdp = await describe(rtc, offer ? await rtc.createAnswer() : await rtc.createOffer());
      if (!current(target, p)) return;
      if (!sdp.includes("a=candidate:")) throw Error();
      await send(
        endpoint,
        bearer,
        "PATCH",
        { action: offer ? "answer" : "screenOffer", race: id, nonce, sdp, ...(offer && { player: "@" + target }) },
        abort.signal,
      );
    } catch {
      if (p && current(target, p) && p.pipe?.readyState !== "open") {
        peers.delete(target);
        p.rtc.close();
        if (remote) retryAt = performance.now() + (discover ? 6000 : 150);
      }
    }
  }
  return {
    timing: (target:number) => directTiming(peers.get(target)!.rtc),
    sync(race: Race) {
      if (!window.RTCPeerConnection) return;
      if (!remote) {
        for (const target of targets) {
          const offer = race.offers?.["@" + target];
          if (offer && peers.get(target)?.nonce !== offer.nonce) void negotiate(target, offer);
        }
        return;
      }
      const p = peers.get(1);
      const answer = race.answer;
      if (!p || !answer || p.nonce !== answer.nonce || p.applying || p.rtc.signalingState !== "have-local-offer")
        return;
      p.applying = true;
      void p.rtc.setRemoteDescription({ type: "answer", sdp: answer.sdp }).catch(() => {
        if (current(1, p)) retryAt = 0;
      });
    },
    direct(target: number) {
      const p = peers.get(target);
      return !!p && p.pipe?.readyState === "open" && performance.now() - p.heard < DIRECT_MS;
    },
    transmit(sample: () => unknown) {
      const now = performance.now();
      if (remote && now >= retryAt && !document.hidden && window.RTCPeerConnection) {
        retryAt = now + (attempts++ ? 18000 : 10000);
        void negotiate(1);
      }
      sequence++;
      let healthy = true;
      let value: unknown;
      for (const target of targets) {
        const p = peers.get(target);
        if (!p || p.pipe?.readyState !== "open") {
          healthy = false;
          continue;
        }
        const fresh = now - p.heard < DIRECT_MS;
        if (!fresh || !p.acknowledged) healthy = false;
        if (p.pipe.bufferedAmount > 2048) {
          healthy = false;
          continue;
        }
        value ??= sample();
        try {
          p.pipe.send(JSON.stringify([fresh, sequence, value]));
        } catch {
          healthy = false;
        }
      }
      return healthy;
    },
    dispose() {
      abort.abort();
      for (const p of peers.values()) p.rtc.close();
      peers.clear();
    },
  };
}
