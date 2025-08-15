import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { auth } from "./auth";

export async function middleware(request: NextRequest) {
  const session = await auth();
  const pathname = request.nextUrl.pathname;

  if (pathname.startsWith("/api") || pathname.startsWith("/auth")) {
    return NextResponse.next();
  }

  if (
    session?.user &&
    !session.user.accountVerified &&
    !pathname.startsWith("/verify")
  ) {
    return NextResponse.redirect(new URL("/verify-pending", request.url));
  }

  return NextResponse.next();
}
