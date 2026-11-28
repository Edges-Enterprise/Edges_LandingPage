// src/lib/seo/metadata.ts
//
// Metadata is built in three layers, each overriding the one above it:
//   1. platform  — the Telcos brand, used when nothing more specific applies
//   2. country   — /<countryCode> routes (locale, geo, currency, hreflang)
//   3. tenant    — /<countryCode>/<storeSlug> storefronts and dashboards
// Every layer derives absolute URLs from the deployment's own base URL, so a
// preview, the production domain and a mirror each advertise themselves.
import type { Metadata } from "next";
import {
  COUNTRIES,
  SUPPORTED_COUNTRIES,
  getCountryConfig,
  getDefaultCountry,
} from "@/config/countries";

export const PLATFORM_NAME = "Telcos";
export const PLATFORM_TAGLINE = "Best Platform for Data Bundles & Airtime";
export const PLATFORM_DESCRIPTION =
  "Data bundles, discounted airtime, bill payments and exam pins across 20 African markets. Instant delivery and prices up to 60% cheaper.";
export const PLATFORM_TWITTER = "@edgesnetwork";
export const SUPPORT_EMAIL = "edgesnetwork@gmail.com";
export const SUPPORT_PHONE = "+2347057517841";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_APP_URL ?? "https://telcos.govt.hu"
).replace(/\/+$/, "");
export const SITE_ICON = "/icon.png";
export const SITE_OG_IMAGE = {
  url: "/og-image.png",
  width: 1200,
  height: 630,
  alt: `${PLATFORM_NAME} - data bundles, airtime and bill payments`,
};

const ROBOTS_PUBLIC: Metadata["robots"] = {
  index: true,
  follow: true,
  googleBot: {
    index: true,
    follow: true,
    "max-image-preview": "large",
    "max-snippet": -1,
    "max-video-preview": -1,
  },
};

const ROBOTS_PRIVATE: Metadata["robots"] = {
  index: false,
  follow: false,
  nocache: true,
  googleBot: { index: false, follow: false },
};

export const absoluteUrl = (path = "/") =>
  `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;

export const toOgLocale = (locale: string) => locale.replace("-", "_");

export const countryPath = (countryCode: string) =>
  `/${countryCode.toLowerCase()}`;

export const storePath = (countryCode: string, storeSlug: string) =>
  `/${countryCode.toLowerCase()}/${storeSlug}`;

export function titleCaseSlug(slug: string) {
  return slug
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

// hreflang map covering every supported market, so crawlers learn the country
// variants of the same page instead of treating them as duplicates.
export function hreflangAlternates(buildPath = countryPath) {
  const languages: Record<string, string> = {};
  for (const code of SUPPORTED_COUNTRIES) {
    const config = COUNTRIES[code];
    if (config) languages[config.locale] = buildPath(code);
  }
  languages["x-default"] = buildPath(getDefaultCountry());
  return languages;
}

export function buildPlatformMetadata(): Metadata {
  const config = getCountryConfig(getDefaultCountry());
  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: `${PLATFORM_NAME} - ${PLATFORM_TAGLINE}`,
      template: `%s | ${PLATFORM_NAME}`,
    },
    description: PLATFORM_DESCRIPTION,
    applicationName: PLATFORM_NAME,
    keywords: [
      PLATFORM_NAME,
      "cheap data bundles",
      "discounted airtime",
      "data reseller platform",
      "pay electricity bills",
      "cable TV subscription",
      "WAEC NECO pins",
      "Africa data reseller",
    ],
    authors: [{ name: PLATFORM_NAME, url: SITE_URL }],
    creator: PLATFORM_NAME,
    publisher: PLATFORM_NAME,
    category: "finance",
    manifest: "/manifest.json",
    alternates: {
      canonical: "/",
      languages: hreflangAlternates(),
    },
    robots: ROBOTS_PUBLIC,
    openGraph: {
      type: "website",
      locale: toOgLocale(config.locale),
      url: "/",
      siteName: PLATFORM_NAME,
      title: `${PLATFORM_NAME} - ${PLATFORM_TAGLINE}`,
      description: PLATFORM_DESCRIPTION,
      images: [SITE_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: `${PLATFORM_NAME} - ${PLATFORM_TAGLINE}`,
      description: PLATFORM_DESCRIPTION,
      images: [SITE_OG_IMAGE.url],
      site: PLATFORM_TWITTER,
      creator: PLATFORM_TWITTER,
    },
    appleWebApp: {
      capable: true,
      title: PLATFORM_NAME,
      statusBarStyle: "default",
    },
    formatDetection: { telephone: false },
    other: {
      "geo.region": config.code.toUpperCase(),
      "geo.country": config.name,
      "geo.placename": config.name,
      "DC.title": `${PLATFORM_NAME} - ${PLATFORM_TAGLINE}`,
      "DC.creator": PLATFORM_NAME,
      "DC.subject": "Data bundles, Airtime, Utility payments",
      "DC.description": PLATFORM_DESCRIPTION,
      classification: "Business",
      coverage: "Africa",
      distribution: "Global",
      rating: "General",
      contactphone: SUPPORT_PHONE,
      contactemail: SUPPORT_EMAIL,
    },
  };
}

export function buildCountryMetadata(countryCode: string): Metadata {
  const config = getCountryConfig(countryCode);
  const path = countryPath(config.code);
  const title = `${PLATFORM_NAME} ${config.name} - Data Bundles, Airtime & Bills`;
  const description = `Buy cheap data bundles, discounted airtime and pay electricity, cable TV and exam pin bills in ${config.name}. Instant delivery, secure payment in ${config.currency}.`;

  return {
    title: { absolute: title },
    description,
    alternates: {
      canonical: path,
      languages: hreflangAlternates(),
    },
    openGraph: {
      type: "website",
      locale: toOgLocale(config.locale),
      url: path,
      siteName: PLATFORM_NAME,
      title,
      description,
      images: [SITE_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [SITE_OG_IMAGE.url],
      site: PLATFORM_TWITTER,
      creator: PLATFORM_TWITTER,
    },
    other: {
      "geo.region": config.code.toUpperCase(),
      "geo.country": config.name,
      "geo.placename": config.name,
    },
  };
}

export interface TenantSeo {
  countryCode: string;
  storeSlug: string;
  storeName?: string | null;
  logoUrl?: string | null;
  brandColor?: string | null;
}

function tenantIdentity(tenant: TenantSeo) {
  const config = getCountryConfig(tenant.countryCode);
  const displayName =
    tenant.storeName?.trim() || titleCaseSlug(tenant.storeSlug) || PLATFORM_NAME;
  const path = storePath(config.code, tenant.storeSlug);
  return { config, displayName, path };
}

export function buildTenantMetadata(tenant: TenantSeo): Metadata {
  const { config, displayName, path } = tenantIdentity(tenant);
  const title = `${displayName} - Data Bundles & Airtime in ${config.name}`;
  const description = `${displayName} sells data bundles, airtime and bill payments in ${config.name} on ${PLATFORM_NAME}. Instant delivery, prices up to 60% cheaper.`;
  const icon = tenant.logoUrl ? absoluteUrl(tenant.logoUrl) : SITE_ICON;

  return {
    title: { absolute: title },
    description,
    keywords: [
      displayName,
      `data bundles ${config.name}`,
      `cheap data ${config.name}`,
      "discounted airtime",
      "bill payment",
    ],
    alternates: { canonical: path },
    robots: ROBOTS_PUBLIC,
    icons: {
      icon: [{ url: icon, sizes: "any" }],
      shortcut: icon,
      apple: icon,
    },
    openGraph: {
      type: "website",
      locale: toOgLocale(config.locale),
      url: path,
      siteName: displayName,
      title,
      description,
      images: [
        {
          url: absoluteUrl(`${path}/opengraph-image`),
          width: 1200,
          height: 630,
          alt: `${displayName} - data bundles and airtime in ${config.name}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [absoluteUrl(`${path}/opengraph-image`)],
    },
    other: {
      "geo.region": config.code.toUpperCase(),
      "geo.country": config.name,
      "geo.placename": config.name,
    },
  };
}

// Signed-in surfaces: the store name still shows in the tab title, but nothing
// in the console should be indexed.
export function buildPrivateMetadata(
  tenant: TenantSeo & { title?: string },
): Metadata {
  const { displayName } = tenantIdentity(tenant);
  const label = tenant.title ? `${tenant.title} - ${displayName}` : displayName;
  const icon = tenant.logoUrl ? absoluteUrl(tenant.logoUrl) : SITE_ICON;

  return {
    title: { absolute: `${label} | ${PLATFORM_NAME}` },
    description: `${displayName} ${tenant.title ?? "console"} on ${PLATFORM_NAME}.`,
    robots: ROBOTS_PRIVATE,
    icons: {
      icon: [{ url: icon, sizes: "any" }],
      shortcut: icon,
      apple: icon,
    },
  };
}

export function buildPlatformJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: PLATFORM_NAME,
        url: SITE_URL,
        description: PLATFORM_DESCRIPTION,
        logo: {
          "@type": "ImageObject",
          url: absoluteUrl(SITE_ICON),
          width: 512,
          height: 512,
        },
        image: absoluteUrl(SITE_OG_IMAGE.url),
        email: SUPPORT_EMAIL,
        telephone: SUPPORT_PHONE,
        areaServed: SUPPORTED_COUNTRIES.map((code) => ({
          "@type": "Country",
          name: COUNTRIES[code]?.name ?? code.toUpperCase(),
        })),
        knowsLanguage: Array.from(
          new Set(SUPPORTED_COUNTRIES.map((c) => COUNTRIES[c]?.locale).filter(Boolean)),
        ),
        sameAs: ["https://twitter.com/edgesnetwork"],
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: SITE_URL,
        name: PLATFORM_NAME,
        inLanguage: SUPPORTED_COUNTRIES.map((c) => COUNTRIES[c]?.locale).filter(
          Boolean,
        ),
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
    ],
  };
}

export function buildTenantJsonLd(tenant: TenantSeo) {
  const { config, displayName, path } = tenantIdentity(tenant);
  const url = absoluteUrl(path);
  return {
    "@context": "https://schema.org",
    "@type": "Store",
    "@id": `${url}#store`,
    name: displayName,
    url,
    description: `${displayName} sells data bundles, airtime and bill payments in ${config.name}.`,
    image: tenant.logoUrl ? absoluteUrl(tenant.logoUrl) : absoluteUrl(SITE_OG_IMAGE.url),
    logo: tenant.logoUrl ? absoluteUrl(tenant.logoUrl) : undefined,
    currenciesAccepted: config.currency,
    areaServed: { "@type": "Country", name: config.name },
    address: { "@type": "PostalAddress", addressCountry: config.code.toUpperCase() },
    brand: { "@type": "Brand", name: displayName, ...(tenant.brandColor ? { color: tenant.brandColor } : {}) },
    isPartOf: { "@id": `${SITE_URL}/#organization` },
  };
}

export function buildApplyMetadata(countryCode: string): Metadata {
  const config = getCountryConfig(countryCode);
  const path = `/${config.code}/apply`;
  const title = `Become a ${PLATFORM_NAME} reseller in ${config.name}`;
  const description = `Launch your own data, airtime and bill-payment storefront in ${config.name} on ${PLATFORM_NAME}. Your own brand and prices, ${config.currency} payouts, instant delivery.`;

  return {
    title: { absolute: title },
    description,
    alternates: {
      canonical: path,
      languages: hreflangAlternates((code) => `/${code}/apply`),
    },
    robots: ROBOTS_PUBLIC,
    openGraph: {
      type: "website",
      locale: toOgLocale(config.locale),
      url: path,
      siteName: PLATFORM_NAME,
      title,
      description,
      images: [SITE_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [SITE_OG_IMAGE.url],
      site: PLATFORM_TWITTER,
      creator: PLATFORM_TWITTER,
    },
    other: {
      "geo.region": config.code.toUpperCase(),
      "geo.country": config.name,
      "geo.placename": config.name,
    },
  };
}
