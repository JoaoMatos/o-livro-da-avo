import { type NextRequest, NextResponse } from "next/server";
import { defaultLocale, hasLocale } from "@/lib/i18n/config";

/**
 * Every page lives under a language prefix (`/pt-PT/...`). A request
 * without one is redirected to it, with its query string: the personal link
 * works with or without the prefix.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (hasLocale(pathname.split("/")[1])) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = `/${defaultLocale}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Pages only: skip the API, Next.js internals and files with an extension.
  matcher: ["/((?!api/|_next/|.*\\..*).*)"],
};
