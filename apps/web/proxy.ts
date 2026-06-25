import { NextRequest, NextResponse } from "next/server";

const PUBLIC_PATHS = [
  "/",
  "/pricing",
  "/login",
  "/signup",
  "/billing/success",
  "/billing/cancel",
];

const AUTH_PAGES = ["/login", "/signup"];

function isPublicPath(pathname: string) {
  return PUBLIC_PATHS.includes(pathname);
}

function isAuthPage(pathname: string) {
  return AUTH_PAGES.includes(pathname);
}

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const token = req.cookies.get("token")?.value;
  const hasWorkspace =
    req.cookies.get("hasWorkspace")?.value === "true";

  const isLoggedIn = !!token;

  // Public routes
  if (isPublicPath(pathname)) {
    if (isLoggedIn && isAuthPage(pathname)) {
      if (!hasWorkspace) {
        return NextResponse.redirect(new URL("/create-workspace", req.url));
      }
      return NextResponse.redirect(new URL("/inbox", req.url));
    }
    return NextResponse.next();
  }

  // Create workspace page — logged in users without a workspace
  if (pathname === "/create-workspace") {
    if (!isLoggedIn) {
      return NextResponse.redirect(new URL("/login", req.url));
    }
    if (hasWorkspace) {
      return NextResponse.redirect(new URL("/inbox", req.url));
    }
    return NextResponse.next();
  }

  // All other private routes — require login + workspace
  if (!isLoggedIn) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  if (!hasWorkspace) {
    return NextResponse.redirect(new URL("/create-workspace", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)",
  ],
};
