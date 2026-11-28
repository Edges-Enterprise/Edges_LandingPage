// src/app/[countryCode]/layout.tsx
import type { Metadata } from "next";
import { getCountryConfig } from "@/config/countries";
import { buildCountryMetadata } from "@/lib/seo/metadata";
import { CountryProvider } from "@/providers/CountryProvider";
import "@/app/reseller.css";

interface CountryLayoutProps {
  children: React.ReactNode;
  params: Promise<{
    countryCode: string;
  }>;
}

// Country routes describe their own market (title, locale, geo, hreflang).
// Storefronts and the console override this with tenant-specific metadata.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ countryCode: string }>;
}): Promise<Metadata> {
  const { countryCode } = await params;
  return buildCountryMetadata(countryCode);
}

export default async function CountryLayout({
  children,
  params,
}: CountryLayoutProps) {
  const { countryCode } = await params;
  const config = getCountryConfig(countryCode);

  return (
    <CountryProvider config={config}>
      {/* ✅ No <html> or <body> tags - root layout handles these */}
      {children}
    </CountryProvider>
  );
}
