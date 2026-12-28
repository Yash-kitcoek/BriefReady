import type { Metadata } from "next";
import { Caveat, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const sans = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"] });
const hand = Caveat({ variable: "--font-caveat", subsets: ["latin"], weight: "700", preload: false });

/** Runs before the first paint, so a dark page never flashes white. */
const applyTheme = `try{if(localStorage.getItem("briefready:theme")==="dark")document.documentElement.dataset.theme="dark"}catch{}`;

export const metadata: Metadata = {
  title: "BriefReady: see what a project request really says",
  description:
    "Paste a client request. See what is confirmed, what is unclear and what is missing, with the exact words behind each point.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${sans.variable} ${hand.variable} antialiased`}>
      <head><script dangerouslySetInnerHTML={{ __html: applyTheme }} /></head>
      <body>{children}</body>
    </html>
  );
}
