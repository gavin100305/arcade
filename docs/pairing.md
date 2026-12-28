# QR pairing API

From `/lobby`, choose **Couch** for one shared laptop, **Online** for one player per laptop or **Hybrid** for groups sharing several laptops. In Hybrid, **Join as a laptop** takes the host’s **Room code** and creates the first player for that laptop. **Add player here** puts another player in the same laptop group. In Hybrid Dodgeball, laptop groups start on the same team. The host can shuffle the teams or restore the laptop groups. Changing the teams clears readiness.

In Online and Hybrid rooms, the host can use **Share room link** next to the room code. The URL carries the eight digits in a fragment. A friend opens the link on a laptop and confirms **Connect laptop** before pairing their phone. A link using a private network address only works on that network.

In Couch and new Hybrid rooms, adding a player opens that seat’s QR and **Player code**. Use **Pair phone** on your laptop to pair an existing local player. In Online, **Pair phone** opens that laptop’s phone invite. On a phone, scan the QR or open `/join`, select **Enter phone code**, and enter the digits shown below the QR. Confirm the assigned player to connect. Refreshing a seat’s code expires its old QR and code. It preserves the laptop room code and other players’ tickets.

To change your display name in the lobby, tap the pencil next to your name on a paired phone. On a laptop, open the player menu and choose **Edit name**. Changes apply to the current room and preserve your character, pairing and ready status. Once play starts, return to the lobby to rename a player.

A scan opens `/join#room=<id>&invite=<token>`. The phone reads the fragment locally and clears it after saving the membership in session storage. Opening `/join` again in that tab restores the player. Choosing **Leave room** on the phone disconnects the controller and keeps its seat in the lineup. Leaving a secondary laptop removes everyone in its group.

The in-page scanner requires HTTPS or localhost. On a LAN HTTP address, use the phone’s Camera app, the manual code, or **Paste an invite link** with the complete link including the fragment. Scanned and pasted links must match the current origin.

The lookup accepts eight digits as a string, including leading zeroes. The client strips spaces before submission. The returned invitation is used in the usual player join request. Avoid logging the code or response. The lookup allows 20 attempts per minute per source IP on Vercel, with one shared budget in local development.

## Play on a TV

1. Open `/tv` in the TV browser. For a local development server, use the computer’s LAN address on the TV and keep the phones on that network. Choose **TV check** for graphics and connection details. If the browser cannot run the games, connect a laptop by HDMI and open the same page on the laptop.
2. Select **Open TV room**. Scan the on-screen QR with your phone’s camera or open the displayed `/join` address and enter all eight digits. Friends scan the same QR. The screen renews expired codes automatically.
3. The first phone hosts. Pick a game and settings on that phone. Car Racing and Dodgeball take up to four players. Boxing and Penalty Shootout take up to two. Each player taps **Ready up**, then the host taps **Start on TV**.
4. On the host phone, use **TV menu → End match** to return to the lobby. When the host leaves the lobby using **Leave room**, another joined phone takes over. Use **End room** on the TV to close the session.

### Verify TV pairing

With the development server running, install the test browser once and run the local browser checks.

```sh
pnpm exec playwright install chromium
ARCADE_PAIRING_TEST_ORIGIN=http://localhost:3000 pnpm test:tv
```

On a physical TV, check that the remote can open and close a room, scan the code from the couch, and play a round with two phones. Check input response, motion, audio and recovery after switching away from the browser. Some TVs reserve the Back key or limit fullscreen support. Test the TV’s system theme and any saved Arcade theme separately.

## Couch racing

On the phone, tap **Controls** in the Car Racing lobby to practice before readying up. Hold the phone sideways. Steer with **Arrows** on the left and use the pedals on the right. **Drift** keeps the throttle open while you steer. **Brake** overrides both Drift and Gas. Controller settings include automatic acceleration and vibration on supported devices.

For **Tilt**, open the phone link over HTTPS, allow motion access if prompted and hold the phone steady at a comfortable driving angle. Tap **Recenter** to change that angle. Choose Smooth, Normal or Quick in settings to adjust how far you need to turn. If motion is unavailable, the controller switches back to arrows. Plain HTTP links on a local network support arrows.

Choose **Couch → Open phone lobby → Car Racing**. Add two to four drivers, including the host. Pair a different phone to each seat, pick karts, then ready everyone. **Start race** appears on the laptop. Leave each controller tab open and hold Gas through the start lights. The screen number and color on the phone match the driver’s view. Hold Brake at a stop to reverse, or tap Recover if stuck.

Keep each phone awake with Arcade open. The laptop marks a driver **Connected** when it receives live controller messages. It does not compare Wi-Fi names. A phone can be paired in the lobby while its racing connection is still being established.

Phones on the host laptop and local kart mirrors try local WebRTC discovery first. Remote laptop links and their phones use network discovery from the first attempt. Network discovery also runs on retries and contacts Google's public STUN server at `stun.l.google.com:19302`. This exposes the network’s public IP address to that service. Tap **Retry** on a waiting phone to restart its connection.

The backup connection starts after about a second during connection setup. During play, either side can start switching after 240 ms without a fresh direct message. Stale input is released after about 450 ms, independently of the 1.6-second disconnect threshold. Switching routes does not require rejoining. **Via server** indicates a fallback. The connection test shows **Live relay** for WebSockets or **Server** with a round-trip time for HTTPS. Drivers with working direct connections can keep using them in the same race. The server checks each seat against the active race. On the original app HTTPS route, Redis holds the latest readings in a separate key that expires three seconds after the last exchange. Long round trips can overlap by one request per relay stream. The server rejects older writes from that sender. This path can add steering delay and uses additional Vercel requests and Upstash commands. A direct link is preferable for long sessions.

The laptop sends and receives connection descriptions through the authenticated lobby endpoints. Each phone can offer only for its own seat, and only the host can answer. The laptop simulates the race and pauses when a controller stops reporting. Reopen the same tab to reconnect. Refreshing the host restarts the race because the simulation lives in that tab.

The host can open the circuit picker below the player count and set one to five laps before starting. The default is one lap of Sunburst Keys. **Confirm circuit** sends both settings in a single lobby PATCH, for example `{"action":"track","track":"canyon","laps":3}`. Valid circuits are `keys`, `kitsune` and `canyon`. Previewing a circuit leaves the room unchanged. The race locks both settings at the start.

The opening tour shows the selected circuit, grandstands and starting grid. **Skip intro** goes straight to the lights. Two drivers get horizontal views. Three drivers share the fourth panel with the live map and standings. Four drivers get a two-by-two grid. After the winner finishes, other drivers have 30 seconds to cross the line. Once the race closes, the winner waves and performs a randomly selected celebration. The podium includes up to three finishers. **Show results** jumps to the full standings with finish times and gaps. **Race again** retains the phones, circuit and lap count. **Back to lobby** resets readiness and keeps the seats paired.

## Local development

Run `pnpm install --frozen-lockfile` and `pnpm dev`. With no Redis credentials, the development server keeps rooms in memory. Restarting the server clears them. The memory store is scoped to one server process.

For a phone on the same network, start with `pnpm dev --hostname 0.0.0.0` and open Arcade on the laptop using its LAN IP, for example `http://192.168.1.12:3000`. When the laptop uses localhost and there is exactly one private IPv4 interface, development invites use that interface. Set `ARCADE_PAIRING_ORIGIN=http://192.168.1.12:3000` in `.env.local` if the host is accessing Arcade on localhost or the dev proxy reports a different origin. Restart the dev server after changing it.

## HTTP integration

Use the same origin as Arcade. All timestamps are Unix milliseconds. The room lasts two hours from creation, and each invite lasts five minutes or until the room expires. Capacity defaults to four and accepts integers from one to eight.

The lobby sends `seated: true` when creating rooms. In these rooms the host and each linked laptop occupy a seat. The host’s `invite.laptopCode` connects laptops. With `room.seatPairing` enabled, adding a guest returns the room with a separate `seatInvite`, and the per-player invite endpoint rotates tickets. Send the invite token as bearer to `GET /api/pairing/rooms/{roomId}/players` to retrieve the assigned seat. Include its `seatId` in the player join request. Online room invites return the available seats for that laptop. A laptop can send a `guest` profile or a local `seatId` with game picks or a wave to the lobby PATCH route. Older rooms without this flag retain the original phone-created membership flow.

| Method and path | Credentials and request | Success |
| --- | --- | --- |
| `POST /api/pairing/code` | JSON `{"code":"01234567"}` | `200` with `{room, invite}` (room ID and invite token). Invalid or expired codes return `404`, excessive attempts return `429`. |
| `POST /api/pairing/code` | JSON `{"code":"01234567","display":true}` with the host code | A new display token, screen number, room and invitation |
| `GET / POST / DELETE /api/pairing/rooms/{roomId}/display` | Display bearer | Fetch the room, rotate this screen’s invite or disconnect this screen |
| `PATCH /api/pairing/rooms/{roomId}/lobby` | Host bearer and a game or player ID to remove | Updated room. Changing games clears picks and readiness |
| `POST /api/pairing/rooms/{roomId}/players/{playerId}/invite` | Host or display bearer for the seat’s laptop | Fresh seat invitation for an unpaired player in Couch or Hybrid |
| `GET / POST /api/pairing/rooms/{roomId}/lobby?player={playerId}` | Player bearer. POST a game, bot and ready flag or `{"action":"wave"}` | Shared room with player profiles and readiness |
| `POST /api/pairing/rooms` | JSON `{}` or `{"capacity":4}` | `201` with `{room, hostToken, invite}` |
| `GET /api/pairing/rooms/{roomId}` | Host bearer | `200` with `{room}` |
| `POST /api/pairing/rooms/{roomId}/invite` | Host bearer, empty body | `200` with `{invite}`. Replaces the previous invitation immediately. |
| `POST /api/pairing/rooms/{roomId}/players` | Player bearer and JSON `{"inviteToken":"…","name":"Jo","color":"purple"}` | `201` with `{player}`, or `200` for a retry with the same player bearer |
| `GET /api/pairing/rooms/{roomId}/players/{playerId}` | That player's bearer | `200` with `{player}` for reconnect |
| `DELETE /api/pairing/rooms/{roomId}/players/{playerId}` | That player's bearer | `204`. Releases the slot and color and revokes access to that membership. |
| `DELETE /api/pairing/rooms/{roomId}` | Host bearer | `204`, including repeat requests while the closed record exists. Clears all player data in the room. |

Send credentials in `Authorization: Bearer <token>` and JSON bodies with `Content-Type: application/json`. The response objects have these fields.

- Room has `id`, `capacity`, `expiresAt`, `inviteExpiresAt` and `players`.
- Invite has `code`, `joinUrl`, `qrCode` and `expiresAt`. Use `qrCode` as an image source. It is a PNG data URL that encodes `joinUrl`.
- Player has `id`, `name`, `color` and `joinedAt`. Names are trimmed and must fit on one line in up to 24 Unicode code points. Colors are `red`, `orange`, `yellow`, `green`, `cyan`, `blue`, `purple` and `pink`. Omit `color` to take the first available color.

Keep the host token in the laptop session and share only the invite QR or code with guests. On the phone, generate a 32-byte random bearer before the first join attempt and store it with the room ID. Generate a fresh bearer for each room. One browser-compatible generator is:

```js
const bytes = crypto.getRandomValues(new Uint8Array(32));
const playerToken = btoa(String.fromCharCode(...bytes))
  .replaceAll("+", "-")
  .replaceAll("/", "_")
  .replace(/=+$/, "");
```

Keep the returned player ID with the bearer. If the join response is lost, retry with the same bearer and join body to recover the original player ID. A joined phone can reconnect after the QR expires or the host replaces it. A membership reserves its slot until explicit leave, room closure or room expiry. The roster tracks membership and has no live connection indicator.

Keep credentials out of logs, analytics and query strings. Storage keeps credential hashes. Pairing responses use `Cache-Control: no-store`. Render player names as text. Anyone with a current invite can take an available slot.

Errors use `{"error":{"code":"…","message":"…"}}`. Handle these codes in the client:

- `400` for invalid JSON, invite format, name, color or capacity. JSON bodies are limited to 4 KiB (`413`) and require the JSON content type (`415`).
- `401` for missing or invalid credentials, including reconnect or leave after a player has already left.
- `404 room_not_found` for an unknown or expired room. A malformed ID returns `404 not_found`.
- `409 room_full` or `color_taken`. A second phone cannot claim a reserved color or exceed capacity, even when requests arrive together.
- `410 invite_expired` for an expired, replaced or incorrect invitation. `410 room_closed` means the host closed the room.
- `503 storage_unavailable` or `room_busy`. Retry with a short backoff. For a phone join, keep the same player bearer.

## Vercel storage

Connect an Upstash Redis database from the Vercel Marketplace and redeploy with the injected `KV_REST_API_URL` and `KV_REST_API_TOKEN`. For manual configuration, use `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`, which take precedence as a pair. Use the read/write token and keep both values server-side. Connect separate databases for Preview and Production to isolate their rooms. Configure the database with a primary region near the Vercel function region and no extra read regions. [Upstash Vercel integration](https://upstash.com/docs/redis/howto/vercelintegration) · [Upstash Redis regions](https://upstash.com/docs/redis/features/globaldatabase)

Pairing uses a shared Redis key per room, with an absolute expiry and atomic updates. Vercel deployments and production-mode servers return `503` when Redis credentials are missing or unusable. To test against a development database, put either credential pair in `.env.local`. Set `ARCADE_PAIRING_ORIGIN` to the public HTTPS origin if a reverse proxy affects the request origin. On standard Vercel deployments it can be left unset so preview QR links use their preview origin.

## Verification

Run `pnpm test:pairing` for expiry, authorization, storage, concurrency and QR decoding tests. With a development server running, include the HTTP route test with:

```sh
ARCADE_PAIRING_TEST_ORIGIN=http://localhost:3000 pnpm test:pairing
```

## Optional live relay for Racing, Boxing and Dodgeball

A direct WebRTC link has priority. When a direct link needs help, the app starts HTTPS exchanges and asks the same authenticated relay endpoint for a socket ticket. A Cloudflare Worker verifies the ticket and routes the WebSocket to one SQLite-backed Durable Object per match. The object forwards inputs and dashboards without writing game frames to a database. Phones receive only their own dashboard. Guest screens receive the host simulation. The host remains authoritative.

Tickets last at most two minutes. Clients renew them on the open socket after the pairing service rechecks the match and seat. Existing tickets can remain usable until expiry, including after the match closes. A rematch has a new ID. The app stops HTTPS exchanges for a stream only when every required peer on that stream is sending recent frames. Blocked sockets, idle connections and mixed-version matches can continue over HTTPS.

When WebSockets are unavailable, the client can reuse the signed ticket to POST frames to `/exchange` on the same Worker. A phone on HTTPS and a laptop on WebSocket share the same match. The Worker keeps recent frames in memory for polling clients. If the Worker is unreachable or a peer is using the original app relay, the client can exchange frames through that route and periodically retry the Worker.

### Configuration

Use a confirmed Workers Free account. [Cloudflare documents daily Durable Objects limits and how WebSocket messages count](https://developers.cloudflare.com/durable-objects/platform/pricing/). The allowance is shared across the account. Each Worker HTTPS exchange uses a request, so polling can exhaust the free allowance faster than WebSocket traffic. The original app fallback uses the existing hosting and Redis quotas.

1. Deploy `relay/wrangler.jsonc` with Wrangler 4. The Worker rejects socket upgrades until its secret is installed.
2. Set `ARCADE_RELAY_SECRET` as a Worker secret and a sensitive server-side environment variable in the app. Use the same randomly generated value of at least 32 bytes in both places. Keep it out of source control, public variables and logs.
3. Set `ARCADE_RELAY_URL` on the app server to the Worker's `wss://` URL and redeploy the app. Leaving that variable unset keeps the existing direct and HTTPS routes. Remove it and redeploy to disable new tickets.
4. For local tests, use a separate disposable secret in a private Wrangler dev vars file and the app environment. Run `wrangler dev --local --port 8788 --config relay/wrangler.jsonc --env-file /path/to/dev.vars` and set `ARCADE_RELAY_URL=ws://127.0.0.1:8788` for the app and tests. Run `pnpm exec tsx --test tests/pairing/socket.test.ts tests/track/socket-relay.test.ts`. The live socket test runs only against loopback.
