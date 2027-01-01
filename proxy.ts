import { NextResponse, type NextRequest } from "next/server";

import { ACCESS_COOKIE } from "@/server/auth/cookies";
import { checkAccessToken } from "@/server/auth/tokens";

const ADMIN_SIGN_IN = "/admin/login";
const CUSTOMER_SIGN_IN = "/login";

/**
 * Sends signed-out visitors of private pages to the log-in page (architecture §6.1). This
 * is a quick check of the token only; every endpoint still makes the real one. The log-in
 * page first tries to refresh, so an expired token alone doesn't ask for the password.
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname, search } = request.nextUrl;
  if (pathname === ADMIN_SIGN_IN) {
    return NextResponse.next();
  }

  const isAdminPage = pathname === "/admin" || pathname.startsWith("/admin/");
  const accountType = isAdminPage ? "ADMIN" : "CUSTOMER";
  const token = request.cookies.get(ACCESS_COOKIE[accountType])?.value ?? "";
  if ((await checkAccessToken(token, accountType)).status === "VALID") {
    return NextResponse.next();
  }

  const signIn = new URL(isAdminPage ? ADMIN_SIGN_IN : CUSTOMER_SIGN_IN, request.url);
  signIn.searchParams.set("returnTo", pathname + search);
  const response = NextResponse.redirect(signIn);
  // The answer depends on a cookie, so nobody else may get it from a cache.
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export const config = {
  matcher: ["/checkout/:path*", "/account/:path*", "/admin/:path*"],
};
