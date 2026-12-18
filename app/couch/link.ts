import { validFrame } from "./steering";
import type { Race, Signal } from "@/lib/pairing/lobby";
import { idleDisplay, pad, type Pad, type Readout } from "./shared";

// Exchange complete descriptions once via the authenticated lobby.
// Steering and heartbeats stay on local data channels, out of room storage.
async function describe(peer: RTCPeerConnection, description: RTCSessionDescriptionInit) {
  await peer.setLocalDescription(description);
  if (peer.iceGatheringState !== "complete")
    await new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer);
        peer.onicegatheringstatechange = null;
        resolve();
      };
      const timer = setTimeout(done, 2200);
      peer.onicegatheringstatechange = () => {
        if (peer.iceGatheringState === "complete") done();
      };
    });
  if (!peer.localDescription) throw Error("Controller closed");
  return peer.localDescription.sdp;
}

async function send(url: string, bearer: string, method: string, data: object, signal: AbortSignal) {
  const res = await fetch(url, {
    method,
    signal,
    headers: { Authorization: "Bearer " + bearer, "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw Error("Reconnect the controller");
}

export function phoneLink(endpoint: string, bearer: string, race: string, changed: (state: Readout) => void) {
  const abort = new AbortController();
  let input = pad();
  let channel: RTCDataChannel | undefined, peer: RTCPeerConnection | undefined;
  let last = 0,
    nonce = "",
    connecting = false,
    answering = false;
  function publish(recover = false) {
    if (channel?.readyState !== "open" || channel.bufferedAmount > 1024) return;
    channel.send(JSON.stringify([input.steer, input.gas, input.brake, input.drift, recover, !document.hidden]));
  }
  function clear() {
    input = pad();
    publish();
  }
  async function connect() {
    if (connecting || abort.signal.aborted || document.hidden) return;
    connecting = true;
    last = performance.now();
    peer?.close();
    clear();
    changed(idleDisplay("Connecting"));
    try {
      const local = (peer = new RTCPeerConnection({ iceServers: [] }));
      const pipe = (channel = local.createDataChannel("kart", { ordered: true }));
      nonce = Array.from(crypto.getRandomValues(new Uint8Array(12)), (v) => v.toString(16).padStart(2, "0")).join(
        "",
      );
      pipe.onopen = () => {
        if (pipe === channel) {
          last = performance.now();
          publish();
        }
      };
      pipe.onmessage = (e) => {
        if (pipe === channel && typeof e.data === "string" && e.data.length < 350) {
          last = performance.now();
          try {
            const data = JSON.parse(e.data);
            if (
              data &&
              Number.isFinite(data.speed) &&
              Number.isFinite(data.rank) &&
              typeof data.label === "string" &&
              typeof data.power === "string" &&
              Number.isFinite(data.remaining)
            )
              changed(data);
          } catch {
            /* Discard incomplete frames. */
          }
        }
      };
      pipe.onclose = () => {
        // Give the next lobby poll time to unmount a finished round.
        if (pipe === channel) {
          last = performance.now() - 7800;
          clear();
          changed(idleDisplay("Reconnecting"));
        }
      };
      const sdp = await describe(local, await local.createOffer());
      await send(endpoint, bearer, "POST", { action: "offer", race, nonce, sdp }, abort.signal);
    } catch {
      if (!abort.signal.aborted) changed(idleDisplay("Check Wi-Fi"));
    } finally {
      connecting = false;
    }
  }
  void connect();
  const timer = setInterval(() => {
    if (performance.now() - last > (channel?.readyState === "open" ? 2800 : 10500)) void connect();
    else publish();
  }, 100);
  window.addEventListener("blur", clear);
  document.addEventListener("visibilitychange", clear);
  return {
    async answer(signal?: Signal) {
      if (!peer || !signal || signal.nonce !== nonce || answering || peer.signalingState !== "have-local-offer")
        return;
      answering = true;
      try {
        await peer.setRemoteDescription({ type: "answer", sdp: signal.sdp });
      } catch {
        last = -Infinity;
      } finally {
        answering = false;
      }
    },
    drive(next: Pad) {
      const recover = next.recover && !input.recover;
      input = next;
      publish(recover);
    },
    dispose() {
      abort.abort();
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
  online: (list: boolean[]) => void,
) {
  const abort = new AbortController();
  const links = new Map<
    string,
    { nonce: string; peer: RTCPeerConnection; channel?: RTCDataChannel; last: number }
  >();
  function reset(i: number) {
    Object.assign(pads[i], pad());
  }
  async function accept(i: number, offer: Signal) {
    const player = ids[i],
      old = links.get(player);
    if (old?.nonce === offer.nonce) return;
    old?.peer.close();
    reset(i);
    if (!window.RTCPeerConnection) return;
    const peer = new RTCPeerConnection({ iceServers: [] });
    const entry = { nonce: offer.nonce, peer, last: -Infinity, channel: undefined as RTCDataChannel | undefined };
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
          if (!v[5]) return reset(i);
          Object.assign(pads[i], {
            steer: v[0],
            gas: v[1],
            brake: v[2],
            drift: v[3],
            recover: v[4] || pads[i].recover,
          });
        } catch {
          /* Ignore malformed input. */
        }
      };
      channel.onclose = () => {
        if (links.get(player) === entry) {
          reset(i);
          entry.last = -Infinity;
        }
      };
    };
    try {
      await peer.setRemoteDescription({ type: "offer", sdp: offer.sdp });
      const sdp = await describe(peer, await peer.createAnswer());
      if (links.get(player) === entry)
        await send(
          endpoint,
          bearer,
          "PATCH",
          { action: "answer", race, player, nonce: offer.nonce, sdp },
          abort.signal,
        );
    } catch {
      peer.close();
      if (links.get(player) === entry) links.delete(player);
    }
  }
  let before = "";
  const timer = setInterval(() => {
    const list = ids.map((id, i) => {
      const link = links.get(id);
      if (link?.channel?.readyState === "open" && link.channel.bufferedAmount < 1024)
        link.channel.send(JSON.stringify(status(i)));
      const age = link ? performance.now() - link.last : Infinity;
      const live = age < 900;
      if (age > 360) reset(i);
      return live;
    });
    if (list.join() !== before) {
      before = list.join();
      online(list);
    }
  }, 100);
  return {
    sync(offers: Race["offers"]) {
      ids.forEach((id, i) => {
        if (offers?.[id]) void accept(i, offers[id]);
      });
    },
    dispose() {
      abort.abort();
      clearInterval(timer);
      links.forEach((l) => l.peer.close());
      links.clear();
    },
  };
}
