import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

// A letter-mark rather than an attempted icon glyph — Satori (the renderer
// behind ImageResponse) supports a constrained CSS/JSX subset, and a bold
// monogram on the same indigo used everywhere else in the app renders
// reliably at every size, unlike a hand-drawn icon shape would.
export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#4f46e5",
          borderRadius: 7,
          color: "#ffffff",
          fontSize: 20,
          fontWeight: 700,
          fontFamily: "system-ui, sans-serif",
        }}
      >
        {BRAND.monogram}
      </div>
    ),
    { ...size },
  );
}
