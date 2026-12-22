import { ImageResponse } from "next/og"
import { appConfig } from "@/lib/config"

// Default social preview for every page without its own image (1200x630), generated from the app name/description.
export const alt = appConfig.name
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          background: "linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)",
          color: "white",
        }}
      >
        <div style={{ fontSize: 84, fontWeight: 700 }}>{appConfig.name}</div>
        <div style={{ fontSize: 36, marginTop: 24, opacity: 0.85, maxWidth: 900 }}>{appConfig.description}</div>
      </div>
    ),
    size
  )
}
