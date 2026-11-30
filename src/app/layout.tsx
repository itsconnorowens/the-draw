import type { Metadata, Viewport } from "next";
import { Corben, Figtree } from "next/font/google";
import "./globals.css";

// Direction C: Corben for the wordmark, titles and headings; Figtree for everything else.
const corben = Corben({ variable: "--font-corben", weight: "700", subsets: ["latin"] });
const figtree = Figtree({ variable: "--font-figtree", weight: ["400", "500", "700"], subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "The Draw", template: "%s · The Draw" },
  description: "A gift exchange where you draw a name and get a few good clues instead of a wishlist.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

// Marigold, the entry screens' field colour.
export const viewport: Viewport = { themeColor: "#f4b42a" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${corben.variable} ${figtree.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
