import type { MetadataRoute } from "next";
import { route } from "@/lib/http/route";
import { problem } from "@/lib/http/responses";
import { isAccessKey } from "@/lib/reading/access";
import { getReadingMessages } from "@/lib/reading/messages";
import { defaultLocale } from "@/lib/i18n/config";

/**
 * The web app manifest, one per personal link: the icon on the home screen
 * must open the link with its key. An iPhone keeps nothing from Safari when
 * the app is installed, so the key has to travel in `start_url`.
 */
export const GET = route(async (request) => {
  const key = request.nextUrl.searchParams.get("chave");
  if (!isAccessKey(key)) return problem("unauthorized", 401);

  const messages = getReadingMessages(defaultLocale);
  const manifest: MetadataRoute.Manifest = {
    id: "/",
    name: messages.appName,
    short_name: messages.appName,
    description: messages.appDescription,
    lang: defaultLocale,
    start_url: `/${defaultLocale}?chave=${encodeURIComponent(key)}`,
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#12305f",
    theme_color: "#12305f",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
  return Response.json(manifest, {
    headers: { "content-type": "application/manifest+json", "cache-control": "no-store" },
  });
});
