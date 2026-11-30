// src/components/reseller/CountryFooter.tsx
"use client";

import Image from "next/image";
import { FaGooglePlay } from "react-icons/fa";
import { PLAY_STORE_URL } from "@/constants";
import { CountryConfig } from "@/config/countries";

interface CountryFooterProps {
  config: CountryConfig;
}

export default function CountryFooter({ config }: CountryFooterProps) {
  // Country-scoped, not the legacy global /privacy and /terms: those name the
  // Nigerian entity and publish a jurisdiction that does not apply here. The
  // routes live at src/app/[countryCode]/privacy and /terms.
  const base = `/${config.code}`;
  const footerLinks = [
    { label: "Privacy Policy", href: `${base}/privacy` },
    { label: "Terms of Service", href: `${base}/terms` },
    { label: "Contact", href: "/contact" },
  ];

  return (
    <footer
      style={{
        borderTop: "1px solid var(--border)",
        padding: "2.2rem 5%",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: "1rem",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div
          style={{
            width: 26,
            height: 26,
            borderRadius: 6,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Image
            src="/edgesnetworkicon.png"
            alt="Edges Network Logo"
            width={40}
            height={40}
          />
        </div>
        <span style={{ fontSize: "0.85rem", color: "var(--dim)" }}>
          © 2025 Edges Network. All rights reserved.
          <span style={{ marginLeft: "0.5rem", color: "var(--dim)" }}>
            {config.flag} {config.name}
          </span>
        </span>
      </div>
      <div
        style={{
          display: "flex",
          gap: "1.5rem",
          flexWrap: "wrap",
          alignItems: "center",
        }}
      >
        <a
          href={PLAY_STORE_URL}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            fontSize: "0.83rem",
            color: "var(--accent-lt)",
            textDecoration: "none",
            padding: "4px 12px",
            borderRadius: 100,
            border: "1px solid rgba(201,138,84,0.28)",
            background: "rgba(201,138,84,0.08)",
            transition: "background 0.2s, border-color 0.2s",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = "rgba(201,138,84,0.16)";
            e.currentTarget.style.borderColor = "rgba(201,138,84,0.45)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = "rgba(201,138,84,0.08)";
            e.currentTarget.style.borderColor = "rgba(201,138,84,0.28)";
          }}
        >
          <FaGooglePlay size={12} />
          Get it on Google Play
        </a>
        {footerLinks.map((l) => (
          <a
            key={l.label}
            href={l.href}
            style={{
              fontSize: "0.83rem",
              color: "var(--dim)",
              textDecoration: "none",
              transition: "color 0.2s",
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = "var(--muted)")}
            onMouseLeave={(e) => (e.currentTarget.style.color = "var(--dim)")}
          >
            {l.label}
          </a>
        ))}
      </div>
    </footer>
  );
}
