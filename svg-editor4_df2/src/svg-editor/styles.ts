import type { EditorTheme } from "./types"

export const getEditorTheme = (darkMode: boolean): EditorTheme =>
    darkMode
        ? {
              appBg: "#090d16",
              surface: "#111827",
              surfaceAlt: "#1e293b",
              surfaceHover: "#273549",
              border: "#1f2937",
              borderStrong: "#334155",
              text: "#f1f5f9",
              textMuted: "#94a3b8",
              textSubtle: "#64748b",
              workspaceBg: "#0b1120",
              workspaceDot: "#1e293b",
              inputBg: "#0f172a",
              inputBorder: "#334155",
              activeBg: "rgba(59, 130, 246, 0.18)",
              activeBorder: "#3b82f6",
              activeText: "#93c5fd",
          }
        : {
              appBg: "#f1f5f9",
              surface: "#ffffff",
              surfaceAlt: "#f8fafc",
              surfaceHover: "#f1f5f9",
              border: "#e2e8f0",
              borderStrong: "#cbd5e1",
              text: "#0f172a",
              textMuted: "#64748b",
              textSubtle: "#475569",
              workspaceBg: "#e2e8f0",
              workspaceDot: "#cbd5e1",
              inputBg: "#ffffff",
              inputBorder: "#cbd5e1",
              activeBg: "#eff6ff",
              activeBorder: "#3b82f6",
              activeText: "#1d4ed8",
          }

export const getToolBtnStyle = (
    t: EditorTheme,
    active = false,
    disabled = false,
): Record<string, string> => ({
    display: "inline-flex",
    "align-items": "center",
    gap: "5px",
    padding: "6px 10px",
    "font-size": "12px",
    "font-weight": active ? "600" : "500",
    "border-radius": "7px",
    border: active ? `1px solid ${t.activeBorder}` : `1px solid ${t.border}`,
    "background-color": disabled
        ? t.surfaceAlt
        : active
          ? t.activeBg
          : t.surface,
    color: disabled ? t.textSubtle : active ? t.activeText : t.text,
    cursor: disabled ? "not-allowed" : "pointer",
    "box-shadow": disabled ? "none" : "0 1px 2px rgba(0, 0, 0, 0.08)",
    transition: "all 0.15s ease",
    "white-space": "nowrap",
})

export const getSectionCardStyle = (
    t: EditorTheme,
): Record<string, string> => ({
    display: "flex",
    "flex-direction": "column",
    gap: "10px",
    padding: "12px",
    "background-color": t.surface,
    border: `1px solid ${t.border}`,
    "border-radius": "10px",
    "box-shadow": "0 1px 2px rgba(0, 0, 0, 0.08)",
})

export const getSectionTitleStyle = (
    t: EditorTheme,
): Record<string, string> => ({
    "font-size": "11px",
    "font-weight": "700",
    "letter-spacing": "0.05em",
    color: t.textMuted,
    "text-transform": "uppercase",
})

export const getInputStyle = (t: EditorTheme): Record<string, string> => ({
    padding: "5px 8px",
    "font-size": "12px",
    border: `1px solid ${t.inputBorder}`,
    "border-radius": "6px",
    "background-color": t.inputBg,
    color: t.text,
    outline: "none",
    width: "100%",
    "min-width": "0",
    "box-sizing": "border-box",
})
