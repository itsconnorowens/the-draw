import { ImageResponse } from "next/og";

/*
 * The home-screen icon at 180px (2026-12-01 mock, "TabIcon"): the tab icon's tag on a marigold square
 * with a 40px radius and a 4px ink border. Drawn once at build time.
 */

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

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
          background: "#F4B42A",
          border: "4px solid #1A1712",
          borderRadius: 40,
        }}
      >
        <svg width={130} height={130} viewBox="0 0 64 64">
          <g transform="rotate(-24 32 32)">
            <path d="M6 32 L20 17 H54 a4 4 0 0 1 4 4 V43 a4 4 0 0 1 -4 4 H20 Z" fill="#1A1712" />
            <circle cx="25" cy="32" r="4.5" fill="#F4B42A" />
          </g>
        </svg>
      </div>
    ),
    { ...size },
  );
}
