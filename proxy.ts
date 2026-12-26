import { NextResponse, type NextRequest } from "next/server";

// The mobile hint describes a browser preference. Only a phone user agent
// should switch the whole site to controller mode.
export function proxy(request: NextRequest) {
  const agent = request.headers.get("user-agent") ?? "";
  const phone = !/iPad|Tablet/i.test(agent) && /iPhone|iPod|Android.*Mobile|Windows Phone/i.test(agent);
  const { pathname, searchParams } = request.nextUrl;
  const controller = phone && request.cookies.get("arcade-console")?.value !== "1";

  let response: NextResponse;
  if (pathname === "/games" && searchParams.get("console") === "1") {
    // Explicitly choosing the library also works on a desktop reporting a
    // phone user agent. Keep subsequent game, lobby and profile links usable.
    response = NextResponse.redirect(new URL("/games", request.url));
    if (controller) response.cookies.set("arcade-console", "1", { path: "/", httpOnly: true, sameSite: "lax" });
  } else if (!controller) {
    if (pathname !== "/phone") return NextResponse.next();
    response = NextResponse.redirect(new URL("/", request.url));
  } else if (pathname === "/phone") {
    return NextResponse.next();
  } else {
    response = pathname === "/"
      ? NextResponse.rewrite(new URL("/phone", request.url))
      : NextResponse.redirect(new URL("/join#", request.url));
  }
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Vary", "User-Agent, Cookie");
  return response;
}

// Only top-level guides are console pages. /games/controller/[game] is
// embedded display content and must never turn into the phone pairing UI.
export const config = {
  matcher: [
    "/", "/phone", "/games", "/games/:slug", "/profile/:path*", "/lobby/:path*",
    "/track/:path*", "/boxing/:path*", "/dodgeball/:path*", "/penalties/:path*",
  ],
};
