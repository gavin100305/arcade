import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import QRCode from "qrcode";
import { PairingError } from "./errors";
import type { RoomStore } from "./storage";

export const COLORS = ["red", "orange", "yellow", "green", "cyan", "blue", "purple", "pink"] as const;
export type Color = (typeof COLORS)[number];

export const DEFAULT_CAPACITY = 4;
export const INVITE_TTL = 5 * 60_000;
export const ROOM_TTL = 2 * 60 * 60_000;

type Player = { id: string; name: string; color: Color; joinedAt: number };
type StoredPlayer = Player & { tokenHash: string };
type ClosedRoom = { id: string; hostHash: string; expiresAt: number; status: "closed" };
type OpenRoom = Omit<ClosedRoom, "status"> & {
  status: "open";
  capacity: number;
  inviteHash: string;
  inviteExpiresAt: number;
  players: StoredPlayer[];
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

function playerView({ id, name, color, joinedAt }: Player) {
  return { id, name, color, joinedAt };
}

function roomView(room: OpenRoom) {
  return {
    id: room.id,
    capacity: room.capacity,
    expiresAt: room.expiresAt,
    inviteExpiresAt: room.inviteExpiresAt,
    players: room.players.map(playerView),
  };
}

async function prepareInvite(origin: string, roomId: string) {
  const token = createToken();
  const url = new URL("/join", origin);
  url.hash = new URLSearchParams({ room: roomId, invite: token }).toString();
  const joinUrl = url.toString();
  const qrCode = await QRCode.toDataURL(joinUrl, { width: 320, margin: 4, errorCorrectionLevel: "M" });
  return { joinUrl, qrCode, inviteHash: digest(token) };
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

  async create(capacity: number, origin: string) {
    const hostToken = createToken();
    const hostHash = digest(hostToken);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const id = createId();
      const { joinUrl, qrCode, inviteHash } = await prepareInvite(origin, id);
      const now = this.now();
      const room: OpenRoom = {
        id,
        hostHash,
        capacity,
        status: "open",
        expiresAt: now + ROOM_TTL,
        inviteHash,
        inviteExpiresAt: now + INVITE_TTL,
        players: [],
      };
      if (await this.store.write(id, null, JSON.stringify(room), room.expiresAt)) {
        return { room: roomView(room), hostToken, invite: { joinUrl, qrCode, expiresAt: room.inviteExpiresAt } };
      }
    }
    throw new PairingError(503, "room_busy", "Could not create a room. Try again.");
  }

  async roster(id: string, hostToken: string) {
    const { room } = await this.read(id);
    requireHost(room, digest(hostToken));
    return roomView(requireOpen(room));
  }

  async renewInvite(id: string, hostToken: string, origin: string) {
    const hostHash = digest(hostToken);
    const { room } = await this.read(id);
    requireHost(room, hostHash);
    requireOpen(room);
    const { joinUrl, qrCode, inviteHash } = await prepareInvite(origin, id);
    return this.update(id, (room) => {
      requireHost(room, hostHash);
      const open = requireOpen(room);
      const expiresAt = Math.min(open.expiresAt, this.now() + INVITE_TTL);
      return {
        next: { ...open, inviteHash, inviteExpiresAt: expiresAt },
        value: { joinUrl, qrCode, expiresAt },
      };
    });
  }

  async join(id: string, inviteToken: string, playerToken: string, name: string, color?: Color) {
    const inviteHash = digest(inviteToken);
    const tokenHash = digest(playerToken);
    const playerId = createId();
    return this.update(id, (room) => {
      const open = requireOpen(room);
      const existing = open.players.find((player) => hashesMatch(player.tokenHash, tokenHash));
      if (existing) return { value: { player: playerView(existing), created: false } };

      const now = this.now();
      if (!hashesMatch(open.inviteHash, inviteHash) || open.inviteExpiresAt <= now) {
        throw new PairingError(410, "invite_expired", "This invite is no longer valid. Ask the host for a new QR code.");
      }
      if (open.players.length >= open.capacity) {
        throw new PairingError(409, "room_full", "This room is full.");
      }
      const usedColors = new Set(open.players.map((player) => player.color));
      const availableColor = color ?? COLORS.find((choice) => !usedColors.has(choice));
      if (!availableColor || usedColors.has(availableColor)) {
        throw new PairingError(409, "color_taken", "That color is already in use.");
      }
      const player = { id: playerId, tokenHash, name, color: availableColor, joinedAt: now };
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
