import type { Metadata } from "next";
import { Merriweather, Source_Sans_3 } from "next/font/google";
import { getSiteSettings } from "@/lib/site-settings";
import "./globals.css";

const headingFont = Merriweather({
  variable: "--font-heading",
  subsets: ["latin"],
  weight: ["400", "700", "900"],
});

const bodyFont = Source_Sans_3({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
});

function resolveMetadataBaseUrl(value: string) {
  try {
    return new URL(value);
  } catch {
    return new URL("https://example.org");
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const siteSettings = await getSiteSettings();

  return {
    metadataBase: resolveMetadataBaseUrl(siteSettings.metadataBaseUrl),
    title: {
      default: siteSettings.siteName,
      template: `%s | ${siteSettings.siteName}`,
    },
    description:
      "A Christ-centered digital home for prayer, Scripture, encouragement, and fellowship among believers.",
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${headingFont.variable} ${bodyFont.variable}`}>
      <body>{children}</body>
    </html>
  );
}
