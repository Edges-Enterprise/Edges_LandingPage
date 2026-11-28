// app/layout.tsx
import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Geist, Geist_Mono } from "next/font/google";
import { getCountryConfig } from "@/config/countries";
import {
  buildPlatformJsonLd,
  buildPlatformMetadata,
} from "@/lib/seo/metadata";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const platformJsonLd = buildPlatformJsonLd();

// Platform defaults. Country routes and tenant storefronts override these with
// their own titles, locales, geo and structured data.
export const metadata: Metadata = buildPlatformMetadata();

export const viewport: Viewport = {
  themeColor: "#d7a77f",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const headersList = await headers();
  const countryCode = headersList.get("x-country") || "ng";
  const config = getCountryConfig(countryCode);

  return (
    <html lang={config.language.code} dir={config.language.direction}>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(platformJsonLd) }}
        />
      </body>
    </html>
  );
}
