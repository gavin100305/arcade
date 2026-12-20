self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// Only handle document navigations. Room credentials, relay traffic and game
// assets stay on the browser's normal network path.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.mode !== "navigate" || request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  event.respondWith(fetch(request).catch(() => new Response(`<!doctype html>
<html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Arcade · Offline</title>
<style>
body{margin:0;background:#191715;color:white;display:grid;place-items:center;min-height:100svh;text-align:center;font:17px/1.5 system-ui}
main{max-width:22rem;padding:24px}h1{letter-spacing:-.05em;margin-bottom:0}p{color:#ddd7d0}
button{background:#ffe04b;color:#171513;font:inherit;font-weight:bold;padding:12px 26px;border:none;border-radius:30px;cursor:pointer}
</style>
<main><svg width="80" viewBox="0 0 32 26" aria-label="Arcade"><rect width="32" height="26" rx="9" fill="#ffe04b"/><rect x="3" y="5" width="26" height="16" rx="4" fill="#171513"/><path stroke="white" stroke-width="4" d="M11 9v8m10-8v8"/></svg>
<h1>You’re offline</h1><p>Reconnect to the internet to play or pair your controller.</p>
<button onclick="location.reload()">Try again</button></main></html>`, {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  })));
});
