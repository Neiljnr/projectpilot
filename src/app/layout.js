import localFont from "next/font/local";
import "@fontsource-variable/jetbrains-mono";
import { siteUrl } from "../lib/site";
import "./globals.css";

const jakarta = localFont({
  src: "../../node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2",
  weight: "200 800",
  display: "swap",
  variable: "--jakarta"
});

export const metadata = {
  metadataBase: new URL(siteUrl),
  openGraph: { type: "website", siteName: "ProjectPilot", title: "ProjectPilot | Final-year project workspace", description: "Plan your research, draft chapters from your sources and export your manuscript." },
  twitter: { card: "summary", title: "ProjectPilot", description: "A final-year project workspace for Nigerian students." },
  title: "ProjectPilot | Final-Year Research & Academic Workspace",
  description: "Generate topic ideas, organise your sources and draft chapters with your department’s guidance in a research workspace for Nigerian students.",
  keywords: [
    "final year project",
    "academic research writing",
    "dissertation helper",
    "thesis writing platform",
    "project topic generator",
    "APA citation generator",
    "Nigerian university project"
  ],
  authors: [{ name: "ProjectPilot Academic AI" }],
};

export const viewport = {
  width: "device-width",
  initialScale: 1
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={jakarta.variable} suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
