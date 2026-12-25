import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next } from "next/font/google";
import { notFound } from "next/navigation";
import { hasLocale, locales } from "@/lib/i18n/config";
import { getReadingMessages } from "@/lib/reading/messages";
import "../globals.css";

// Drawn by the Braille Institute for people with low vision: letters that
// are easily confused (I, l, 1) look different.
const readingFont = Atkinson_Hyperlegible_Next({
  subsets: ["latin", "latin-ext"],
  variable: "--font-reading",
});

export const viewport: Viewport = {
  themeColor: "#12305f",
  viewportFit: "cover",
};

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const { appName, appDescription } = getReadingMessages(lang);
  return {
    title: appName,
    description: appDescription,
    appleWebApp: { capable: true, title: appName, statusBarStyle: "black-translucent" },
    robots: { index: false, follow: false },
    referrer: "same-origin",
  };
}

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();

  return (
    <html lang={lang} className={`${readingFont.variable} antialiased`}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
