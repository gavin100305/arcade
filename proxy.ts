import { NextResponse, type NextRequest } from "next/server";

// Send phones to pairing before the console, game library and 3D previews load.
// Tablets and laptops can still host. QR links already point directly at /join.
export function proxy(request: NextRequest) {
  const agent = request.headers.get("user-agent") ?? "";
  // Some tablet browsers send the mobile client hint even on large displays.
  const tablet = /iPad/i.test(agent) || (/Android/i.test(agent) && !/Mobile/i.test(agent));
  const phone = !tablet && (request.headers.get("sec-ch-ua-mobile") === "?1" ||
    /iPhone|iPod|Android.*Mobile|Windows Phone/i.test(agent));
  if (!phone) return NextResponse.next();
  const response = request.nextUrl.pathname === "/"
    ? NextResponse.rewrite(new URL("/phone",request.url))
    : NextResponse.redirect(new URL("/join#",request.url));
  response.headers.set("Cache-Control","private, no-store");
  response.headers.set("Vary","User-Agent, Sec-CH-UA-Mobile");
  return response;
}

export const config = { matcher: ["/", "/games/:path*", "/profile/:path*", "/lobby/:path*", "/track/:path*", "/boxing/:path*", "/dodgeball/:path*", "/penalties/:path*"] };
