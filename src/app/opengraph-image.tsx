import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          justifyContent: "center",
          padding: "80px 96px",
          background: "#f6f7f9",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 88,
            height: 88,
            borderRadius: 20,
            background: "#4f46e5",
            color: "#ffffff",
            fontSize: 44,
            fontWeight: 700,
          }}
        >
          {BRAND.monogram}
        </div>
        <div
          style={{
            marginTop: 40,
            fontSize: 68,
            fontWeight: 700,
            color: "#0f172a",
            letterSpacing: -1.5,
          }}
        >
          {BRAND.name}
        </div>
        <div
          style={{
            marginTop: 16,
            fontSize: 32,
            color: "#4f46e5",
            fontWeight: 600,
          }}
        >
          {BRAND.tagline}
        </div>
        <div
          style={{
            marginTop: 28,
            fontSize: 26,
            color: "#64748b",
            maxWidth: 920,
            lineHeight: 1.5,
          }}
        >
          Tailored resume, real ATS score, and a cover letter — free AI,
          unlimited runs.
        </div>
      </div>
    ),
    { ...size },
  );
}
