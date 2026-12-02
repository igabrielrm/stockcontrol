import { NextResponse, type NextRequest } from "next/server";
import {
  SESSION_COOKIE,
  verifySessionToken
} from "./src/lib/auth/session";

export async function middleware(request: NextRequest) {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32 || secret.includes("replace-with")) {
    return new NextResponse("Authentication is not configured.", { status: 500 });
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySessionToken(token, secret) : null;
  if (!session) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  const pathname = request.nextUrl.pathname;
  const isAdminRoute =
    pathname.startsWith("/dashboard/admin") ||
    pathname.startsWith("/dashboard/users");

  if (isAdminRoute && session.role !== "ADMIN") {
    const dashboardUrl = new URL("/dashboard", request.url);
    dashboardUrl.searchParams.set("unauthorized", "1");
    return NextResponse.redirect(dashboardUrl);
  }

  const isCategoryRoute =
    pathname === "/api/categories" || pathname.startsWith("/api/categories/");
  const isWriteMethod = !["GET", "HEAD", "OPTIONS"].includes(request.method);

  if (isCategoryRoute && isWriteMethod && session.role !== "ADMIN") {
    return NextResponse.json(
      {
        error: {
          code: "FORBIDDEN",
          message: "Category changes require the ADMIN role."
        }
      },
      { status: 403 }
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/api/categories", "/api/categories/:path*"]
};
