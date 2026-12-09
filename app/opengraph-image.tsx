import { ImageResponse } from "next/og";
export const alt = "MURIX – Your Music. One Link Away.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function Image() {
  return new ImageResponse(
    (<div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, color: "#eef0f3", background: "radial-gradient(circle at 50% -10%, rgba(200,255,46,0.22) 0%, #0a0b0d 65%)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
        <svg width="84" height="84" viewBox="0 0 40 40" fill="none"><rect width="40" height="40" rx="11" fill="#14161a" /><path d="M8.5 13C17 13 23 27 31.5 27" stroke="#e9ecef" strokeWidth="3.4" strokeLinecap="round" /><path d="M8.5 27C17 27 23 13 31.5 13" stroke="#c8ff2e" strokeWidth="3.4" strokeLinecap="round" /></svg>
        <div style={{ display: "flex", fontSize: 46, fontWeight: 800, letterSpacing: 8 }}>MURI<span style={{ color: "#c8ff2e" }}>X</span></div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", fontSize: 108, fontWeight: 800, lineHeight: 0.95, letterSpacing: -4 }}>
        <div style={{ display: "flex" }}>Your Music.</div><div style={{ display: "flex", color: "#c8ff2e" }}>One Link Away.</div>
      </div>
      <div style={{ display: "flex", fontSize: 28, color: "#9aa1ab" }}>Openly licensed music · verified · tagged MP3 in your browser</div>
    </div>), size);
}
