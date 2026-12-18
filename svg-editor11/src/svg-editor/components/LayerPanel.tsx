import { createSignal, For, Show } from "solid-js"
import type {
 Connector,
 EditorLayer,
 EditorTheme,
 OrderDirection,
 Shape,
} from "../types"
import { getInputStyle, getSectionCardStyle, getToolBtnStyle } from "../styles"

export interface LayerPanelProps {
 theme: EditorTheme
 darkMode: boolean
 layers: EditorLayer[]
 activeLayerId: string
 shapes: Shape[]
 connectors: Connector[]
 selectedIds: string[]
 selectedConnectorId: string | null

 // レイヤー（親コンテナ）操作
 onSelectActiveLayer: (layerId: string) => void
 onAddLayer: () => void
 onRemoveLayer: (layerId: string) => void
 onToggleLayerVisibility: (layerId: string) => void
 onToggleLayerLock: (layerId: string) => void
 onRenameLayerContainer: (layerId: string, newName: string) => void
 onReorderLayerContainer: (sourceLayerId: string, targetLayerId: string) => void
 onSelectAllInLayer: (layerId: string) => void
 onMoveSelectedToLayer: (targetLayerId: string) => void

 // 図形（子要素）操作
 onSelectShape: (id: string, multi: boolean) => void
 onToggleShapeVisibility: (id: string) => void
 onToggleShapeLock: (id: string) => void
 onRenameShape: (id: string, newName: string) => void
 onMoveShapeToLayer: (
  sourceShapeId: string,
  targetLayerId: string,
  targetShapeId?: string,
 ) => void
 onMoveOrder: (direction: OrderDirection) => void

 // コネクタ（子要素）操作
 onSelectConnector: (connId: string) => void
 onToggleConnectorVisibility: (connId: string) => void
 onToggleConnectorLock: (connId: string) => void
 onRenameConnector: (connId: string, newLabel: string) => void
 onMoveConnectorToLayer: (connId: string, targetLayerId: string) => void
onShiftSelectedLayer: (step: 1 | -1) => void
}

const getShapeTypeIcon = (type: Shape["type"]): string => {
 switch (type) {
  case "rect":
   return "▭"
  case "ellipse":
   return "◯"
  case "diamond":
   return "◇"
  case "line":
   return "╱"
  case "text":
   return "T"
  case "group":
   return "❐"
  case "lane":
   return "▤"
  case "cluster":
   return "⬚"
  default:
   return "■"
 }
}

const getShapeDisplayName = (s: Shape, index: number): string => {
 if (s.type === "text" && s.text?.trim()) return s.text.trim()
 if (s.label?.trim()) return s.label.trim()
 const typeLabels: Record<Shape["type"], string> = {
  rect: "長方形",
  ellipse: "楕円",
  diamond: "ひし形",
  line: "線分",
  text: "テキスト",
  group: "グループ",
  lane: "スイムレーン",
  cluster: "クラスタ",
 }
 return `${typeLabels[s.type] || s.type} ${index + 1}`
}

const getConnectorDisplayName = (c: Connector, index: number): string => {
 if (c.label?.trim()) return c.label.trim()
 return `コネクタ ${index + 1}`
}

type DragPayload =
 | { kind: "layer"; id: string }
 | { kind: "shape"; id: string }
 | { kind: "connector"; id: string }
 | null
export default function LayerPanel(props: LayerPanelProps) {
 const [collapsedLayers, setCollapsedLayers] = createSignal<Set<string>>(
  new Set(),
 )
 const [expandedGroups, setExpandedGroups] = createSignal<Set<string>>(
  new Set(),
 )
 const [dragItem, setDragItem] = createSignal<DragPayload>(null)
 const [dropTargetKey, setDropTargetKey] = createSignal<string | null>(null)

 const [renamingKey, setRenamingKey] = createSignal<string | null>(null)
 const [draftName, setDraftName] = createSignal<string>("")

 // 上層レイヤーがリストの上に来るよう逆順表示
 const reversedLayers = () => [...props.layers].reverse()

 const getShapesInLayer = (layerId: string, isDefaultLayer: boolean) => {
  const validLayerIds = new Set(props.layers.map((l) => l.id))
  return props.shapes
   .filter((shape) => {
    if (shape.layerId && validLayerIds.has(shape.layerId)) {
     return shape.layerId === layerId
    }
    return isDefaultLayer
   })
   .reverse()
 }

 const getConnectorsInLayer = (layerId: string, isDefaultLayer: boolean) => {
  const validLayerIds = new Set(props.layers.map((l) => l.id))
  const shapeLayerMap = new Map<string, string>()
  for (const s of props.shapes) {
   if (s.layerId && validLayerIds.has(s.layerId)) {
    shapeLayerMap.set(s.id, s.layerId)
   }
  }
  return props.connectors
   .filter((conn) => {
    const resolvedLayerId =
     conn.layerId && validLayerIds.has(conn.layerId)
      ? conn.layerId
      : shapeLayerMap.get(conn.fromId)
    if (resolvedLayerId) {
     return resolvedLayerId === layerId
    }
    return isDefaultLayer
   })
   .reverse()
 }

 const toggleSetItem = (
  setter: (fn: (prev: Set<string>) => Set<string>) => void,
  id: string,
 ) => {
  setter((prev) => {
   const next = new Set(prev)
   if (next.has(id)) next.delete(id)
   else next.add(id)
   return next
  })
 }

 const commitRename = () => {
  const key = renamingKey()
  if (!key) return
  const trimmed = draftName().trim()
  if (key.startsWith("layer:")) {
   if (trimmed) props.onRenameLayerContainer(key.slice(6), trimmed)
  } else if (key.startsWith("shape:")) {
   if (trimmed) props.onRenameShape(key.slice(6), trimmed)
  } else if (key.startsWith("conn:")) {
   props.onRenameConnector(key.slice(5), trimmed)
  }
  setRenamingKey(null)
 }

 const iconBtnStyle = (
  active = false,
  muted = false,
 ): Record<string, string> => ({
  border: "none",
  background: active ? props.theme.activeBg : "transparent",
  color: muted
   ? props.theme.textSubtle
   : active
     ? props.theme.activeText
     : props.theme.textMuted,
  cursor: "pointer",
  padding: "2px 5px",
  "border-radius": "4px",
  "font-size": "12px",
  "line-height": "1",
  "flex-shrink": "0",
 })

 return (
  <div
   style={{
    display: "flex",
    "flex-direction": "column",
    gap: "10px",
    flex: 1,
    "min-height": 0,
   }}
  >
   {/* 上部：新規レイヤー追加 ＆ 選択要素の重なり順調整バー */}
   <div
    style={{
     ...getSectionCardStyle(props.theme),
     padding: "8px 10px",
     gap: "8px",
    }}
   >
    <div
     style={{
      display: "flex",
      "align-items": "center",
      "justify-content": "space-between",
      gap: "6px",
     }}
    >

     <div style={{ display: "flex", "align-items": "center", gap: "4px" }}>
      <button
       type="button"
       onClick={props.onAddLayer}
       style={{
        ...getToolBtnStyle(props.theme, true),
        padding: "4px 8px",
        "font-size": "11px",
       }}
       title="新しいレイヤーを追加"
      >
       ＋ レイヤー
      </button>

      <button
       type="button"
       disabled={
        props.layers.length <= 1 ||
        (props.selectedIds.length === 0 && !props.selectedConnectorId)
       }
       onClick={() => props.onShiftSelectedLayer(1)}
       title="選択要素を1つ上のレイヤーへ移動"
       style={iconBtnStyle(
        false,
        props.layers.length <= 1 ||
         (props.selectedIds.length === 0 && !props.selectedConnectorId),
       )}
      >
       ▲
      </button>
      <button
       type="button"
       disabled={
        props.layers.length <= 1 ||
        (props.selectedIds.length === 0 && !props.selectedConnectorId)
       }
       onClick={() => props.onShiftSelectedLayer(-1)}
       title="選択要素を1つ下のレイヤーへ移動"
       style={iconBtnStyle(
        false,
        props.layers.length <= 1 ||
         (props.selectedIds.length === 0 && !props.selectedConnectorId),
       )}
      >
       ▼
      </button>
     </div>

     <div style={{ display: "flex", gap: "2px" }}>
      <button
       type="button"
       disabled={props.selectedIds.length === 0}
       onClick={() => props.onMoveOrder("front")}
       title="選択要素を最前面へ"
       style={iconBtnStyle(false, props.selectedIds.length === 0)}
      >
       ⤒
      </button>
      <button
       type="button"
       disabled={props.selectedIds.length === 0}
       onClick={() => props.onMoveOrder("forward")}
       title="選択要素を1つ前面へ"
       style={iconBtnStyle(false, props.selectedIds.length === 0)}
      >
       ↑
      </button>
      <button
       type="button"
       disabled={props.selectedIds.length === 0}
       onClick={() => props.onMoveOrder("backward")}
       title="選択要素を1つ背面へ"
       style={iconBtnStyle(false, props.selectedIds.length === 0)}
      >
       ↓
      </button>
      <button
       type="button"
       disabled={props.selectedIds.length === 0}
       onClick={() => props.onMoveOrder("back")}
       title="選択要素を最背面へ"
       style={iconBtnStyle(false, props.selectedIds.length === 0)}
      >
       ⤓
      </button>
     </div>
    </div>

    {/* 複数図形選択中：指定レイヤーへ一括移動ボタン */}
    <Show when={props.selectedIds.length > 0 && props.layers.length > 1}>
     <button
      type="button"
      onClick={() => props.onMoveSelectedToLayer(props.activeLayerId)}
      style={{
       ...getToolBtnStyle(props.theme, false),
       width: "100%",
       "justify-content": "center",
       padding: "4px 8px",
       "font-size": "11px",
      }}
     >
      選択中の {props.selectedIds.length} 要素をアクティブレイヤーへ移動
     </button>
    </Show>
   </div>

   {/* レイヤー（親）＞ 図形・コネクタ（子）の2階層ツリー */}
   <div
    style={{
     ...getSectionCardStyle(props.theme),
     padding: "6px",
     gap: "6px",
     flex: 1,
     "overflow-y": "auto",
     "min-height": "200px",
    }}
   >
    <For each={reversedLayers()}>
     {(layer) => {
      const isDefaultLayer = () => props.layers[0]?.id === layer.id
      const isActiveLayer = () => props.activeLayerId === layer.id
      const isCollapsed = () => collapsedLayers().has(layer.id)
      const layerShapes = () => getShapesInLayer(layer.id, isDefaultLayer())
      const layerConnectors = () =>
       getConnectorsInLayer(layer.id, isDefaultLayer())
      const totalItemsCount = () =>
       layerShapes().length + layerConnectors().length
      const layerDropKey = () => `layer:${layer.id}`
      const isLayerDropTarget = () => dropTargetKey() === layerDropKey()
      const isRenamingLayer = () => renamingKey() === layerDropKey()

      return (
       <div
        style={{
         display: "flex",
         "flex-direction": "column",
         gap: "3px",
         "border-radius": "8px",
         border: isActiveLayer()
          ? `1px solid ${props.theme.activeBorder}`
          : `1px solid ${props.theme.border}`,
         "background-color": props.theme.surfaceAlt,
         padding: "4px",
        }}
       >
        {/* 親：レイヤーヘッダー行 */}
        <div
         draggable={!isRenamingLayer()}
         onDragStart={(e) => {
          setDragItem({ kind: "layer", id: layer.id })
          if (e.dataTransfer) {
           e.dataTransfer.effectAllowed = "move"
           e.dataTransfer.setData("text/plain", layerDropKey())
          }
         }}
         onDragOver={(e) => {
          e.preventDefault()
          const item = dragItem()
          if (!item) return
          if (item.kind === "layer" && item.id === layer.id) return
          setDropTargetKey(layerDropKey())
         }}
         onDragLeave={() => {
          if (dropTargetKey() === layerDropKey()) setDropTargetKey(null)
         }}
         onDrop={(e) => {
          e.preventDefault()
          const item = dragItem()
          setDragItem(null)
          setDropTargetKey(null)
          if (!item) return
          if (item.kind === "layer" && item.id !== layer.id) {
           props.onReorderLayerContainer(item.id, layer.id)
          } else if (item.kind === "shape") {
           props.onMoveShapeToLayer(item.id, layer.id)
          } else if (item.kind === "connector") {
           props.onMoveConnectorToLayer(item.id, layer.id)
          }
         }}
         onDragEnd={() => {
          setDragItem(null)
          setDropTargetKey(null)
         }}
         onClick={() => props.onSelectActiveLayer(layer.id)}
         onDblClick={() => {
          setRenamingKey(layerDropKey())
          setDraftName(layer.name)
         }}
         title="クリックでアクティブ化 / ドラッグで順序変更 / 要素・コネクタをドロップで移動 / ダブルクリックで名称変更"
         style={{
          display: "flex",
          "align-items": "center",
          gap: "4px",
          padding: "5px 6px",
          "border-radius": "6px",
          "font-size": "12px",
          cursor: "pointer",
          opacity: layer.visible ? 1 : 0.55,
          "background-color": isActiveLayer()
           ? props.theme.activeBg
           : props.theme.surface,
          outline: isLayerDropTarget() ? "2px dashed #3b82f6" : "none",
          color: isActiveLayer() ? props.theme.activeText : props.theme.text,
         }}
        >
         <button
          type="button"
          onClick={(e) => {
           e.stopPropagation()
           toggleSetItem(setCollapsedLayers, layer.id)
          }}
          style={{
           border: "none",
           background: "none",
           padding: 0,
           width: "14px",
           cursor: "pointer",
           color: props.theme.textMuted,
           "font-size": "10px",
           "flex-shrink": 0,
          }}
          title={isCollapsed() ? "レイヤーを展開" : "レイヤーを折りたたむ"}
         >
          {isCollapsed() ? "▸" : "▾"}
         </button>

         <span style={{ "font-size": "12px", "flex-shrink": 0 }}>🗂</span>

         <Show
          when={isRenamingLayer()}
          fallback={
           <span
            style={{
             flex: 1,
             overflow: "hidden",
             "text-overflow": "ellipsis",
             "white-space": "nowrap",
             "font-weight": "700",
             "text-decoration": layer.visible ? "none" : "line-through",
            }}
           >
            {layer.name}
            <span
             style={{
              "margin-left": "4px",
              "font-size": "10px",
              "font-weight": "500",
              color: props.theme.textMuted,
             }}
            >
             ({totalItemsCount()})
            </span>
           </span>
          }
         >
          <input
           type="text"
           autofocus
           value={draftName()}
           onClick={(e) => e.stopPropagation()}
           onInput={(e) => setDraftName(e.currentTarget.value)}
           onBlur={commitRename}
           onKeyDown={(e) => {
            if (e.key === "Enter") {
             e.preventDefault()
             commitRename()
            } else if (e.key === "Escape") {
             e.preventDefault()
             setRenamingKey(null)
            }
           }}
           style={{
            ...getInputStyle(props.theme),
            padding: "2px 5px",
            "font-size": "11px",
            flex: 1,
           }}
          />
         </Show>

         {/* レイヤー内全選択ボタン */}
         <button
          type="button"
          onClick={(e) => {
           e.stopPropagation()
           props.onSelectAllInLayer(layer.id)
          }}
          title="このレイヤー内の全要素を選択"
          style={iconBtnStyle(false, layerShapes().length === 0)}
          disabled={layerShapes().length === 0}
         >
          ⬚
         </button>

         {/* レイヤーロック */}
         <button
          type="button"
          onClick={(e) => {
           e.stopPropagation()
           props.onToggleLayerLock(layer.id)
          }}
          title={layer.locked ? "レイヤーのロック解除" : "レイヤーをロック"}
          style={iconBtnStyle(layer.locked, !layer.locked)}
         >
          {layer.locked ? "🔒" : "🔓"}
         </button>

         {/* レイヤー表示/非表示 */}
         <button
          type="button"
          onClick={(e) => {
           e.stopPropagation()
           props.onToggleLayerVisibility(layer.id)
          }}
          title={layer.visible ? "レイヤーを非表示" : "レイヤーを表示"}
          style={iconBtnStyle(layer.visible, !layer.visible)}
         >
          {layer.visible ? "👁" : "🙈"}
         </button>

         {/* レイヤー削除（最低1レイヤーは残す） */}
         <Show when={props.layers.length > 1}>
          <button
           type="button"
           onClick={(e) => {
            e.stopPropagation()
            props.onRemoveLayer(layer.id)
           }}
           title="レイヤーを削除（内包要素は他レイヤーへ移動）"
           style={{
            ...iconBtnStyle(false, false),
            color: "#ef4444",
           }}
          >
           ✕
          </button>
         </Show>
        </div>

        {/* 子：レイヤー内の図形・コネクタリスト */}
        <Show when={!isCollapsed()}>
         <div
          style={{
           "padding-left": "14px",
           display: "flex",
           "flex-direction": "column",
           gap: "2px",
          }}
         >
          <Show when={totalItemsCount() === 0}>
           <div
            style={{
             padding: "6px 8px",
             "font-size": "11px",
             color: props.theme.textSubtle,
             "font-style": "italic",
            }}
           >
            （要素なし - ここにドラッグで移動）
           </div>
          </Show>

          {/* 1. 図形要素リスト */}
          <For each={layerShapes()}>
           {(shape) => {
            const originalIndex = () =>
             Math.max(0, props.shapes.indexOf(shape))
            const isSelected = () => props.selectedIds.includes(shape.id)
            const isHidden = () => shape.visible === false || !layer.visible
            const isLocked = () => Boolean(shape.locked) || layer.locked
            const isGroup = () => shape.type === "group"
            const isExpanded = () => expandedGroups().has(shape.id)
            const shapeKey = () => `shape:${shape.id}`
            const isShapeDropTarget = () => dropTargetKey() === shapeKey()
            const isRenamingShape = () => renamingKey() === shapeKey()

            return (
             <div
              style={{
               display: "flex",
               "flex-direction": "column",
               gap: "2px",
              }}
             >
              <div
               draggable={!isRenamingShape()}
               onDragStart={(e) => {
                e.stopPropagation()
                setDragItem({ kind: "shape", id: shape.id })
                if (e.dataTransfer) {
                 e.dataTransfer.effectAllowed = "move"
                 e.dataTransfer.setData("text/plain", shapeKey())
                }
               }}
               onDragOver={(e) => {
                e.preventDefault()
                e.stopPropagation()
                const item = dragItem()
                if (item?.kind === "shape" && item.id !== shape.id) {
                 setDropTargetKey(shapeKey())
                }
               }}
               onDragLeave={() => {
                if (dropTargetKey() === shapeKey()) setDropTargetKey(null)
               }}
               onDrop={(e) => {
                e.preventDefault()
                e.stopPropagation()
                const item = dragItem()
                setDragItem(null)
                setDropTargetKey(null)
                if (item?.kind === "shape" && item.id !== shape.id) {
                 props.onMoveShapeToLayer(item.id, layer.id, shape.id)
                }
               }}
               onDragEnd={() => {
                setDragItem(null)
                setDropTargetKey(null)
               }}
               onClick={(e) => {
                e.stopPropagation()
                if (isRenamingShape()) return
                props.onSelectShape(
                 shape.id,
                 e.shiftKey || e.metaKey || e.ctrlKey,
                )
               }}
               onDblClick={(e) => {
                e.stopPropagation()
                if (shape.type === "line" || shape.type === "group") return
                setRenamingKey(shapeKey())
                setDraftName(getShapeDisplayName(shape, originalIndex()))
               }}
               title="クリックで選択 / ドラッグで順序・所属レイヤー変更 / ダブルクリックで名称変更"
               style={{
                display: "flex",
                "align-items": "center",
                gap: "5px",
                padding: "4px 6px",
                "border-radius": "5px",
                "font-size": "11.5px",
                cursor: "pointer",
                opacity: isHidden() ? 0.5 : 1,
                "background-color": isSelected()
                 ? props.theme.activeBg
                 : props.theme.surface,
                border: isSelected()
                 ? `1px solid ${props.theme.activeBorder}`
                 : `1px solid ${props.theme.border}`,
                "border-top": isShapeDropTarget()
                 ? "2px solid #3b82f6"
                 : isSelected()
                   ? `1px solid ${props.theme.activeBorder}`
                   : `1px solid ${props.theme.border}`,
                color: isSelected()
                 ? props.theme.activeText
                 : props.theme.text,
               }}
              >
               <Show
                when={isGroup()}
                fallback={
                 <span
                  style={{
                   width: "12px",
                   "text-align": "center",
                   color: props.theme.textSubtle,
                   "font-size": "9px",
                   "flex-shrink": 0,
                  }}
                 >
                  ⋮⋮
                 </span>
                }
               >
                <button
                 type="button"
                 onClick={(e) => {
                  e.stopPropagation()
                  toggleSetItem(setExpandedGroups, shape.id)
                 }}
                 style={{
                  border: "none",
                  background: "none",
                  padding: 0,
                  width: "12px",
                  cursor: "pointer",
                  color: props.theme.textMuted,
                  "font-size": "9px",
                  "flex-shrink": 0,
                 }}
                >
                 {isExpanded() ? "▾" : "▸"}
                </button>
               </Show>

               <span
                style={{
                 display: "inline-flex",
                 "align-items": "center",
                 "justify-content": "center",
                 width: "16px",
                 height: "16px",
                 "border-radius": "4px",
                 "background-color":
                  shape.type === "group" ? "#8b5cf6" : shape.fill || "#3b82f6",
                 color:
                  shape.fill?.toLowerCase() === "#ffffff"
                   ? "#0f172a"
                   : "#ffffff",
                 "font-size": "9px",
                 "font-weight": "700",
                 "flex-shrink": 0,
                }}
               >
                {getShapeTypeIcon(shape.type)}
               </span>

               <Show
                when={isRenamingShape()}
                fallback={
                 <span
                  style={{
                   flex: 1,
                   overflow: "hidden",
                   "text-overflow": "ellipsis",
                   "white-space": "nowrap",
                   "font-weight": isSelected() ? "600" : "400",
                   "text-decoration": isHidden() ? "line-through" : "none",
                  }}
                 >
                  {getShapeDisplayName(shape, originalIndex())}
                 </span>
                }
               >
                <input
                 type="text"
                 autofocus
                 value={draftName()}
                 onClick={(e) => e.stopPropagation()}
                 onInput={(e) => setDraftName(e.currentTarget.value)}
                 onBlur={commitRename}
                 onKeyDown={(e) => {
                  if (e.key === "Enter") {
                   e.preventDefault()
                   commitRename()
                  } else if (e.key === "Escape") {
                   e.preventDefault()
                   setRenamingKey(null)
                  }
                 }}
                 style={{
                  ...getInputStyle(props.theme),
                  padding: "2px 5px",
                  "font-size": "11px",
                  flex: 1,
                 }}
                />
               </Show>
               <button
                type="button"
                onClick={(e) => {
                 e.stopPropagation()
                 props.onToggleShapeLock(shape.id)
                }}
                title={isLocked() ? "ロック解除" : "ロックする"}
                style={iconBtnStyle(isLocked(), !isLocked())}
               >
                {isLocked() ? "🔒" : "🔓"}
               </button>

               <button
                type="button"
                onClick={(e) => {
                 e.stopPropagation()
                 props.onToggleShapeVisibility(shape.id)
                }}
                title={shape.visible === false ? "表示する" : "非表示にする"}
                style={iconBtnStyle(
                 shape.visible !== false,
                 shape.visible === false,
                )}
               >
                {shape.visible === false ? "🙈" : "👁"}
               </button>
              </div>

              {/* グループ子要素の表示 */}
              <Show when={isGroup() && isExpanded() && shape.children}>
               <div
                style={{
                 "padding-left": "16px",
                 display: "flex",
                 "flex-direction": "column",
                 gap: "2px",
                 "border-left": `1px dashed ${props.theme.borderStrong}`,
                 "margin-left": "8px",
                }}
               >
                <For each={[...(shape.children || [])].reverse()}>
                 {(child, cIdx) => (
                  <div
                   onClick={(e) => {
                    e.stopPropagation()
                    props.onSelectShape(shape.id, e.shiftKey)
                   }}
                   style={{
                    display: "flex",
                    "align-items": "center",
                    gap: "5px",
                    padding: "2px 6px",
                    "border-radius": "4px",
                    "font-size": "10.5px",
                    color: props.theme.textMuted,
                    "background-color": props.theme.surfaceAlt,
                    cursor: "pointer",
                   }}
                  >
                   <span>{getShapeTypeIcon(child.type)}</span>
                   <span
                    style={{
                     flex: 1,
                     overflow: "hidden",
                     "text-overflow": "ellipsis",
                     "white-space": "nowrap",
                    }}
                   >
                    {getShapeDisplayName(child, cIdx())}
                   </span>
                  </div>
                 )}
                </For>
               </div>
              </Show>
             </div>
            )
           }}
          </For>
          {/* 2. コネクタ要素リスト */}
          <For each={layerConnectors()}>
           {(conn) => {
            const originalIndex = () =>
             Math.max(0, props.connectors.indexOf(conn))
            const isSelected = () => props.selectedConnectorId === conn.id
            const isHidden = () => conn.visible === false || !layer.visible
            const isLocked = () => Boolean(conn.locked) || layer.locked
            const connKey = () => `conn:${conn.id}`
            const isRenamingConn = () => renamingKey() === connKey()

            return (
             <div
              draggable={!isRenamingConn()}
              onDragStart={(e) => {
               e.stopPropagation()
               setDragItem({ kind: "connector", id: conn.id })
               if (e.dataTransfer) {
                e.dataTransfer.effectAllowed = "move"
                e.dataTransfer.setData("text/plain", connKey())
               }
              }}
              onDragEnd={() => {
               setDragItem(null)
               setDropTargetKey(null)
              }}
              onClick={(e) => {
               e.stopPropagation()
               if (isRenamingConn()) return
               props.onSelectConnector(conn.id)
              }}
              onDblClick={(e) => {
               e.stopPropagation()
               setRenamingKey(connKey())
               setDraftName(conn.label || "")
              }}
              title="クリックで選択 / ドラッグで他レイヤーへ移動 / ダブルクリックでラベル編集"
              style={{
               display: "flex",
               "align-items": "center",
               gap: "5px",
               padding: "4px 6px",
               "border-radius": "5px",
               "font-size": "11.5px",
               cursor: "pointer",
               opacity: isHidden() ? 0.5 : 1,
               "background-color": isSelected()
                ? props.theme.activeBg
                : props.theme.surface,
               border: isSelected()
                ? `1px solid ${props.theme.activeBorder}`
                : `1px solid ${props.theme.border}`,
               color: isSelected() ? props.theme.activeText : props.theme.text,
              }}
             >
              <span
               style={{
                width: "12px",
                "text-align": "center",
                color: props.theme.textSubtle,
                "font-size": "9px",
                "flex-shrink": 0,
               }}
              >
               ⋮⋮
              </span>

              <span
               style={{
                display: "inline-flex",
                "align-items": "center",
                "justify-content": "center",
                width: "16px",
                height: "16px",
                "border-radius": "4px",
                "background-color": conn.stroke || "#64748b",
                color: "#ffffff",
                "font-size": "9px",
                "font-weight": "700",
                "flex-shrink": 0,
               }}
              >
               ☍
              </span>

              <Show
               when={isRenamingConn()}
               fallback={
                <span
                 style={{
                  flex: 1,
                  overflow: "hidden",
                  "text-overflow": "ellipsis",
                  "white-space": "nowrap",
                  "font-weight": isSelected() ? "600" : "400",
                  "text-decoration": isHidden() ? "line-through" : "none",
                 }}
                >
                 {getConnectorDisplayName(conn, originalIndex())}
                </span>
               }
              >
               <input
                type="text"
                autofocus
                value={draftName()}
                placeholder="ラベル..."
                onClick={(e) => e.stopPropagation()}
                onInput={(e) => setDraftName(e.currentTarget.value)}
                onBlur={commitRename}
                onKeyDown={(e) => {
                 if (e.key === "Enter") {
                  e.preventDefault()
                  commitRename()
                 } else if (e.key === "Escape") {
                  e.preventDefault()
                  setRenamingKey(null)
                 }
                }}
                style={{
                 ...getInputStyle(props.theme),
                 padding: "2px 5px",
                 "font-size": "11px",
                 flex: 1,
                }}
               />
              </Show>

              <button
               type="button"
               onClick={(e) => {
                e.stopPropagation()
                props.onToggleConnectorLock(conn.id)
               }}
               title={isLocked() ? "ロック解除" : "ロックする"}
               style={iconBtnStyle(isLocked(), !isLocked())}
              >
               {isLocked() ? "🔒" : "🔓"}
              </button>

              <button
               type="button"
               onClick={(e) => {
                e.stopPropagation()
                props.onToggleConnectorVisibility(conn.id)
               }}
               title={conn.visible === false ? "表示する" : "非表示にする"}
               style={iconBtnStyle(
                conn.visible !== false,
                conn.visible === false,
               )}
              >
               {conn.visible === false ? "🙈" : "👁"}
              </button>
             </div>
            )
           }}
          </For>
         </div>
        </Show>
       </div>
      )
     }}
    </For>
   </div>
  </div>
 )
}
