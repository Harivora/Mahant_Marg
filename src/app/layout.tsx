import type { Metadata } from "next";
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
  title: "BAPS Rajkot • Utsav Express (31 Dec – 18 Jan)",
  description:
    "Interactive 2D Campus Railway Journey celebrating Param Pujya Mahant Swami Maharaj's Rajkot Vicharan at BAPS Shri Swaminarayan Mandir, Kalawad Road, Rajkot.",
  openGraph: {
    title: "BAPS Rajkot • Utsav Express (31 Dec – 18 Jan)",
    description:
      "Ride the 2D Heritage Utsav Train across BAPS Rajkot Mandir landmarks from Main Entry Gate to Sabha Khand, Main Mandir & Sant Niwas.",
    type: "website",
  },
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
