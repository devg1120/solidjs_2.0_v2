import { createSignal, onCleanup } from "solid-js"
import type {
    AlignType,
    Bounds,
    Connector,
    DiagramPresetType,
    DragMode,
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
    ZOOM_STEP,
} from "./constants"
import {
    cloneShapeWithNewIds,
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
    parseJsonToShapes,
    parseSvgToShapes,
} from "./serializer"
import { getEditorTheme } from "./styles"
import AppHeader from "./components/AppHeader"
import Toolbar1 from "./components/Toolbar1"
import Toolbar2 from "./components/Toolbar2"
import SubToolbar from "./components/SubToolbar"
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

export default function SvgEditor() {
    const [darkMode, setDarkMode] = createSignal<boolean>(false)
    const [shapes, setShapes] = createSignal<Shape[]>(INITIAL_SHAPES)
    const [connectors, setConnectors] =
        createSignal<Connector[]>(INITIAL_CONNECTORS)

    const [undoStack, setUndoStack] = createSignal<HistorySnapshot[]>([])
    const [redoStack, setRedoStack] = createSignal<HistorySnapshot[]>([])

    const [selectedIds, setSelectedIds] = createSignal<string[]>(["1"])
    const [selectedConnectorId, setSelectedConnectorId] = createSignal<
        string | null
    >(null)
    const [editingShapeId, setEditingShapeId] = createSignal<string | null>(
        null,
    )
    const [connectMode, setConnectMode] = createSignal<boolean>(false)
    const [connectSourceId, setConnectSourceId] = createSignal<string | null>(
        null,
    )

    const [canvasBg, setCanvasBg] = createSignal<string>(
        DEFAULT_LIGHT_CANVAS_BG,
    )
    const [canvasWidth, setCanvasWidth] = createSignal<number>(CANVAS_WIDTH)
    const [canvasHeight, setCanvasHeight] = createSignal<number>(CANVAS_HEIGHT)
    const [clipboardShapes, setClipboardShapes] = createSignal<Shape[]>([])
    const [pasteCount, setPasteCount] = createSignal<number>(0)

    const [snapEnabled, setSnapEnabled] = createSignal<boolean>(true)
    const [gridSize, setGridSize] = createSignal<number>(20)
    const [zoom, setZoom] = createSignal<number>(1)

    const [dragMode, setDragMode] = createSignal<DragMode>(null)
    const [activeEndpointId, setActiveEndpointId] = createSignal<string | null>(
        null,
    )
    const [activeWaypointConnId, setActiveWaypointConnId] = createSignal<
        string | null
    >(null)
    const [resizeSession, setResizeSession] =
        createSignal<ResizeSession | null>(null)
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

    const cloneShapesDeep = (list: Shape[]): Shape[] =>
        list.map((s) => ({
            ...s,
            children: s.children ? cloneShapesDeep(s.children) : undefined,
        }))

    const cloneConnectorsDeep = (list: Connector[]): Connector[] =>
        list.map((c) => ({
            ...c,
            waypoint: c.waypoint ? { ...c.waypoint } : null,
        }))

    const pushHistory = () => {
        const snap: HistorySnapshot = {
            shapes: cloneShapesDeep(shapes()),
            connectors: cloneConnectorsDeep(connectors()),
            canvasBg: canvasBg(),
            canvasWidth: canvasWidth(),
            canvasHeight: canvasHeight(),
        }
        setUndoStack((prev) => [...prev.slice(-(MAX_HISTORY - 1)), snap])
        setRedoStack([])
    }

    const undo = () => {
        const stack = undoStack()
        if (stack.length === 0) return
        const prevSnap = stack[stack.length - 1]
        const currentSnap: HistorySnapshot = {
            shapes: cloneShapesDeep(shapes()),
            connectors: cloneConnectorsDeep(connectors()),
            canvasBg: canvasBg(),
            canvasWidth: canvasWidth(),
            canvasHeight: canvasHeight(),
        }
        setUndoStack(stack.slice(0, -1))
        setRedoStack((r) => [...r, currentSnap])
        setShapes(cloneShapesDeep(prevSnap.shapes))
        setConnectors(cloneConnectorsDeep(prevSnap.connectors))
        setCanvasBg(prevSnap.canvasBg)
        setCanvasWidth(prevSnap.canvasWidth)
        setCanvasHeight(prevSnap.canvasHeight)
        setSelectedIds([])
        setSelectedConnectorId(null)
        setEditingShapeId(null)
        notify("操作を元に戻しました")
    }

    const redo = () => {
        const stack = redoStack()
        if (stack.length === 0) return
        const nextSnap = stack[stack.length - 1]
        const currentSnap: HistorySnapshot = {
            shapes: cloneShapesDeep(shapes()),
            connectors: cloneConnectorsDeep(connectors()),
            canvasBg: canvasBg(),
            canvasWidth: canvasWidth(),
            canvasHeight: canvasHeight(),
        }
        setRedoStack(stack.slice(0, -1))
        setUndoStack((u) => [...u, currentSnap])
        setShapes(cloneShapesDeep(nextSnap.shapes))
        setConnectors(cloneConnectorsDeep(nextSnap.connectors))
        setCanvasBg(nextSnap.canvasBg)
        setCanvasWidth(nextSnap.canvasWidth)
        setCanvasHeight(nextSnap.canvasHeight)
        setSelectedIds([])
        setSelectedConnectorId(null)
        setEditingShapeId(null)
        notify("操作をやり直しました")
    }

    const changePageSize = (width: number, height: number, label?: string) => {
        if (canvasWidth() === width && canvasHeight() === height) return
        pushHistory()
        setCanvasWidth(width)
        setCanvasHeight(height)
        notify(
            label
                ? `ページサイズを「${label}」に変更しました`
                : `ページサイズを ${width}×${height}px に変更しました`,
        )
    }

    const togglePageOrientation = () => {
        const w = canvasWidth()
        const h = canvasHeight()
        changePageSize(h, w, h > w ? "縦向き (Portrait)" : "横向き (Landscape)")
    }
    const toggleDarkMode = () => {
        const next = !darkMode()
        setDarkMode(next)
        const currentBg = canvasBg().toLowerCase()
        if (next && currentBg === DEFAULT_LIGHT_CANVAS_BG.toLowerCase()) {
            setCanvasBg(DEFAULT_DARK_CANVAS_BG)
        } else if (
            !next &&
            currentBg === DEFAULT_DARK_CANVAS_BG.toLowerCase()
        ) {
            setCanvasBg(DEFAULT_LIGHT_CANVAS_BG)
        }
        notify(
            next
                ? "ダークモードに切り替えました"
                : "ライトモードに切り替えました",
        )
    }

    const zoomIn = () =>
        setZoom((z) =>
            Math.min(MAX_ZOOM, Math.round((z + ZOOM_STEP) * 100) / 100),
        )
    const zoomOut = () =>
        setZoom((z) =>
            Math.max(MIN_ZOOM, Math.round((z - ZOOM_STEP) * 100) / 100),
        )
    const resetZoom = () => setZoom(1)

    const snapVal = (val: number) => {
        if (!snapEnabled()) return val
        const g = gridSize()
        return Math.round(val / g) * g
    }

    const singleSelectedShape = () => {
        const ids = selectedIds()
        if (ids.length !== 1) return null
        return shapes().find((s) => s.id === ids[0]) || null
    }

    const singleSelectedIndex = () => {
        const ids = selectedIds()
        if (ids.length !== 1) return -1
        return shapes().findIndex((s) => s.id === ids[0])
    }

    const selectedConnector = () => {
        const cid = selectedConnectorId()
        if (!cid) return null
        return connectors().find((c) => c.id === cid) || null
    }

    const editingShape = () => {
        const eid = editingShapeId()
        if (!eid) return null
        return shapes().find((s) => s.id === eid) || null
    }

    const hasSelectedGroup = () =>
        shapes().some((s) => selectedIds().includes(s.id) && s.type === "group")

    const toSvgCoords = (clientX: number, clientY: number) => {
        if (!svgRef) return { x: clientX, y: clientY }
        const rect = svgRef.getBoundingClientRect()
        const scaleX = rect.width > 0 ? rect.width / canvasWidth() : zoom()
        const scaleY = rect.height > 0 ? rect.height / canvasHeight() : zoom()
        return {
            x: (clientX - rect.left) / (scaleX || 1),
            y: (clientY - rect.top) / (scaleY || 1),
        }
    }

    const bringSmallShapesToFront = () => {
        if (shapes().length < 2) return
        pushHistory()
        setShapes((prev) =>
            [...prev].sort((a, b) => {
                if (a.type === "lane" && b.type !== "lane") return -1
                if (b.type === "lane" && a.type !== "lane") return 1
                return getShapeArea(b) - getShapeArea(a)
            }),
        )
        notify("スイムレーンを背面に、小さい図形を前面に整理しました")
    }

    const alignSelectedShapes = (mode: AlignType) => {
        const ids = selectedIds()
        if (ids.length < 2) return
        const targetShapes = shapes().filter((s) => ids.includes(s.id))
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
            const sorted = [...entries].sort(
                (a, b) => a.bounds.minX - b.bounds.minX,
            )
            const totalWidth = sorted.reduce(
                (acc, e) => acc + (e.bounds.maxX - e.bounds.minX),
                0,
            )
            const gap =
                (groupMaxX - groupMinX - totalWidth) / (sorted.length - 1)
            let cursor = groupMinX
            for (const item of sorted) {
                deltaMap.set(item.shape.id, {
                    dx: cursor - item.bounds.minX,
                    dy: 0,
                })
                cursor += item.bounds.maxX - item.bounds.minX + gap
            }
        } else if (mode === "distV" && entries.length >= 3) {
            const sorted = [...entries].sort(
                (a, b) => a.bounds.minY - b.bounds.minY,
            )
            const totalHeight = sorted.reduce(
                (acc, e) => acc + (e.bounds.maxY - e.bounds.minY),
                0,
            )
            const gap =
                (groupMaxY - groupMinY - totalHeight) / (sorted.length - 1)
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
                if (mode === "centerX")
                    dx = groupCenterX - (bounds.minX + w / 2)
                if (mode === "right") dx = groupMaxX - bounds.maxX
                if (mode === "top") dy = groupMinY - bounds.minY
                if (mode === "centerY")
                    dy = groupCenterY - (bounds.minY + h / 2)
                if (mode === "bottom") dy = groupMaxY - bounds.maxY
                deltaMap.set(shape.id, { dx, dy })
            }
        }

        setShapes((prev) =>
            prev.map((s) => {
                const d = deltaMap.get(s.id)
                return d ? translateShape(s, d.dx, d.dy) : s
            }),
        )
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
        setConnectors((prev) => [...prev, newConn])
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
        setConnectors((prev) =>
            prev.map((c) => {
                if (c.id !== id) return c
                const next = { ...c, ...updates }
                if (next.anchorMode === "center") {
                    next.startEdgeEndType = "none"
                    next.endEdgeEndType = "none"
                }
                return next
            }),
        )
    }

    const removeConnector = (id: string) => {
        pushHistory()
        setConnectors((prev) => prev.filter((c) => c.id !== id))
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
        const copied = shapes()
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
        setShapes((prev) => [...prev, ...pasted])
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
        setShapes((prev) => prev.filter((s) => !selectedSet.has(s.id)))
        setConnectors((prev) =>
            prev.filter(
                (c) => !selectedSet.has(c.fromId) && !selectedSet.has(c.toId),
            ),
        )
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
    const addShape = (
        type: Exclude<ShapeType, "group">,
        customLabel?: string,
    ) => {
        pushHistory()
        const baseX = snapVal(120 + Math.round(Math.random() * 80))
        const baseY = snapVal(100 + Math.round(Math.random() * 80))
        const id = crypto.randomUUID()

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
            setShapes((prev) => [newLane, ...prev])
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

        setShapes((prev) => [...prev, newShape])
        setSelectedIds([newShape.id])
        setSelectedConnectorId(null)
    }

    const toggleLaneCollapse = (laneId: string) => {
        const target = shapes().find(
            (s) => s.id === laneId && s.type === "lane",
        )
        if (!target) return
        pushHistory()
        const nextCollapsed = !target.collapsed
        setShapes((prev) =>
            prev.map((s) => {
                if (s.id !== laneId) return s
                if (nextCollapsed) {
                    return {
                        ...s,
                        collapsed: true,
                        expandedHeight:
                            s.height > LANE_HEADER_HEIGHT
                                ? s.height
                                : (s.expandedHeight ?? 150),
                        height: LANE_HEADER_HEIGHT,
                    }
                }
                return {
                    ...s,
                    collapsed: false,
                    height: s.expandedHeight ?? 150,
                }
            }),
        )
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
        const b = getShapeBounds(src)
        const w = Math.max(120, src.width || 140)
        const h = Math.max(70, src.height || 80)
        const gap = 50

        const rawX = direction === "right" ? b.maxX + gap : b.minX
        const rawY = direction === "down" ? b.maxY + gap : b.minY
        const nextX = Math.min(
            canvasWidth() - w - 20,
            Math.max(20, snapVal(rawX)),
        )
        const nextY = Math.min(
            canvasHeight() - h - 20,
            Math.max(20, snapVal(rawY)),
        )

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

        setShapes((prev) => [...prev, nextNode])
        setConnectors((prev) => [...prev, nextConn])
        setSelectedIds([nextNode.id])
        setSelectedConnectorId(null)
        notify("接続済みノードを追加しました")
    }
    const applyDiagramPreset = (kind: DiagramPresetType) => {
        pushHistory()
        const preset = createDiagramPreset(kind)
        setShapes(preset.shapes)
        setConnectors(preset.connectors)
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
        setShapes((prev) =>
            prev.map((shape) =>
                shape.id === id ? { ...shape, ...updates } : shape,
            ),
        )
    }

    const updateSelectedShapesBulk = (updates: Partial<Shape>) => {
        const ids = selectedIds()
        if (ids.length === 0) return
        pushHistory()
        const idSet = new Set(ids)
        setShapes((prev) =>
            prev.map((s) => (idSet.has(s.id) ? { ...s, ...updates } : s)),
        )
        notify(`${ids.length} 件の要素スタイルを一括更新しました`)
    }

    const groupSelected = () => {
        const ids = selectedIds()
        if (ids.length < 2) return
        const currentShapes = shapes()
        const targets = currentShapes.filter(
            (s) => ids.includes(s.id) && s.type !== "lane",
        )
        if (targets.length < 2) return

        pushHistory()
        let insertIndex = 0
        currentShapes.forEach((s, idx) => {
            if (ids.includes(s.id)) insertIndex = idx
        })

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

        const targetIds = new Set(targets.map((t) => t.id))
        const remainingBefore = currentShapes
            .slice(0, insertIndex + 1)
            .filter((s) => !targetIds.has(s.id))
        const remainingAfter = currentShapes
            .slice(insertIndex + 1)
            .filter((s) => !targetIds.has(s.id))

        setShapes([...remainingBefore, groupShape, ...remainingAfter])
        setSelectedIds([newGroupId])
        notify(`${targets.length} 個の要素を合成しました`)
    }

    const ungroupSelected = () => {
        const ids = selectedIds()
        if (ids.length === 0) return
        const nextShapes: Shape[] = []
        const nextSelected: string[] = []
        let ungroupedCount = 0

        for (const s of shapes()) {
            if (ids.includes(s.id) && s.type === "group" && s.children) {
                for (const child of s.children) {
                    nextShapes.push(child)
                    nextSelected.push(child.id)
                }
                ungroupedCount++
            } else {
                nextShapes.push(s)
                if (ids.includes(s.id)) nextSelected.push(s.id)
            }
        }

        if (ungroupedCount > 0) {
            pushHistory()
            setShapes(nextShapes)
            setSelectedIds(nextSelected)
            notify(`${ungroupedCount} 個の合成グループを解除しました`)
        }
    }

    const moveOrder = (direction: OrderDirection) => {
        const ids = selectedIds()
        if (ids.length === 0) return
        pushHistory()
        setShapes((prev) => {
            const selectedSet = new Set(ids)
            if (direction === "front") {
                return [
                    ...prev.filter((s) => !selectedSet.has(s.id)),
                    ...prev.filter((s) => selectedSet.has(s.id)),
                ]
            }
            if (direction === "back") {
                return [
                    ...prev.filter((s) => selectedSet.has(s.id)),
                    ...prev.filter((s) => !selectedSet.has(s.id)),
                ]
            }
            const next = [...prev]
            if (direction === "forward") {
                for (let i = next.length - 2; i >= 0; i--) {
                    if (
                        selectedSet.has(next[i].id) &&
                        !selectedSet.has(next[i + 1].id)
                    ) {
                        ;[next[i], next[i + 1]] = [next[i + 1], next[i]]
                    }
                }
            } else if (direction === "backward") {
                for (let i = 1; i < next.length; i++) {
                    if (
                        selectedSet.has(next[i].id) &&
                        !selectedSet.has(next[i - 1].id)
                    ) {
                        ;[next[i], next[i - 1]] = [next[i - 1], next[i]]
                    }
                }
            }
            return next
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
            if (shape.type === "lane") {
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
            shape.type === "lane"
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
            initialShape: cloneShapeWithNewIds(shape),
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
            const lane = allShapes.find((s) => s.id === id && s.type === "lane")
            if (!lane) continue
            const fullH = lane.collapsed
                ? (lane.expandedHeight ?? 150)
                : lane.height
            const laneBox: Bounds = {
                minX: lane.x,
                minY: lane.y,
                maxX: lane.x + lane.width,
                maxY: lane.y + fullH,
            }
            for (const s of allShapes) {
                if (s.type === "lane" || result.has(s.id)) continue
                const b = getShapeBounds(s)
                const cx = (b.minX + b.maxX) / 2
                const cy = (b.minY + b.maxY) / 2
                if (
                    cx >= laneBox.minX &&
                    cx <= laneBox.maxX &&
                    cy >= laneBox.minY &&
                    cy <= laneBox.maxY
                ) {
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

        if (mode === "waypoint") {
            const cid = activeWaypointConnId()
            if (!cid) return
            if (!didMutateInDrag()) {
                pushHistory()
                setDidMutateInDrag(true)
            }
            setConnectors((prev) =>
                prev.map((c) =>
                    c.id === cid
                        ? {
                              ...c,
                              waypoint: { x: snapVal(pt.x), y: snapVal(pt.y) },
                          }
                        : c,
                ),
            )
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

            const hiddenSet = getHiddenShapeIdsByCollapsedLanes(shapes())
            const hitIds = shapes()
                .filter(
                    (s) =>
                        s.type !== "lane" &&
                        !hiddenSet.has(s.id) &&
                        isIntersecting(getShapeBounds(s), box),
                )
                .map((s) => s.id)

            setSelectedIds(
                Array.from(
                    new Set([...nextMarquee.baseSelectedIds, ...hitIds]),
                ),
            )
            return
        }

        if (mode === "resize") {
            const session = resizeSession()
            if (!session) return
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
            setShapes((prev) =>
                prev.map((s) =>
                    s.id === session.shapeId
                        ? scaleShapeToBounds(
                              { ...session.initialShape, id: s.id },
                              session.initialBounds,
                              nextBounds,
                          )
                        : s,
                ),
            )
            return
        }

        if (mode === "move") {
            const prevPt = lastPointer()
            const rawDx = pt.x - prevPt.x
            const rawDy = pt.y - prevPt.y
            if (rawDx === 0 && rawDy === 0) return

            const allShapes = shapes()
            const selectedSet = expandMoveTargetIds(selectedIds(), allShapes)
            const firstTarget = allShapes.find((s) =>
                selectedIds().includes(s.id),
            )

            if (snapEnabled() && firstTarget) {
                const b = getShapeBounds(firstTarget)
                const snapDx = snapVal(b.minX + rawDx) - b.minX
                const snapDy = snapVal(b.minY + rawDy) - b.minY
                if (snapDx === 0 && snapDy === 0) return

                if (!didMutateInDrag()) {
                    pushHistory()
                    setDidMutateInDrag(true)
                }
                setLastPointer({ x: prevPt.x + snapDx, y: prevPt.y + snapDy })
                setShapes((prev) =>
                    prev.map((s) =>
                        selectedSet.has(s.id)
                            ? translateShape(s, snapDx, snapDy)
                            : s,
                    ),
                )
            } else {
                if (!didMutateInDrag()) {
                    pushHistory()
                    setDidMutateInDrag(true)
                }
                setLastPointer(pt)
                setShapes((prev) =>
                    prev.map((s) =>
                        selectedSet.has(s.id)
                            ? translateShape(s, rawDx, rawDy)
                            : s,
                    ),
                )
            }
            return
        }

        if (mode === "endpoint1" || mode === "endpoint2") {
            const targetId = activeEndpointId()
            if (!targetId) return
            if (!didMutateInDrag()) {
                pushHistory()
                setDidMutateInDrag(true)
            }
            const nx = snapVal(pt.x)
            const ny = snapVal(pt.y)
            setLastPointer(pt)
            setShapes((prev) =>
                prev.map((s) => {
                    if (s.id !== targetId || s.type !== "line") return s
                    return mode === "endpoint1"
                        ? { ...s, x: nx, y: ny }
                        : { ...s, x2: nx, y2: ny }
                }),
            )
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
    const currentSvgCode = () =>
        generateSvgCode(
            shapes(),
            connectors(),
            canvasBg(),
            canvasWidth(),
            canvasHeight(),
        )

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
            "drawing.svg",
            "image/svg+xml;charset=utf-8",
        )
        notify("drawing.svg を保存しました")
    }

    const exportPngFile = () => {
        const svgBlob = new Blob([currentSvgCode()], {
            type: "image/svg+xml;charset=utf-8",
        })
        const url = URL.createObjectURL(svgBlob)
        const img = new Image()
        img.onload = () => {
            const scale = 2
            const canvas = document.createElement("canvas")
            canvas.width = canvasWidth() * scale
            canvas.height = canvasHeight() * scale
            const ctx = canvas.getContext("2d")
            if (ctx) {
                ctx.scale(scale, scale)
                ctx.drawImage(img, 0, 0)
                canvas.toBlob((pngBlob) => {
                    if (pngBlob) {
                        const pngUrl = URL.createObjectURL(pngBlob)
                        const a = document.createElement("a")
                        a.href = pngUrl
                        a.download = "drawing.png"
                        document.body.appendChild(a)
                        a.click()
                        a.remove()
                        URL.revokeObjectURL(pngUrl)
                        notify("drawing.png (2x) を保存しました")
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
        const payload = JSON.stringify(
            {
                version: 9,
                width: canvasWidth(),
                height: canvasHeight(),
                backgroundColor: canvasBg(),
                shapes: shapes(),
                connectors: connectors(),
            },
            null,
            2,
        )
        triggerDownload(
            payload,
            "drawing-project.json",
            "application/json;charset=utf-8",
        )
        notify("drawing-project.json を保存しました")
    }

    const handleFileChange = async (e: Event) => {
        const input = e.currentTarget as HTMLInputElement
        const file = input.files?.[0]
        if (!file) return

        try {
            const text = await file.text()
            const lowerName = file.name.toLowerCase()
            let importedShapes: Shape[] = []
            let importedConnectors: Connector[] = []
            let importedBg: string | undefined
            let importedWidth: number | undefined
            let importedHeight: number | undefined

            if (
                lowerName.endsWith(".json") ||
                file.type === "application/json"
            ) {
                const parsed = parseJsonToShapes(text)
                importedShapes = parsed.importedShapes
                importedConnectors = parsed.importedConnectors
                importedBg = parsed.importedBg
                importedWidth = parsed.importedWidth
                importedHeight = parsed.importedHeight
            } else if (
                lowerName.endsWith(".svg") ||
                file.type.includes("svg")
            ) {
                const parsed = parseSvgToShapes(text)
                importedShapes = parsed.importedShapes
                importedConnectors = parsed.importedConnectors
                importedBg = parsed.importedBg
                importedWidth = parsed.importedWidth
                importedHeight = parsed.importedHeight
            } else {
                try {
                    const parsed = parseSvgToShapes(text)
                    importedShapes = parsed.importedShapes
                    importedConnectors = parsed.importedConnectors
                    importedBg = parsed.importedBg
                    importedWidth = parsed.importedWidth
                    importedHeight = parsed.importedHeight
                } catch {
                    const parsed = parseJsonToShapes(text)
                    importedShapes = parsed.importedShapes
                    importedConnectors = parsed.importedConnectors
                    importedBg = parsed.importedBg
                    importedWidth = parsed.importedWidth
                    importedHeight = parsed.importedHeight
                }
            }

            if (importedShapes.length === 0) {
                notify("読み込める図形要素が見つかりませんでした")
                return
            }

            pushHistory()
            if (replaceOnImport()) {
                setShapes(importedShapes)
                setConnectors(importedConnectors)
                if (importedBg) setCanvasBg(importedBg)
                if (importedWidth && importedHeight) {
                    setCanvasWidth(importedWidth)
                    setCanvasHeight(importedHeight)
                }
            } else {
                setShapes((prev) => [...prev, ...importedShapes])
                setConnectors((prev) => [...prev, ...importedConnectors])
            }
            setSelectedIds(importedShapes.map((s) => s.id))
            setSelectedConnectorId(null)
            notify(
                `${file.name} から ${importedShapes.length} 件の要素と ${importedConnectors.length} 件のコネクタを読み込みました`,
            )
        } catch (err) {
            const message =
                err instanceof Error
                    ? err.message
                    : "ファイルの読み込みに失敗しました"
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
            <Toolbar1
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
            <Toolbar2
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
            <SubToolbar
                theme={theme()}
                darkMode={darkMode()}
                undoCount={undoStack().length}
                redoCount={redoStack().length}
                selectedIdsCount={selectedIds().length}
                clipboardCount={clipboardShapes().length}
                hasSelectedGroup={hasSelectedGroup()}
                hasRemovableTarget={hasRemovableTarget()}
                removableCount={
                    selectedConnectorId() ? 1 : selectedIds().length
                }
                snapEnabled={snapEnabled()}
                gridSize={gridSize()}
                zoom={zoom()}
                canvasBg={canvasBg()}
                canvasWidth={canvasWidth()}
                canvasHeight={canvasHeight()}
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
                    setCanvasBg(color)
                }}
                onChangePageSize={changePageSize}
                onToggleOrientation={togglePageOrientation}
                onToggleReplaceOnImport={setReplaceOnImport}
            />
            <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>
                <CanvasStage
                    theme={theme()}
                    darkMode={darkMode()}
                    shapes={shapes()}
                    connectors={connectors()}
                    selectedIds={selectedIds()}
                    selectedConnectorId={selectedConnectorId()}
                    editingShape={editingShape()}
                    connectMode={connectMode()}
                    connectSourceId={connectSourceId()}
                    canvasBg={canvasBg()}
                    canvasWidth={canvasWidth()}
                    canvasHeight={canvasHeight()}
                    snapEnabled={snapEnabled()}
                    gridSize={gridSize()}
                    zoom={zoom()}
                    marquee={marquee()}
                    statusMessage={statusMessage()}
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
                    totalShapesCount={shapes().length}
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
