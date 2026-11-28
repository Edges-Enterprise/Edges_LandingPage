// app/layout.tsx
import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Geist, Geist_Mono } from "next/font/google";
import { getCountryConfig } from "@/config/countries";
import FeedbackProvider from "@/components/feedback/FeedbackProvider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// The site is served from more than one host (the production custom domain and
// the edges-network mirror), so absolute URLs in metadata derive from the
// deployment's own base URL rather than a hardcoded host.
const SITE_URL = (
  process.env.NEXT_PUBLIC_APP_URL ?? "https://edgesnetwork.k.vu"
).replace(/\/+$/, "");
const SITE_NAME = "Edges Network";
const TITLE = "Edges Network - Nigeria's #1 Platform for Data Bundles & Airtime";
const DESCRIPTION =
  "Get the best data bundles, discounted airtime, instant utility payments, and affordable WAEC/NECO pins. Save up to 60% with instant delivery.";
const OG_DESCRIPTION =
  "Save money on data bundles, airtime, and utility bills. Trusted by thousands of Nigerians for the best prices and instant delivery.";
const TWITTER_DESCRIPTION =
  "Get up to 60% discount on data bundles and airtime across all networks. Instant delivery guaranteed!";
const OG_IMAGE = {
  url: "/og-image.png",
  width: 1200,
  height: 630,
  alt: "Edges Network - data bundles, airtime and bill payments in Nigeria",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    "Edges Network",
    "cheap data Nigeria",
    "data bundles",
    "discounted airtime",
    "MTN data bundles",
    "Airtel data",
    "Glo data",
    "9mobile data",
    "utility payments",
    "electricity bills payment",
    "cable TV subscription",
    "WAEC pins",
    "NECO pins",
    "NABTEB pins",
  ],
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: "finance",
  manifest: "/manifest.json",
  alternates: {
    canonical: "/",
    languages: {
      "en-NG": "/",
      "x-default": "/",
    },
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_NG",
    url: "/",
    siteName: SITE_NAME,
    title: TITLE,
    description: OG_DESCRIPTION,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: TWITTER_DESCRIPTION,
    images: [OG_IMAGE],
    site: "@edges_network",
    creator: "@edges_network",
  },
  appleWebApp: {
    capable: true,
    title: SITE_NAME,
    statusBarStyle: "black-translucent",
  },
  formatDetection: { telephone: false },
  // Favicons come from the app/ file conventions (favicon.ico, icon.png,
  // apple-icon.png) so each gets the right type and size hints.
  other: {
    "geo.region": "NG",
    "geo.country": "Nigeria",
    "geo.placename": "Nigeria",
    "geo.position": "9.0820;8.6753",
    ICBM: "9.0820, 8.6753",
    "DC.title": TITLE,
    "DC.creator": SITE_NAME,
    "DC.subject": "Data bundles, Airtime, Utility payments",
    "DC.description": DESCRIPTION,
    classification: "Business",
    coverage: "Nigeria",
    distribution: "Global",
    rating: "General",
    contactphone: "+2347057517841",
    contactemail: "edgesnetwork@gmail.com",
  },
};

export const viewport: Viewport = {
  themeColor: "#d7a77f",
  colorScheme: "dark",
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      alternateName: "Edges Network Nigeria",
      url: SITE_URL,
      description:
        "Edges Network is a Nigerian platform for cheap data bundles, discounted airtime, utility bill payments, and educational pins, with instant delivery.",
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/icon-512.png`,
        width: 512,
        height: 512,
      },
      image: `${SITE_URL}/og-image.png`,
      telephone: "+2347057517841",
      email: "edgesnetwork@gmail.com",
      address: {
        "@type": "PostalAddress",
        addressCountry: "NG",
      },
      areaServed: {
        "@type": "Country",
        name: "Nigeria",
        sameAs: "https://www.wikidata.org/wiki/Q1033",
      },
      geo: {
        "@type": "GeoCoordinates",
        latitude: 9.082,
        longitude: 8.6753,
      },
      knowsLanguage: ["en-NG"],
      currenciesAccepted: "NGN",
      paymentAccepted: "Bank transfer, debit card, USSD",
      openingHoursSpecification: {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: [
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday",
          "Saturday",
          "Sunday",
        ],
        opens: "00:00",
        closes: "23:59",
      },
      sameAs: [
        "https://twitter.com/edges_network",
        "https://instagram.com/official_edgesnetwork",
        "https://tiktok.com/@edgesnetwork113",
      ],
      hasOfferCatalog: {
        "@type": "OfferCatalog",
        name: "Data Bundles and Airtime Services",
        itemListElement: [
          {
            "@type": "Offer",
            itemOffered: {
              "@type": "Service",
              name: "MTN Data Bundles",
              description: "Discounted MTN data plans with instant delivery",
              areaServed: "Nigeria",
            },
          },
          {
            "@type": "Offer",
            itemOffered: {
              "@type": "Service",
              name: "Airtel Data Bundles",
              description: "Cheap Airtel data bundles for all devices",
              areaServed: "Nigeria",
            },
          },
          {
            "@type": "Offer",
            itemOffered: {
              "@type": "Service",
              name: "Glo Data Bundles",
              description: "Cheap Glo data bundles for all devices",
              areaServed: "Nigeria",
            },
          },
          {
            "@type": "Offer",
            itemOffered: {
              "@type": "Service",
              name: "9Mobile Data Bundles",
              description: "Cheap 9Mobile data bundles for all devices",
              areaServed: "Nigeria",
            },
          },
          {
            "@type": "Offer",
            itemOffered: {
              "@type": "Service",
              name: "Discounted Airtime",
              description:
                "Airtime top-up at discounted rates for all networks",
              areaServed: "Nigeria",
            },
          },
        ],
      },
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      inLanguage: "en-NG",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
  ],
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
        <FeedbackProvider>{children}</FeedbackProvider>

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      </body>
    </html>
  );
}
