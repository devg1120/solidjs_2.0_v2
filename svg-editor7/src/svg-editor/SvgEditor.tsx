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
 const [doc, setDoc] = createStore<EditorDocumentState>({
  pages: [
   {
    id: initialPageId,
    name: "ページ 1",
    shapes: structuredClone(INITIAL_SHAPES),
    connectors: structuredClone(INITIAL_CONNECTORS),
    canvasBg: DEFAULT_LIGHT_CANVAS_BG,
    //pageSizeMode: "fixed",
    //canvasWidth: CANVAS_WIDTH,
    //canvasHeight: CANVAS_HEIGHT,
    pageSizeMode: "unbounded",
    canvasWidth: UNBOUNDED_CANVAS_MIN_WIDTH,
    canvasHeight: UNBOUNDED_CANVAS_MIN_HEIGHT,
   },
  ],
  activePageId: initialPageId,
 })

 const activePageIndex = () => {
  const idx = doc.pages.findIndex((p) => p.id === doc.activePageId)
  return idx >= 0 ? idx : 0
 }
 const activePage = () => doc.pages[activePageIndex()]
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

 let svgRef: SVGSVGElement | undefined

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
  const newPage: EditorPage = {
   id: newId,
   name: `ページ ${doc.pages.length + 1}`,
   shapes: [],
   connectors: [],
   canvasBg: current.canvasBg,
   pageSizeMode: current.pageSizeMode,
   canvasWidth: current.canvasWidth,
   canvasHeight: current.canvasHeight,
  }
  setDoc((draft) => {
   draft.pages.push(newPage)
   draft.activePageId = newId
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
   shapes: clonedShapes,
   connectors: clonedConnectors,
   canvasBg: src.canvasBg,
   pageSizeMode: src.pageSizeMode,
   canvasWidth: src.canvasWidth,
   canvasHeight: src.canvasHeight,
  }
  setDoc((draft) => {
   draft.pages.splice(idx + 1, 0, duplicated)
   draft.activePageId = newId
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
  setDoc((draft) => {
   draft.pages.splice(idx, 1)
   if (draft.activePageId === pageId) {
    draft.activePageId = draft.pages[nextIdx].id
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
 const zoomIn = () =>
  setZoom((z) => Math.min(MAX_ZOOM, Math.round((z + ZOOM_STEP) * 100) / 100))
 const zoomOut = () =>
  setZoom((z) => Math.max(MIN_ZOOM, Math.round((z - ZOOM_STEP) * 100) / 100))
 const resetZoom = () => setZoom(1)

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
  if (!svgRef) return { x: clientX, y: clientY }
  const rect = svgRef.getBoundingClientRect()
  const page = activePage()
  const scaleX = rect.width > 0 ? rect.width / page.canvasWidth : zoom()
  const scaleY = rect.height > 0 ? rect.height / page.canvasHeight : zoom()
  return {
   x: (clientX - rect.left) / (scaleX || 1),
   y: (clientY - rect.top) / (scaleY || 1),
  }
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
  pushHistory()
  const baseX = snapVal(120 + Math.round(Math.random() * 80))
  const baseY = snapVal(100 + Math.round(Math.random() * 80))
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

  svgRef?.setPointerCapture(e.pointerId)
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
  svgRef?.setPointerCapture(e.pointerId)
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
  svgRef?.setPointerCapture(e.pointerId)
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
  svgRef?.setPointerCapture(e.pointerId)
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
     setSelectedIds(parsed.pages[0].shapes.map((s) => s.id))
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
    height: "100vh",
    "min-height": "640px",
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
    zoom={zoom()}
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
    <CanvasStage
     theme={theme()}
     darkMode={darkMode()}
     pages={doc.pages}
     activePageId={doc.activePageId}
     pageSizeMode={activePage().pageSizeMode}
     shapes={activePage().shapes}
     connectors={activePage().connectors}
     selectedIds={selectedIds()}
     selectedConnectorId={selectedConnectorId()}
     editingShape={editingShape()}
     connectMode={connectMode()}
     connectSourceId={connectSourceId()}
     canvasBg={activePage().canvasBg}
     canvasWidth={activePage().canvasWidth}
     canvasHeight={activePage().canvasHeight}
     snapEnabled={snapEnabled()}
     gridSize={gridSize()}
     zoom={zoom()}
     marquee={marquee()}
     statusMessage={statusMessage()}
     onSelectPage={selectPage}
     onAddPage={addPage}
     onDuplicatePage={duplicatePage}
     onRenamePage={renamePage}
     onMovePage={movePage}
     onRemovePage={removePage}
     onRegisterSvgRef={(el) => {
      svgRef = el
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
      if (es.type === "text") {
       updateShape(es.id, { text: val })
      } else {
       updateShape(es.id, { label: val })
      }
     }}
     onInlineEditFinish={() => {
      setEditingShapeId(null)
      setDidMutateInDrag(false)
     }}
    />

    <InspectorPanel
     theme={theme()}
     darkMode={darkMode()}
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
