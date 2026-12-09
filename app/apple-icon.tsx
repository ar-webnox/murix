import { ImageResponse } from "next/og";
export const size = { width: 180, height: 180 };
export const contentType = "image/png";
export default function AppleIcon() {
  return new ImageResponse(
    (<div style={{ width: "100%", height: "100%", display: "flex", background: "linear-gradient(145deg,#23262c,#0b0c0e)" }}>
      <svg width="180" height="180" viewBox="0 0 40 40" fill="none"><path d="M8.5 13C17 13 23 27 31.5 27" stroke="#e9ecef" strokeWidth="3.4" strokeLinecap="round" /><path d="M8.5 27C17 27 23 13 31.5 13" stroke="#c8ff2e" strokeWidth="3.4" strokeLinecap="round" /></svg>
    </div>), size);
}
