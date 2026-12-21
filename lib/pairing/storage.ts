import { exchangeScript, type Exchange } from "./relay";
import { storageUnavailable } from "./errors";

export interface RoomStore {
  exchange(request: Exchange): Promise<(string | null)[] | null>;
  read(id: string): Promise<string | null>;
  write(id: string, previous: string | null, value: string, expiresAt: number): Promise<boolean>;
}

export class MemoryRoomStore implements RoomStore {
  private readonly rooms = new Map<string, { value: string; expiresAt: number }>();

  constructor(private readonly now = Date.now) {}

  private current(id: string) {
    const room = this.rooms.get(id);
    if (room && room.expiresAt <= this.now()) {
      this.rooms.delete(id);
      return undefined;
    }
    return room;
  }

  async exchange({ room, race, player, hash, frames, now }: Exchange) {
    const raw = this.current(room)?.value;
    if (!raw) return null;
    const state = JSON.parse(raw);
    if (state.status !== "open" || state.race?.id !== race || state.expiresAt <= now) return null;
    const seats: { screen?: number; id: string; tokenHash: string; paired: boolean }[] = state.players;
    const key = "relay:" + race + ":";
    const get = (field: string) => this.current(key + field)?.value ?? null;
    const put = (field: string, value: string) => {
      const old = get(field);
      if (old) {
        const [stamp, , previous] = JSON.parse(old);
        const [, , order] = JSON.parse(value);
        if (now < stamp || (previous && order && now - stamp < 900 && order <= previous)) return;
      }
      this.rooms.set(key + field, { value, expiresAt: now + 3000 });
    };
    if (player === "@1") {
      if (state.hostHash !== hash) return null;
      put(player, frames[0]);
      return seats.map(p => p.screen && p.screen !== 1 ? get("@" + p.screen) : null);
    }
    if (player.startsWith("@")) {
      if (!state.screens?.some((s: {number: number; tokenHash: string}) =>
        "@" + s.number === player && s.tokenHash === hash)) return null;
      put(player, frames[0]);
      return [get("@1")];
    }
    if (!player) {
      if (state.hostHash !== hash || seats.length !== frames.length) return null;
      return frames.map((frame, i) => {
        put("h" + i, frame);
        return get("p" + i);
      });
    }
    const i = seats.findIndex((p) => p.id === player && p.tokenHash === hash && p.paired);
    if (i < 0) return null;
    put("p" + i, frames[0]);
    return [get("h" + i)];
  }

  async read(id: string) {
    return this.current(id)?.value ?? null;
  }

  async write(id: string, previous: string | null, value: string, expiresAt: number) {
    const now = this.now();
    if (expiresAt <= now || (this.current(id)?.value ?? null) !== previous) return false;

    if (previous === null) {
      for (const [key, room] of this.rooms) {
        if (room.expiresAt <= now) this.rooms.delete(key);
      }
      if (this.rooms.size >= 1_000) throw storageUnavailable();
    }

    this.rooms.set(id, { value, expiresAt });
    return true;
  }
}

// The service computes the next room state, and Redis commits it only if
// another request has not changed the room in the meantime.
const compareAndSet = `
local room = redis.call("GET", KEYS[1])
if not room or room ~= ARGV[1] then
  return 0
end
redis.call("SET", KEYS[1], ARGV[2], "PXAT", ARGV[3])
return 1
`;

export class RedisRoomStore implements RoomStore {
  constructor(
    private readonly url: string,
    private readonly token: string,
  ) {}

  private async command<T>(args: (string | number)[]): Promise<T> {
    try {
      const response = await fetch(this.url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(args),
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(3_000),
      });
      if (!response.ok) throw storageUnavailable();
      const payload = await response.json();
      if (!payload || !Object.hasOwn(payload, "result") || payload.error) throw storageUnavailable();
      return payload.result as T;
    } catch {
      throw storageUnavailable();
    }
  }

  async exchange({ room, race, player, hash, now, frames }: Exchange) {
    return this.command<(string | null)[] | null>([
      "EVAL",
      exchangeScript,
      2,
      "arcade:pairing:v1:" + room,
      "{arcade:pairing:v1:" + room + "}:relay:" + race,
      race,
      player,
      hash,
      now,
      ...frames,
    ]);
  }

  async read(id: string) {
    const key = `arcade:pairing:v1:${id}`;
    // EVAL uses the same command path as the writes.
    return this.command<string | null>(["EVAL", 'return redis.call("GET", KEYS[1])', 1, key]);
  }

  async write(id: string, previous: string | null, value: string, expiresAt: number) {
    const key = `arcade:pairing:v1:${id}`;
    if (previous === null) {
      return (await this.command<string | null>(["SET", key, value, "PXAT", expiresAt, "NX"])) === "OK";
    }
    return (await this.command<number>(["EVAL", compareAndSet, 1, key, previous, value, expiresAt])) === 1;
  }
}

const processState = globalThis as typeof globalThis & {
  arcadePairingMemoryStore?: MemoryRoomStore;
};

export function getRoomStore(): RoomStore {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  const marketplaceUrl = process.env.KV_REST_API_URL;
  const marketplaceToken = process.env.KV_REST_API_TOKEN;

  const credentials = url || token ? [url, token] : [marketplaceUrl, marketplaceToken];
  const [redisUrl, redisToken] = credentials;
  if (redisUrl && redisToken) {
    if (!URL.canParse(redisUrl) || new URL(redisUrl).protocol !== "https:") throw storageUnavailable();
    return new RedisRoomStore(redisUrl, redisToken);
  }
  if (redisUrl || redisToken || process.env.VERCEL === "1" || process.env.NODE_ENV === "production") {
    throw storageUnavailable();
  }
  return (processState.arcadePairingMemoryStore ??= new MemoryRoomStore());
}
