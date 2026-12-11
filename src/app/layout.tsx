import type { Metadata, Viewport } from "next";
import { Corben, Figtree } from "next/font/google";
import { THEME_COLOR } from "@/lib/field";
import { siteUrl } from "@/lib/site";
import { PageViews } from "./analytics";
import { GoogleTag } from "./google-tag";
import "./globals.css";

// Direction C: Corben for the wordmark, titles and headings; Figtree for everything else.
const corben = Corben({ variable: "--font-corben", weight: "700", subsets: ["latin"] });
const figtree = Figtree({ variable: "--font-figtree", weight: ["400", "500", "700"], subsets: ["latin"] });

export const metadata: Metadata = {
  // Absolute URLs for the share card, from the same base as the links in emails.
  metadataBase: new URL(siteUrl("/")),
  title: { default: "The Draw", template: "%s · The Draw" },
  description: "A gift exchange where you draw a name and get a few good clues to go with it.",
  // Every page stays out of search unless it says otherwise: only the home page does, after the public
  // launch (src/lib/launch.ts).
  robots: { index: false, follow: false },
  referrer: "no-referrer",
  // Every link shows the large card (opengraph-image.tsx), never a thumbnail beside the title.
  openGraph: { siteName: "The Draw", type: "website", locale: "en_US" },
  twitter: { card: "summary_large_image" },
};

// The entry screens' field colour (pine). A person's own page picks its own (the
// draw's colour after the draw).
export const viewport: Viewport = { themeColor: THEME_COLOR.marigold };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${corben.variable} ${figtree.variable} h-full antialiased`}>
      <body className="min-h-full">
        {children}
        <PageViews />
        <GoogleTag />
      </body>
    </html>
  );
}
