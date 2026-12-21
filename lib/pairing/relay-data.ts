import {validCourt,validKeys} from "../../app/dodgeball/wire";
import {validBout} from "../../app/boxing/wire";
import { validSnapshot } from "../../app/track/snapshot";
import { validFrame } from "../../app/couch/steering";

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

export function validRelayData(sender: string, value: unknown) {
  if (sender === "@1") return validCourt(value) || validSnapshot(value) || validBout(value);
  if (sender) return validFrame(value) || (sender.startsWith("@") && validKeys(value));
  return Array.isArray(value) && value.length >= 2 && value.length <= 4 && value.every(validStatus);
}
