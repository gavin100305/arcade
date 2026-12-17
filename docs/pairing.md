# QR pairing API

From `/lobby`, choose **Couch** for one shared laptop, **Online** for one player per laptop or **Hybrid** for groups sharing several laptops. Friends joining from another laptop choose **Join as a laptop** and enter the host’s code. Each laptop creates a player automatically. Use **+** to add a guest in Couch or Hybrid, or to share the laptop code in Online or Hybrid. Select a local name to choose a game bot, ready up or wave. Each laptop gets its own phone invitation. Only the host can change the game or end the room. Leaving a secondary screen removes its players.

For Online and Hybrid rooms, the host can use **Share room link** next to the laptop code. The URL carries the eight digits in a fragment. A friend opens the link on a laptop and confirms **Connect laptop**. Sharing a link grants access until the code expires or is replaced. A link using a private network address only works on that network.

Choose **Pair phone** to show the QR for that screen. A scan opens `/join#room=<id>&invite=<token>`. The phone reads the fragment locally and clears it after saving the membership in session storage. Opening `/join` again in that tab restores the player. Choosing **Leave room** on the phone disconnects the controller and keeps the player on the laptop.

On the phone, open **Camera** and tap the detected link, or open `/join` on the same origin and choose **Open camera**. The in-page scanner uses the rear camera when available and decodes frames locally with jsQR, including on iOS Safari. Camera access requires HTTPS or localhost. On a LAN HTTP address, use the phone’s Camera app or **Paste an invite link** with the complete link including the fragment. Scanned and pasted links must match the current origin. Select an available player and choose **Pair phone**.

### Joining without a camera

On the laptop, open `/games` and select **Host room**, create a room and choose **Pair phone**. On the phone, open `/join` on the same site, choose **Room code**, and type the eight digits displayed below the QR. Select the player to control. Select **New code** on the laptop to replace both invites. Existing players stay connected. **End room** invalidates both.

The lookup accepts eight digits as a string, including leading zeroes. The client strips spaces before submission. The returned invitation is used in the usual player join request. Avoid logging the code or response. The lookup allows 20 attempts per minute per source IP on Vercel, with one shared budget in local development.

## Local development

Run `pnpm install --frozen-lockfile` and `pnpm dev`. With no Redis credentials, the development server keeps rooms in memory. Restarting the server clears them. The memory store is scoped to one server process.

For a phone on the same network, start with `pnpm dev --hostname 0.0.0.0` and open Arcade on the laptop using its LAN IP, for example `http://192.168.1.12:3000`. When the laptop uses localhost and there is exactly one private IPv4 interface, development invites use that interface. Set `ARCADE_PAIRING_ORIGIN=http://192.168.1.12:3000` in `.env.local` if the host is accessing Arcade on localhost or the dev proxy reports a different origin. Restart the dev server after changing it.

## HTTP integration

Use the same origin as Arcade. All timestamps are Unix milliseconds. The room lasts two hours from creation, and each invite lasts five minutes or until the room expires. Capacity defaults to four and accepts integers from one to eight.

The lobby sends `seated: true` when creating rooms. In these rooms the host and each linked laptop occupy a seat. The host’s `invite.laptopCode` connects laptops and the separate `invite.code` pairs phones. Send the QR invite token as bearer to `GET /api/pairing/rooms/{roomId}/players` to list available seats for that laptop, then include the chosen `seatId` in the player join request. A laptop can send a `guest` profile or a local `seatId` with game picks or a wave to the lobby PATCH route. Older rooms without this flag retain the original phone-created membership flow.

| Method and path | Credentials and request | Success |
| --- | --- | --- |
| `POST /api/pairing/code` | JSON `{"code":"01234567"}` | `200` with `{room, invite}` (room ID and invite token). Invalid or expired codes return `404`, excessive attempts return `429`. |
| `POST /api/pairing/code` | JSON `{"code":"01234567","display":true}` with the host code | A new display token, screen number, room and invitation |
| `GET / POST / DELETE /api/pairing/rooms/{roomId}/display` | Display bearer | Fetch the room, rotate this screen’s invite or disconnect this screen |
| `PATCH /api/pairing/rooms/{roomId}/lobby` | Host bearer and a game or player ID to remove | Updated room. Changing games clears picks and readiness |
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
