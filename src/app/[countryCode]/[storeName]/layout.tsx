// src/app/[countryCode]/[storeName]/layout.tsx
import type { Metadata } from "next";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  buildTenantJsonLd,
  buildTenantMetadata,
} from "@/lib/seo/metadata";
import StoreLayoutClient from "./StoreLayoutClient";

interface StoreLayoutProps {
  children: React.ReactNode;
  params: Promise<{ countryCode: string; storeName: string }>;
}

const DEFAULT_ICON = "/favicon.ico";

const getStoreForMetadata = cache(async (storeName: string) => {
  // Admin client: this runs at request/render time before any user
  // session exists (and for crawlers), so it must bypass RLS the same
  // way the legacy getResellerByStoreName()/getStoreAsset() did.
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from("global_reseller_applications")
    .select("id, store_name, store_slug, logo_url, brand_color, country_code")
    .eq("store_slug", storeName)
    .eq("application_status", "active")
    .single();

  if (error || !data) return null;
  return data;
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ countryCode: string; storeName: string }>;
}): Promise<Metadata> {
  const { countryCode, storeName } = await params;
  const store = await getStoreForMetadata(storeName);

  // Tenant layer: the storefront advertises this store, its logo and its
  // country — not the platform brand.
  return buildTenantMetadata({
    countryCode: store?.country_code || countryCode,
    storeSlug: storeName,
    storeName: store?.store_name ?? null,
    logoUrl: store?.logo_url ?? null,
    brandColor: store?.brand_color ?? null,
  });
}

export default async function StoreLayout({
  children,
  params,
}: StoreLayoutProps) {
  const { countryCode, storeName } = await params;
  const store = await getStoreForMetadata(storeName);

  const storeJsonLd = buildTenantJsonLd({
    countryCode: store?.country_code || countryCode,
    storeSlug: storeName,
    storeName: store?.store_name ?? null,
    logoUrl: store?.logo_url ?? null,
    brandColor: store?.brand_color ?? null,
  });

  // Kept outside StoreLayoutClient: children of the client shell are streamed
  // late, and crawlers should see the store's structured data in the first
  // HTML response.
  return (
    <>
      <StoreLayoutClient countryCode={countryCode} storeName={storeName}>
        {children}
      </StoreLayoutClient>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(storeJsonLd) }}
      />
    </>
  );
}

// // src/app/[countryCode]/[storeName]/layout.tsx
// "use client";

// import { useEffect, useState,use } from "react";
// import { getCountryConfig } from "@/config/countries";
// import { CountryProvider } from "@/providers/CountryProvider";
// import { ThemeProvider } from "@/providers/ThemeProvider";
// import { useFavicon } from "@/hooks/common/useFavicon";
// import { createClient } from "@/lib/supabase/client";
// import "./store-theme.css";

// interface StoreLayoutProps {
//   children: React.ReactNode;
//   params: Promise<{ countryCode: string; storeName: string }>;
// }

// export default function StoreLayout({ children, params }: StoreLayoutProps) {
//   const { countryCode, storeName } = use(params);
//   const [config, setConfig] = useState<any>(null);
//   const [brandColor, setBrandColor] = useState<string>("#C98A54");
//   const [theme, setTheme] = useState<"light" | "dark">("light");
//   const [storeData, setStoreData] = useState<any>(null);

//   // Apply favicon
//   useFavicon(storeData?.application?.logo_url);

//   useEffect(() => {
//     const config = getCountryConfig(countryCode);
//     setConfig(config);

//     // Load brand color from localStorage
//     const savedBrandColor = localStorage.getItem("brandColor");
//     if (savedBrandColor) {
//       setBrandColor(savedBrandColor);
//     }

//     // Load theme preference
//     const savedTheme = localStorage.getItem("theme") as "light" | "dark" | null;
//     const systemTheme = window.matchMedia("(prefers-color-scheme: dark)")
//       .matches
//       ? "dark"
//       : "light";
//     setTheme(savedTheme || systemTheme);

//     // Apply storefront theme class to body
//     document.body.classList.add("storefront-theme");
//     document.body.setAttribute("data-theme", theme);

//     // Set brand color on root
//     document.documentElement.style.setProperty("--brand-color", brandColor);
//     document.documentElement.style.setProperty(
//       "--brand-color-rgb",
//       hexToRgb(brandColor),
//     );

//     // Fetch store data for favicon
//     const fetchStoreData = async () => {
//       try {
//         const supabase = createClient();
//         const { data, error } = await supabase
//           .from("global_reseller_applications")
//           .select("id, store_name, logo_url, brand_color")
//           .eq("store_slug", storeName)
//           .eq("application_status", "active")
//           .single();

//         if (!error && data) {
//           setStoreData({ application: data });
//           if (data.brand_color) {
//             setBrandColor(data.brand_color);
//           }
//         }
//       } catch (error) {
//         console.error("Error fetching store data:", error);
//       }
//     };

//     fetchStoreData();

//     return () => {
//       document.body.classList.remove("storefront-theme");
//       document.body.removeAttribute("data-theme");
//     };
//   }, [countryCode, brandColor, theme, storeName]);

//   const hexToRgb = (hex: string) => {
//     const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
//     if (!result) return "201, 138, 84";
//     const r = parseInt(result[1], 16);
//     const g = parseInt(result[2], 16);
//     const b = parseInt(result[3], 16);
//     return `${r}, ${g}, ${b}`;
//   };

//   if (!config) {
//     return (
//       <div
//         style={{
//           display: "flex",
//           alignItems: "center",
//           justifyContent: "center",
//           minHeight: "100vh",
//           background: "var(--bg)",
//         }}
//       >
//         <div
//           style={{
//             width: 40,
//             height: 40,
//             border: "4px solid var(--border)",
//             borderTop: "4px solid var(--brand-color)",
//             borderRadius: "50%",
//             animation: "spin 1s linear infinite",
//           }}
//         />
//         <style>{`
//           @keyframes spin {
//             to { transform: rotate(360deg); }
//           }
//         `}</style>
//       </div>
//     );
//   }

//   return (
//     <ThemeProvider brandColor={brandColor}>
//       <CountryProvider config={config}>
//         <div style={{ minHeight: "100vh", background: "var(--bg)" }}>
//           {children}
//         </div>
//       </CountryProvider>
//     </ThemeProvider>
//   );
// }
