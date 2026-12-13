import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Noto_Sans_Gujarati } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const notoGujarati = Noto_Sans_Gujarati({
  variable: "--font-gujarati",
  subsets: ["gujarati"],
  weight: ["400", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "BAPS Rajkot • Mahant Swami Maharaj Vicharan (31 Dec – 18 Jan)",
  description:
    "Follow Param Pujya Mahant Swami Maharaj's Rajkot Vicharan across the BAPS Shri Swaminarayan Mandir campus, Kalawad Road, Rajkot.",
  openGraph: {
    title: "BAPS Rajkot • Mahant Swami Maharaj Vicharan (31 Dec – 18 Jan)",
    description:
      "Live map of Mahant Swami Maharaj's Rajkot Vicharan, 31 Dec – 18 Jan.",
    type: "website",
  },
};

// Edge-to-edge on notched phones (safe areas are padded in the app shell); the map
// handles its own pinch-zoom, so page zoom stays allowed for accessibility.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#130d19",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${notoGujarati.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
