import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Apple touch icon — same mark as `icon.svg`, rasterized for home screens. */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f7f2e7",
          borderRadius: 36,
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
          }}
        >
          <div
            style={{
              fontSize: 110,
              fontFamily: "Georgia, 'Times New Roman', serif",
              fontWeight: 700,
              color: "#1b1915",
              lineHeight: 1,
              letterSpacing: "-0.04em",
            }}
          >
            H
          </div>
          <div
            style={{
              width: 22,
              height: 12,
              borderRadius: 6,
              background: "#b4472c",
            }}
          />
        </div>
      </div>
    ),
    { ...size },
  );
}
