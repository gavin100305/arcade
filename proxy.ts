import { NextResponse, type NextRequest } from "next/server";

// Send phones to pairing before the console, game library and 3D previews load.
// Tablets and laptops can still host. QR links already point directly at /join.
export function proxy(request: NextRequest) {
  const phone = request.headers.get("sec-ch-ua-mobile") === "?1" ||
    /iPhone|iPod|Android.*Mobile|Windows Phone/i.test(request.headers.get("user-agent") ?? "");
  // Direct solo races have on-screen controls and need no paired laptop.
  if (!phone || request.nextUrl.pathname === "/track/solo") return NextResponse.next();
  const response = request.nextUrl.pathname === "/"
    ? NextResponse.rewrite(new URL("/phone",request.url))
    : NextResponse.redirect(new URL("/join#",request.url));
  response.headers.set("Cache-Control","private, no-store");
  response.headers.set("Vary","User-Agent, Sec-CH-UA-Mobile");
  return response;
}

export const config = { matcher: ["/", "/games/:path*", "/profile/:path*", "/lobby/:path*", "/track/:path*"] };
