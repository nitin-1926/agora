import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const sans = Geist({ subsets: ["latin"], variable: "--font-sans" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" });

const description =
  "An open library of AI prompts, agent personas and rules files. Read them, run them, and fork them with credit to the original author.";

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: { default: "Agora: AI prompts to read, run and fork", template: "%s · Agora" },
  description,
  openGraph: { type: "website", siteName: "Agora", title: "AI prompts to read, run and fork", description },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f8f8" },
    { media: "(prefers-color-scheme: dark)", color: "#131516" },
  ],
};