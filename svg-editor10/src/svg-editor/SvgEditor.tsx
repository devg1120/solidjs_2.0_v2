import {
 createSignal,
 createStore,
 onCleanup,
 reconcile,
 snapshot,
} from "solid-js"
import type {
 AlignType,
 Bounds,
 Connector,
 DiagramPresetType,
 DragMode,
 EditorPage,
 HistorySnapshot,
 MarqueeBox,
 OrderDirection,
 ResizeCorner,
 ResizeSession,
 Shape,
 ShapeType,
 SplitMode,
} from "./types"
import {
 CANVAS_HEIGHT,
 CANVAS_WIDTH,
 DEFAULT_BORDER_COLOR,
 DEFAULT_BORDER_STYLE,
 DEFAULT_BORDER_WIDTH,
 DEFAULT_DARK_CANVAS_BG,
 DEFAULT_GRADIENT_ANGLE,
 DEFAULT_GRADIENT_END,
 DEFAULT_LIGHT_CANVAS_BG,
 LANE_HEADER_HEIGHT,
 MAX_HISTORY,
 MAX_ZOOM,
 MIN_SIZE,
 MIN_ZOOM,
 PASTE_STEP,
 UNBOUNDED_CANVAS_MIN_HEIGHT,
 UNBOUNDED_CANVAS_MIN_WIDTH,
 ZOOM_STEP,
} from "./constants"
import {
 cloneShapeWithNewIds,
 computeAutoCanvasSize,
 getHiddenShapeIdsByCollapsedLanes,
 getShapeArea,
 getShapeBounds,
 isIntersecting,
 scaleShapeToBounds,
 translateShape,
} from "./geometry"
import { createDiagramPreset } from "./presets"
import {
 generateSvgCode,
 parseJsonToPages,
 parseSvgToShapes,
} from "./serializer"
import { getEditorTheme } from "./styles"
import AppHeader from "./components/AppHeader"
//import Toolbar1 from "./components/Toolbar1"
import FileMenubar from "./components/toolbar/FileMenubar"
//import Toolbar2 from "./components/Toolbar2"
import ShapesMenubar from "./components/toolbar/ShapesMenubar"
import OperationToolbar from "./components/toolbar/OperationToolbar"
import CanvasStage from "./components/CanvasStage"
import InspectorPanel from "./components/InspectorPanel"
import SvgCodeModal from "./components/SvgCodeModal"

const INITIAL_SHAPES: Shape[] = [
 {
  id: "1",
  type: "rect",
  x: 60,
  y: 60,
  width: 160,
  height: 90,
  fill: "#3b82f6",
  fillType: "gradient",
  gradientEndColor: "#6366f1",
  gradientAngle: 135,
  cornerRadius: 14,
  opacity: 1,
  shadowEnabled: true,
  shadowColor: "#1e3a8a",
  shadowBlur: 8,
  shadowOffsetX: 0,
  shadowOffsetY: 4,
  label: "開始 / 入力",
  labelColor: "#ffffff",
  labelFontSize: 15,
  labelFontWeight: "bold",
  labelTextAlign: "middle",
  autoFitLabel: true,
 },
 {
  id: "2",
  type: "ellipse",
  x: 300,
  y: 70,
  width: 150,
  height: 90,
  fill: "#ec4899",
  fillType: "gradient",
  gradientEndColor: "#f59e0b",
  gradientAngle: 120,
  opacity: 1,
  shadowEnabled: true,
  shadowColor: "#831843",
  shadowBlur: 8,
  shadowOffsetX: 0,
  shadowOffsetY: 4,
  label: "処理ステップ",
  labelColor: "#ffffff",
  labelFontSize: 14,
  labelFontWeight: "bold",
  labelTextAlign: "middle",
  autoFitLabel: true,
 },
 {
  id: "3",
  type: "diamond",
  x: 420,
  y: 240,
  width: 130,
  height: 100,
  fill: "#8b5cf6",
  fillType: "solid",
  opacity: 0.95,
  borderEnabled: true,
  borderStyle: "double",
  borderColor: "#4c1d95",
  borderWidth: 3,
  shadowEnabled: true,
  shadowColor: "#3b0764",
  shadowBlur: 6,
  shadowOffsetX: 0,
  shadowOffsetY: 3,
  label: "分岐判定?",
  labelColor: "#ffffff",
  labelFontSize: 14,
  labelFontWeight: "bold",
  labelTextAlign: "middle",
  autoFitLabel: true,
 },
 {
  id: "4",
  type: "text",
  x: 70,
  y: 260,
  width: 0,
  height: 0,
  fill: "#3b82f6",
  text: "Modern SVG Studio",
  fontSize: 28,
  fontFamily: "sans-serif",
  fontWeight: "bold",
  fontStyle: "normal",
  textAlign: "start",
  opacity: 1,
 },
 {
  id: "5",
  type: "line",
  x: 480,
  y: 50,
  x2: 610,
  y2: 140,
  width: 0,
  height: 0,
  fill: "#06b6d4",
  strokeWidth: 4,
  opacity: 1,
 },
]

const INITIAL_CONNECTORS: Connector[] = [
 {
  id: "conn-1",
  fromId: "1",
  toId: "2",
  lineType: "curve",
  anchorMode: "edge",
  startEdgeEndType: "none",
  endEdgeEndType: "triangle",
  stroke: "#64748b",
  strokeWidth: 2,
  opacity: 1,
  label: "次へ",
  waypoint: null,
 },
]

interface EditorDocumentState {
 pages: EditorPage[]
 activePageId: string
}

const mutateShapeTranslate = (s: Shape, dx: number, dy: number) => {
 if (s.type === "line") {
  s.x += dx
  s.y += dy
  s.x2 = (s.x2 ?? s.x - dx + 100) + dx
  s.y2 = (s.y2 ?? s.y - dy) + dy
  return
 }
 if (s.type === "group" && s.children) {
  for (const child of s.children) {
   mutateShapeTranslate(child, dx, dy)
  }
  const b = getShapeBounds(s)
  s.x = b.minX
  s.y = b.minY
  s.width = b.maxX - b.minX
  s.height = b.maxY - b.minY
  return
 }
 s.x += dx
 s.y += dy
}

export default function SvgEditor() {
 const initialPageId = "page-1"
 const initialLayerId = "layer-1"

// SvgEditor() 内に以下を追加
const [splitMode, setSplitMode] = createSignal<SplitMode>("single")
const [activePane, setActivePane] = createSignal<"primary" | "secondary">("primary")
const [splitRatio, setSplitRatio] = createSignal<number>(0.5) // 0.2 〜 0.8
const [secondaryPageId, setSecondaryPageId] = createSignal<string>(initialPageId)
const [secondaryZoom, setSecondaryZoom] = createSignal<number>(1)

// ペインごとに SVGSVGElement を保持
const svgRefs: Record<"primary" | "secondary", SVGSVGElement | undefined> = {
  primary: undefined,
  secondary: undefined,
}
let splitContainerRef: HTMLDivElement | undefined

 const [doc, setDoc] = createStore<EditorDocumentState>({
  pages: [
   {
    id: initialPageId,
    name: "ページ 1",
    layers: [
     { id: initialLayerId, name: "レイヤー 1", visible: true, locked: false },
    ],
    activeLayerId: initialLayerId,
    shapes: structuredClone(INITIAL_SHAPES).map((s) => ({
     ...s,
     layerId: initialLayerId,
    })),
    //connectors: structuredClone(INITIAL_CONNECTORS),
    connectors: structuredClone(INITIAL_CONNECTORS).map((c) => ({
     ...c,
     layerId: initialLayerId,
    })),

    canvasBg: DEFAULT_LIGHT_CANVAS_BG,
    pageSizeMode: "unbounded",
    canvasWidth: UNBOUNDED_CANVAS_MIN_WIDTH,
    canvasHeight: UNBOUNDED_CANVAS_MIN_HEIGHT,
   },
  ],
  activePageId: initialPageId,
 })


 const [darkMode, setDarkMode] = createSignal<boolean>(false)
 const [undoStack, setUndoStack] = createSignal<HistorySnapshot[]>([])
 const [redoStack, setRedoStack] = createSignal<HistorySnapshot[]>([])

 const [selectedIds, setSelectedIds] = createSignal<string[]>(["1"])
 const [selectedConnectorId, setSelectedConnectorId] = createSignal<
  string | null
 >(null)
 const [editingShapeId, setEditingShapeId] = createSignal<string | null>(null)
 const [connectMode, setConnectMode] = createSignal<boolean>(false)
 const [connectSourceId, setConnectSourceId] = createSignal<string | null>(null)

 const [clipboardShapes, setClipboardShapes] = createSignal<Shape[]>([])
 const [pasteCount, setPasteCount] = createSignal<number>(0)

 const [snapEnabled, setSnapEnabled] = createSignal<boolean>(false)
 const [gridSize, setGridSize] = createSignal<number>(20)
 const [zoom, setZoom] = createSignal<number>(1)

 const [dragMode, setDragMode] = createSignal<DragMode>(null)
 const [activeEndpointId, setActiveEndpointId] = createSignal<string | null>(
  null,
 )
 const [activeWaypointConnId, setActiveWaypointConnId] = createSignal<
  string | null
 >(null)
 const [resizeSession, setResizeSession] = createSignal<ResizeSession | null>(
  null,
 )
 const [lastPointer, setLastPointer] = createSignal({ x: 0, y: 0 })
 const [marquee, setMarquee] = createSignal<MarqueeBox | null>(null)
 const [didMutateInDrag, setDidMutateInDrag] = createSignal<boolean>(false)

 const [replaceOnImport, setReplaceOnImport] = createSignal(true)
 const [statusMessage, setStatusMessage] = createSignal<string>("")
 const [showSvgModal, setShowSvgModal] = createSignal<boolean>(false)
 const [presetType, setPresetType] =
  createSignal<DiagramPresetType>("flowchart")

const [syncScroll, setSyncScroll] = createSignal<boolean>(false)

const scrollRefs: Record<"primary" | "secondary", HTMLDivElement | undefined> = {
  primary: undefined,
  secondary: undefined,
}
let isSyncingScroll = false

const handlePaneScroll = (sourcePane: "primary" | "secondary") => {
  const mode = splitMode()
  if (!syncScroll() || mode === "single" || isSyncingScroll) return
  const srcEl = scrollRefs[sourcePane]
  const targetPane = sourcePane === "primary" ? "secondary" : "primary"
  const dstEl = scrollRefs[targetPane]
  if (!srcEl || !dstEl) return

  isSyncingScroll = true

  if (mode === "vertical") {
    // 左右分割時：垂直スクロール（Y軸）のみ同期
    const maxSrcY = Math.max(1, srcEl.scrollHeight - srcEl.clientHeight)
    const ratioY = srcEl.scrollTop / maxSrcY
    const maxDstY = Math.max(0, dstEl.scrollHeight - dstEl.clientHeight)
    dstEl.scrollTop = ratioY * maxDstY
  } else if (mode === "horizontal") {
    // 上下分割時：水平スクロール（X軸）のみ同期
    const maxSrcX = Math.max(1, srcEl.scrollWidth - srcEl.clientWidth)
    const ratioX = srcEl.scrollLeft / maxSrcX
    const maxDstX = Math.max(0, dstEl.scrollWidth - dstEl.clientWidth)
    dstEl.scrollLeft = ratioX * maxDstX
  }

  requestAnimationFrame(() => {
    isSyncingScroll = false
  })
}


const handlePaneScroll_old = (sourcePane: "primary" | "secondary") => {
  if (!syncScroll() || splitMode() === "single" || isSyncingScroll) return
  const srcEl = scrollRefs[sourcePane]
  const targetPane = sourcePane === "primary" ? "secondary" : "primary"
  const dstEl = scrollRefs[targetPane]
  if (!srcEl || !dstEl) return

  isSyncingScroll = true
  // スクロール比率（%）で同期させるため、ズーム倍率が異なっていても同じ位置を追従する
  const maxSrcX = Math.max(1, srcEl.scrollWidth - srcEl.clientWidth)
  const maxSrcY = Math.max(1, srcEl.scrollHeight - srcEl.clientHeight)
  const ratioX = srcEl.scrollLeft / maxSrcX
  const ratioY = srcEl.scrollTop / maxSrcY

  const maxDstX = Math.max(0, dstEl.scrollWidth - dstEl.clientWidth)
  const maxDstY = Math.max(0, dstEl.scrollHeight - dstEl.clientHeight)
  dstEl.scrollLeft = ratioX * maxDstX
  dstEl.scrollTop = ratioY * maxDstY

  requestAnimationFrame(() => {
    isSyncingScroll = false
  })
}
/*
const duplicateSelectedToOtherPane = () => {
  if (splitMode() === "single") return
  const ids = selectedIds()
  if (ids.length === 0) return

  const srcPane = activePane()
  const dstPane = srcPane === "primary" ? "secondary" : "primary"
  const srcPageIdx = getPanePageIndex(srcPane)
  const dstPageIdx = getPanePageIndex(dstPane)

  const selectedSet = new Set(ids)
  const idMap = new Map<string, string>()
  const isSamePage = srcPageIdx === dstPageIdx
  const offset = isSamePage ? 30 : 0

  const clonedShapes = snapshot(doc.pages[srcPageIdx].shapes)
    .filter((s) => selectedSet.has(s.id))
    .map((s) => {
      const cloned = cloneShapeWithNewIds(s)
      idMap.set(s.id, cloned.id)
      return isSamePage ? translateShape(cloned, offset, offset) : cloned
    })

  if (clonedShapes.length === 0) return

  // 選択図形同士を結んでいたコネクタも一緒に複製する
  const clonedConnectors = snapshot(doc.pages[srcPageIdx].connectors)
    .filter((c) => selectedSet.has(c.fromId) && selectedSet.has(c.toId))
    .map((c) => ({
      ...structuredClone(c),
      id: crypto.randomUUID(),
      fromId: idMap.get(c.fromId)!,
      toId: idMap.get(c.toId)!,
      waypoint:
        c.waypoint && isSamePage
          ? { x: c.waypoint.x + offset, y: c.waypoint.y + offset }
          : c.waypoint,
    }))

  pushHistory()
  setDoc((draft) => {
    draft.pages[dstPageIdx].shapes.push(...clonedShapes)
    draft.pages[dstPageIdx].connectors.push(...clonedConnectors)
  })

  // 複製先ペインにフォーカスを移し、複製された図形を選択状態にする
  setActivePane(dstPane)
  setSelectedIds(clonedShapes.map((s) => s.id))
  setSelectedConnectorId(null)

  const dstPageName = doc.pages[dstPageIdx].name
  notify(`「${dstPageName}」へ ${clonedShapes.length} 件の要素を複製しました`)
}
*/

 const theme = () => getEditorTheme(darkMode())

 const notify = (msg: string) => {
  setStatusMessage(msg)
  setTimeout(() => {
   setStatusMessage((curr) => (curr === msg ? "" : curr))
  }, 3500)
 }

 const createSnapshot = (): HistorySnapshot => structuredClone(snapshot(doc))

 const pushHistory = () => {
  const snap = createSnapshot()
  setUndoStack((prev) => [...prev.slice(-(MAX_HISTORY - 1)), snap])
  setRedoStack([])
 }

 const restoreSnapshot = (snap: HistorySnapshot) => {
  const cloned = structuredClone(snap)
  setDoc((draft) => {
   reconcile(cloned.pages, "id")(draft.pages)
   draft.activePageId = cloned.activePageId
  })
  setSelectedIds([])
  setSelectedConnectorId(null)
  setEditingShapeId(null)
 }

 const undo = () => {
  const stack = undoStack()
  if (stack.length === 0) return
  const prevSnap = stack[stack.length - 1]
  const currentSnap = createSnapshot()
  setUndoStack(stack.slice(0, -1))
  setRedoStack((r) => [...r, currentSnap])
  restoreSnapshot(prevSnap)
  notify("操作を元に戻しました")
 }

 const redo = () => {
  const stack = redoStack()
  if (stack.length === 0) return
  const nextSnap = stack[stack.length - 1]
  const currentSnap = createSnapshot()
  setRedoStack(stack.slice(0, -1))
  setUndoStack((u) => [...u, currentSnap])
  restoreSnapshot(nextSnap)
  notify("操作をやり直しました")
 }

 // マルチページ操作
 const selectPage = (pageId: string) => {
  if (doc.activePageId === pageId) return
  if (!doc.pages.some((p) => p.id === pageId)) return
  setDoc((draft) => {
   draft.activePageId = pageId
  })
  setSelectedIds([])
  setSelectedConnectorId(null)
  setEditingShapeId(null)
  setConnectMode(false)
  setConnectSourceId(null)
 }

 const addPage = () => {
  pushHistory()
  const current = activePage()
  const newId = crypto.randomUUID()

  const defaultLayerId = crypto.randomUUID()
  const newPage: EditorPage = {
   id: newId,
   name: `ページ ${doc.pages.length + 1}`,
   layers: [
    { id: defaultLayerId, name: "レイヤー 1", visible: true, locked: false },
   ],
   activeLayerId: defaultLayerId,
   shapes: [],
   connectors: [],
   canvasBg: current.canvasBg,
   pageSizeMode: current.pageSizeMode,
   canvasWidth: current.canvasWidth,
   canvasHeight: current.canvasHeight,
  }


setDoc((draft) => {
  draft.pages.push(newPage)
  if (activePane() === "secondary") {
    setSecondaryPageId(newId)
  } else {
    draft.activePageId = newId
  }
})
  setSelectedIds([])
  setSelectedConnectorId(null)
  setEditingShapeId(null)
  notify(`「${newPage.name}」を追加しました`)
 }

 const duplicatePage = (pageId: string) => {

  const idx = doc.pages.findIndex((p) => p.id === pageId)
  if (idx === -1) return
  pushHistory()
  const src = snapshot(doc.pages[idx])
  const idMap = new Map<string, string>()
  const clonedShapes = src.shapes.map((s) => {
   const c = cloneShapeWithNewIds(s)
   idMap.set(s.id, c.id)
   return c
  })
  const clonedConnectors = src.connectors.map((c) => ({
   ...structuredClone(c),
   id: crypto.randomUUID(),
   fromId: idMap.get(c.fromId) ?? c.fromId,
   toId: idMap.get(c.toId) ?? c.toId,
  }))
  const newId = crypto.randomUUID()
  const duplicated: EditorPage = {
   id: newId,
   name: `${src.name} のコピー`,
   layers: structuredClone(src.layers),
   activeLayerId: src.activeLayerId,
   shapes: clonedShapes,
   connectors: clonedConnectors,
   canvasBg: src.canvasBg,
   pageSizeMode: src.pageSizeMode,
   canvasWidth: src.canvasWidth,
   canvasHeight: src.canvasHeight,
  }

setDoc((draft) => {
  draft.pages.splice(idx + 1, 0, duplicated)
  if (activePane() === "secondary") {
    setSecondaryPageId(newId)
  } else {
    draft.activePageId = newId
  }
})
  setSelectedIds([])
  setSelectedConnectorId(null)
  notify(`「${duplicated.name}」を作成しました`)
 }

 const renamePage = (pageId: string, newName: string) => {
  const idx = doc.pages.findIndex((p) => p.id === pageId)
  if (idx === -1 || doc.pages[idx].name === newName) return
  pushHistory()
  setDoc((draft) => {
   draft.pages[idx].name = newName
  })
 }

 const movePage = (pageId: string, direction: "left" | "right") => {
  const idx = doc.pages.findIndex((p) => p.id === pageId)
  if (idx === -1) return
  const targetIdx = direction === "left" ? idx - 1 : idx + 1
  if (targetIdx < 0 || targetIdx >= doc.pages.length) return
  pushHistory()
  setDoc((draft) => {
   const [moved] = draft.pages.splice(idx, 1)
   draft.pages.splice(targetIdx, 0, moved)
  })
 }

 const removePage = (pageId: string) => {
  if (doc.pages.length <= 1) return
  const idx = doc.pages.findIndex((p) => p.id === pageId)
  if (idx === -1) return
  pushHistory()
  const removedName = doc.pages[idx].name
  const nextIdx = idx > 0 ? idx - 1 : 0

// SvgEditor.tsx の removePage 関数内
setDoc((draft) => {
  draft.pages.splice(idx, 1)
  if (draft.activePageId === pageId) {
    draft.activePageId = draft.pages[nextIdx].id
  }
  if (secondaryPageId() === pageId) {
    setSecondaryPageId(draft.pages[nextIdx].id)
  }
})


  setSelectedIds([])
  setSelectedConnectorId(null)
  setEditingShapeId(null)
  notify(`「${removedName}」を削除しました`)
 }

 const changePageSize = (width: number, height: number, label?: string) => {
  const page = activePage()
  if (
   page.pageSizeMode === "fixed" &&
   page.canvasWidth === width &&
   page.canvasHeight === height
  ) {
   return
  }
  pushHistory()
  const pIdx = activePageIndex()
  setDoc((draft) => {
   draft.pages[pIdx].pageSizeMode = "fixed"
   draft.pages[pIdx].canvasWidth = width
   draft.pages[pIdx].canvasHeight = height
  })
  notify(
   label
    ? `ページサイズを「${label}」に変更しました`
    : `ページサイズを ${width}×${height}px に変更しました`,
  )
 }

 const setUnboundedPageSize = () => {
  const page = activePage()
  if (page.pageSizeMode === "unbounded") return
  pushHistory()
  const pIdx = activePageIndex()
  setDoc((draft) => {
   draft.pages[pIdx].pageSizeMode = "unbounded"
   draft.pages[pIdx].canvasWidth = Math.max(
    UNBOUNDED_CANVAS_MIN_WIDTH,
    draft.pages[pIdx].canvasWidth,
   )
   draft.pages[pIdx].canvasHeight = Math.max(
    UNBOUNDED_CANVAS_MIN_HEIGHT,
    draft.pages[pIdx].canvasHeight,
   )
  })
  notify("ページサイズを「指定なし (フリーサイズ)」に変更しました")
 }

 const togglePageOrientation = () => {
  const page = activePage()
  if (page.pageSizeMode === "unbounded") return
  const w = page.canvasWidth
  const h = page.canvasHeight
  changePageSize(h, w, h > w ? "縦向き (Portrait)" : "横向き (Landscape)")
 }

 const toggleDarkMode = () => {
  const next = !darkMode()
  setDarkMode(next)
  const pIdx = activePageIndex()
  const currentBg = activePage().canvasBg.toLowerCase()
  if (next && currentBg === DEFAULT_LIGHT_CANVAS_BG.toLowerCase()) {
   setDoc((draft) => {
    draft.pages[pIdx].canvasBg = DEFAULT_DARK_CANVAS_BG
   })
  } else if (!next && currentBg === DEFAULT_DARK_CANVAS_BG.toLowerCase()) {
   setDoc((draft) => {
    draft.pages[pIdx].canvasBg = DEFAULT_LIGHT_CANVAS_BG
   })
  }
  notify(next ? "ダークモードに切り替えました" : "ライトモードに切り替えました")
 }

// アクティブなペインのページインデックスを取得
const getPanePageIndex = (pane: "primary" | "secondary") => {
  const targetId = pane === "primary" ? doc.activePageId : secondaryPageId()
  const idx = doc.pages.findIndex((p) => p.id === targetId)
  return idx >= 0 ? idx : 0
}

// 現在操作中のペイン（primary / secondary）のページを返す
const activePageIndex = () => getPanePageIndex(activePane())
const activePage = () => doc.pages[activePageIndex()]

// 現在のアクティブペインのズーム値
const currentZoom = () =>
  activePane() === "primary" ? zoom() : secondaryZoom()

const zoomIn = () => {
  const updater = (z: number) =>
    Math.min(MAX_ZOOM, Math.round((z + ZOOM_STEP) * 100) / 100)
  activePane() === "primary" ? setZoom(updater) : setSecondaryZoom(updater)
}
const zoomOut = () => {
  const updater = (z: number) =>
    Math.max(MIN_ZOOM, Math.round((z - ZOOM_STEP) * 100) / 100)
  activePane() === "primary" ? setZoom(updater) : setSecondaryZoom(updater)
}
const resetZoom = () =>
  activePane() === "primary" ? setZoom(1) : setSecondaryZoom(1)

 const snapVal = (val: number) => {
  if (!snapEnabled()) return val
  const g = gridSize()
  return Math.round(val / g) * g
 }

 const singleSelectedShape = () => {
  const ids = selectedIds()
  if (ids.length !== 1) return null
  return activePage().shapes.find((s) => s.id === ids[0]) || null
 }

 const singleSelectedIndex = () => {
  const ids = selectedIds()
  if (ids.length !== 1) return -1
  return activePage().shapes.findIndex((s) => s.id === ids[0])
 }

 const selectedConnector = () => {
  const cid = selectedConnectorId()
  if (!cid) return null
  return activePage().connectors.find((c) => c.id === cid) || null
 }

 const editingShape = () => {
  const eid = editingShapeId()
  if (!eid) return null
  return activePage().shapes.find((s) => s.id === eid) || null
 }

 const hasSelectedGroup = () =>
  activePage().shapes.some(
   (s) => selectedIds().includes(s.id) && s.type === "group",
  )

 const hasSelectedCluster = () =>
  activePage().shapes.some(
   (s) => selectedIds().includes(s.id) && s.type === "cluster",
  )

const toSvgCoords = (clientX: number, clientY: number) => {
  const pane = activePane()
  const targetSvg = svgRefs[pane]
  if (!targetSvg) return { x: clientX, y: clientY }
  const rect = targetSvg.getBoundingClientRect()
  const page = doc.pages[getPanePageIndex(pane)]
  const paneZoom = pane === "primary" ? zoom() : secondaryZoom()
  const scaleX = rect.width > 0 ? rect.width / page.canvasWidth : paneZoom
  const scaleY = rect.height > 0 ? rect.height / page.canvasHeight : paneZoom
  return {
    x: (clientX - rect.left) / (scaleX || 1),
    y: (clientY - rect.top) / (scaleY || 1),
  }
}

// 現在アクティブなペインの「画面に見えている範囲（SVG座標系）」を取得
const getViewportCenterInSvg = () => {
  const pane = activePane()
  const scrollEl = scrollRefs[pane]
  const page = activePage()
  const z = currentZoom()

  if (!scrollEl) {
    return { x: 200, y: 150 }
  }

  const padding = page.pageSizeMode === "unbounded" ? 0 : 28
  // スクロール位置から表示領域の左上・中心をSVG座標系へ変換
  const visibleLeft = Math.max(0, (scrollEl.scrollLeft - padding) / z)
  const visibleTop = Math.max(0, (scrollEl.scrollTop - padding) / z)
  const visibleWidth = scrollEl.clientWidth / z
  const visibleHeight = scrollEl.clientHeight / z

  return {
    x: visibleLeft + visibleWidth / 2,
    y: visibleTop + visibleHeight / 2,
  }
}

// アクティブペインの現在見えている領域（ビューポート）の範囲と中心をSVG座標で取得
const getActiveViewportSvgInfo = () => {
  const pane = activePane()
  const scrollEl = scrollRefs[pane]
  const z = pane === "primary" ? zoom() : secondaryZoom()
  if (!scrollEl) {
    return { minX: 0, minY: 0, maxX: 680, maxY: 460, centerX: 340, centerY: 230 }
  }
  // 固定サイズモードのパディング(28px)を考慮
  const pad = activePage().pageSizeMode === "unbounded" ? 0 : 28
  const minX = Math.max(0, (scrollEl.scrollLeft - pad) / z)
  const minY = Math.max(0, (scrollEl.scrollTop - pad) / z)
  const maxX = minX + scrollEl.clientWidth / z
  const maxY = minY + scrollEl.clientHeight / z
  return {
    minX,
    minY,
    maxX,
    maxY,
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2,
  }
}

const handleSplitterPointerDown = (e: PointerEvent) => {
  e.preventDefault()
  const target = e.currentTarget as HTMLElement
  target.setPointerCapture(e.pointerId)

  const onMove = (moveEv: PointerEvent) => {
    if (!splitContainerRef) return
    const rect = splitContainerRef.getBoundingClientRect()
    const rawRatio =
      splitMode() === "vertical"
        ? (moveEv.clientX - rect.left) / rect.width
        : (moveEv.clientY - rect.top) / rect.height
    setSplitRatio(Math.min(0.8, Math.max(0.2, rawRatio)))
  }

  const onUp = () => {
    target.removeEventListener("pointermove", onMove)
    target.removeEventListener("pointerup", onUp)
  }

  target.addEventListener("pointermove", onMove)
  target.addEventListener("pointerup", onUp)
}
 /*
 const bringSmallShapesToFront = () => {
  if (activePage().shapes.length < 2) return
  pushHistory()
  const pIdx = activePageIndex()
  setDoc((draft) => {
   draft.pages[pIdx].shapes.sort((a, b) => {
    if (a.type === "lane" && b.type !== "lane") return -1
    if (b.type === "lane" && a.type !== "lane") return 1
    return getShapeArea(b) - getShapeArea(a)
   })
  })
  notify("スイムレーンを背面に、小さい図形を前面に整理しました")
 }
*/
 const bringSmallShapesToFront = () => {
  if (activePage().shapes.length < 2) return
  pushHistory()
  const pIdx = activePageIndex()
  setDoc((draft) => {
   draft.pages[pIdx].shapes.sort((a, b) => {
    const aContainer = a.type === "lane" || a.type === "cluster"
    const bContainer = b.type === "lane" || b.type === "cluster"
    if (aContainer && !bContainer) return -1
    if (bContainer && !aContainer) return 1
    return getShapeArea(b) - getShapeArea(a)
   })
  })
  notify("レーン・クラスタ枠を背面に、小さい図形を前面に整理しました")
 }

 const alignSelectedShapes = (mode: AlignType) => {
  const ids = selectedIds()
  if (ids.length < 2) return
  const targetShapes = activePage().shapes.filter((s) => ids.includes(s.id))
  if (targetShapes.length < 2) return

  pushHistory()
  const entries = targetShapes.map((s) => ({
   shape: s,
   bounds: getShapeBounds(s),
  }))
  const groupMinX = Math.min(...entries.map((e) => e.bounds.minX))
  const groupMaxX = Math.max(...entries.map((e) => e.bounds.maxX))
  const groupMinY = Math.min(...entries.map((e) => e.bounds.minY))
  const groupMaxY = Math.max(...entries.map((e) => e.bounds.maxY))
  const groupCenterX = (groupMinX + groupMaxX) / 2
  const groupCenterY = (groupMinY + groupMaxY) / 2

  const deltaMap = new Map<string, { dx: number; dy: number }>()

  if (mode === "distH" && entries.length >= 3) {
   const sorted = [...entries].sort((a, b) => a.bounds.minX - b.bounds.minX)
   const totalWidth = sorted.reduce(
    (acc, e) => acc + (e.bounds.maxX - e.bounds.minX),
    0,
   )
   const gap = (groupMaxX - groupMinX - totalWidth) / (sorted.length - 1)
   let cursor = groupMinX
   for (const item of sorted) {
    deltaMap.set(item.shape.id, {
     dx: cursor - item.bounds.minX,
     dy: 0,
    })
    cursor += item.bounds.maxX - item.bounds.minX + gap
   }
  } else if (mode === "distV" && entries.length >= 3) {
   const sorted = [...entries].sort((a, b) => a.bounds.minY - b.bounds.minY)
   const totalHeight = sorted.reduce(
    (acc, e) => acc + (e.bounds.maxY - e.bounds.minY),
    0,
   )
   const gap = (groupMaxY - groupMinY - totalHeight) / (sorted.length - 1)
   let cursor = groupMinY
   for (const item of sorted) {
    deltaMap.set(item.shape.id, {
     dx: 0,
     dy: cursor - item.bounds.minY,
    })
    cursor += item.bounds.maxY - item.bounds.minY + gap
   }
  } else {
   for (const { shape, bounds } of entries) {
    const w = bounds.maxX - bounds.minX
    const h = bounds.maxY - bounds.minY
    let dx = 0
    let dy = 0
    if (mode === "left") dx = groupMinX - bounds.minX
    if (mode === "centerX") dx = groupCenterX - (bounds.minX + w / 2)
    if (mode === "right") dx = groupMaxX - bounds.maxX
    if (mode === "top") dy = groupMinY - bounds.minY
    if (mode === "centerY") dy = groupCenterY - (bounds.minY + h / 2)
    if (mode === "bottom") dy = groupMaxY - bounds.maxY
    deltaMap.set(shape.id, { dx, dy })
   }
  }

  const pIdx = activePageIndex()
  setDoc((draft) => {
   for (const s of draft.pages[pIdx].shapes) {
    const d = deltaMap.get(s.id)
    if (d) mutateShapeTranslate(s, d.dx, d.dy)
   }
  })
  notify("選択要素を整列・配置しました")
 }
 const createConnector = (fromId: string, toId: string, label = "") => {
  if (fromId === toId) {
   notify("同じ要素同士は接続できません")
   return
  }
  pushHistory()
  const newConn: Connector = {
   id: crypto.randomUUID(),
   fromId,
   toId,
   layerId: activePage().activeLayerId,
   lineType: "curve",
   anchorMode: "edge",
   startEdgeEndType: "none",
   endEdgeEndType: "arrow",
   stroke: "#64748b",
   strokeWidth: 2,
   opacity: 1,
   label,
   waypoint: null,

  }
  const pIdx = activePageIndex()
  setDoc((draft) => {
   draft.pages[pIdx].connectors.push(newConn)
  })
  setSelectedConnectorId(newConn.id)
  setSelectedIds([])
  notify("コネクタを作成しました")
 }

 const connectSelectedTwoShapes = () => {
  const ids = selectedIds()
  if (ids.length === 2) createConnector(ids[0], ids[1])
 }

 const updateConnector = (
  id: string,
  updates: Partial<Connector>,
  recordHistory = false,
 ) => {
  if (recordHistory) pushHistory()
  const pIdx = activePageIndex()
  const idx = doc.pages[pIdx].connectors.findIndex((c) => c.id === id)
  if (idx === -1) return
  setDoc((draft) => {
   const target = draft.pages[pIdx].connectors[idx]
   Object.assign(target, updates)
   if (target.anchorMode === "center") {
    target.startEdgeEndType = "none"
    target.endEdgeEndType = "none"
   }
  })
 }

 const removeConnector = (id: string) => {
  pushHistory()
  const pIdx = activePageIndex()
  setDoc((draft) => {
   draft.pages[pIdx].connectors = draft.pages[pIdx].connectors.filter(
    (c) => c.id !== id,
   )
  })
  if (selectedConnectorId() === id) setSelectedConnectorId(null)
  notify("コネクタを削除しました")
 }

 const computeNextBoundsFromCorner = (
  corner: ResizeCorner,
  initial: Bounds,
  ptX: number,
  ptY: number,
 ): Bounds => {
  let { minX, minY, maxX, maxY } = initial
  const sx = snapVal(ptX)
  const sy = snapVal(ptY)

  if (corner === "nw") {
   minX = Math.min(sx, maxX - MIN_SIZE)
   minY = Math.min(sy, maxY - MIN_SIZE)
  } else if (corner === "ne") {
   maxX = Math.max(sx, minX + MIN_SIZE)
   minY = Math.min(sy, maxY - MIN_SIZE)
  } else if (corner === "se") {
   maxX = Math.max(sx, minX + MIN_SIZE)
   maxY = Math.max(sy, minY + MIN_SIZE)
  } else if (corner === "sw") {
   minX = Math.min(sx, maxX - MIN_SIZE)
   maxY = Math.max(sy, minY + MIN_SIZE)
  }
  return { minX, minY, maxX, maxY }
 }

 const copySelected = () => {
  const ids = selectedIds()
  if (ids.length === 0) return
  const selectedSet = new Set(ids)
  const copied = snapshot(activePage().shapes)
   .filter((s) => selectedSet.has(s.id))
   .map(cloneShapeWithNewIds)
  if (copied.length === 0) return
  setClipboardShapes(copied)
  setPasteCount(0)
  notify(`${copied.length} 件の要素をコピーしました`)
 }

 const pasteShapes = () => {
  const source = clipboardShapes()
  if (source.length === 0) return
  pushHistory()

  const nextCount = pasteCount() + 1
  setPasteCount(nextCount)
  const step = snapEnabled() ? gridSize() : PASTE_STEP

  // コピー元全体のバウンディングボックスと中心を計算
  const boundsList = source.map(getShapeBounds)
  const srcMinX = Math.min(...boundsList.map((b) => b.minX))
  const srcMinY = Math.min(...boundsList.map((b) => b.minY))
  const srcMaxX = Math.max(...boundsList.map((b) => b.maxX))
  const srcMaxY = Math.max(...boundsList.map((b) => b.maxY))
  const srcCenterX = (srcMinX + srcMaxX) / 2
  const srcCenterY = (srcMinY + srcMaxY) / 2

  const vp = getActiveViewportSvgInfo()
  const isSourceVisibleInViewport =
    srcMaxX >= vp.minX &&
    srcMinX <= vp.maxX &&
    srcMaxY >= vp.minY &&
    srcMinY <= vp.maxY

  let dx = 0
  let dy = 0

  if (isSourceVisibleInViewport) {
    // 元の図形が画面内に見えている場合：従来通り少し右下へずらす
    dx = step * nextCount
    dy = step * nextCount
  } else {
    // 画面外や別ページへ貼る場合：現在のビューポート中央へ配置（連続ペースト時は少しずらす）
    const cascade = step * (nextCount - 1)
    dx = snapVal(vp.centerX - srcCenterX) + cascade
    dy = snapVal(vp.centerY - srcCenterY) + cascade
  }

  //const pasted = source.map((s) =>
  //  translateShape(cloneShapeWithNewIds(s), dx, dy),
  //)

const targetLayerId = activePage().activeLayerId
  const pasted = source.map((s) => ({
   ...translateShape(cloneShapeWithNewIds(s), dx, dy),
   layerId: targetLayerId,
  }))
  const pIdx = activePageIndex()
  setDoc((draft) => {
    draft.pages[pIdx].shapes.push(...pasted)
    // フリーサイズモードならキャンバス領域も自動拡張
    if (draft.pages[pIdx].pageSizeMode === "unbounded") {
      const maxEdgeX = Math.max(...pasted.map((s) => getShapeBounds(s).maxX))
      const maxEdgeY = Math.max(...pasted.map((s) => getShapeBounds(s).maxY))
      draft.pages[pIdx].canvasWidth = Math.max(
        draft.pages[pIdx].canvasWidth,
        Math.ceil(maxEdgeX + 200),
      )
      draft.pages[pIdx].canvasHeight = Math.max(
        draft.pages[pIdx].canvasHeight,
        Math.ceil(maxEdgeY + 200),
      )
    }
  })

  setSelectedIds(pasted.map((s) => s.id))
  setSelectedConnectorId(null)
  notify(`${pasted.length} 件の要素をペーストしました`)
}

 const pasteShapes__ = () => {
  const source = clipboardShapes()
  if (source.length === 0) return
  pushHistory()
  const nextCount = pasteCount() + 1
  setPasteCount(nextCount)
  const step = snapEnabled() ? gridSize() : PASTE_STEP
  const offset = step * nextCount
  const pasted = source.map((s) =>
   translateShape(cloneShapeWithNewIds(s), offset, offset),
  )
  const pIdx = activePageIndex()
  setDoc((draft) => {
   draft.pages[pIdx].shapes.push(...pasted)
  })
  setSelectedIds(pasted.map((s) => s.id))
  setSelectedConnectorId(null)
  notify(`${pasted.length} 件の要素をペーストしました`)
 }

 const removeSelected = () => {
  const cid = selectedConnectorId()
  if (cid) {
   removeConnector(cid)
   return
  }
  const ids = selectedIds()
  if (ids.length === 0) return
  pushHistory()
  const selectedSet = new Set(ids)
  const pIdx = activePageIndex()
  setDoc((draft) => {
   draft.pages[pIdx].shapes = draft.pages[pIdx].shapes.filter(
    (s) => !selectedSet.has(s.id),
   )
   draft.pages[pIdx].connectors = draft.pages[pIdx].connectors.filter(
    (c) => !selectedSet.has(c.fromId) && !selectedSet.has(c.toId),
   )
  })
  setSelectedIds([])
 }
 const handleKeyDown = (e: KeyboardEvent) => {
  const target = e.target as HTMLElement | null
  if (
   target &&
   (target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT" ||
    target.isContentEditable)
  ) {
   return
  }

  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
   e.preventDefault()
   e.shiftKey ? redo() : undo()
   return
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") {
   e.preventDefault()
   redo()
   return
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "c") {
   if (selectedIds().length > 0) {
    e.preventDefault()
    copySelected()
   }
  } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "v") {
   if (clipboardShapes().length > 0) {
    e.preventDefault()
    pasteShapes()
   }
  } else if (e.key === "Backspace" || e.key === "Delete") {
   if (selectedIds().length > 0 || selectedConnectorId()) {
    e.preventDefault()
    removeSelected()
   }
  }
 }

 window.addEventListener("keydown", handleKeyDown)
 onCleanup(() => window.removeEventListener("keydown", handleKeyDown))

 const addShape = (type: Exclude<ShapeType, "group">, customLabel?: string) => {
 /*
  pushHistory()
  const baseX = snapVal(120 + Math.round(Math.random() * 80))
  const baseY = snapVal(100 + Math.round(Math.random() * 80))
  const id = crypto.randomUUID()
  const pIdx = activePageIndex()
  */

  pushHistory()
  const center = getViewportCenterInSvg()
  // 表示領域の中央付近に配置（連続追加時に重なりすぎないよう少しずらす）
  const jitterX = Math.round((Math.random() - 0.5) * 60)
  const jitterY = Math.round((Math.random() - 0.5) * 60)
  const baseX = snapVal(Math.max(20, Math.round(center.x - 70 + jitterX)))
  const baseY = snapVal(Math.max(20, Math.round(center.y - 45 + jitterY)))
  const id = crypto.randomUUID()
  const pIdx = activePageIndex()

  if (type === "lane") {
   const newLane: Shape = {
    id,
    type: "lane",
    x: 40,
    y: snapVal(40 + Math.round(Math.random() * 60)),
    width: 580,
    height: 150,
    expandedHeight: 150,
    collapsed: false,
    fill: "#3b82f6",
    opacity: 1,
    cornerRadius: 10,
    borderEnabled: true,
    borderStyle: "solid",
    borderColor: "#3b82f6",
    borderWidth: 1.5,
    label: customLabel ?? "スイムレーン / 担当領域",
    labelColor: "#ffffff",
    labelFontSize: 13,
    labelFontWeight: "bold",
    layerId: activePage().activeLayerId
   }
   setDoc((draft) => {
    draft.pages[pIdx].shapes.unshift(newLane)
   })
   setSelectedIds([newLane.id])
   setSelectedConnectorId(null)
   notify("スイムレーンを追加しました")
   return
  }

  let newShape: Shape
  if (type === "text") {
   newShape = {
    id,
    type,
    x: baseX,
    y: baseY,
    width: 0,
    height: 0,
    fill: darkMode() ? "#f1f5f9" : "#0f172a",
    opacity: 1,
    borderEnabled: false,
    borderStyle: DEFAULT_BORDER_STYLE,
    borderColor: DEFAULT_BORDER_COLOR,
    borderWidth: DEFAULT_BORDER_WIDTH,
    text: customLabel || "新規テキスト",
    fontSize: 24,
    fontFamily: "sans-serif",
    fontWeight: "normal",
    fontStyle: "normal",
    textAlign: "start",
    layerId: activePage().activeLayerId
   }
  } else if (type === "line") {
   newShape = {
    id,
    type,
    x: baseX,
    y: baseY,
    x2: snapVal(baseX + 140),
    y2: snapVal(baseY + 60),
    width: 0,
    height: 0,
    fill: "#06b6d4",
    opacity: 1,
    strokeWidth: 4,
    layerId: activePage().activeLayerId
   }
  } else if (type === "rect") {
   newShape = {
    id,
    type,
    x: baseX,
    y: baseY,
    width: snapVal(150) || 150,
    height: snapVal(86) || 86,
    fill: "#10b981",
    fillType: "solid",
    gradientEndColor: DEFAULT_GRADIENT_END,
    gradientAngle: DEFAULT_GRADIENT_ANGLE,
    opacity: 1,
    cornerRadius: 10,
    borderEnabled: false,
    borderStyle: DEFAULT_BORDER_STYLE,
    borderColor: DEFAULT_BORDER_COLOR,
    borderWidth: DEFAULT_BORDER_WIDTH,
    label: customLabel ?? "ステップ",
    labelColor: "#ffffff",
    labelFontSize: 14,
    labelFontWeight: "bold",
    labelTextAlign: "middle",
    autoFitLabel: true,
    layerId: activePage().activeLayerId
   }
  } else if (type === "diamond") {
   newShape = {
    id,
    type,
    x: baseX,
    y: baseY,
    width: snapVal(130) || 130,
    height: snapVal(100) || 100,
    fill: "#8b5cf6",
    fillType: "solid",
    gradientEndColor: DEFAULT_GRADIENT_END,
    gradientAngle: DEFAULT_GRADIENT_ANGLE,
    opacity: 1,
    borderEnabled: false,
    borderStyle: DEFAULT_BORDER_STYLE,
    borderColor: DEFAULT_BORDER_COLOR,
    borderWidth: DEFAULT_BORDER_WIDTH,
    label: customLabel ?? "条件分岐",
    labelColor: "#ffffff",
    labelFontSize: 14,
    labelFontWeight: "bold",
    labelTextAlign: "middle",
    autoFitLabel: true,
    layerId: activePage().activeLayerId
   }
  } else {
   newShape = {
    id,
    type,
    x: baseX,
    y: baseY,
    width: snapVal(140) || 140,
    height: snapVal(90) || 90,
    fill: "#f59e0b",
    fillType: "solid",
    gradientEndColor: DEFAULT_GRADIENT_END,
    gradientAngle: DEFAULT_GRADIENT_ANGLE,
    opacity: 1,
    borderEnabled: false,
    borderStyle: DEFAULT_BORDER_STYLE,
    borderColor: DEFAULT_BORDER_COLOR,
    borderWidth: DEFAULT_BORDER_WIDTH,
    label: customLabel ?? "ノード",
    labelColor: "#ffffff",
    labelFontSize: 14,
    labelFontWeight: "bold",
    labelTextAlign: "middle",
    autoFitLabel: true,
    layerId: activePage().activeLayerId
   }
  }

  setDoc((draft) => {
   draft.pages[pIdx].shapes.push(newShape)
  })
  setSelectedIds([newShape.id])
  setSelectedConnectorId(null)
 }

 const toggleLaneCollapse = (laneId: string) => {
  const pIdx = activePageIndex()
  const idx = doc.pages[pIdx].shapes.findIndex(
   (s) => s.id === laneId && s.type === "lane",
  )
  if (idx === -1) return
  pushHistory()
  const target = doc.pages[pIdx].shapes[idx]
  const nextCollapsed = !target.collapsed
  setDoc((draft) => {
   const lane = draft.pages[pIdx].shapes[idx]
   if (nextCollapsed) {
    lane.collapsed = true
    lane.expandedHeight =
     lane.height > LANE_HEADER_HEIGHT
      ? lane.height
      : (lane.expandedHeight ?? 150)
    lane.height = LANE_HEADER_HEIGHT
   } else {
    lane.collapsed = false
    lane.height = lane.expandedHeight ?? 150
   }
  })
  notify(
   nextCollapsed
    ? "スイムレーンを折りたたみました"
    : "スイムレーンを展開しました",
  )
 }

 const addConnectedNodeFromSelected = (direction: "right" | "down") => {
  const src = singleSelectedShape()
  if (!src || src.type === "lane") return
  pushHistory()
  const page = activePage()
  const b = getShapeBounds(src)
  const w = Math.max(120, src.width || 140)
  const h = Math.max(70, src.height || 80)
  const gap = 50

  const rawX = direction === "right" ? b.maxX + gap : b.minX
  const rawY = direction === "down" ? b.maxY + gap : b.minY
  const nextX =
   page.pageSizeMode === "unbounded"
    ? Math.max(20, snapVal(rawX))
    : Math.min(page.canvasWidth - w - 20, Math.max(20, snapVal(rawX)))
  const nextY =
   page.pageSizeMode === "unbounded"
    ? Math.max(20, snapVal(rawY))
    : Math.min(page.canvasHeight - h - 20, Math.max(20, snapVal(rawY)))

  const nextNode: Shape = {
   id: crypto.randomUUID(),
   type: "rect",
   x: nextX,
   y: nextY,
   width: w,
   height: h,
   fill: "#3b82f6",
   fillType: "solid",
   opacity: 1,
   cornerRadius: 10,
   label: "次の処理",
   labelColor: "#ffffff",
   labelFontSize: 14,
   labelFontWeight: "bold",
   labelTextAlign: "middle",
   autoFitLabel: true,
   layerId: activePage().activeLayerId,
  }

  const nextConn: Connector = {
   id: crypto.randomUUID(),
   fromId: src.id,
   toId: nextNode.id,
   lineType: direction === "down" ? "orthogonal" : "curve",
   anchorMode: "edge",
   startEdgeEndType: "none",
   endEdgeEndType: "arrow",
   stroke: "#64748b",
   strokeWidth: 2,
   opacity: 1,
   label: "",
   waypoint: null,
   layerId: activePage().activeLayerId,
  }

  const pIdx = activePageIndex()
  setDoc((draft) => {
   draft.pages[pIdx].shapes.push(nextNode)
   draft.pages[pIdx].connectors.push(nextConn)
  })
  setSelectedIds([nextNode.id])
  setSelectedConnectorId(null)
  notify("接続済みノードを追加しました")
 }
 const applyDiagramPreset = (kind: DiagramPresetType) => {
  pushHistory()
  const preset = createDiagramPreset(kind)
  const pIdx = activePageIndex()
  setDoc((draft) => {
   draft.pages[pIdx].shapes = preset.shapes
   draft.pages[pIdx].connectors = preset.connectors
  })
  setSelectedIds(preset.selectedIds)
  setSelectedConnectorId(null)
  notify(preset.message)
 }

 const updateShape = (
  id: string,
  updates: Partial<Shape>,
  recordHistory = false,
 ) => {
  if (recordHistory) pushHistory()
  const pIdx = activePageIndex()
  const idx = doc.pages[pIdx].shapes.findIndex((s) => s.id === id)
  if (idx === -1) return
  setDoc((draft) => {
   Object.assign(draft.pages[pIdx].shapes[idx], updates)
  })
 }

 const updateSelectedShapesBulk = (updates: Partial<Shape>) => {
  const ids = selectedIds()
  if (ids.length === 0) return
  pushHistory()
  const idSet = new Set(ids)
  const pIdx = activePageIndex()
  setDoc((draft) => {
   for (const s of draft.pages[pIdx].shapes) {
    if (idSet.has(s.id)) Object.assign(s, updates)
   }
  })
  notify(`${ids.length} 件の要素スタイルを一括更新しました`)
 }

 const groupSelected = () => {
  const ids = selectedIds()
  if (ids.length < 2) return
  const pIdx = activePageIndex()
  const rawShapes = snapshot(doc.pages[pIdx].shapes)
  // structuredClone ではなく cloneShapeWithNewIds を使い、グループ内子要素に新しいIDを付与する
  const targets = rawShapes
   .filter((s) => ids.includes(s.id) && s.type !== "lane")
   .map((s) => cloneShapeWithNewIds(s))
  if (targets.length < 2) return

  pushHistory()
  const newGroupId = crypto.randomUUID()
  const tempGroup: Shape = {
   id: newGroupId,
   type: "group",
   x: 0,
   y: 0,
   width: 0,
   height: 0,
   fill: "none",
   opacity: 1,
   borderEnabled: false,
   borderStyle: DEFAULT_BORDER_STYLE,
   borderColor: DEFAULT_BORDER_COLOR,
   borderWidth: DEFAULT_BORDER_WIDTH,
   children: targets,
  }
  const bounds = getShapeBounds(tempGroup)
  const groupShape: Shape = {
   ...tempGroup,
   x: bounds.minX,
   y: bounds.minY,
   width: bounds.maxX - bounds.minX,
   height: bounds.maxY - bounds.minY,
  }

  // 削除対象は「元の選択ID（ids）」で判定する
  const targetIdSet = new Set(ids)
  setDoc((draft) => {
   const list = draft.pages[pIdx].shapes
   const firstIdx = list.findIndex(
    (s) => targetIdSet.has(s.id) && s.type !== "lane",
   )
   if (firstIdx === -1) return

   list.splice(firstIdx, 1, groupShape)
   for (let i = list.length - 1; i > firstIdx; i--) {
    if (targetIdSet.has(list[i].id) && list[i].type !== "lane") {
     list.splice(i, 1)
    }
   }
  })
  setSelectedIds([newGroupId])
  notify(`${targets.length} 個の要素を合成しました`)
 }

 const ungroupSelected = () => {
  const ids = selectedIds()
  if (ids.length === 0) return
  const pIdx = activePageIndex()
  const idSet = new Set(ids)
  const hasTargetGroup = doc.pages[pIdx].shapes.some(
   (s) => idSet.has(s.id) && s.type === "group" && s.children,
  )
  if (!hasTargetGroup) return

  pushHistory()
  const nextSelected: string[] = []
  let ungroupedCount = 0

  setDoc((draft) => {
   const list = draft.pages[pIdx].shapes
   for (let i = list.length - 1; i >= 0; i--) {
    const s = list[i]
    if (idSet.has(s.id) && s.type === "group" && s.children) {
     const restoredChildren = structuredClone(snapshot(s.children))
     nextSelected.unshift(...restoredChildren.map((c) => c.id))
     list.splice(i, 1, ...restoredChildren)
     ungroupedCount++
    } else if (idSet.has(s.id)) {
     nextSelected.unshift(s.id)
    }
   }
  })

  setSelectedIds(nextSelected)
  notify(`${ungroupedCount} 個の合成グループを解除しました`)
 }

 const clusterSelectedShapes = () => {
  const ids = selectedIds()
  const pIdx = activePageIndex()
  const targets = doc.pages[pIdx].shapes.filter(
   (s) => ids.includes(s.id) && s.type !== "lane" && s.type !== "cluster",
  )
  if (targets.length === 0) {
   notify("クラスタ化する図形を選択してください")
   return
  }

  pushHistory()
  const bList = targets.map(getShapeBounds)
  const padX = 24
  const padTop = 30
  const padBottom = 24
  const minX = Math.min(...bList.map((b) => b.minX)) - padX
  const minY = Math.min(...bList.map((b) => b.minY)) - padTop
  const maxX = Math.max(...bList.map((b) => b.maxX)) + padX
  const maxY = Math.max(...bList.map((b) => b.maxY)) + padBottom

  const clusterId = crypto.randomUUID()
  const newCluster: Shape = {
   id: clusterId,
   type: "cluster",
   x: minX,
   y: minY,
   width: Math.max(80, maxX - minX),
   height: Math.max(60, maxY - minY),
   fill: "#6366f1",
   opacity: 1,
   cornerRadius: 12,
   borderEnabled: true,
   borderStyle: "dashed",
   borderColor: "#6366f1",
   borderWidth: 2,
   label: "クラスタ",
   labelColor: "#ffffff",
   labelFontSize: 12,
   labelFontWeight: "bold",
  }

  setDoc((draft) => {
   const list = draft.pages[pIdx].shapes
   const firstTargetIdx = list.findIndex((s) =>
    targets.some((t) => t.id === s.id),
   )
   const insertPos = firstTargetIdx >= 0 ? firstTargetIdx : 0
   list.splice(insertPos, 0, newCluster)
  })
  setSelectedIds([clusterId])
  setSelectedConnectorId(null)
  notify(`${targets.length} 個の要素をクラスタ化しました`)
 }

 const fitClusterToChildren = (clusterId: string) => {
  const pIdx = activePageIndex()
  const list = doc.pages[pIdx].shapes
  const cIdx = list.findIndex((s) => s.id === clusterId && s.type === "cluster")
  if (cIdx === -1) return
  const cluster = list[cIdx]
  const inner = list.filter((s) => {
   if (s.id === cluster.id || s.type === "lane" || s.type === "cluster")
    return false
   const b = getShapeBounds(s)
   const cx = (b.minX + b.maxX) / 2
   const cy = (b.minY + b.maxY) / 2
   return (
    cx >= cluster.x &&
    cx <= cluster.x + cluster.width &&
    cy >= cluster.y &&
    cy <= cluster.y + cluster.height
   )
  })
  if (inner.length === 0) {
   notify("クラスタ内にフィット対象の図形が見つかりません")
   return
  }

  pushHistory()
  const bList = inner.map(getShapeBounds)
  const minX = Math.min(...bList.map((b) => b.minX)) - 24
  const minY = Math.min(...bList.map((b) => b.minY)) - 30
  const maxX = Math.max(...bList.map((b) => b.maxX)) + 24
  const maxY = Math.max(...bList.map((b) => b.maxY)) + 24

  setDoc((draft) => {
   const target = draft.pages[pIdx].shapes[cIdx]
   target.x = minX
   target.y = minY
   target.width = Math.max(80, maxX - minX)
   target.height = Math.max(60, maxY - minY)
  })
  notify("クラスタ枠を内包要素にフィットしました")
 }

 const unclusterSelected = () => {
  const ids = selectedIds()
  const pIdx = activePageIndex()
  const idSet = new Set(ids)
  const targetClusters = doc.pages[pIdx].shapes.filter(
   (s) => idSet.has(s.id) && s.type === "cluster",
  )
  if (targetClusters.length === 0) return

  pushHistory()
  setDoc((draft) => {
   draft.pages[pIdx].shapes = draft.pages[pIdx].shapes.filter(
    (s) => !(idSet.has(s.id) && s.type === "cluster"),
   )
  })
  setSelectedIds([])
  notify("クラスタ枠を解除しました（内包図形は保持されます）")
 }

 const moveOrder = (direction: OrderDirection) => {
  const ids = selectedIds()
  if (ids.length === 0) return
  pushHistory()
  const selectedSet = new Set(ids)
  const pIdx = activePageIndex()
  setDoc((draft) => {
   const list = draft.pages[pIdx].shapes
   if (direction === "front") {
    const keep = list.filter((s) => !selectedSet.has(s.id))
    const move = list.filter((s) => selectedSet.has(s.id))
    list.splice(0, list.length, ...keep, ...move)
    return
   }
   if (direction === "back") {
    const move = list.filter((s) => selectedSet.has(s.id))
    const keep = list.filter((s) => !selectedSet.has(s.id))
    list.splice(0, list.length, ...move, ...keep)
    return
   }
   if (direction === "forward") {
    for (let i = list.length - 2; i >= 0; i--) {
     if (selectedSet.has(list[i].id) && !selectedSet.has(list[i + 1].id)) {
      ;[list[i], list[i + 1]] = [list[i + 1], list[i]]
     }
    }
   } else if (direction === "backward") {
    for (let i = 1; i < list.length; i++) {
     if (selectedSet.has(list[i].id) && !selectedSet.has(list[i - 1].id)) {
      ;[list[i], list[i - 1]] = [list[i - 1], list[i]]
     }
    }
   }
  })
 }

 // --- レイヤー（親コンテナ）操作 ---
 const selectActiveLayer = (layerId: string) => {
  const pIdx = activePageIndex()
  if (!doc.pages[pIdx].layers.some((l) => l.id === layerId)) return
  setDoc((draft) => {
   draft.pages[pIdx].activeLayerId = layerId
  })
 }

 const addLayer = () => {
  pushHistory()
  const pIdx = activePageIndex()
  const newLayerId = crypto.randomUUID()
  const nextNum = doc.pages[pIdx].layers.length + 1
  setDoc((draft) => {
   draft.pages[pIdx].layers.push({
    id: newLayerId,
    name: `レイヤー ${nextNum}`,
    visible: true,
    locked: false,
   })
   draft.pages[pIdx].activeLayerId = newLayerId
  })
  notify(`「レイヤー ${nextNum}」を追加しました`)
 }

 const removeLayer = (layerId: string) => {
  const pIdx = activePageIndex()
  const layers = doc.pages[pIdx].layers
  if (layers.length <= 1) return
  const idx = layers.findIndex((l) => l.id === layerId)
  if (idx === -1) return

  pushHistory()
  const fallbackLayer = layers[idx > 0 ? idx - 1 : 1]
  setDoc((draft) => {
   for (const s of draft.pages[pIdx].shapes) {
    if (s.layerId === layerId) {
     s.layerId = fallbackLayer.id
    }
   }
   for (const c of draft.pages[pIdx].connectors) {
    if (c.layerId === layerId) {
     c.layerId = fallbackLayer.id
    }
   }

   draft.pages[pIdx].layers.splice(idx, 1)
   if (draft.pages[pIdx].activeLayerId === layerId) {
    draft.pages[pIdx].activeLayerId = fallbackLayer.id
   }
  })
  notify(`レイヤーを削除し、要素を「${fallbackLayer.name}」へ移動しました`)
 }

 const toggleLayerVisibility = (layerId: string) => {
  const pIdx = activePageIndex()
  const idx = doc.pages[pIdx].layers.findIndex((l) => l.id === layerId)
  if (idx === -1) return
  pushHistory()
  const nextVisible = !doc.pages[pIdx].layers[idx].visible
  setDoc((draft) => {
   draft.pages[pIdx].layers[idx].visible = nextVisible
  })
  if (!nextVisible) {
   const targetIds = new Set(
    doc.pages[pIdx].shapes
     .filter((s) => s.layerId === layerId)
     .map((s) => s.id),
   )
   setSelectedIds((prev) => prev.filter((id) => !targetIds.has(id)))
  }
 }

 const toggleLayerLock = (layerId: string) => {
  const pIdx = activePageIndex()
  const idx = doc.pages[pIdx].layers.findIndex((l) => l.id === layerId)
  if (idx === -1) return
  pushHistory()
  const nextLocked = !doc.pages[pIdx].layers[idx].locked
  setDoc((draft) => {
   draft.pages[pIdx].layers[idx].locked = nextLocked
  })
  if (nextLocked) {
   const targetIds = new Set(
    doc.pages[pIdx].shapes
     .filter((s) => s.layerId === layerId)
     .map((s) => s.id),
   )
   setSelectedIds((prev) => prev.filter((id) => !targetIds.has(id)))
  }
 }

 const renameLayerContainer = (layerId: string, newName: string) => {
  const pIdx = activePageIndex()
  const idx = doc.pages[pIdx].layers.findIndex((l) => l.id === layerId)
  if (idx === -1) return
  pushHistory()
  setDoc((draft) => {
   draft.pages[pIdx].layers[idx].name = newName
  })
 }

 const reorderLayerContainer = (sourceLayerId: string, targetLayerId: string) => {
  if (sourceLayerId === targetLayerId) return
  const pIdx = activePageIndex()
  const list = doc.pages[pIdx].layers
  const fromIdx = list.findIndex((l) => l.id === sourceLayerId)
  const toIdx = list.findIndex((l) => l.id === targetLayerId)
  if (fromIdx === -1 || toIdx === -1) return
  pushHistory()
  setDoc((draft) => {
   const arr = draft.pages[pIdx].layers
   const [moved] = arr.splice(fromIdx, 1)
   arr.splice(toIdx, 0, moved)
  })
 }

 const selectAllInLayer = (layerId: string) => {
  const page = activePage()
  const layer = page.layers.find((l) => l.id === layerId)
  if (!layer || !layer.visible || layer.locked) return
  const isDefault = page.layers[0]?.id === layerId
  const validIds = new Set(page.layers.map((l) => l.id))
  const ids = page.shapes
   .filter((s) => {
    if (s.locked || s.visible === false) return false
    if (s.layerId && validIds.has(s.layerId)) return s.layerId === layerId
    return isDefault
   })
   .map((s) => s.id)
  setSelectedIds(ids)
  setSelectedConnectorId(null)
  selectActiveLayer(layerId)
 }

 const moveSelectedToLayer = (targetLayerId: string) => {
  const ids = selectedIds()
  if (ids.length === 0) return
  const pIdx = activePageIndex()
  const idSet = new Set(ids)
  pushHistory()
  setDoc((draft) => {
   for (const s of draft.pages[pIdx].shapes) {
    if (idSet.has(s.id)) s.layerId = targetLayerId
   }
  })
  notify(`${ids.length} 件の要素をレイヤーへ移動しました`)
 }

 const shiftSelectedLayer = (step: 1 | -1) => {
  const pIdx = activePageIndex()
  const page = doc.pages[pIdx]
  if (page.layers.length <= 1) return

  const ids = selectedIds()
  const cid = selectedConnectorId()
  if (ids.length === 0 && !cid) return

  const defaultId = page.layers[0].id
  let baseLayerId = page.activeLayerId
  if (ids.length > 0) {
   const firstShape = page.shapes.find((s) => s.id === ids[0])
   if (firstShape?.layerId) baseLayerId = firstShape.layerId
   else baseLayerId = defaultId
  } else if (cid) {
   const conn = page.connectors.find((c) => c.id === cid)
   if (conn?.layerId) baseLayerId = conn.layerId
   else baseLayerId = defaultId
  }

  const currIdx = page.layers.findIndex((l) => l.id === baseLayerId)
  const nextIdx = currIdx + step
  if (currIdx === -1 || nextIdx < 0 || nextIdx >= page.layers.length) return

  const targetLayer = page.layers[nextIdx]
  pushHistory()
  setDoc((draft) => {
   if (ids.length > 0) {
    const idSet = new Set(ids)
    for (const s of draft.pages[pIdx].shapes) {
     if (idSet.has(s.id)) s.layerId = targetLayer.id
    }
   }
   if (cid) {
    const c = draft.pages[pIdx].connectors.find((item) => item.id === cid)
    if (c) c.layerId = targetLayer.id
   }
   draft.pages[pIdx].activeLayerId = targetLayer.id
  })
  notify(`「${targetLayer.name}」へ移動しました`)
 }

 // --- 図形（子要素）のレイヤー移動・順序変更 ---
 const moveShapeToLayer = (
  sourceShapeId: string,
  targetLayerId: string,
  targetShapeId?: string,
 ) => {
  const pIdx = activePageIndex()
  const list = doc.pages[pIdx].shapes
  const fromIdx = list.findIndex((s) => s.id === sourceShapeId)
  if (fromIdx === -1) return
  pushHistory()
  setDoc((draft) => {
   const arr = draft.pages[pIdx].shapes
   const [moved] = arr.splice(fromIdx, 1)
   moved.layerId = targetLayerId
   if (targetShapeId) {
    const toIdx = arr.findIndex((s) => s.id === targetShapeId)
    if (toIdx !== -1) {
     arr.splice(toIdx, 0, moved)
     return
    }
   }
   arr.push(moved)
  })
 }

 const selectShapeFromLayer = (id: string, multi: boolean) => {
  setSelectedConnectorId(null)
  setEditingShapeId(null)
  if (multi) {
   setSelectedIds((prev) =>
    prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
   )
  } else {
   setSelectedIds([id])
  }
 }

 const toggleShapeVisibility = (id: string) => {
  const pIdx = activePageIndex()
  const idx = doc.pages[pIdx].shapes.findIndex((s) => s.id === id)
  if (idx === -1) return
  pushHistory()
  const nextVisible = doc.pages[pIdx].shapes[idx].visible === false
  setDoc((draft) => {
   draft.pages[pIdx].shapes[idx].visible = nextVisible
  })
  if (!nextVisible) {
   setSelectedIds((prev) => prev.filter((item) => item !== id))
  }
 }

 const toggleShapeLock = (id: string) => {
  const pIdx = activePageIndex()
  const idx = doc.pages[pIdx].shapes.findIndex((s) => s.id === id)
  if (idx === -1) return
  pushHistory()
  const nextLocked = !doc.pages[pIdx].shapes[idx].locked
  setDoc((draft) => {
   draft.pages[pIdx].shapes[idx].locked = nextLocked
  })
  if (nextLocked) {
   setSelectedIds((prev) => prev.filter((item) => item !== id))
  }
 }

 const renameShapeLayer = (id: string, newName: string) => {
  const pIdx = activePageIndex()
  const idx = doc.pages[pIdx].shapes.findIndex((s) => s.id === id)
  if (idx === -1) return
  pushHistory()
  const targetType = doc.pages[pIdx].shapes[idx].type
  setDoc((draft) => {
   if (targetType === "text") {
    draft.pages[pIdx].shapes[idx].text = newName
   } else {
    draft.pages[pIdx].shapes[idx].label = newName
   }
  })
 }

 // --- コネクタ（子要素）のレイヤー操作 ---
 const selectConnectorFromLayer = (connId: string) => {
  setSelectedIds([])
  setEditingShapeId(null)
  setSelectedConnectorId(connId)
 }

 const toggleConnectorVisibility = (connId: string) => {
  const pIdx = activePageIndex()
  const idx = doc.pages[pIdx].connectors.findIndex((c) => c.id === connId)
  if (idx === -1) return
  pushHistory()
  const nextVisible = doc.pages[pIdx].connectors[idx].visible === false
  setDoc((draft) => {
   draft.pages[pIdx].connectors[idx].visible = nextVisible
  })
  if (!nextVisible && selectedConnectorId() === connId) {
   setSelectedConnectorId(null)
  }
 }

 const toggleConnectorLock = (connId: string) => {
  const pIdx = activePageIndex()
  const idx = doc.pages[pIdx].connectors.findIndex((c) => c.id === connId)
  if (idx === -1) return
  pushHistory()
  const nextLocked = !doc.pages[pIdx].connectors[idx].locked
  setDoc((draft) => {
   draft.pages[pIdx].connectors[idx].locked = nextLocked
  })
  if (nextLocked && selectedConnectorId() === connId) {
   setSelectedConnectorId(null)
  }
 }

 const renameConnectorLayer = (connId: string, newLabel: string) => {
  const pIdx = activePageIndex()
  const idx = doc.pages[pIdx].connectors.findIndex((c) => c.id === connId)
  if (idx === -1) return
  pushHistory()
  setDoc((draft) => {
   draft.pages[pIdx].connectors[idx].label = newLabel
  })
 }

 const moveConnectorToLayer = (connId: string, targetLayerId: string) => {
  const pIdx = activePageIndex()
  const idx = doc.pages[pIdx].connectors.findIndex((c) => c.id === connId)
  if (idx === -1) return
  pushHistory()
  setDoc((draft) => {
   draft.pages[pIdx].connectors[idx].layerId = targetLayerId
  })
 }

 const handleCanvasPointerDown = (e: PointerEvent) => {
  if (e.button !== 0) return
  setEditingShapeId(null)
  ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
  const pt = toSvgCoords(e.clientX, e.clientY)
  const additive = e.shiftKey
  const baseSelectedIds = additive ? [...selectedIds()] : []

  setSelectedConnectorId(null)
  if (!additive) setSelectedIds([])
  setDragMode("marquee")
  setDidMutateInDrag(false)
  setMarquee({
   startX: pt.x,
   startY: pt.y,
   currentX: pt.x,
   currentY: pt.y,
   additive,
   baseSelectedIds,
  })
 }

 const handleShapePointerDown = (e: PointerEvent, shape: Shape) => {
  e.stopPropagation()
  if (shape.locked || shape.visible === false) return

  if (e.button !== 0) return
  if (editingShapeId() === shape.id) return

  if (connectMode()) {
   if (shape.type === "lane" || shape.type === "cluster") {
    notify("スイムレーン自体にはコネクタを接続できません")
    return
   }
   const src = connectSourceId()
   if (!src) {
    setConnectSourceId(shape.id)
    setSelectedIds([shape.id])
    setSelectedConnectorId(null)
    notify("接続先の要素をクリックしてください")
   } else {
    createConnector(src, shape.id)
    setConnectSourceId(null)
    setConnectMode(false)
   }
   return
  }

  //svgRef?.setPointerCapture(e.pointerId)
  svgRefs[activePane()]?.setPointerCapture(e.pointerId)

  setSelectedConnectorId(null)

  const current = selectedIds()
  if (e.shiftKey) {
   if (current.includes(shape.id)) {
    setSelectedIds(current.filter((id) => id !== shape.id))
    return
   }
   setSelectedIds([...current, shape.id])
  } else if (!current.includes(shape.id)) {
   setSelectedIds([shape.id])
  }

  setLastPointer(toSvgCoords(e.clientX, e.clientY))
  setDidMutateInDrag(false)
  setDragMode("move")
 }

 const handleShapeDoubleClick = (e: MouseEvent, shape: Shape) => {
  e.stopPropagation()
  if (
   shape.type === "rect" ||
   shape.type === "ellipse" ||
   shape.type === "diamond" ||
   shape.type === "text" ||
   shape.type === "lane" ||
   shape.type === "cluster"
  ) {
   setEditingShapeId(shape.id)
   setSelectedIds([shape.id])
   setSelectedConnectorId(null)
  }
 }

 const handleResizeCornerDown = (
  e: PointerEvent,
  shape: Shape,
  corner: ResizeCorner,
 ) => {
  e.stopPropagation()
  if (e.button !== 0) return
  //svgRef?.setPointerCapture(e.pointerId)
  svgRefs[activePane()]?.setPointerCapture(e.pointerId)

  setSelectedConnectorId(null)
  setSelectedIds([shape.id])
  setDidMutateInDrag(false)
  setResizeSession({
   shapeId: shape.id,
   corner,
   initialBounds: getShapeBounds(shape),
   initialShape: cloneShapeWithNewIds(snapshot(shape)),
  })
  setDragMode("resize")
 }

 const handleEndpointDown = (
  e: PointerEvent,
  shape: Shape,
  mode: "endpoint1" | "endpoint2",
 ) => {
  e.stopPropagation()
  if (e.button !== 0) return
  //svgRef?.setPointerCapture(e.pointerId)
  svgRefs[activePane()]?.setPointerCapture(e.pointerId)


  setSelectedConnectorId(null)
  setSelectedIds([shape.id])
  setActiveEndpointId(shape.id)
  setDidMutateInDrag(false)
  setDragMode(mode)
  setLastPointer(toSvgCoords(e.clientX, e.clientY))
 }

 const handleWaypointDown = (e: PointerEvent, connId: string) => {
  e.stopPropagation()
  if (e.button !== 0) return
  //svgRef?.setPointerCapture(e.pointerId)
  svgRefs[activePane()]?.setPointerCapture(e.pointerId)


  setSelectedConnectorId(connId)
  setSelectedIds([])
  setActiveWaypointConnId(connId)
  setDidMutateInDrag(false)
  setDragMode("waypoint")
 }

 const expandMoveTargetIds = (
  baseIds: string[],
  allShapes: Shape[],
 ): Set<string> => {
  const result = new Set(baseIds)
  for (const id of baseIds) {
   const container = allShapes.find(
    (s) => s.id === id && (s.type === "lane" || s.type === "cluster"),
   )
   if (!container) continue
   const fullH =
    container.type === "lane" && container.collapsed
     ? (container.expandedHeight ?? 150)
     : container.height
   const box: Bounds = {
    minX: container.x,
    minY: container.y,
    maxX: container.x + container.width,
    maxY: container.y + fullH,
   }
   for (const s of allShapes) {
    if (s.locked || s.visible === false) continue
    if (s.type === "lane" || s.type === "cluster" || result.has(s.id)) continue
    const b = getShapeBounds(s)
    const cx = (b.minX + b.maxX) / 2
    const cy = (b.minY + b.maxY) / 2
    if (cx >= box.minX && cx <= box.maxX && cy >= box.minY && cy <= box.maxY) {
     result.add(s.id)
    }
   }
  }
  return result
 }

 const handleCanvasPointerMove = (e: PointerEvent) => {
  const mode = dragMode()
  if (!mode) return
  const pt = toSvgCoords(e.clientX, e.clientY)
  const pIdx = activePageIndex()
  const page = doc.pages[pIdx]

  if (mode === "waypoint") {
   const cid = activeWaypointConnId()
   if (!cid) return
   const idx = page.connectors.findIndex((c) => c.id === cid)
   if (idx === -1) return
   if (!didMutateInDrag()) {
    pushHistory()
    setDidMutateInDrag(true)
   }
   setDoc((draft) => {
    draft.pages[pIdx].connectors[idx].waypoint = {
     x: snapVal(pt.x),
     y: snapVal(pt.y),
    }
   })
   return
  }

  if (mode === "marquee") {
   const m = marquee()
   if (!m) return
   const nextMarquee: MarqueeBox = {
    ...m,
    currentX: pt.x,
    currentY: pt.y,
   }
   setMarquee(nextMarquee)

   const box: Bounds = {
    minX: Math.min(nextMarquee.startX, nextMarquee.currentX),
    minY: Math.min(nextMarquee.startY, nextMarquee.currentY),
    maxX: Math.max(nextMarquee.startX, nextMarquee.currentX),
    maxY: Math.max(nextMarquee.startY, nextMarquee.currentY),
   }


   const hiddenSet = getHiddenShapeIdsByCollapsedLanes(page.shapes)
   const hitIds = page.shapes
    .filter(
     (s) =>
      !s.locked &&
      s.visible !== false &&
      s.type !== "lane" &&
      s.type !== "cluster" &&
      !hiddenSet.has(s.id) &&
      isIntersecting(getShapeBounds(s), box),
    )
    .map((s) => s.id)

   setSelectedIds(
    Array.from(new Set([...nextMarquee.baseSelectedIds, ...hitIds])),
   )
   return
  }

  if (mode === "resize") {
   const session = resizeSession()
   if (!session) return
   const idx = page.shapes.findIndex((s) => s.id === session.shapeId)
   if (idx === -1) return
   if (!didMutateInDrag()) {
    pushHistory()
    setDidMutateInDrag(true)
   }
   const nextBounds = computeNextBoundsFromCorner(
    session.corner,
    session.initialBounds,
    pt.x,
    pt.y,
   )
   const scaled = scaleShapeToBounds(
    { ...session.initialShape, id: session.shapeId },
    session.initialBounds,
    nextBounds,
   )
   setDoc((draft) => {
    reconcile(scaled, "id")(draft.pages[pIdx].shapes[idx])
    if (draft.pages[pIdx].pageSizeMode === "unbounded") {
     draft.pages[pIdx].canvasWidth = Math.max(
      draft.pages[pIdx].canvasWidth,
      Math.ceil(nextBounds.maxX + 200),
     )
     draft.pages[pIdx].canvasHeight = Math.max(
      draft.pages[pIdx].canvasHeight,
      Math.ceil(nextBounds.maxY + 200),
     )
    }
   })
   return
  }

  if (mode === "move") {
   const prevPt = lastPointer()
   const rawDx = pt.x - prevPt.x
   const rawDy = pt.y - prevPt.y
   if (rawDx === 0 && rawDy === 0) return

   const selectedSet = expandMoveTargetIds(selectedIds(), page.shapes)
   const firstTarget = page.shapes.find((s) => selectedIds().includes(s.id))

   let moveDx = rawDx
   let moveDy = rawDy

   if (snapEnabled() && firstTarget) {
    const b = getShapeBounds(firstTarget)
    moveDx = snapVal(b.minX + rawDx) - b.minX
    moveDy = snapVal(b.minY + rawDy) - b.minY
    if (moveDx === 0 && moveDy === 0) return
    setLastPointer({ x: prevPt.x + moveDx, y: prevPt.y + moveDy })
   } else {
    setLastPointer(pt)
   }

   if (!didMutateInDrag()) {
    pushHistory()
    setDidMutateInDrag(true)
   }

   setDoc((draft) => {
    let maxEdgeX = 0
    let maxEdgeY = 0
    for (const s of draft.pages[pIdx].shapes) {
     if (selectedSet.has(s.id)) {
      mutateShapeTranslate(s, moveDx, moveDy)
      const sb = getShapeBounds(s)
      if (sb.maxX > maxEdgeX) maxEdgeX = sb.maxX
      if (sb.maxY > maxEdgeY) maxEdgeY = sb.maxY
     }
    }
    if (draft.pages[pIdx].pageSizeMode === "unbounded") {
     draft.pages[pIdx].canvasWidth = Math.max(
      draft.pages[pIdx].canvasWidth,
      Math.ceil(maxEdgeX + 200),
     )
     draft.pages[pIdx].canvasHeight = Math.max(
      draft.pages[pIdx].canvasHeight,
      Math.ceil(maxEdgeY + 200),
     )
    }
   })
   return
  }

  if (mode === "endpoint1" || mode === "endpoint2") {
   const targetId = activeEndpointId()
   if (!targetId) return
   const idx = page.shapes.findIndex(
    (s) => s.id === targetId && s.type === "line",
   )
   if (idx === -1) return
   if (!didMutateInDrag()) {
    pushHistory()
    setDidMutateInDrag(true)
   }
   const nx = snapVal(pt.x)
   const ny = snapVal(pt.y)
   setLastPointer(pt)
   setDoc((draft) => {
    const line = draft.pages[pIdx].shapes[idx]
    if (mode === "endpoint1") {
     line.x = nx
     line.y = ny
    } else {
     line.x2 = nx
     line.y2 = ny
    }
    if (draft.pages[pIdx].pageSizeMode === "unbounded") {
     draft.pages[pIdx].canvasWidth = Math.max(
      draft.pages[pIdx].canvasWidth,
      Math.ceil(nx + 200),
     )
     draft.pages[pIdx].canvasHeight = Math.max(
      draft.pages[pIdx].canvasHeight,
      Math.ceil(ny + 200),
     )
    }
   })
  }
 }

 const handleCanvasPointerUp = () => {
  setDragMode(null)
  setActiveEndpointId(null)
  setActiveWaypointConnId(null)
  setResizeSession(null)
  setMarquee(null)
  setDidMutateInDrag(false)
 }
 const getExportDimensions = () => {
  const page = activePage()
  if (page.pageSizeMode === "unbounded") {
   return computeAutoCanvasSize(page.shapes, CANVAS_WIDTH, CANVAS_HEIGHT, 48)
  }
  return { width: page.canvasWidth, height: page.canvasHeight }
 }

 const currentSvgCode = () => {
  const page = activePage()
  const dims = getExportDimensions()
  return generateSvgCode(
   page.shapes,
   page.connectors,
   page.canvasBg,
   dims.width,
   dims.height,
  )
 }

 const triggerDownload = (
  content: string,
  filename: string,
  mimeType: string,
 ) => {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
 }

 const exportSvgFile = () => {
  triggerDownload(
   currentSvgCode(),
   `${activePage().name || "drawing"}.svg`,
   "image/svg+xml;charset=utf-8",
  )
  notify("SVGファイルを保存しました")
 }

 const exportPngFile = () => {
  const dims = getExportDimensions()
  const svgBlob = new Blob([currentSvgCode()], {
   type: "image/svg+xml;charset=utf-8",
  })
  const url = URL.createObjectURL(svgBlob)
  const img = new Image()
  img.onload = () => {
   const scale = 2
   const canvas = document.createElement("canvas")
   canvas.width = dims.width * scale
   canvas.height = dims.height * scale
   const ctx = canvas.getContext("2d")
   if (ctx) {
    ctx.scale(scale, scale)
    ctx.drawImage(img, 0, 0)
    canvas.toBlob((pngBlob) => {
     if (pngBlob) {
      const pngUrl = URL.createObjectURL(pngBlob)
      const a = document.createElement("a")
      a.href = pngUrl
      a.download = `${activePage().name || "drawing"}.png`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(pngUrl)
      notify("PNG (2x) を保存しました")
     }
    }, "image/png")
   }
   URL.revokeObjectURL(url)
  }
  img.onerror = () => {
   URL.revokeObjectURL(url)
   notify("PNG変換に失敗しました")
  }
  img.src = url
 }

 const exportJsonFile = () => {
  const current = activePage()
  const payload = JSON.stringify(
   {
    version: 11,
    activePageId: doc.activePageId,
    pages: snapshot(doc.pages).map((p) => ({
     id: p.id,
     name: p.name,
     pageSizeMode: p.pageSizeMode,
     width: p.canvasWidth,
     height: p.canvasHeight,
     backgroundColor: p.canvasBg,
     layers: p.layers,
     activeLayerId: p.activeLayerId,
     shapes: p.shapes,
     connectors: p.connectors,
    })),
    // 後方互換フィールド（アクティブページ）
    width: current.canvasWidth,
    height: current.canvasHeight,
    backgroundColor: current.canvasBg,
    layers: snapshot(current.layers),
    activeLayerId: current.activeLayerId,
    shapes: snapshot(current.shapes),
    connectors: snapshot(current.connectors),
   },
   null,
   2,
  )
  triggerDownload(
   payload,
   "drawing-project.json",
   "application/json;charset=utf-8",
  )
  notify(`drawing-project.json（全${doc.pages.length}ページ）を保存しました`)
 }

 /*
 const exportJsonFile = () => {
  const current = activePage()
  const payload = JSON.stringify(
   {
    version: 11,
    activePageId: doc.activePageId,
    pages: snapshot(doc.pages).map((p) => ({
     id: p.id,
     name: p.name,
     pageSizeMode: p.pageSizeMode,
     width: p.canvasWidth,
     height: p.canvasHeight,
     backgroundColor: p.canvasBg,
     layers: p.layers,
     activeLayerId: p.activeLayerId,
     shapes: p.shapes,
     connectors: p.connectors,
    })),
    // 後方互換フィールド（アクティブページ）
    width: current.canvasWidth,
    height: current.canvasHeight,
    backgroundColor: current.canvasBg,
    layers: snapshot(current.layers),
    activeLayerId: current.activeLayerId,
    shapes: snapshot(current.shapes),
    connectors: snapshot(current.connectors),
   },
   null,
   2,
  )
  */
/*
 const exportJsonFile = () => {
  const current = activePage()
  const payload = JSON.stringify(
   {
    version: 10,
    activePageId: doc.activePageId,
    pages: snapshot(doc.pages).map((p) => ({
     id: p.id,
     name: p.name,
     pageSizeMode: p.pageSizeMode,
     width: p.canvasWidth,
     height: p.canvasHeight,
     backgroundColor: p.canvasBg,
     shapes: p.shapes,
     connectors: p.connectors,
    })),
    // 後方互換フィールド（アクティブページ）
    width: current.canvasWidth,
    height: current.canvasHeight,
    backgroundColor: current.canvasBg,
    shapes: snapshot(current.shapes),
    connectors: snapshot(current.connectors),
   },
   null,
   2,
  )
  triggerDownload(
   payload,
   "drawing-project.json",
   "application/json;charset=utf-8",
  )
  notify(`drawing-project.json（全${doc.pages.length}ページ）を保存しました`)
 }
*/

 const handleFileChange = async (e: Event) => {
  const input = e.currentTarget as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  try {
   const text = await file.text()
   const lowerName = file.name.toLowerCase()
   const pIdx = activePageIndex()

   if (lowerName.endsWith(".json") || file.type === "application/json") {
    const parsed = parseJsonToPages(text, activePage().canvasBg)
    if (parsed.pages.length === 0) {
     notify("読み込めるページデータが見つかりませんでした")
     return
    }
    pushHistory()
    if (replaceOnImport()) {
     setDoc((draft) => {
      draft.pages = parsed.pages
      draft.activePageId = parsed.activePageId ?? parsed.pages[0].id
     })
     setSelectedIds([])
     setSelectedConnectorId(null)
     notify(`${file.name} から ${parsed.pages.length} ページを読み込みました`)
    } else {
     setDoc((draft) => {
      draft.pages.push(...parsed.pages)
      draft.activePageId = parsed.pages[0].id
     })
     setSelectedIds([])
     setSelectedConnectorId(null)
     notify(`${file.name} の ${parsed.pages.length} ページを末尾に追加しました`)
    }
    return
   }

   // SVGファイル読み込み
   const parsedSvg = parseSvgToShapes(text)
   if (parsedSvg.importedShapes.length === 0) {
    notify("読み込める図形要素が見つかりませんでした")
    return
   }
   pushHistory()
   if (replaceOnImport()) {
    setDoc((draft) => {
     draft.pages[pIdx].shapes = parsedSvg.importedShapes
     draft.pages[pIdx].connectors = parsedSvg.importedConnectors
     if (parsedSvg.importedBg) {
      draft.pages[pIdx].canvasBg = parsedSvg.importedBg
     }
     if (parsedSvg.importedWidth && parsedSvg.importedHeight) {
      draft.pages[pIdx].pageSizeMode = "fixed"
      draft.pages[pIdx].canvasWidth = parsedSvg.importedWidth
      draft.pages[pIdx].canvasHeight = parsedSvg.importedHeight
     }
    })
   } else {
    setDoc((draft) => {
     draft.pages[pIdx].shapes.push(...parsedSvg.importedShapes)
     draft.pages[pIdx].connectors.push(...parsedSvg.importedConnectors)
    })
   }
   setSelectedIds(parsedSvg.importedShapes.map((s) => s.id))
   setSelectedConnectorId(null)
   notify(
    `${file.name} から ${parsedSvg.importedShapes.length} 件の要素と ${parsedSvg.importedConnectors.length} 件のコネクタを読み込みました`,
   )
  } catch (err) {
   const message =
    err instanceof Error ? err.message : "ファイルの読み込みに失敗しました"
   notify(`エラー: ${message}`)
  } finally {
   input.value = ""
  }
 }

 const copySvgCodeToClipboard = async () => {
  try {
   await navigator.clipboard.writeText(currentSvgCode())
   notify("SVGコードをクリップボードにコピーしました")
  } catch {
   notify("クリップボードへのコピーに失敗しました")
  }
 }

 const hasRemovableTarget = () =>
  selectedIds().length > 0 || Boolean(selectedConnectorId())

 return (
  <div
   style={{
    display: "flex",
    "flex-direction": "column",
    height: "100dvh",
    "min-height": "0",
    "font-family":
     "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans JP', sans-serif",
    "background-color": theme().appBg,
    color: theme().text,
    overflow: "hidden",
    transition: "background-color 0.18s ease, color 0.18s ease",
   }}
  >

   <AppHeader
    theme={theme()}
    darkMode={darkMode()}
    connectMode={connectMode()}
    selectedIdsCount={selectedIds().length}
    singleSelectedShape={singleSelectedShape()}
    presetType={presetType()}
    showSvgModal={showSvgModal()}
    onAddShape={(type) => addShape(type)}
    onToggleConnectMode={() => {
     const next = !connectMode()
     setConnectMode(next)
     setConnectSourceId(null)
     notify(
      next
       ? "コネクタ接続モード: 始点となる要素をクリックしてください"
       : "コネクタ接続モードを終了しました",
     )
    }}
    onConnectSelectedTwo={connectSelectedTwoShapes}
    onAddConnectedNode={addConnectedNodeFromSelected}
    onChangePresetType={setPresetType}
    onApplyPreset={applyDiagramPreset}
    onToggleDarkMode={toggleDarkMode}
    onExportSvg={exportSvgFile}
    onExportPng={exportPngFile}
    onExportJson={exportJsonFile}
    onFileChange={handleFileChange}
    onToggleSvgModal={() => setShowSvgModal((v) => !v)}
   />
   <FileMenubar
    theme={theme()}
    darkMode={darkMode()}
    connectMode={connectMode()}
    selectedIdsCount={selectedIds().length}
    singleSelectedShape={singleSelectedShape()}
    presetType={presetType()}
    showSvgModal={showSvgModal()}
    onAddShape={(type) => addShape(type)}
    onToggleConnectMode={() => {
     const next = !connectMode()
     setConnectMode(next)
     setConnectSourceId(null)
     notify(
      next
       ? "コネクタ接続モード: 始点となる要素をクリックしてください"
       : "コネクタ接続モードを終了しました",
     )
    }}
    onConnectSelectedTwo={connectSelectedTwoShapes}
    onAddConnectedNode={addConnectedNodeFromSelected}
    onChangePresetType={setPresetType}
    onApplyPreset={applyDiagramPreset}
    onToggleDarkMode={toggleDarkMode}
    onExportSvg={exportSvgFile}
    onExportPng={exportPngFile}
    onExportJson={exportJsonFile}
    onFileChange={handleFileChange}
    onToggleSvgModal={() => setShowSvgModal((v) => !v)}
   />
   <OperationToolbar
    theme={theme()}
    darkMode={darkMode()}
    undoCount={undoStack().length}
    redoCount={redoStack().length}
    selectedIdsCount={selectedIds().length}
    clipboardCount={clipboardShapes().length}
    hasSelectedGroup={hasSelectedGroup()}
    hasRemovableTarget={hasRemovableTarget()}
    removableCount={selectedConnectorId() ? 1 : selectedIds().length}
    snapEnabled={snapEnabled()}
    gridSize={gridSize()}
  zoom={currentZoom()} // ← zoom() から currentZoom() に変更するとペイン2のズームも正しく表示・操作できます
  splitMode={splitMode()}
  onChangeSplitMode={(mode) => {
    setSplitMode(mode)
    if (mode === "single") {
      setActivePane("primary")
    }
  }}
    canvasBg={activePage().canvasBg}
    pageSizeMode={activePage().pageSizeMode}
    canvasWidth={activePage().canvasWidth}
    canvasHeight={activePage().canvasHeight}
    replaceOnImport={replaceOnImport()}
    onUndo={undo}
    onRedo={redo}
    onCopy={copySelected}
    onPaste={pasteShapes}
    onGroup={groupSelected}
    onUngroup={ungroupSelected}
    onMoveOrder={moveOrder}
    onBringSmallToFront={bringSmallShapesToFront}
    onRemoveSelected={removeSelected}
    onToggleSnap={() => setSnapEnabled((p) => !p)}
    onChangeGridSize={setGridSize}
    onZoomOut={zoomOut}
    onZoomIn={zoomIn}
    onResetZoom={resetZoom}
    onChangeCanvasBg={(color) => {
     pushHistory()
     const pIdx = activePageIndex()
     setDoc((draft) => {
      draft.pages[pIdx].canvasBg = color
     })
    }}
    onChangePageSize={changePageSize}
    onSetUnboundedPageSize={setUnboundedPageSize}
    onToggleOrientation={togglePageOrientation}
    onToggleReplaceOnImport={setReplaceOnImport}

    hasSelectedCluster={hasSelectedCluster()}
    onCluster={clusterSelectedShapes}
    onUncluster={unclusterSelected}

syncScroll={syncScroll()}
onToggleSyncScroll={() => {
  const next = !syncScroll()
  setSyncScroll(next)
  if (next) handlePaneScroll(activePane())
  notify(next ? "ペイン間のスクロール同期をONにしました" : "スクロール同期を解除しました")
}}


   />

   <ShapesMenubar
    theme={theme()}
    darkMode={darkMode()}
    connectMode={connectMode()}
    selectedIdsCount={selectedIds().length}
    singleSelectedShape={singleSelectedShape()}
    presetType={presetType()}
    showSvgModal={showSvgModal()}
    onAddShape={(type) => addShape(type)}
    onToggleConnectMode={() => {
     const next = !connectMode()
     setConnectMode(next)
     setConnectSourceId(null)
     notify(
      next
       ? "コネクタ接続モード: 始点となる要素をクリックしてください"
       : "コネクタ接続モードを終了しました",
     )
    }}
    onConnectSelectedTwo={connectSelectedTwoShapes}
    onAddConnectedNode={addConnectedNodeFromSelected}
    onChangePresetType={setPresetType}
    onApplyPreset={applyDiagramPreset}
    onToggleDarkMode={toggleDarkMode}
    onExportSvg={exportSvgFile}
    onExportPng={exportPngFile}
    onExportJson={exportJsonFile}
    onFileChange={handleFileChange}
    onToggleSvgModal={() => setShowSvgModal((v) => !v)}
   />

   <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>


<div
  ref={splitContainerRef}
  style={{
    flex: 1,
    display: "flex",
    "flex-direction": splitMode() === "horizontal" ? "column" : "row",
    overflow: "hidden",
    "min-width": 0,
    "min-height": 0,
  }}
>
  {/* 1つ目のペイン（Primary） */}
  <div
    style={{
      display: "flex",
      flex: splitMode() === "single" ? 1 : `0 0 ${splitRatio() * 100}%`,
      overflow: "hidden",
      "min-width": 0,
      "min-height": 0,
    }}
  >
    <CanvasStage
      theme={theme()}
      darkMode={darkMode()}
      isSplit={splitMode() !== "single"}
      isActivePane={activePane() === "primary"}
      paneLabel="ペイン 1"
      layers={doc.pages[getPanePageIndex("primary")].layers}
      shapes={doc.pages[getPanePageIndex("primary")].shapes}

      onActivatePane={() => {
        if (activePane() !== "primary") {
          setActivePane("primary")
          setSelectedIds([])
          setSelectedConnectorId(null)
        }
      }}
      pages={doc.pages}
      activePageId={doc.activePageId}
      pageSizeMode={doc.pages[getPanePageIndex("primary")].pageSizeMode}
      connectors={doc.pages[getPanePageIndex("primary")].connectors}
      selectedIds={activePane() === "primary" ? selectedIds() : []}
      selectedConnectorId={
        activePane() === "primary" ? selectedConnectorId() : null
      }
      editingShape={activePane() === "primary" ? editingShape() : null}
      connectMode={activePane() === "primary" && connectMode()}
      connectSourceId={activePane() === "primary" ? connectSourceId() : null}
      canvasBg={doc.pages[getPanePageIndex("primary")].canvasBg}
      canvasWidth={doc.pages[getPanePageIndex("primary")].canvasWidth}
      canvasHeight={doc.pages[getPanePageIndex("primary")].canvasHeight}
      snapEnabled={snapEnabled()}
      gridSize={gridSize()}
      zoom={zoom()}
      marquee={activePane() === "primary" ? marquee() : null}
      statusMessage={activePane() === "primary" ? statusMessage() : ""}
      onSelectPage={(pageId) => {
        setActivePane("primary")
        selectPage(pageId)
      }}
      onAddPage={addPage}
      onDuplicatePage={duplicatePage}
      onRenamePage={renamePage}
      onMovePage={movePage}
      onRemovePage={removePage}
      onRegisterSvgRef={(el) => {
        svgRefs.primary = el
      }}
      onCanvasPointerDown={handleCanvasPointerDown}
      onCanvasPointerMove={handleCanvasPointerMove}
      onCanvasPointerUp={handleCanvasPointerUp}
      onShapePointerDown={handleShapePointerDown}
      onShapeDoubleClick={handleShapeDoubleClick}
      onResizeCornerDown={handleResizeCornerDown}
      onEndpointDown={handleEndpointDown}
      onWaypointDown={handleWaypointDown}
      onSelectConnector={(connId) => {
        setSelectedIds([])
        setSelectedConnectorId(connId)
      }}
      onToggleLaneCollapse={toggleLaneCollapse}
      onInlineEditInput={(es, val) => {
        if (!didMutateInDrag()) {
          pushHistory()
          setDidMutateInDrag(true)
        }
        updateShape(es.id, es.type === "text" ? { text: val } : { label: val })
      }}
      onInlineEditFinish={() => {
        setEditingShapeId(null)
        setDidMutateInDrag(false)
      }}
onRegisterScrollRef={(el) => {
  scrollRefs.primary = el
}}
onStageScroll={() => handlePaneScroll("primary")}
    />
  </div>

  {/* 分割時のみ表示：ドラッグリサイズ可能な境界線＋2つ目のペイン（Secondary） */}
  <Show when={splitMode() !== "single"}>
    <div
      onPointerDown={handleSplitterPointerDown}
      title="ドラッグして分割比率を調整"
      style={{
        width: splitMode() === "vertical" ? "6px" : "100%",
        height: splitMode() === "horizontal" ? "6px" : "100%",
        "background-color": theme().borderStrong,
        cursor: splitMode() === "vertical" ? "col-resize" : "row-resize",
        "flex-shrink": 0,
        "z-index": 15,
        transition: "background-color 0.15s ease",
      }}
    />

    <div
      style={{
        display: "flex",
        flex: 1,
        overflow: "hidden",
        "min-width": 0,
        "min-height": 0,
      }}
    >
      <CanvasStage
        theme={theme()}
        darkMode={darkMode()}
        isSplit={true}
        isActivePane={activePane() === "secondary"}
        paneLabel="ペイン 2"
      layers={doc.pages[getPanePageIndex("secondary")].layers}
      shapes={doc.pages[getPanePageIndex("secondary")].shapes}

        onActivatePane={() => {
          if (activePane() !== "secondary") {
            setActivePane("secondary")
            setSelectedIds([])
            setSelectedConnectorId(null)
          }
        }}
        onClosePane={() => {
          setSplitMode("single")
          setActivePane("primary")
        }}
        pages={doc.pages}
        activePageId={secondaryPageId()}
        pageSizeMode={doc.pages[getPanePageIndex("secondary")].pageSizeMode}
        connectors={doc.pages[getPanePageIndex("secondary")].connectors}
        selectedIds={activePane() === "secondary" ? selectedIds() : []}
        selectedConnectorId={
          activePane() === "secondary" ? selectedConnectorId() : null
        }
        editingShape={activePane() === "secondary" ? editingShape() : null}
        connectMode={activePane() === "secondary" && connectMode()}
        connectSourceId={
          activePane() === "secondary" ? connectSourceId() : null
        }
        canvasBg={doc.pages[getPanePageIndex("secondary")].canvasBg}
        canvasWidth={doc.pages[getPanePageIndex("secondary")].canvasWidth}
        canvasHeight={doc.pages[getPanePageIndex("secondary")].canvasHeight}
        snapEnabled={snapEnabled()}
        gridSize={gridSize()}
        zoom={secondaryZoom()}
        marquee={activePane() === "secondary" ? marquee() : null}
        statusMessage={activePane() === "secondary" ? statusMessage() : ""}
        onSelectPage={(pageId) => {
          setActivePane("secondary")
          setSecondaryPageId(pageId)
          setSelectedIds([])
          setSelectedConnectorId(null)
        }}
        onAddPage={addPage}
        onDuplicatePage={duplicatePage}
        onRenamePage={renamePage}
        onMovePage={movePage}
        onRemovePage={removePage}
        onRegisterSvgRef={(el) => {
          svgRefs.secondary = el
        }}
        onCanvasPointerDown={handleCanvasPointerDown}
        onCanvasPointerMove={handleCanvasPointerMove}
        onCanvasPointerUp={handleCanvasPointerUp}
        onShapePointerDown={handleShapePointerDown}
        onShapeDoubleClick={handleShapeDoubleClick}
        onResizeCornerDown={handleResizeCornerDown}
        onEndpointDown={handleEndpointDown}
        onWaypointDown={handleWaypointDown}
        onSelectConnector={(connId) => {
          setSelectedIds([])
          setSelectedConnectorId(connId)
        }}
        onToggleLaneCollapse={toggleLaneCollapse}
        onInlineEditInput={(es, val) => {
          if (!didMutateInDrag()) {
            pushHistory()
            setDidMutateInDrag(true)
          }
          updateShape(es.id, es.type === "text" ? { text: val } : { label: val })
        }}
        onInlineEditFinish={() => {
          setEditingShapeId(null)
          setDidMutateInDrag(false)
        }}
onRegisterScrollRef={(el) => {
  scrollRefs.secondary = el
}}
onStageScroll={() => handlePaneScroll("secondary")}
      />
    </div>
  </Show>
</div>

    <InspectorPanel
     theme={theme()}
     darkMode={darkMode()}
     layers={activePage().layers}
     activeLayerId={activePage().activeLayerId}
     shapes={activePage().shapes}
     connectors={activePage().connectors}

     totalShapesCount={activePage().shapes.length}
     selectedIds={selectedIds()}
     singleSelectedShape={singleSelectedShape()}
     singleSelectedIndex={singleSelectedIndex()}
     selectedConnector={selectedConnector()}
     hasSelectedGroup={hasSelectedGroup()}
     onUpdateShape={updateShape}
     onUpdateShapesBulk={updateSelectedShapesBulk}
     onToggleLaneCollapse={toggleLaneCollapse}
     onUpdateConnector={updateConnector}
     onRemoveConnector={removeConnector}
     onAlignShapes={alignSelectedShapes}
     onConnectSelectedTwo={connectSelectedTwoShapes}
     onGroupSelected={groupSelected}
     onUngroupSelected={ungroupSelected}
     onClusterSelected={clusterSelectedShapes}
     onFitClusterToChildren={fitClusterToChildren}
     onUnclusterSelected={unclusterSelected}
     onSelectActiveLayer={selectActiveLayer}
     onAddLayer={addLayer}
     onRemoveLayer={removeLayer}
     onToggleLayerVisibility={toggleLayerVisibility}
     onToggleLayerLock={toggleLayerLock}
     onRenameLayerContainer={renameLayerContainer}
     onReorderLayerContainer={reorderLayerContainer}
     onSelectAllInLayer={selectAllInLayer}
     onMoveSelectedToLayer={moveSelectedToLayer}
     onSelectShape={selectShapeFromLayer}
     onToggleShapeVisibility={toggleShapeVisibility}
     onToggleShapeLock={toggleShapeLock}
     onRenameShape={renameShapeLayer}
     onMoveShapeToLayer={moveShapeToLayer}
     onMoveOrder={moveOrder}

     onSelectConnector={selectConnectorFromLayer}
     onToggleConnectorVisibility={toggleConnectorVisibility}
     onToggleConnectorLock={toggleConnectorLock}
     onRenameConnector={renameConnectorLayer}
     onMoveConnectorToLayer={moveConnectorToLayer}
     onShiftSelectedLayer={shiftSelectedLayer}

    />



   </div>

   <SvgCodeModal
    open={showSvgModal()}
    theme={theme()}
    svgCode={currentSvgCode()}
    onCopy={copySvgCodeToClipboard}
    onClose={() => setShowSvgModal(false)}
   />
  </div>
 )
}
