import {validBout} from "../../app/boxing/wire";
import { validSnapshot } from "../../app/track/snapshot";
import { createHash } from "node:crypto";
import { validFrame } from "../../app/couch/steering";
import { PairingError } from "./errors";
import type { RoomStore } from "./storage";

export type Exchange = {
  room: string;
  race: string;
  player: string;
  hash: string;
  now: number;
  frames: string[];
};

function validStatus(value: unknown) {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    ["link", "waiting", "grid", "drive", "paused", "finished"].includes(String(v.phase)) &&
    Number.isFinite(v.speed) &&
    Number.isFinite(v.rank) &&
    Number.isFinite(v.remaining) &&
    typeof v.hit === "boolean" &&
    typeof v.label === "string" &&
    typeof v.power === "string" &&
    JSON.stringify(v).length < 350
  );
}

export async function relay(
  store: RoomStore,
  room: string,
  race: string,
  player: string,
  token: string,
  payload: unknown,
  now = Date.now(),
) {
  if (
    player === "@1"
      ? !validSnapshot(payload) && !validBout(payload)
      : player
        ? !validFrame(payload)
        : !Array.isArray(payload) || payload.length < 2 || payload.length > 4 || !payload.every(validStatus)
  ) {
    throw new PairingError(400, "invalid_frame", "Invalid controller data.");
  }
  const frames = (player ? [payload] : (payload as unknown[])).map((frame) => JSON.stringify([now, frame]));
  const result = await store.exchange({
    room,
    race,
    player,
    hash: createHash("sha256").update(token).digest("hex"),
    now,
    frames,
  });
  if (!result) throw new PairingError(403, "invalid_relay", "This race or controller is no longer active.");
  return result.map((raw) => {
    if (!raw) return null;
    const [stamp, data] = JSON.parse(raw);
    return now - stamp < 900 ? [stamp, data] : null;
  });
}

// Check the live room and exchange only this seat's data in one round trip.
// Separate fields let phones write concurrently without changing the lobby.
export const exchangeScript = `
local raw = redis.call("GET",KEYS[1])
if not raw then return false end
local room = cjson.decode(raw)
if room.status ~= "open" or not room.race or room.race.id ~= ARGV[1] or room.expiresAt <= tonumber(ARGV[4]) then return false end
local key = KEYS[2]
if ARGV[2] == "@1" then
  if room.hostHash ~= ARGV[3] then return false end
  redis.call("HSET",key,"@1",ARGV[5])
  redis.call("EXPIRE",key,3)
  local inputs = {}
  for i,p in ipairs(room.players) do
    inputs[i] = p.screen and p.screen ~= 1 and redis.call("HGET",key,"@"..p.screen) or false
  end
  return inputs
end
if string.sub(ARGV[2],1,1) == "@" then
  for _,s in ipairs(room.screens or {}) do
    if "@"..s.number == ARGV[2] and s.tokenHash == ARGV[3] then
      redis.call("HSET",key,ARGV[2],ARGV[5])
      redis.call("EXPIRE",key,3)
      return {redis.call("HGET",key,"@1") or false}
    end
  end
  return false
end
if ARGV[2] == "" then
  if room.hostHash ~= ARGV[3] or #room.players ~= #ARGV-4 then return false end
  local inputs = {}
  for i,p in ipairs(room.players) do
    redis.call("HSET",key,"h"..i,ARGV[4+i])
    inputs[i] = redis.call("HGET",key,"p"..i) or false
  end
  redis.call("EXPIRE",key,3)
  return inputs
end
for i,p in ipairs(room.players) do
  if p.id == ARGV[2] and p.tokenHash == ARGV[3] and p.paired then
    redis.call("HSET",key,"p"..i,ARGV[5])
    redis.call("EXPIRE",key,3)
    return {redis.call("HGET",key,"h"..i) or false}
  end
end
return false
`;
