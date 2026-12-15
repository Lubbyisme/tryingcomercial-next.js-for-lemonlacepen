import { ImageResponse } from "next/og";

export const alt = "Lemonlacepen — lace, held to paper";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** 社交分享卡片：米色底 + 粉色拱形，与站内视觉语言保持一致 */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          background: "#FCF7F2",
          padding: "0 88px",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            right: 120,
            top: 70,
            width: 380,
            height: 490,
            display: "flex",
            borderRadius: "190px 190px 0 0",
            background:
              "linear-gradient(165deg, #F8E7EA 0%, #E0A4B4 55%, #C0778F 100%)",
          }}
        />
        <div style={{ display: "flex", flexDirection: "column", width: 620 }}>
          <div
            style={{
              display: "flex",
              fontSize: 24,
              letterSpacing: 8,
              color: "#8C4055",
              textTransform: "uppercase",
            }}
          >
            Small-batch atelier
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 26,
              fontSize: 88,
              lineHeight: 1.05,
              fontFamily: "serif",
              color: "#2A2226",
            }}
          >
            Lace, held to paper.
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 32,
              fontSize: 28,
              color: "#75666D",
            }}
          >
            Lemonlacepen · fabric-trimmed stationery
          </div>
        </div>
      </div>
    ),
    size
  );
}
