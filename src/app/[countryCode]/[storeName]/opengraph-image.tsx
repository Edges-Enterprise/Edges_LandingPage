// src/app/[countryCode]/[storeName]/opengraph-image.tsx
//
// Social card per storefront: the store's own name and brand colour, in its
// own market. Rendered on demand and cached, so a reseller renaming their
// store updates every shared link without a deploy.
import { ImageResponse } from "next/og";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCountryConfig } from "@/config/countries";
import { PLATFORM_NAME, titleCaseSlug } from "@/lib/seo/metadata";

export const alt = "Storefront - data bundles, airtime and bill payments";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 3600;

async function getStore(storeSlug: string) {
  try {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from("global_reseller_applications")
      .select("store_name, brand_color")
      .eq("store_slug", storeSlug)
      .eq("application_status", "active")
      .maybeSingle();
    return data;
  } catch {
    return null;
  }
}

export default async function Image({
  params,
}: {
  params: Promise<{ countryCode: string; storeName: string }>;
}) {
  const { countryCode, storeName } = await params;
  const config = getCountryConfig(countryCode);
  const store = await getStore(storeName);
  const displayName = store?.store_name || titleCaseSlug(storeName);
  const accent = store?.brand_color || "#d7a77f";
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((word: string) => word.charAt(0))
    .join("")
    .toUpperCase();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "linear-gradient(135deg, #0b0b0e 0%, #14100c 100%)",
          color: "#f2f2f2",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 32 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 132,
              height: 132,
              borderRadius: 32,
              background: accent,
              color: "#120d08",
              fontSize: 56,
              fontWeight: 700,
            }}
          >
            {initials}
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 68, fontWeight: 700 }}>{displayName}</div>
            <div style={{ fontSize: 30, color: "#a9a9a9", marginTop: 10 }}>
              Data bundles · Airtime · Bills
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: `3px solid ${accent}`,
            paddingTop: 26,
          }}
        >
          <div style={{ fontSize: 30, color: "#d7d7d7" }}>
            {`${config.name} · Instant delivery`}
          </div>
          <div style={{ fontSize: 26, color: "#8a8a8a" }}>
            {`Powered by ${PLATFORM_NAME}`}
          </div>
        </div>
      </div>
    ),
    size,
  );
}
