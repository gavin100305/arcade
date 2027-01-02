import { courtReserves, cpuDifficulty } from "./dodgeball";
import {startDuel,nextKick,submit,type Duel} from "./shootout";
import type {TVSettings,Signal,Race,SoloGame} from "./lobby";
import { validName, teams, type Game, type Avatar } from "../../app/profile/guest";
import { boutLengths, hostProfile, teamNames, validGame, validTrack, validRaceMode, type Team, type Identity, type Host, type Mode } from "./lobby";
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
type StoredPlayer = Player & { keyboard?: boolean; cpu?: boolean; phonePicks?: Identity["favourites"]; manual?: boolean; team?: Team; seatInvite?: { hash: string; expiresAt: number }; seat?: "host" | "laptop" | "guest"; paired?: boolean; profile?: Identity; wave?: number; screen?: number; tokenHash: string; ready?: boolean; bot?: Avatar };
type ClosedRoom = { id: string; hostHash: string; expiresAt: number; status: "closed" };
type OpenRoom = Omit<ClosedRoom, "status"> & {
  status: "open";
  track?: Race["track"];
  weather?: Race["weather"];
  laps?: number;
  boxingRounds?: Race["boxingRounds"];
  race?: {cpuLevel?:Race["cpuLevel"];duel?:Duel;short?:boolean; votes?:string[];id:string;offers:Record<string,Signal>;answers:Record<string,Signal>};
  capacity: number;
  inviteHash: string;
  inviteExpiresAt: number;
  players: StoredPlayer[];
  game?: Game;
  mode?: Mode;
  screens?: Screen[];
  host?: Host;
  seated?: boolean;
  solo?: boolean;
  tv?: TVSettings;
  hybridSeatPairing?: boolean;
  mixedTeams?: boolean;
  laptopHash?: string;
};
type Room = OpenRoom | ClosedRoom;

type SeatTicket = Awaited<ReturnType<typeof prepareInvite>> & { expiresAt: number };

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

function usesSeatInvites(room: OpenRoom) {
  return !!room.seated && (room.mode === "Couch" || (room.mode === "Hybrid" && !!room.hybridSeatPairing));
}

function invitedSeat(room: OpenRoom, hash: string, now: number) {
  return room.players.find(player => !player.paired && player.seatInvite &&
    player.seatInvite.expiresAt > now && hashesMatch(player.seatInvite.hash, hash));
}

function localScreen(room: OpenRoom, token: string) {
  return hashesMatch(room.hostHash, digest(token)) ? 1 : requireScreen(room, token).number;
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

// Keep existing picks stable. Reserve favourites before filling empty seats in join order.
function assignBots(room: OpenRoom) {
  const game = room.game;
  if (!game) return;
  const free = new Set<Avatar>(teams[game]);
  for (const player of room.players) if (player.bot) free.delete(player.bot);
  for (const player of room.players) {
    const favourite = player.profile?.favourites?.[game] ?? player.phonePicks?.[game];
    if (!player.bot && favourite && free.delete(favourite)) player.bot = favourite;
  }
  for (const player of room.players) {
    if (player.bot) continue;
    const bot = teams[game].find(id => free.has(id));
    if (!bot) throw new PairingError(409, "roster_full", "This game needs fewer players. Choose another game or remove a player.");
    player.bot = bot;
    free.delete(bot);
  }
}

function pairSeat(room: OpenRoom, seat: StoredPlayer, tokenHash: string, phone?: Identity) {
  delete seat.keyboard;
  seat.paired = true;
  seat.tokenHash = tokenHash;
  seat.phonePicks = phone?.favourites;
  const game = room.game;
  const preferred = game && !seat.profile?.favourites?.[game] && seat.phonePicks?.[game];
  if (game && preferred && !seat.manual && !seat.ready) {
    const other = room.players.find(p => p.bot === preferred);
    if (!other) seat.bot = preferred;
    else if (!other.manual && !other.ready && !other.profile?.favourites?.[game] && !other.phonePicks?.[game]) {
      other.bot = seat.bot;
      seat.bot = preferred;
    }
  }
  assignBots(room);
}

function publicProfile({ avatar, expression }: Identity) {
  return { avatar, expression };
}

function addSeat(room: OpenRoom, screen: number, seat: NonNullable<StoredPlayer["seat"]>, profile?: Host) {
  const color = COLORS.find(c => !room.players.some(p => p.color === c));
  if (!color || room.players.length >= room.capacity) throw new PairingError(409, "room_full", "This room is full.");
  let number = 2;
  while (room.players.some(p => p.name === "Player " + number)) number++;

  const player: StoredPlayer = {
    id: createId(), screen, seat, color, joinedAt: Date.now(), tokenHash: digest(createToken()),
    name: profile?.name ?? "Player " + number,
    profile: { favourites: profile?.favourites, avatar: profile?.avatar ?? "wave", expression: profile?.expression ?? "Calm" },
  };
  room.players.push(player);
  assignBots(room);
  return player;
}

// Keep the host seat (including its phone token) when changing sports.
// Only CPU seats are disposable. No rivals exist until a game is chosen.
function fillSoloSeats(room: OpenRoom) {
  room.players = room.players.filter(player => !player.cpu);
  room.capacity = !room.game ? 1 : room.game === "Boxing" || room.game === "Penalties" ? 2 : 4;
  assignBots(room);
  while (room.players.length < room.capacity) {
    const rival = addSeat(room, 1, "guest");
    delete rival.seat;
    rival.name = "CPU " + (room.players.length - 1);
    rival.cpu = true;
    rival.ready = true;
  }
}

function teamsByLaptop(players: StoredPlayer[]) {
  const groups = new Map<number, StoredPlayer[]>();
  for (const player of players) {
    const screen = player.screen ?? 1;
    const group = groups.get(screen) ?? [];
    group.push(player);
    groups.set(screen, group);
  }
  const assignment = new Map<string, Team>();
  const sizes = [0, 0];
  for (const [, group] of [...groups].sort(([a,left], [b,right]) => right.length - left.length || a - b)) {
    const team = sizes[0] <= sizes[1] ? 0 : 1;
    group.forEach(player => assignment.set(player.id, teamNames[team]));
    sizes[team] += group.length;
  }
  return assignment;
}

function hybridTeamGame(room: OpenRoom) {
  return room.mode === "Hybrid" && room.game === "Dodgeball";
}

function resetLineupTeams(room: OpenRoom) {
  room.mixedTeams = false;
  for (const player of room.players) {
    delete player.team;
    player.ready = false;
  }
}

function shuffleTeams(room: OpenRoom) {
  const order = [...room.players];
  for (let i = order.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  const grouped = room.mixedTeams ? undefined : teamsByLaptop(room.players);
  const previous = order.map(player => grouped?.get(player.id) ?? player.team);
  const sameGroups = previous.every((team, i) => (team === previous[0]) === (i % 2 === 0));
  if (sameGroups && order.length >= 3) [order[0], order[1]] = [order[1], order[0]];
  resetLineupTeams(room);
  room.mixedTeams = true;
  order.forEach((player, index) => { player.team = teamNames[index % 2]; });
}

function signal(data:Record<string,unknown>):Signal {
  const {nonce,sdp}=data;
  if(typeof nonce!=="string"||!/^\w{16,48}$/.test(nonce)||typeof sdp!=="string"||sdp.length>3600||!sdp.includes("m=application")||/m=(audio|video) /.test(sdp))
    throw new PairingError(400,"invalid_signal","Invalid controller connection.");
  return {nonce,sdp};
}
function requireTVHost(room: OpenRoom, id: string, hash: string) {
  const player = requirePlayer(room, id, hash);
  if (!room.tv || !player.paired || player.seat !== "host")
    throw new PairingError(403, "not_tv_host", "Only the TV host can do that.");
}

function unlocked(room:OpenRoom){
  if(room.race)throw new PairingError(409,"race_active","Return to the lobby before editing players.");
}
function endMatch(room: OpenRoom) {
  if (room.tv && room.solo) {
    room.players = room.players.filter(p => !p.cpu);
    room.capacity = 4;
    delete room.solo;
  }
  if (room.race?.cpuLevel && !room.solo) room.players = room.players.filter(p => !p.cpu);
  delete room.race;
}

function roomView(room: OpenRoom, viewer?:string) {
  const race: Race | undefined = room.race && {id:room.race.id,...(room.race.short&&{short:true}), ...(room.track && {track:room.track}), ...(room.weather && {weather:room.weather}), laps:room.laps ?? 1};
  if (race && room.game === "Boxing") race.boxingRounds = room.boxingRounds ?? 3;
  if(race && room.race?.cpuLevel) race.cpuLevel=room.race.cpuLevel;
  if(race && room.race?.duel) race.shootout=room.race.duel.board;
  if (race && room.solo) race.solo = true;
  if (room.race && race && viewer) {
    const {offers, answers} = room.race;
    if(room.race.votes)race.votes=room.race.votes;
    if (viewer === "host") {
      race.offers = Object.fromEntries(Object.entries(offers).filter(([id]) => !id.startsWith("~")));
    } else {
      if (answers[viewer]) race.answer = answers[viewer];
      if (viewer.startsWith("@")) {
        for (const p of room.players) {
          const local = offers["~" + p.id];
          if (local && "@" + p.screen === viewer) (race.offers ??= {})[p.id] = local;
        }
      } else if (answers["~" + viewer]) race.localAnswer = answers["~" + viewer];
    }
  }
  const assignedByLaptop = hybridTeamGame(room) && !room.mixedTeams ? teamsByLaptop(room.players.filter(p => !p.cpu)) : undefined;
  return {
    ...(race && {race}),
    ...(room.solo && {solo: true}),
    ...(room.tv && {tv: room.tv}),
    id: room.id,
    capacity: room.capacity,
    expiresAt: room.expiresAt,
    inviteExpiresAt: room.inviteExpiresAt,
    host: room.host ? { name: room.host.name, ...publicProfile(room.host) } : hostProfile(null),
    screens: [1, ...(room.screens ?? []).map(s => s.number)],
    mode: room.mode ?? "Hybrid",
    game: room.game ?? null,
    ...(room.track && {track:room.track}), ...(room.weather && {weather:room.weather}),
    laps: room.laps ?? 1,
    ...(room.game === "Boxing" && { boxingRounds: room.boxingRounds ?? 3 }),
    seatPairing: usesSeatInvites(room),
    mixedTeams: !!room.mixedTeams,
    players: room.players.map((player,index) => ({
      ...playerView(player),
      ...(player.cpu && { cpu: true }),
      ...(player.seat && { seat: player.seat, paired: !!player.paired }),
      ...(player.profile && { profile: publicProfile(player.profile) }),
      ...(room.game === "Dodgeball" && { team: assignedByLaptop?.get(player.id) ?? player.team ?? teamNames[index%2] }),
      ...(room.game === "Dodgeball" && player.keyboard && {keyboard:true}),
      ...(player.wave && { wave: player.wave }),
      ...(player.screen && player.screen !== 1 && { screen: player.screen }),
      ...(player.bot && { bot: player.bot, ready: player.ready && (!!player.cpu || !usesSeatInvites(room) || !!player.paired || (room.game==="Dodgeball" && !!player.keyboard)) }),
    })),
  };
}

// A short-lived lookup resolves the code to the same credential as the QR.
// Never store the raw code or the reusable invitation token.
function inviteToken(salt: string, code: string) {
  return createHash("sha256").update(salt + code).digest("base64url");
}

async function prepareCode(store: RoomStore, roomId: string, expiresAt: number) {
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
  return { code, token: inviteToken(salt, code) };
}

async function prepareInvite(store: RoomStore, origin: string, roomId: string, expiresAt: number) {
  const { code, token } = await prepareCode(store, roomId, expiresAt);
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

  createTV(origin: string) {
    return this.create(4, origin, "Couch", undefined, false, undefined, undefined, undefined, true);
  }

  async create(capacity: number, origin: string, mode: Mode = "Hybrid", host?: Host, seated = false, solo?: SoloGame | true, track?: Race["track"], initialGame?: SoloGame, tv = false, weather?: Race["weather"]) {
    const hostToken = createToken();
    const hostHash = digest(hostToken);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const id = createId();
      const now = this.now();
      const { code, joinUrl, qrCode, inviteHash } = await prepareInvite(this.store, origin, id, now + INVITE_TTL);
      const laptop = !solo && seated && mode !== "Couch" ? await prepareCode(this.store,id,now + INVITE_TTL) : undefined;
      const room: OpenRoom = {
        ...(tv && { tv: {level: "Pro"} }),
        ...(solo && { solo: true }),
        game: solo === true ? undefined : solo ?? initialGame, track, weather,
        seated, ...(seated && mode === "Hybrid" && { hybridSeatPairing: true }), laptopHash: laptop && digest(laptop.token),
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
      if (seated) addSeat(room, 1, "host", host ?? hostProfile(null));
      if (solo) fillSoloSeats(room);
      if (await this.store.write(id, null, JSON.stringify(room), room.expiresAt)) {
        return { room: roomView(room), hostToken, invite: { code, laptopCode:laptop?.code, joinUrl, qrCode, expiresAt: room.inviteExpiresAt } };
      }
    }
    throw new PairingError(503, "room_busy", "Could not create a room. Try again.");
  }

  async resolveCode(code: string, source: string, display = false) {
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
    if (room.status !== "open") throw invalid;
    const hash = digest(token);
    const now = this.now();
    if (display && room.laptopHash) {
      if (room.inviteExpiresAt <= now || !hashesMatch(room.laptopHash, hash)) throw invalid;
    } else if (usesSeatInvites(room)) {
      if (display || !invitedSeat(room, hash, now)) throw invalid;
    } else if (!invitedScreen(room, hash, now)) throw invalid;
    return { room: roomId as string, invite: token };
  }

  async connectDisplay(code: string, source: string, origin: string, profile?: Host) {
    const parent = await this.resolveCode(code, source, true);
    const { room } = await this.read(parent.room);
    const expiresAt = Math.min(room.expiresAt, this.now() + INVITE_TTL);
    const { inviteHash, ...invite } = await prepareInvite(this.store, origin, room.id, expiresAt);
    const displayToken = createToken();
    return this.update(parent.room, snapshot => {
      const open = requireOpen(snapshot);
      unlocked(open);
      if (open.mode === "Couch") throw new PairingError(403, "single_screen", "Couch rooms use one screen. Join on your phone instead.");
      if (open.laptopHash
        ? open.inviteExpiresAt <= this.now() || !hashesMatch(open.laptopHash, digest(parent.invite))
        : invitedScreen(open, digest(parent.invite), this.now()) !== 1) {
        throw new PairingError(403, "host_code", "Enter the original host’s code to add a laptop.");
      }
      const screens = open.screens ??= [];
      let number = 2;
      while (screens.some(screen => screen.number === number)) number++;
      if (number > 8) throw new PairingError(409, "screen_limit", "All screens are in use.");
      if (open.seated) addSeat(open, number, "laptop", profile);
      if (hybridTeamGame(open)) resetLineupTeams(open);
      screens.push({ number, tokenHash: digest(displayToken), inviteHash, inviteExpiresAt: expiresAt });
      return { next: open, value: { room: roomView(open), displayToken, screen: number, invite: { ...invite, expiresAt } } };
    });
  }

  // Bind a connection to the current match and its authenticated seat.
  // No room token, profile, or invite leaves the pairing service.
  async relayGrant(id: string, race: string, sender: string, token: string) {
    const open = requireOpen((await this.read(id)).room);
    let role: string;
    if (sender === "" || sender === "@1") {
      requireHost(open, digest(token));
      role = sender || "pads";
    } else if (sender.startsWith("@")) {
      const screen = requireScreen(open, token);
      if (sender !== "@" + screen.number)
        throw new PairingError(403, "wrong_screen", "Reconnect this screen.");
      role = sender;
    } else {
      const player = requirePlayer(open, sender, digest(token));
      if (!player.paired) throw new PairingError(403, "invalid_relay", "Pair this controller first.");
      role = "p" + open.players.indexOf(player);
    }
    if (open.race?.id !== race)
      throw new PairingError(410, "retired_match", "Refresh the lobby for the next match.");
    return {
      race, role, screens: open.players.map(p => p.screen ?? 1),
      expires: Math.min(open.expiresAt, this.now() + 120_000),
    };
  }

  async display(id: string, token: string) {
    const { room } = await this.read(id);
    const open = requireOpen(room);
    const screen = requireScreen(open, token);
    return roomView(open, "@" + screen.number);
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
      unlocked(open);
      open.screens = open.screens?.filter(s => s !== screen);
      open.players = open.players.filter(p => p.screen !== screen.number);
      if (hybridTeamGame(open)) resetLineupTeams(open);
      return { next: open, value: undefined };
    });
  }

  async roster(id: string, hostToken: string) {
    const { room } = await this.read(id);
    requireHost(room, digest(hostToken));
    return roomView(requireOpen(room),"host");
  }

  async localAnswer(id:string, token:string, body:Record<string,unknown>) {
    return this.update(id,room=>{
      const open = requireOpen(room);
      const screen = requireScreen(open,token);
      const player = open.players.find(p => p.id === body.player && p.paired && p.screen === screen.number);
      if (!player) throw new PairingError(403,"wrong_screen","Choose a player on this laptop.");
      const key = "~" + player.id;
      const answer = signal(body);
      if (!open.race || open.race.id !== body.race || open.race.offers[key]?.nonce !== answer.nonce)
        throw new PairingError(409,"stale_offer","Reconnect the controller.");
      open.race.answers[key] = answer;
      return {next:open, value:{accepted:true}};
    });
  }

  async screenOffer(id:string, token:string, body:Record<string,unknown>) {
    return this.update(id,room=>{
      const open = requireOpen(room);
      const key = "@" + requireScreen(open,token).number;
      if (!open.race || open.race.id !== body.race)
        throw new PairingError(409,"stale_race","This race has ended.");
      open.race.offers[key] = signal(body);
      delete open.race.answers[key];
      return { next: open, value: { accepted: true } };
    });
  }

  async race(id:string,token:string,body:Record<string,unknown>, remote?: string){
    return this.update(id,room=>{
      const open=requireOpen(room);
      if (remote === undefined) requireHost(room,digest(token));
      else {
        requireTVHost(open, remote, digest(token));
        if (!["rounds","track","laps","start","finish","level"].some(action => action === body.action))
          throw new PairingError(403, "invalid_command", "Unknown TV command.");
        if (body.game !== open.game) throw new PairingError(409,"game_changed","Check the current game.");
      }
      if (body.action === "level" && open.tv) {
        unlocked(open);
        const level = cpuDifficulty(body.level);
        if (!level) throw new PairingError(400,"invalid_level","Choose a CPU difficulty.");
        open.tv.level = level;
      } else if (body.action === "rounds") {
        unlocked(open);
        const rounds = boutLengths.find(n => n === body.rounds);
        if (open.game !== "Boxing" || !rounds)
          throw new PairingError(400, "invalid_rounds", "Choose an odd number of rounds from 1 to 9.");
        open.boxingRounds = rounds;
      } else if (body.action === "track" || body.action === "laps") {
        unlocked(open);
        // A single host update keeps all screens on the same course and distance.
        // Older clients may still update just one of the two.
        if (body.action === "track" && (open.game !== "Racing" || !validTrack(body.track)))
          throw new PairingError(400,"invalid_track","Choose a race circuit.");
        if (body.action === "track" && body.weather !== undefined && !validRaceMode(body.weather))
          throw new PairingError(400, "invalid_weather", "Choose Day, Night or Rain.");
        if (body.action === "laps" || body.laps !== undefined) {
          const laps = body.laps;
          if (open.game !== "Racing" || typeof laps !== "number" ||
              !Number.isInteger(laps) || laps < 1 || laps > 5)
            throw new PairingError(400,"invalid_laps","Choose between one and five laps for racing.");
          open.laps = laps;
        }
        if (body.action === "track" && validTrack(body.track)) {
          open.track = body.track;
          if (validRaceMode(body.weather)) open.weather = body.weather;
        }
      } else if(body.action==="start"){
        unlocked(open);
        if (open.tv) {
          if (!open.game || !open.players.length || (remote !== undefined && body.count !== open.players.length))
            throw new PairingError(409,"invalid_roster","Check the current players before starting.");
          if (open.players.length === 1) {
            open.solo = true;
            fillSoloSeats(open);
          }
        }
        let cpuLevel: Race["cpuLevel"];
        if(open.game==="Dodgeball"){
          const fillTV = open.tv && open.players.length < 4;
          if (fillTV || (!open.tv && body.cpuLevel !== undefined)) {
            cpuLevel = open.tv?.level ?? cpuDifficulty(body.cpuLevel);
            if (!cpuLevel) throw new PairingError(400,"invalid_level","Choose a CPU difficulty.");
            const reserves = courtReserves(roomView(open).players);
            if ((!open.seated && !open.tv) || open.solo || open.capacity !== 4 || !reserves.length || (!open.tv && body.cpuCount !== reserves.length))
              throw new PairingError(409,"invalid_roster","Check the current teams before adding CPUs.");
            for (const reserve of reserves) {
              const player = addSeat(open, 1, "guest");
              delete player.seat;
              Object.assign(player, reserve, { cpu: true, ready: true });
            }
          }
          const {players} = roomView(open);
          if (players.length===4 && players.filter(p=>p.team==="Gold").length!==2)
            throw new PairingError(409,"invalid_teams","Shuffle teams to split this group into two pairs.");
          if(players.length!==4||players.some(p=>!p.ready||!p.bot||!(p.cpu||p.paired||p.seat))||new Set(players.map(p=>p.bot)).size!==4)
            throw new PairingError(409,"not_ready","Ready all players or fill empty seats with CPUs.");
        }else if(((open.game==="Boxing"||open.game==="Penalties")?open.players.length!==2:open.game!=="Racing"||open.players.length<2||open.players.length>4)||
           !open.players.every(p=>p.ready && p.bot && (p.cpu || p.paired || (open.mode==="Online" && p.seat)))){
          throw new PairingError(409,"not_ready",open.game==="Penalties"?"Ready exactly two players first.":open.game==="Boxing"?"Ready exactly two boxers first.":"Ready two to four drivers first.");
        }
        open.race={id:createId(),offers:{},answers:{},cpuLevel};
        if(open.game==="Penalties") open.race.duel=startDuel(!!open.solo,open.tv?.level ?? body.level);
      }else{
        const race=open.race;
        if(!race||race.id!==body.race)throw new PairingError(409,"stale_race","This race has ended.");
        if (body.action === "nextKick" && race.duel) {
          nextKick(race.duel,body.turn,!!open.solo);
        } else if (body.action === "decision" && open.game === "Boxing") {
          race.votes ??= open.players.filter(p => p.cpu).map(p => p.id);
        } else if(body.action==="rematch"){
          if (open.game === "Boxing") throw new PairingError(409,"votes_required","Both fighters must request a rematch.");
          open.race={id:createId(),offers:{},answers:{},cpuLevel:race.cpuLevel,short:open.game==="Dodgeball"||!!race.duel};
          if(race.duel)open.race.duel=startDuel(!!open.solo,race.duel.level);
        }else if(body.action==="finish"){
          endMatch(open);
          for(const p of open.players)p.ready=!!p.cpu;
        }else if(body.action==="answer"){
          const player=body.player;
          const answer=signal(body);
          if(typeof player!=="string"||(!open.players.some(p=>p.id===player) && !open.screens?.some(s=>"@"+s.number===player))||race.offers[player]?.nonce!==answer.nonce)
            throw new PairingError(409,"stale_offer","Reconnect the controller.");
          race.answers[player]=answer;
        }else throw new PairingError(400,"invalid_action","Unknown race action.");
      }
      return {next:open,value:roomView(open,remote ?? "host")};
    });
  }

  async addGuest(id: string, token: string, profile: Host, origin?: string) {
    let ticket: SeatTicket | undefined;
    if (origin) {
      const open = requireOpen((await this.read(id)).room);
      localScreen(open, token);
      if (usesSeatInvites(open)) {
        if (open.players.length >= open.capacity) throw new PairingError(409, "room_full", "This room is full.");
        ticket = await this.createSeatTicket(open, origin);
      }
    }
    return this.update(id, room => {
      const open = requireOpen(room);
      const screen = localScreen(open, token);
      if (open.mode === "Online") throw new PairingError(409, "online_only", "Invite another laptop with the room code.");
      unlocked(open);
      const player = addSeat(open, screen, "guest", profile);
      if (hybridTeamGame(open)) resetLineupTeams(open);
      const invite = ticket && this.assignSeatTicket(player, ticket);
      return { next: open, value: { room: roomView(open), invite } };
    });
  }

  private async createSeatTicket(room: OpenRoom, origin: string) {
    const expiresAt = Math.min(room.expiresAt, this.now() + INVITE_TTL);
    return { ...await prepareInvite(this.store, origin, room.id, expiresAt), expiresAt };
  }

  private assignSeatTicket(player: StoredPlayer, ticket: SeatTicket) {
    const { inviteHash, ...invite } = ticket;
    player.seatInvite = { hash: inviteHash, expiresAt: invite.expiresAt };
    return { ...invite, seatId: player.id };
  }

  async renewSeatInvite(id: string, token: string, seatId: string, origin: string) {
    function target(room: Room) {
      const open = requireOpen(room);
      const here = localScreen(open, token);
      const player = open.players.find(p => p.seat && p.screen === here && p.id === seatId);
      if (!usesSeatInvites(open) || !player) throw new PairingError(404, "seat_not_found", "This seat is no longer in the room.");
      if (player.paired) throw new PairingError(409, "seat_paired", "This player already has a phone connected.");
      return { open, player };
    }
    const ticket = await this.createSeatTicket(target((await this.read(id)).room).open, origin);
    return this.update(id, room => {
      const { open, player } = target(room);
      return { next: open, value: this.assignSeatTicket(player, ticket) };
    });
  }

  async manage(id: string, host: string, game: unknown, remove: unknown, teamLayout?: unknown, remote?: string) {
    return this.update(id, room => {
      const open = requireOpen(room);
      const hostHash = digest(host);
      if (remote !== undefined) requireTVHost(open, remote, hostHash);
      else if (typeof remove === "string" && teamLayout === undefined && open.mode === "Hybrid") {
        const screen = localScreen(open, host);
        const guest = open.players.find(player => player.id === remove);
        if (screen !== 1 && (guest?.seat !== "guest" || guest.screen !== screen)) {
          throw new PairingError(403, "wrong_screen", "You can only remove guests on this laptop.");
        }
      } else requireHost(room, hostHash);
      unlocked(open);
      let next: OpenRoom;
      if (teamLayout !== undefined) {
        if (!hybridTeamGame(open) || (teamLayout !== "mixed" && teamLayout !== "laptops")) {
          throw new PairingError(409, "invalid_teams", "Team setup is available for Hybrid Dodgeball.");
        }
        if (teamLayout === "mixed") {
          if (open.players.length < 3) throw new PairingError(409, "too_few_players", "Add at least three players to shuffle teams.");
          shuffleTeams(open);
        } else resetLineupTeams(open);
        next = open;
      } else if (typeof remove === "string") {
        const target = open.players.find(p => p.id === remove);
        if (target?.cpu) throw new PairingError(409, "cpu_seat", "Computer players stay in the match.");
        if (target?.seat === "host") throw new PairingError(409, "host_seat", "End the room to leave as host.");
        if (target?.seat === "laptop") {
          open.screens = open.screens?.filter(s => s.number !== target.screen);
          open.players = open.players.filter(p => p.screen !== target.screen);
        }
        next = { ...open, players: open.players.filter(p => p.id !== remove) };
        if (target && hybridTeamGame(next)) resetLineupTeams(next);
      } else if (validGame(game) && (!(open.solo || open.tv) || game !== "Bowling")) {
        if (open.tv && (game === "Boxing" || game === "Penalties") && open.players.length > 2)
          throw new PairingError(409, "too_many_players", "Choose a four-player game or remove guests first.");
        if (open.game === game) return { value: roomView(open) };
        next = { ...open, game, players: open.players.map(p => ({ ...p, bot: undefined, manual: false, ready: false })) };
        resetLineupTeams(next);
        if (next.solo) fillSoloSeats(next);
        else assignBots(next);
        for(const p of next.players) delete p.keyboard;
      } else throw new PairingError(400, "invalid_game", "Choose a game.");
      return { next, value: roomView(next) };
    });
  }

  async playerLobby(id: string, playerId: string, token: string, patch?: Record<string, unknown>, fromLaptop = false) {
    return this.update(id, room => {
      const open = requireOpen(room);
      let player: StoredPlayer;
      if (fromLaptop) {
        const here = localScreen(open, token);
        const local = open.players.find(p => p.seat && p.screen === here && p.id === playerId);
        if (!local) throw new PairingError(403,"wrong_screen","Choose a player on this laptop.");
        player = local;
      } else player = requirePlayer(open, playerId, digest(token));
      if (!patch) return { value: roomView(open,playerId) };
      if(patch.action==="penalty"){
        const race=open.race;
        if(!race?.duel || race.id!==patch.race)
          throw new PairingError(409,"stale_race","This shootout has ended.");
        if(player.cpu|| (fromLaptop && player.paired) || (!fromLaptop && !player.paired))
          throw new PairingError(403,"wrong_device","Use your paired controller.");
        submit(race.duel,open.players.indexOf(player),patch.turn,patch.aim);
        return {next:open,value:roomView(open,playerId)};
      }
      if (patch.action === "vote") {
        const race = open.race;
        if (open.game !== "Boxing" || !race?.votes || race.id !== patch.race || typeof patch.yes !== "boolean")
          throw new PairingError(409, "vote_closed", "Voting is closed for this bout.");
        if (fromLaptop && player.paired)
          throw new PairingError(403, "phone_vote", "Vote on the paired phone.");
        race.votes = race.votes.filter(id => id !== playerId);
        if (patch.yes) race.votes.push(playerId);
        if (race.votes.length === 2) open.race = {id:createId(),offers:{},answers:{}};
        return { next:open, value:roomView(open,playerId) };
      }
      if(!fromLaptop && (patch.action==="offer" || patch.action==="localOffer")){
        if(!open.race||open.race.id!==patch.race)throw new PairingError(409,"stale_race","This race has ended.");
        const local = patch.action === "localOffer";
        if (local && (!player.paired || (player.screen ?? 1) === 1))
          throw new PairingError(403,"wrong_screen","This player uses the host screen.");
        const key = local ? "~" + playerId : playerId;
        open.race.offers[key]=signal(patch);
        delete open.race.answers[key];
        return {next:open,value:roomView(open,playerId)};
      }
      unlocked(open);
      if (patch.action === "rename") {
        if (player.cpu) throw new PairingError(403, "cpu_seat", "Choose your own player.");
        if (typeof patch.name !== "string" || !validName(patch.name))
          throw new PairingError(400, "invalid_name", "Use 1–24 characters on one line.");
        player.name = patch.name.trim();
        if (player.seat === "host") open.host = { ...(open.host ?? hostProfile(null)), name: player.name };
        return { next: open, value: roomView(open) };
      }
      if (fromLaptop && open.game==="Dodgeball" && usesSeatInvites(open) && patch.action==="keyboard" && !player.paired) {
        if(open.players.filter(p=>p.screen===player.screen && p.keyboard && p!==player).length>=2)
          throw new PairingError(409,"keyboard_full","Two people already share this keyboard. Pair a phone instead.");
        player.keyboard=true;
        delete player.seatInvite;
        player.ready=false;
        return {next:open,value:roomView(open)};
      }
      if (usesSeatInvites(open) && !player.paired && !(open.game==="Dodgeball" && player.keyboard)) {
        throw new PairingError(409, "phone_required", "Pair this player’s phone before choosing a bot or getting ready.");
      }
      if (patch.action === "wave") {
        player.wave = (player.wave ?? 0) + 1;
        return { next: open, value: roomView(open) };
      }
      const game = open.game;
      if (!game) throw new PairingError(409, "invalid_pick", "Wait for the host to choose a game.");
      const bot = teams[game].find(name => name === patch.bot);
      if (game !== patch.game || !bot || typeof patch.ready !== "boolean") {
        throw new PairingError(409, "invalid_pick", "The game changed. Choose a bot again.");
      }
      const owner = open.players.find(p => p.id !== playerId && p.bot === bot);
      if (owner?.cpu) owner.bot = player.bot;
      else if (owner) {
        throw new PairingError(409, "taken", "Another player picked that bot.");
      }
      player.bot = bot;
      player.manual = true;
      player.ready = patch.ready;
      return { next: open, value: roomView(open) };
    });
  }

  async renewInvite(id: string, hostToken: string, origin: string) {
    const hostHash = digest(hostToken);
    const { room } = await this.read(id);
    requireHost(room, hostHash);
    const laptopRoom = requireOpen(room).laptopHash;
    const expiresAt = Math.min(room.expiresAt, this.now() + INVITE_TTL);
    const { code, joinUrl, qrCode, inviteHash } = await prepareInvite(this.store, origin, id, expiresAt);
    const laptop = laptopRoom ? await prepareCode(this.store,id,expiresAt) : undefined;
    return this.update(id, (room) => {
      requireHost(room, hostHash);
      const open = requireOpen(room);
      return {
        next: { ...open, inviteHash, laptopHash: laptop && digest(laptop.token), inviteExpiresAt: expiresAt },
        value: { code, laptopCode:laptop?.code, joinUrl, qrCode, expiresAt },
      };
    });
  }

  async pairingSeats(id: string, inviteToken: string) {
    const {room} = await this.read(id);
    const open = requireOpen(room);
    const hash = digest(inviteToken);
    if (usesSeatInvites(open)) {
      const seat = invitedSeat(open, hash, this.now());
      if (!seat) throw new PairingError(410, "invite_expired", "Ask the host for a fresh code for your player.");
      return [{ id: seat.id, name: seat.name, profile: seat.profile && publicProfile(seat.profile) }];
    }
    const screen = invitedScreen(open, hash, this.now());
    if (!screen) throw new PairingError(410,"invite_expired","Ask for a fresh phone code.");
    return open.seated ? open.players.filter(p => !p.cpu && p.screen === screen && !p.paired)
      .map(({id,name,profile}) => ({id,name,profile: profile && publicProfile(profile)})) : null;
  }

  async join(id: string, inviteToken: string, playerToken: string, name: string, color?: Color, profile?: Identity, seatId?: string) {
    const inviteHash = digest(inviteToken);
    const tokenHash = digest(playerToken);
    const playerId = createId();
    return this.update(id, (room) => {
      const open = requireOpen(room);
      const existing = open.players.find((player) => hashesMatch(player.tokenHash, tokenHash));
      if (existing) {
        if (usesSeatInvites(open) && (!existing.seatInvite || !hashesMatch(existing.seatInvite.hash, inviteHash) ||
          (seatId && seatId !== existing.id))) {
          throw new PairingError(409, "phone_already_paired", "This phone is already paired. Leave your current seat first.");
        }
        return { value: { player: playerView(existing), created: false, ...(existing.seat && { lobby: roomView(open,existing.id) }) } };
      }

      unlocked(open);
      const now = this.now();
      if (usesSeatInvites(open)) {
        const seat = invitedSeat(open, inviteHash, now);
        if (!seat || (seatId && seatId !== seat.id)) {
          throw new PairingError(410, "invite_expired", "Ask the host for a fresh code for your player.");
        }
        pairSeat(open, seat, tokenHash, profile);
        seat.ready = false;
        return { next: open, value: { player: playerView(seat), created: true, lobby: roomView(open,seat.id) } };
      }
      const screen = invitedScreen(open, inviteHash, now);
      if (!screen) {
        throw new PairingError(410, "invite_expired", "This invite is no longer valid. Ask the host for a new QR code.");
      }
      if (open.tv) {
        if ((open.game === "Boxing" || open.game === "Penalties") && open.players.length >= 2)
          throw new PairingError(409, "room_full", "This game has two players already.");
        const identity: Host = { name, ...(profile ?? {avatar: "wave", expression: "Calm"}) };
        const seat = addSeat(open, 1, open.players.length ? "guest" : "host", identity);
        if (seat.seat === "host") open.host = identity;
        pairSeat(open, seat, tokenHash, profile);
        return { next: open, value: { player: playerView(seat), created: true, lobby: roomView(open, seat.id) } };
      }
      if (open.seated) {
        const seat = open.players.find(p => !p.cpu && p.screen === screen && !p.paired && (!seatId || seatId === p.id));
        if (!seat) throw new PairingError(409, "screen_full", "Add a player on this laptop before pairing another phone.");
        pairSeat(open, seat, tokenHash, profile);
        return { next: open, value: { player: playerView(seat), created: true, lobby: roomView(open,seat.id) } };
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
      open.players.push(player);
      assignBots(open);
      return {
        next: open,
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
      const player = requirePlayer(open, playerId, tokenHash);
      if (open.tv) {
        endMatch(open);
        open.players = open.players.filter(p => p.id !== player.id);
        const successor = open.players[0];
        if (successor) {
          successor.seat = "host";
          open.host = { ...(successor.profile ?? hostProfile(null)), name: successor.name };
        } else {
          delete open.host;
          delete open.game;
        }
        return { next: open, value: undefined };
      }
      if (player.seat) {
        endMatch(open);
        player.paired = false;
        delete player.phonePicks;
        if (usesSeatInvites(open)) {
          delete player.seatInvite;
          delete player.bot;
          delete player.manual;
          assignBots(open);
          player.ready = false;
        }
        player.tokenHash = digest(createToken());
        return { next: open, value: undefined };
      }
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
