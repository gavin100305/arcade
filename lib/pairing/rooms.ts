import { teams, type Game, type Avatar } from "../../app/profile/guest";
import { hostProfile, validGame, type Identity, type Host, type Mode } from "./lobby";
import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { arcadeQR } from "./qr";
import { PairingError } from "./errors";
import type { RoomStore } from "./storage";

export const COLORS = ["red", "orange", "yellow", "green", "cyan", "blue", "purple", "pink"] as const;
export type Color = (typeof COLORS)[number];

export const DEFAULT_CAPACITY = 4;
export const INVITE_TTL = 5 * 60_000;
export const ROOM_TTL = 2 * 60 * 60_000;

type Player = { id: string; name: string; color: Color; joinedAt: number };
type Screen = { number: number; tokenHash: string; inviteHash: string; inviteExpiresAt: number };
type StoredPlayer = Player & { profile?: Identity; wave?: number; screen?: number; tokenHash: string; ready?: boolean; bot?: Avatar };
type ClosedRoom = { id: string; hostHash: string; expiresAt: number; status: "closed" };
type OpenRoom = Omit<ClosedRoom, "status"> & {
  status: "open";
  capacity: number;
  inviteHash: string;
  inviteExpiresAt: number;
  players: StoredPlayer[];
  game?: Game;
  mode?: Mode;
  screens?: Screen[];
  host?: Host;
};
type Room = OpenRoom | ClosedRoom;

const createId = () => randomBytes(16).toString("base64url");
const createToken = () => randomBytes(32).toString("base64url");

function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function hashesMatch(expected: string, actual: string) {
  return timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(actual, "hex"));
}

function invitedScreen(room: OpenRoom, hash: string, now: number) {
  if (room.inviteExpiresAt > now && hashesMatch(room.inviteHash, hash)) return 1;
  return room.screens?.find(s => s.inviteExpiresAt > now && hashesMatch(s.inviteHash, hash))?.number;
}

function requireScreen(room: OpenRoom, token: string) {
  const hash = digest(token);
  const screen = room.screens?.find(s => hashesMatch(s.tokenHash, hash));
  if (!screen) throw new PairingError(401, "invalid_display", "Reconnect this screen.");
  return screen;
}

function playerView({ id, name, color, joinedAt }: Player) {
  return { id, name, color, joinedAt };
}

function roomView(room: OpenRoom) {
  return {
    id: room.id,
    capacity: room.capacity,
    expiresAt: room.expiresAt,
    inviteExpiresAt: room.inviteExpiresAt,
    host: room.host ?? hostProfile(null),
    screens: [1, ...(room.screens ?? []).map(s => s.number)],
    mode: room.mode ?? "Hybrid",
    game: room.game ?? "Racing",
    players: room.players.map(player => ({
      ...playerView(player),
      ...(player.profile && { profile: player.profile }),
      ...(player.wave && { wave: player.wave }),
      ...(player.screen && player.screen !== 1 && { screen: player.screen }),
      ...(player.bot && { bot: player.bot, ready: player.ready }),
    })),
  };
}

// A short-lived lookup resolves the code to the same credential as the QR.
// Never store the raw code or the reusable invitation token.
function inviteToken(salt: string, code: string) {
  return createHash("sha256").update(salt + code).digest("base64url");
}

async function prepareInvite(store: RoomStore, origin: string, roomId: string, expiresAt: number) {
  const salt = createToken();
  let code = "";
  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = String(randomInt(100_000_000)).padStart(8, "0");
    if (await store.write("code:" + digest(candidate), null, JSON.stringify({ roomId, salt }), expiresAt)) {
      code = candidate;
      break;
    }
  }
  if (!code) throw new PairingError(503, "room_busy", "Could not issue a room code. Try again.");
  const token = inviteToken(salt, code);
  const url = new URL("/join", origin);
  url.hash = new URLSearchParams({ room: roomId, invite: token }).toString();
  const joinUrl = url.toString();
  const qrCode = arcadeQR(joinUrl);
  return { code, joinUrl, qrCode, inviteHash: digest(token) };
}

function requireOpen(room: Room): OpenRoom {
  if (room.status === "closed") throw new PairingError(410, "room_closed", "The host closed this room.");
  return room;
}

function requireHost(room: Room, tokenHash: string) {
  if (!hashesMatch(room.hostHash, tokenHash)) {
    throw new PairingError(401, "invalid_host", "The host credential is invalid.");
  }
}

function requirePlayer(room: OpenRoom, id: string, tokenHash: string) {
  const player = room.players.find((entry) => entry.id === id);
  if (!player || !hashesMatch(player.tokenHash, tokenHash)) {
    throw new PairingError(401, "invalid_player", "The player credential is invalid.");
  }
  return player;
}

export class PairingRooms {
  constructor(
    private readonly store: RoomStore,
    private readonly now = Date.now,
  ) {}

  private async read(id: string) {
    const snapshot = await this.store.read(id);
    if (snapshot !== null) {
      const room = JSON.parse(snapshot) as Room;
      if (room.expiresAt > this.now()) return { snapshot, room };
    }
    throw new PairingError(404, "room_not_found", "This room could not be found or has expired.");
  }

  private async update<T>(
    id: string,
    change: (room: Room) => { value: T; next?: Room },
  ): Promise<T> {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const { snapshot, room } = await this.read(id);
      const { next, value } = change(room);
      if (!next || await this.store.write(id, snapshot, JSON.stringify(next), next.expiresAt)) return value;
    }
    throw new PairingError(503, "room_busy", "The room is busy. Try again.");
  }

  async create(capacity: number, origin: string, mode: Mode = "Hybrid", host?: Host) {
    const hostToken = createToken();
    const hostHash = digest(hostToken);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const id = createId();
      const now = this.now();
      const { code, joinUrl, qrCode, inviteHash } = await prepareInvite(this.store, origin, id, now + INVITE_TTL);
      const room: OpenRoom = {
        id,
        hostHash,
        capacity,
        mode,
        host,
        status: "open",
        expiresAt: now + ROOM_TTL,
        inviteHash,
        inviteExpiresAt: now + INVITE_TTL,
        players: [],
      };
      if (await this.store.write(id, null, JSON.stringify(room), room.expiresAt)) {
        return { room: roomView(room), hostToken, invite: { code, joinUrl, qrCode, expiresAt: room.inviteExpiresAt } };
      }
    }
    throw new PairingError(503, "room_busy", "Could not create a room. Try again.");
  }

  async resolveCode(code: string, source: string) {
    const invalid = new PairingError(404, "invalid_code", "Check the room code or ask for a new one.");
    if (!/^\d{8}$/.test(code)) throw invalid;

    // Share the attempt budget across server instances, including concurrent requests.
    const minute = Math.floor(this.now() / 60_000);
    const bucket = "attempts:" + digest(source) + ":" + minute;
    for (let attempt = 0; ; attempt++) {
      const current = await this.store.read(bucket);
      if (Number(current) >= 20 || attempt >= 8) {
        throw new PairingError(429, "too_many_attempts", "Wait a minute before trying another code.");
      }
      if (await this.store.write(bucket, current, String(Number(current) + 1), (minute + 1) * 60_000)) break;
    }
    const record = await this.store.read("code:" + digest(code));
    if (!record) throw invalid;
    const { roomId, salt } = JSON.parse(record);
    const { room } = await this.read(roomId);
    const token = inviteToken(salt, code);
    if (room.status !== "open" || !invitedScreen(room, digest(token), this.now())) {
      throw invalid;
    }
    return { room: roomId as string, invite: token };
  }

  async connectDisplay(code: string, source: string, origin: string) {
    const parent = await this.resolveCode(code, source);
    const { room } = await this.read(parent.room);
    const expiresAt = Math.min(room.expiresAt, this.now() + INVITE_TTL);
    const { inviteHash, ...invite } = await prepareInvite(this.store, origin, room.id, expiresAt);
    const displayToken = createToken();
    return this.update(parent.room, snapshot => {
      const open = requireOpen(snapshot);
      if (open.mode === "Couch") throw new PairingError(403, "single_screen", "Couch rooms use one screen. Join on your phone instead.");
      if (invitedScreen(open, digest(parent.invite), this.now()) !== 1) {
        throw new PairingError(403, "host_code", "Enter the original host’s code to add a laptop.");
      }
      const screens = open.screens ??= [];
      let number = 2;
      while (screens.some(screen => screen.number === number)) number++;
      if (number > 8) throw new PairingError(409, "screen_limit", "All screens are in use.");
      screens.push({ number, tokenHash: digest(displayToken), inviteHash, inviteExpiresAt: expiresAt });
      return { next: open, value: { room: roomView(open), displayToken, screen: number, invite: { ...invite, expiresAt } } };
    });
  }

  async display(id: string, token: string) {
    const { room } = await this.read(id);
    const open = requireOpen(room);
    requireScreen(open, token);
    return roomView(open);
  }

  async renewScreen(id: string, token: string, origin: string) {
    const { room } = await this.read(id);
    requireScreen(requireOpen(room), token);
    const expiresAt = Math.min(room.expiresAt, this.now() + INVITE_TTL);
    const { inviteHash, ...invite } = await prepareInvite(this.store, origin, id, expiresAt);
    return this.update(id, snapshot => {
      const open = requireOpen(snapshot);
      const screen = requireScreen(open, token);
      screen.inviteHash = inviteHash;
      screen.inviteExpiresAt = expiresAt;
      return { next: open, value: { ...invite, expiresAt } };
    });
  }

  async leaveScreen(id: string, token: string) {
    return this.update(id, room => {
      const open = requireOpen(room);
      const screen = requireScreen(open, token);
      open.screens = open.screens?.filter(s => s !== screen);
      open.players = open.players.filter(p => p.screen !== screen.number);
      return { next: open, value: undefined };
    });
  }

  async roster(id: string, hostToken: string) {
    const { room } = await this.read(id);
    requireHost(room, digest(hostToken));
    return roomView(requireOpen(room));
  }

  async manage(id: string, host: string, game: unknown, remove: unknown) {
    return this.update(id, room => {
      requireHost(room, digest(host));
      const open = requireOpen(room);
      let next: OpenRoom;
      if (typeof remove === "string") {
        next = { ...open, players: open.players.filter(p => p.id !== remove) };
      } else if (validGame(game)) {
        if ((open.game ?? "Racing") === game) return { value: roomView(open) };
        next = { ...open, game, players: open.players.map(p => ({ ...p, bot: undefined, ready: false })) };
      } else throw new PairingError(400, "invalid_game", "Choose a game.");
      return { next, value: roomView(next) };
    });
  }

  async playerLobby(id: string, playerId: string, token: string, patch?: Record<string, unknown>) {
    return this.update(id, room => {
      const open = requireOpen(room);
      const player = requirePlayer(open, playerId, digest(token));
      if (!patch) return { value: roomView(open) };
      if (patch.action === "wave") {
        player.wave = (player.wave ?? 0) + 1;
        return { next: open, value: roomView(open) };
      }
      const game = open.game ?? "Racing";
      const bot = teams[game].find(name => name === patch.bot);
      if (game !== patch.game || !bot || typeof patch.ready !== "boolean") {
        throw new PairingError(409, "invalid_pick", "The game changed. Choose a bot again.");
      }
      if (open.players.some(p => p.id !== playerId && p.bot === bot)) {
        throw new PairingError(409, "taken", "Another player picked that bot.");
      }
      player.bot = bot;
      player.ready = patch.ready;
      return { next: open, value: roomView(open) };
    });
  }

  async renewInvite(id: string, hostToken: string, origin: string) {
    const hostHash = digest(hostToken);
    const { room } = await this.read(id);
    requireHost(room, hostHash);
    requireOpen(room);
    const expiresAt = Math.min(room.expiresAt, this.now() + INVITE_TTL);
    const { code, joinUrl, qrCode, inviteHash } = await prepareInvite(this.store, origin, id, expiresAt);
    return this.update(id, (room) => {
      requireHost(room, hostHash);
      const open = requireOpen(room);
      return {
        next: { ...open, inviteHash, inviteExpiresAt: expiresAt },
        value: { code, joinUrl, qrCode, expiresAt },
      };
    });
  }

  async join(id: string, inviteToken: string, playerToken: string, name: string, color?: Color, profile?: Identity) {
    const inviteHash = digest(inviteToken);
    const tokenHash = digest(playerToken);
    const playerId = createId();
    return this.update(id, (room) => {
      const open = requireOpen(room);
      const existing = open.players.find((player) => hashesMatch(player.tokenHash, tokenHash));
      if (existing) return { value: { player: playerView(existing), created: false } };

      const now = this.now();
      const screen = invitedScreen(open, inviteHash, now);
      if (!screen) {
        throw new PairingError(410, "invite_expired", "This invite is no longer valid. Ask the host for a new QR code.");
      }
      if (open.mode === "Online" && open.players.some(p => (p.screen ?? 1) === screen)) {
        throw new PairingError(409, "screen_full", "Online mode allows one phone per laptop. Scan your own laptop’s QR.");
      }
      if (open.players.length >= open.capacity) {
        throw new PairingError(409, "room_full", "This room is full.");
      }
      const usedColors = new Set(open.players.map((player) => player.color));
      const availableColor = color ?? COLORS.find((choice) => !usedColors.has(choice));
      if (!availableColor || usedColors.has(availableColor)) {
        throw new PairingError(409, "color_taken", "That color is already in use.");
      }
      const player = { id: playerId, screen, profile, tokenHash, name, color: availableColor, joinedAt: now };
      return {
        next: { ...open, players: [...open.players, player] },
        value: { player: playerView(player), created: true },
      };
    });
  }

  async reconnect(id: string, playerId: string, playerToken: string) {
    const { room } = await this.read(id);
    return playerView(requirePlayer(requireOpen(room), playerId, digest(playerToken)));
  }

  async leave(id: string, playerId: string, playerToken: string) {
    const tokenHash = digest(playerToken);
    await this.update(id, (room) => {
      const open = requireOpen(room);
      requirePlayer(open, playerId, tokenHash);
      return { next: { ...open, players: open.players.filter((player) => player.id !== playerId) }, value: undefined };
    });
  }

  async close(id: string, hostToken: string) {
    const hostHash = digest(hostToken);
    await this.update(id, (room) => {
      requireHost(room, hostHash);
      if (room.status === "closed") return { value: undefined };
      return {
        next: { id, hostHash, expiresAt: room.expiresAt, status: "closed" },
        value: undefined,
      };
    });
  }
}
