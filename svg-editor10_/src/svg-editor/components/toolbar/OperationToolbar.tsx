import { For, Show } from "solid-js"
import type { EditorTheme, OrderDirection, SplitMode } from "../../types"

import {
 BG_PRESETS,
 MAX_ZOOM,
 MIN_ZOOM,
 PAGE_SIZE_OPTIONS,
} from "../../constants"
import { getInputStyle, getToolBtnStyle } from "../../styles"

export interface SubToolbarProps {
 theme: EditorTheme
 darkMode: boolean
 undoCount: number
 redoCount: number
 selectedIdsCount: number
 clipboardCount: number
 hasSelectedGroup: boolean
 hasSelectedCluster: boolean
 hasRemovableTarget: boolean
 removableCount: number
 snapEnabled: boolean
 gridSize: number
 zoom: number
 canvasBg: string
 pageSizeMode: "fixed" | "unbounded"
 canvasWidth: number
 canvasHeight: number
 replaceOnImport: boolean
 splitMode: SplitMode
 syncScroll: boolean

 onUndo: () => void
 onRedo: () => void
 onCopy: () => void
 onPaste: () => void
 onGroup: () => void
 onUngroup: () => void
 onCluster: () => void
 onUncluster: () => void
 onMoveOrder: (dir: OrderDirection) => void
 onBringSmallToFront: () => void
 onRemoveSelected: () => void
 onToggleSnap: () => void
 onChangeGridSize: (size: number) => void
 onZoomOut: () => void
 onZoomIn: () => void
 onResetZoom: () => void
 onChangeCanvasBg: (color: string) => void
 onChangePageSize: (width: number, height: number, label?: string) => void
 onSetUnboundedPageSize: () => void
 onToggleOrientation: () => void
 onToggleReplaceOnImport: (checked: boolean) => void
 onChangeSplitMode: (mode: SplitMode) => void
 onToggleSyncScroll: () => void
}

export default function SubToolbar(props: SubToolbarProps) {
 const btn = (active = false, disabled = false) =>
  getToolBtnStyle(props.theme, active, disabled)

 return (
  <div
   style={{
    display: "flex",
    "align-items": "center",
    "justify-content": "space-between",
    gap: "10px",
    padding: "7px 16px",
    "background-color": props.theme.surfaceAlt,
    "border-bottom": `1px solid ${props.theme.border}`,
    "font-size": "12px",
    "flex-wrap": "wrap",
   }}
  >
   <div
    style={{
     display: "flex",
     "align-items": "center",
     gap: "6px",
     "flex-wrap": "wrap",
    }}
   >
    <button
     style={btn(false, props.undoCount === 0)}
     onClick={props.onUndo}
     disabled={props.undoCount === 0}
     title="元に戻す (Ctrl/Cmd+Z)"
    >
     ↶ 戻す ({props.undoCount})
    </button>
    <button
     style={btn(false, props.redoCount === 0)}
     onClick={props.onRedo}
     disabled={props.redoCount === 0}
     title="やり直す (Ctrl/Cmd+Shift+Z)"
    >
     ↷ やり直し ({props.redoCount})
    </button>

    <span style={{ color: props.theme.borderStrong }}>|</span>

    <button
     style={btn(false, props.selectedIdsCount === 0)}
     onClick={props.onCopy}
     disabled={props.selectedIdsCount === 0}
    >
     コピー
    </button>
    <button
     style={btn(false, props.clipboardCount === 0)}
     onClick={props.onPaste}
     disabled={props.clipboardCount === 0}
    >
     ペースト ({props.clipboardCount})
    </button>

    <span style={{ color: props.theme.borderStrong }}>|</span>

    <button
     style={btn(props.selectedIdsCount >= 2, props.selectedIdsCount < 2)}
     onClick={props.onGroup}
     disabled={props.selectedIdsCount < 2}
    >
     グループ化
    </button>
    <button
     style={btn(props.hasSelectedGroup, !props.hasSelectedGroup)}
     onClick={props.onUngroup}
     disabled={!props.hasSelectedGroup}
    >
     解除
    </button>

    <span style={{ color: props.theme.borderStrong }}>|</span>

    <button
     style={btn(
      props.selectedIdsCount >= 1 && !props.hasSelectedCluster,
      props.selectedIdsCount === 0,
     )}
     onClick={props.onCluster}
     disabled={props.selectedIdsCount === 0}
     title="選択した図形をクラスタ枠で囲む"
    >
     クラスタ化
    </button>
    <button
     style={btn(props.hasSelectedCluster, !props.hasSelectedCluster)}
     onClick={props.onUncluster}
     disabled={!props.hasSelectedCluster}
     title="クラスタ枠のみ解除（内包図形は維持）"
    >
     枠解除
    </button>

    <span style={{ color: props.theme.borderStrong }}>|</span>

    <button
     style={btn(false, props.selectedIdsCount === 0)}
     onClick={() => props.onMoveOrder("front")}
     disabled={props.selectedIdsCount === 0}
     title="最前面へ"
    >
     最前面
    </button>
    <button
     style={btn(false, props.selectedIdsCount === 0)}
     onClick={() => props.onMoveOrder("forward")}
     disabled={props.selectedIdsCount === 0}
     title="前面へ"
    >
     前面
    </button>
    <button
     style={btn(false, props.selectedIdsCount === 0)}
     onClick={() => props.onMoveOrder("backward")}
     disabled={props.selectedIdsCount === 0}
     title="背面へ"
    >
     背面
    </button>
    <button
     style={btn(false, props.selectedIdsCount === 0)}
     onClick={() => props.onMoveOrder("back")}
     disabled={props.selectedIdsCount === 0}
     title="最背面へ"
    >
     最背面
    </button>
    <button
     style={btn()}
     onClick={props.onBringSmallToFront}
     title="小さい図形を前面に自動配置"
    >
     小図形を前へ
    </button>

    <span style={{ color: props.theme.borderStrong }}>|</span>

    <button
     style={{
      ...btn(false, !props.hasRemovableTarget),
      color: props.hasRemovableTarget ? "#ef4444" : props.theme.textSubtle,
      "border-color": props.hasRemovableTarget
       ? props.darkMode
         ? "#7f1d1d"
         : "#fecaca"
       : props.theme.border,
     }}
     onClick={props.onRemoveSelected}
     disabled={!props.hasRemovableTarget}
    >
     削除 ({props.removableCount})
    </button>
   </div>
   {/* 右側コントロール群 */}
   <div
    style={{
     display: "flex",
     "flex-direction": "row",
     "align-items": "center",
     "flex-wrap": "wrap",
     gap: "8px",
    }}
   >
    <div
     style={{
      display: "inline-flex",
      "align-items": "center",
      gap: "4px",
      "flex-shrink": "0",
     }}
    >
     <select
      value={
       props.pageSizeMode === "unbounded"
        ? "unbounded"
        : `${props.canvasWidth}x${props.canvasHeight}`
      }
      onChange={(e) => {
       const val = e.currentTarget.value
       if (val === "unbounded") {
        props.onSetUnboundedPageSize()
        return
       }
       const [w, h] = val.split("x").map(Number)
       const found = PAGE_SIZE_OPTIONS.find(
        (o) => o.mode === "fixed" && o.width === w && o.height === h,
       )
       if (w && h) props.onChangePageSize(w, h, found?.label)
      }}
      style={{
       ...getInputStyle(props.theme),
       width: "auto",
       "min-width": "155px",
      }}
      title="ページサイズ (指定なし / A4 / A3)"
     >
      <For each={PAGE_SIZE_OPTIONS}>
       {(opt) => (
        <option
         value={
          opt.mode === "unbounded" ? "unbounded" : `${opt.width}x${opt.height}`
         }
        >
         {opt.label}
        </option>
       )}
      </For>
     </select>

     <button
      type="button"
      style={btn(false, props.pageSizeMode === "unbounded")}
      disabled={props.pageSizeMode === "unbounded"}
      onClick={props.onToggleOrientation}
      title={
       props.pageSizeMode === "unbounded"
        ? "フリーサイズモードでは縦横切替は不要です"
        : "縦向き / 横向きを切り替え"
      }
     >
      {props.canvasWidth >= props.canvasHeight ? "▭ 横" : "▯ 縦"}
     </button>
    </div>

    <button
     type="button"
     style={{ ...btn(props.snapEnabled), "flex-shrink": "0" }}
     onClick={props.onToggleSnap}
    >
     スナップ: {props.snapEnabled ? "ON" : "OFF"}
    </button>

    <select
     value={props.gridSize}
     onChange={(e) =>
      props.onChangeGridSize(Number(e.currentTarget.value) || 20)
     }
     style={{
      ...getInputStyle(props.theme),
      width: "auto",
      "min-width": "74px",
      "max-width": "max-content",
      "flex-shrink": "0",
     }}
     title="グリッド間隔"
    >
     <option value={10}>10px</option>
     <option value={20}>20px</option>
     <option value={40}>40px</option>
    </select>

    {/* ズームIN / OUT / 倍率リセット */}
    <div
     style={{
      display: "inline-flex",
      "flex-direction": "row",
      "align-items": "center",
      "flex-shrink": "0",
      gap: "4px",
      "background-color": props.theme.surface,
      border: `1px solid ${props.theme.border}`,
      "border-radius": "7px",
      padding: "3px 8px",
     }}
    >
     <button
      type="button"
      onClick={props.onZoomOut}
      disabled={props.zoom <= MIN_ZOOM}
      title="ズームアウト"
      style={{
       border: "none",
       background: "none",
       cursor: props.zoom <= MIN_ZOOM ? "not-allowed" : "pointer",
       "font-weight": "700",
       "font-size": "13px",
       padding: "0 4px",
       color:
        props.zoom <= MIN_ZOOM ? props.theme.textSubtle : props.theme.text,
      }}
     >
      －
     </button>
     <span
      style={{
       "min-width": "42px",
       "text-align": "center",
       "font-weight": "600",
       "font-size": "11px",
       color: props.theme.text,
      }}
     >
      {Math.round(props.zoom * 100)}%
     </span>
     <button
      type="button"
      onClick={props.onZoomIn}
      disabled={props.zoom >= MAX_ZOOM}
      title="ズームイン"
      style={{
       border: "none",
       background: "none",
       cursor: props.zoom >= MAX_ZOOM ? "not-allowed" : "pointer",
       "font-weight": "700",
       "font-size": "13px",
       padding: "0 4px",
       color:
        props.zoom >= MAX_ZOOM ? props.theme.textSubtle : props.theme.text,
      }}
     >
      ＋
     </button>
     <button
      type="button"
      onClick={props.onResetZoom}
      disabled={props.zoom === 1}
      title="100%に戻す"
      style={{
       border: "none",
       background: "none",
       cursor: props.zoom === 1 ? "not-allowed" : "pointer",
       "font-size": "11px",
       padding: "0 2px",
       color: props.zoom === 1 ? props.theme.textSubtle : props.theme.textMuted,
      }}
     >
      100%
     </button>
    </div>

    {/* 分割表示切替ボタン群 */}
    <div
     style={{
      display: "inline-flex",
      "align-items": "center",
      gap: "2px",
      "background-color": props.theme.surface,
      border: `1px solid ${props.theme.border}`,
      "border-radius": "7px",
      padding: "2px",
      "flex-shrink": "0",
     }}
     title="キャンバス分割表示"
    >
     <button
      type="button"
      onClick={() => props.onChangeSplitMode("single")}
      style={{
       ...btn(props.splitMode === "single"),
       border: "none",
       padding: "3px 7px",
       "box-shadow": "none",
      }}
      title="単一表示"
     >
      ▢ 単一
     </button>
     <button
      type="button"
      onClick={() => props.onChangeSplitMode("vertical")}
      style={{
       ...btn(props.splitMode === "vertical"),
       border: "none",
       padding: "3px 7px",
       "box-shadow": "none",
      }}
      title="垂直分割（左右2画面）"
     >
      ◫ 左右
     </button>
     <button
      type="button"
      onClick={() => props.onChangeSplitMode("horizontal")}
      style={{
       ...btn(props.splitMode === "horizontal"),
       border: "none",
       padding: "3px 7px",
       "box-shadow": "none",
      }}
      title="水平分割（上下2画面）"
     >
      ⊟ 上下
     </button>
    </div>

    <Show when={props.splitMode !== "single"}>
     <button
      type="button"
      onClick={props.onToggleSyncScroll}
      style={{ ...btn(props.syncScroll), "flex-shrink": "0" }}
      title={
       props.splitMode === "vertical"
        ? "左右ペインの垂直（上下）スクロールを同期"
        : "上下ペインの水平（左右）スクロールを同期"
      }
     >
      {props.syncScroll
       ? props.splitMode === "vertical"
         ? "🔒 縦スクロール同期"
         : "🔒 横スクロール同期"
       : "🔓 スクロール独立"}
     </button>
    </Show>

    <div
     style={{
      display: "inline-flex",
      "flex-direction": "row",
      "align-items": "center",
      "flex-shrink": "0",
      gap: "4px",
     }}
    >
     <input
      type="color"
      value={props.canvasBg}
      onInput={(e) => props.onChangeCanvasBg(e.currentTarget.value)}
      title="キャンバス背景色"
      style={{
       width: "24px",
       height: "24px",
       border: `1px solid ${props.theme.inputBorder}`,
       "border-radius": "5px",
       padding: 0,
       cursor: "pointer",
       "flex-shrink": "0",
      }}
     />
     <For each={BG_PRESETS}>
      {(preset) => (
       <button
        type="button"
        onClick={() => props.onChangeCanvasBg(preset.color)}
        style={{
         padding: "3px 7px",
         "font-size": "11px",
         "background-color": preset.color,
         color: preset.color === "#0f172a" ? "#ffffff" : "#1e293b",
         border:
          props.canvasBg.toLowerCase() === preset.color.toLowerCase()
           ? "2px solid #3b82f6"
           : "1px solid #94a3b8",
         "border-radius": "5px",
         cursor: "pointer",
         "white-space": "nowrap",
         "flex-shrink": "0",
        }}
       >
        {preset.label}
       </button>
      )}
     </For>
    </div>

    <label
     style={{
      display: "inline-flex",
      "flex-direction": "row",
      "align-items": "center",
      "flex-shrink": "0",
      gap: "4px",
      "font-size": "11px",
      color: props.theme.textMuted,
      "white-space": "nowrap",
     }}
    >
     <input
      type="checkbox"
      checked={props.replaceOnImport}
      onChange={(e) => props.onToggleReplaceOnImport(e.currentTarget.checked)}
     />
     読込時置換
    </label>
   </div>
  </div>
 )
}
