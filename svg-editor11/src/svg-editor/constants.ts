import type { PageSizeOption, ResizeCorner, ShapeBorderStyle } from "./types"

export const CANVAS_WIDTH = 680
export const CANVAS_HEIGHT = 460
export const LANE_HEADER_HEIGHT = 32
export const DEFAULT_LIGHT_CANVAS_BG = "#f8fafc"
export const DEFAULT_DARK_CANVAS_BG = "#0f172a"
export const DEFAULT_BORDER_COLOR = "#1e293b"
export const DEFAULT_BORDER_STYLE: ShapeBorderStyle = "solid"
export const DEFAULT_BORDER_WIDTH = 2
export const DEFAULT_GRADIENT_END = "#6366f1"
export const DEFAULT_GRADIENT_ANGLE = 135
export const DEFAULT_SHADOW_COLOR = "#0f172a"
export const DEFAULT_SHADOW_BLUR = 8
export const DEFAULT_SHADOW_OFFSET_X = 0
export const DEFAULT_SHADOW_OFFSET_Y = 4
export const PASTE_STEP = 20
export const MIN_SIZE = 10
export const MIN_ZOOM = 0.25
export const MAX_ZOOM = 3
export const ZOOM_STEP = 0.25
export const MAX_HISTORY = 50

export const COLOR_SWATCHES = [
 "#3b82f6",
 "#6366f1",
 "#8b5cf6",
 "#ec4899",
 "#ef4444",
 "#f59e0b",
 "#10b981",
 "#06b6d4",
 "#1e293b",
 "#ffffff",
]

export const BG_PRESETS = [
 { label: "スレート", color: "#f8fafc" },
 { label: "ホワイト", color: "#ffffff" },
 { label: "ウォーム", color: "#fefce8" },
 { label: "ダーク", color: "#0f172a" },
]

export const FONT_OPTIONS = [
 { label: "ゴシック (Sans)", value: "sans-serif" },
 { label: "明朝 (Serif)", value: "serif" },
 { label: "等幅 (Mono)", value: "monospace" },
 {
  label: "丸ゴシック風",
  value: "'Hiragino Maru Gothic ProN', 'Yu Gothic', sans-serif",
 },
]

export const RESIZE_CORNERS: { key: ResizeCorner; cursor: string }[] = [
 { key: "nw", cursor: "nwse-resize" },
 { key: "ne", cursor: "nesw-resize" },
 { key: "se", cursor: "nwse-resize" },
 { key: "sw", cursor: "nesw-resize" },
]

export const UNBOUNDED_CANVAS_MIN_WIDTH = 2400
export const UNBOUNDED_CANVAS_MIN_HEIGHT = 1800

// 96dpi 基準のページサイズ定義（先頭に「指定なし」モードを追加）
export const PAGE_SIZE_OPTIONS: PageSizeOption[] = [
 {
  key: "unbounded",
  label: "指定なし (フリーサイズ)",
  mode: "unbounded",
  width: UNBOUNDED_CANVAS_MIN_WIDTH,
  height: UNBOUNDED_CANVAS_MIN_HEIGHT,
 },
 {
  key: "default",
  label: "標準 (680×460)",
  mode: "fixed",
  width: 680,
  height: 460,
 },
 {
  key: "a4-landscape",
  label: "A4 横 (1123×794)",
  mode: "fixed",
  width: 1123,
  height: 794,
 },
 {
  key: "a4-portrait",
  label: "A4 縦 (794×1123)",
  mode: "fixed",
  width: 794,
  height: 1123,
 },
 {
  key: "a3-landscape",
  label: "A3 横 (1587×1123)",
  mode: "fixed",
  width: 1587,
  height: 1123,
 },
 {
  key: "a3-portrait",
  label: "A3 縦 (1123×1587)",
  mode: "fixed",
  width: 1123,
  height: 1587,
 },
]
