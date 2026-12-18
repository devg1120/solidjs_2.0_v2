import type {
  Bounds,
  Connector,
  ConnectorEdgeEndType,
  ConnectorGeometryResult,
  ConnectorPort,
  ConnectorStrokeStyle,
  EdgePointResult,
  Shape,
  ShapeBorderStyle,
  ShapePortCounts,
  EditorLayer,
} from "./types"

import {
 DEFAULT_BORDER_STYLE,
 DEFAULT_BORDER_WIDTH,
 DEFAULT_GRADIENT_ANGLE,
 LANE_HEADER_HEIGHT,
} from "./constants"


export type RectSide = "top" | "right" | "bottom" | "left"

export const getRectSidePortPoints = (
  bounds: Bounds,
  side: RectSide,
  count = 1,
): EdgePointResult[] => {
  const n = Math.max(1, Math.min(12, Math.floor(count || 1)))
  const w = bounds.maxX - bounds.minX
  const h = bounds.maxY - bounds.minY
  const points: EdgePointResult[] = []

  for (let i = 0; i < n; i++) {
    // 1個なら 0.5（中央）、複数なら 1/(n+1), 2/(n+1)... で辺に沿って均等配置
    const t = (i + 1) / (n + 1)
    if (side === "top") {
      points.push({ x: bounds.minX + w * t, y: bounds.minY, nx: 0, ny: -1 })
    } else if (side === "bottom") {
      points.push({ x: bounds.minX + w * t, y: bounds.maxY, nx: 0, ny: 1 })
    } else if (side === "left") {
      points.push({ x: bounds.minX, y: bounds.minY + h * t, nx: -1, ny: 0 })
    } else {
      points.push({ x: bounds.maxX, y: bounds.minY + h * t, nx: 1, ny: 0 })
    }
  }
  return points
}

// 3. getShapePortPoint を portIndex 対応版に置き換え
export const getShapePortPoint = (
  shape: Shape,
  bounds: Bounds,
  port: ConnectorPort | undefined,
  targetX: number,
  targetY: number,
  portIndex?: number,
): EdgePointResult => {
  const center = getBoundsCenter(bounds)
  const resolvedPort = port ?? "auto"

  // 長方形（rect）の場合は辺ごとの複数ポート配置を計算
  if (shape.type === "rect") {
    const counts: ShapePortCounts = shape.ports ?? {}
    if (resolvedPort !== "auto") {
      const sideCount = Math.max(1, counts[resolvedPort] ?? 1)
      const pts = getRectSidePortPoints(bounds, resolvedPort, sideCount)
      const idx = Math.max(0, Math.min(pts.length - 1, portIndex ?? 0))
      return pts[idx]
    }

    // 「自動」の場合は全辺の全ポート候補から最も近いポートへ接続
    const hasCustomPorts =
      (counts.top ?? 1) > 1 ||
      (counts.right ?? 1) > 1 ||
      (counts.bottom ?? 1) > 1 ||
      (counts.left ?? 1) > 1

    if (hasCustomPorts) {
      const allCandidates: EdgePointResult[] = [
        ...getRectSidePortPoints(bounds, "top", counts.top ?? 1),
        ...getRectSidePortPoints(bounds, "right", counts.right ?? 1),
        ...getRectSidePortPoints(bounds, "bottom", counts.bottom ?? 1),
        ...getRectSidePortPoints(bounds, "left", counts.left ?? 1),
      ]
      let best = allCandidates[0]
      let bestDist = Infinity
      for (const c of allCandidates) {
        const d = Math.hypot(targetX - c.x, targetY - c.y)
        if (d < bestDist) {
          bestDist = d
          best = c
        }
      }
      return best
    }
  }

  // 長方形以外の標準4方向ポート
  if (resolvedPort === "top") {
    return { x: center.x, y: bounds.minY, nx: 0, ny: -1 }
  }
  if (resolvedPort === "right") {
    return { x: bounds.maxX, y: center.y, nx: 1, ny: 0 }
  }
  if (resolvedPort === "bottom") {
    return { x: center.x, y: bounds.maxY, nx: 0, ny: 1 }
  }
  if (resolvedPort === "left") {
    return { x: bounds.minX, y: center.y, nx: -1, ny: 0 }
  }

  if (shape.type === "diamond") {
    const candidates: EdgePointResult[] = [
      { x: center.x, y: bounds.minY, nx: 0, ny: -1 },
      { x: bounds.maxX, y: center.y, nx: 1, ny: 0 },
      { x: center.x, y: bounds.maxY, nx: 0, ny: 1 },
      { x: bounds.minX, y: center.y, nx: -1, ny: 0 },
    ]
    let best = candidates[0]
    let bestDist = Infinity
    for (const c of candidates) {
      const d = Math.hypot(targetX - c.x, targetY - c.y)
      if (d < bestDist) {
        bestDist = d
        best = c
      }
    }
    return best
  }

  return getRectEdgePointToward(bounds, targetX, targetY)
}


export const fmtNum = (n: number) => Math.round(n * 100) / 100

export const sanitizeIdToken = (id: string) =>
 id.replace(/[^a-zA-Z0-9_-]/g, "_")

export const angleToGradientCoords = (angleDeg = DEFAULT_GRADIENT_ANGLE) => {
 const rad = ((angleDeg - 90) * Math.PI) / 180
 const x1 = 50 - Math.cos(rad) * 50
 const y1 = 50 - Math.sin(rad) * 50
 const x2 = 50 + Math.cos(rad) * 50
 const y2 = 50 + Math.sin(rad) * 50
 return {
  x1: `${fmtNum(x1)}%`,
  y1: `${fmtNum(y1)}%`,
  x2: `${fmtNum(x2)}%`,
  y2: `${fmtNum(y2)}%`,
 }
}

export const getDiamondPoints = (s: Shape, inset = 0): string => {
 const x = s.x + inset
 const y = s.y + inset
 const w = Math.max(1, s.width - inset * 2)
 const h = Math.max(1, s.height - inset * 2)
 const cx = x + w / 2
 const cy = y + h / 2
 const rightX = x + w
 const bottomY = y + h
 return `${fmtNum(cx)},${fmtNum(y)} ${fmtNum(rightX)},${fmtNum(cy)} ${fmtNum(cx)},${fmtNum(bottomY)} ${fmtNum(x)},${fmtNum(cy)}`
}

export const getBorderDashArray = (
 style?: ShapeBorderStyle,
 width = DEFAULT_BORDER_WIDTH,
): string | undefined => {
 const s = style || DEFAULT_BORDER_STYLE
 const w = Math.max(1, width)
 if (s === "dashed") return `${fmtNum(w * 4)} ${fmtNum(w * 2.5)}`
 if (s === "dotted") return `${fmtNum(w)} ${fmtNum(w * 2.2)}`
 return undefined
}

export const getConnectorDashArray = (
 style?: ConnectorStrokeStyle,
 width = 2,
): string | undefined => {
 const s = style || "solid"
 const w = Math.max(1, width)
 if (s === "dashed") return `${fmtNum(w * 4)} ${fmtNum(w * 2.5)}`
 if (s === "dotted") return `${fmtNum(w)} ${fmtNum(w * 2.2)}`
 return undefined
}

export const getDoubleLineMetrics = (borderWidth = DEFAULT_BORDER_WIDTH) => {
 const subStrokeWidth = Math.max(1, fmtNum(borderWidth * 0.45))
 const gap = Math.max(2, fmtNum(borderWidth * 0.9))
 const inset = fmtNum(subStrokeWidth + gap)
 return { subStrokeWidth, gap, inset }
}

export const getEffectiveLabelFontSize = (s: Shape): number => {
 const base = s.labelFontSize ?? 14
 if (!s.autoFitLabel || !s.label) return base
 const usableW =
  s.type === "diamond"
   ? Math.max(24, s.width * 0.56)
   : Math.max(24, s.width - 20)
 const charCount = Math.max(1, s.label.length)
 const fitted = Math.floor(usableW / Math.max(0.55, charCount * 0.62))
 return Math.max(9, Math.min(base, fitted))
}

export const getShapeBounds = (s: Shape): Bounds => {
 if (s.type === "line") {
  const x2 = s.x2 ?? s.x + 100
  const y2 = s.y2 ?? s.y
  return {
   minX: Math.min(s.x, x2),
   minY: Math.min(s.y, y2),
   maxX: Math.max(s.x, x2),
   maxY: Math.max(s.y, y2),
  }
 }
 if (s.type === "text") {
  const fs = s.fontSize || 24
  const estW = Math.max(24, (s.text?.length || 1) * fs * 0.62)
  const estH = fs * 1.25
  const align = s.textAlign || "start"
  if (align === "middle") {
   return {
    minX: s.x - estW / 2,
    minY: s.y,
    maxX: s.x + estW / 2,
    maxY: s.y + estH,
   }
  }
  if (align === "end") {
   return { minX: s.x - estW, minY: s.y, maxX: s.x, maxY: s.y + estH }
  }
  return { minX: s.x, minY: s.y, maxX: s.x + estW, maxY: s.y + estH }
 }
 if (s.type === "group" && s.children && s.children.length > 0) {
  const childBounds = s.children.map(getShapeBounds)
  return {
   minX: Math.min(...childBounds.map((b) => b.minX)),
   minY: Math.min(...childBounds.map((b) => b.minY)),
   maxX: Math.max(...childBounds.map((b) => b.maxX)),
   maxY: Math.max(...childBounds.map((b) => b.maxY)),
  }
 }
 if (s.type === "lane") {
  const h = s.collapsed ? LANE_HEADER_HEIGHT : s.height
  return { minX: s.x, minY: s.y, maxX: s.x + s.width, maxY: s.y + h }
 }
 return { minX: s.x, minY: s.y, maxX: s.x + s.width, maxY: s.y + s.height }
}

export const getHiddenShapeIdsByCollapsedLanes = (
 allShapes: Shape[],
): Set<string> => {
 const hidden = new Set<string>()
 const collapsedLanes = allShapes.filter(
  (s) => s.type === "lane" && s.collapsed,
 )
 if (collapsedLanes.length === 0) return hidden

 for (const lane of collapsedLanes) {
  const fullH = lane.expandedHeight ?? Math.max(lane.height, 140)
  const fullBounds: Bounds = {
   minX: lane.x,
   minY: lane.y,
   maxX: lane.x + lane.width,
   maxY: lane.y + fullH,
  }
  for (const s of allShapes) {
   if (s.id === lane.id || s.type === "lane") continue
   const b = getShapeBounds(s)
   const cx = (b.minX + b.maxX) / 2
   const cy = (b.minY + b.maxY) / 2
   if (
    cx >= fullBounds.minX &&
    cx <= fullBounds.maxX &&
    cy >= fullBounds.minY &&
    cy <= fullBounds.maxY
   ) {
    hidden.add(s.id)
   }
  }
 }
 return hidden
}

export const getShapeArea = (s: Shape): number => {
 const b = getShapeBounds(s)
 return Math.max(1, (b.maxX - b.minX) * (b.maxY - b.minY))
}

export const getBoundsCenter = (b: Bounds) => ({
 x: (b.minX + b.maxX) / 2,
 y: (b.minY + b.maxY) / 2,
})

export const getRectEdgePointToward = (
 bounds: Bounds,
 targetX: number,
 targetY: number,
): EdgePointResult => {
 const center = getBoundsCenter(bounds)
 const halfW = Math.max(1, (bounds.maxX - bounds.minX) / 2)
 const halfH = Math.max(1, (bounds.maxY - bounds.minY) / 2)
 const dx = targetX - center.x
 const dy = targetY - center.y

 if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) {
  return { x: center.x + halfW, y: center.y, nx: 1, ny: 0 }
 }

 const tx = Math.abs(dx) / halfW
 const ty = Math.abs(dy) / halfH

 if (tx >= ty) {
  const signX = dx >= 0 ? 1 : -1
  const clampedY = Math.max(
   bounds.minY,
   Math.min(
    bounds.maxY,
    center.y + (dy / Math.max(1e-6, Math.abs(dx))) * halfW,
   ),
  )
  return {
   x: signX > 0 ? bounds.maxX : bounds.minX,
   y: clampedY,
   nx: signX,
   ny: 0,
  }
 }
 const signY = dy >= 0 ? 1 : -1
 const clampedX = Math.max(
  bounds.minX,
  Math.min(bounds.maxX, center.x + (dx / Math.max(1e-6, Math.abs(dy))) * halfH),
 )
 return {
  x: clampedX,
  y: signY > 0 ? bounds.maxY : bounds.minY,
  nx: 0,
  ny: signY,
 }
}
/*
export const getShapePortPoint = (
 shape: Shape,
 bounds: Bounds,
 port: ConnectorPort | undefined,
 targetX: number,
 targetY: number,
): EdgePointResult => {
 const center = getBoundsCenter(bounds)
 const resolvedPort = port ?? "auto"

 if (resolvedPort === "top") {
  return { x: center.x, y: bounds.minY, nx: 0, ny: -1 }
 }
 if (resolvedPort === "right") {
  return { x: bounds.maxX, y: center.y, nx: 1, ny: 0 }
 }
 if (resolvedPort === "bottom") {
  return { x: center.x, y: bounds.maxY, nx: 0, ny: 1 }
 }
 if (resolvedPort === "left") {
  return { x: bounds.minX, y: center.y, nx: -1, ny: 0 }
 }

 if (shape.type === "diamond") {
  const candidates: EdgePointResult[] = [
   { x: center.x, y: bounds.minY, nx: 0, ny: -1 },
   { x: bounds.maxX, y: center.y, nx: 1, ny: 0 },
   { x: center.x, y: bounds.maxY, nx: 0, ny: 1 },
   { x: bounds.minX, y: center.y, nx: -1, ny: 0 },
  ]
  let best = candidates[0]
  let bestDist = Infinity
  for (const c of candidates) {
   const d = Math.hypot(targetX - c.x, targetY - c.y)
   if (d < bestDist) {
    bestDist = d
    best = c
   }
  }
  return best
 }

 return getRectEdgePointToward(bounds, targetX, targetY)
}
*/

interface Pt {
 x: number
 y: number
}

interface OrthoRouteResult {
 points: Pt[]
 handleX: number
 handleY: number
 startTipAngleRad: number
 endTipAngleRad: number
}

const buildOrthogonalPoints = (
 startX: number,
 startY: number,
 startNx: number,
 startNy: number,
 endX: number,
 endY: number,
 endNx: number,
 endNy: number,
 waypoint: { x: number; y: number } | null | undefined,
 parallelOffset: number,
 isSelfLoop: boolean,
): OrthoRouteResult => {
 const STUB = 24
 const sNx =
  startNx === 0 && startNy === 0 ? (endX >= startX ? 1 : -1) : startNx
 const sNy = startNx === 0 && startNy === 0 ? 0 : startNy
 const eNx = endNx === 0 && endNy === 0 ? (startX >= endX ? 1 : -1) : endNx
 const eNy = endNx === 0 && endNy === 0 ? 0 : endNy

 const p0 = { x: startX, y: startY }
 const pEnd = { x: endX, y: endY }
 const sStub = { x: startX + sNx * STUB, y: startY + sNy * STUB }
 const eStub = { x: endX + eNx * STUB, y: endY + eNy * STUB }

 let pts: Pt[] = []

 if (waypoint) {
  if (Math.abs(sNx) > 0 && Math.abs(eNx) > 0) {
   pts = [
    p0,
    sStub,
    { x: sStub.x, y: waypoint.y },
    { x: eStub.x, y: waypoint.y },
    eStub,
    pEnd,
   ]
  } else if (Math.abs(sNy) > 0 && Math.abs(eNy) > 0) {
   pts = [
    p0,
    sStub,
    { x: waypoint.x, y: sStub.y },
    { x: waypoint.x, y: eStub.y },
    eStub,
    pEnd,
   ]
  } else if (Math.abs(sNx) > 0) {
   pts = [
    p0,
    { x: waypoint.x, y: startY },
    { x: waypoint.x, y: eStub.y },
    eStub,
    pEnd,
   ]
  } else {
   pts = [
    p0,
    { x: startX, y: waypoint.y },
    { x: eStub.x, y: waypoint.y },
    eStub,
    pEnd,
   ]
  }
 } else if (isSelfLoop) {
  const loopOut = 36 + Math.abs(parallelOffset)
  const out1 = { x: startX + sNx * loopOut, y: startY + sNy * loopOut }
  const out2 = { x: endX + eNx * loopOut, y: endY + eNy * loopOut }
  if (sNx === eNx && sNy === eNy) {
   const sideShift = 28
   const pA = {
    x: out1.x + (sNy !== 0 ? sideShift : 0),
    y: out1.y + (sNx !== 0 ? sideShift : 0),
   }
   const pB = {
    x: startX + (sNy !== 0 ? sideShift : 0),
    y: startY + (sNx !== 0 ? sideShift : 0),
   }
   pts = [p0, out1, pA, pB]
  } else {
   const corner =
    Math.abs(sNx) > 0 ? { x: out1.x, y: out2.y } : { x: out2.x, y: out1.y }
   pts = [p0, out1, corner, out2, pEnd]
  }
 } else if (Math.abs(sNx) > 0 && Math.abs(eNx) > 0) {
  const facing = (endX - startX) * sNx > STUB * 2 && sNx === -eNx
  if (facing) {
   const midX = (startX + endX) / 2 + parallelOffset * 0.6
   pts = [p0, { x: midX, y: startY }, { x: midX, y: endY }, pEnd]
  } else {
   const midY = (startY + endY) / 2 + parallelOffset * 0.6
   pts = [
    p0,
    sStub,
    { x: sStub.x, y: midY },
    { x: eStub.x, y: midY },
    eStub,
    pEnd,
   ]
  }
 } else if (Math.abs(sNy) > 0 && Math.abs(eNy) > 0) {
  const facing = (endY - startY) * sNy > STUB * 2 && sNy === -eNy
  if (facing) {
   const midY = (startY + endY) / 2 + parallelOffset * 0.6
   pts = [p0, { x: startX, y: midY }, { x: endX, y: midY }, pEnd]
  } else {
   const midX = (startX + endX) / 2 + parallelOffset * 0.6
   pts = [
    p0,
    sStub,
    { x: midX, y: sStub.y },
    { x: midX, y: eStub.y },
    eStub,
    pEnd,
   ]
  }
 } else if (Math.abs(sNx) > 0 && Math.abs(eNy) > 0) {
  const canSimpleL =
   (endX - startX) * sNx >= STUB && (startY - endY) * eNy >= STUB
  if (canSimpleL) {
   pts = [p0, { x: endX, y: startY }, pEnd]
  } else {
   pts = [p0, sStub, { x: sStub.x, y: eStub.y }, eStub, pEnd]
  }
 } else {
  const canSimpleL =
   (endY - startY) * sNy >= STUB && (startX - endX) * eNx >= STUB
  if (canSimpleL) {
   pts = [p0, { x: startX, y: endY }, pEnd]
  } else {
   pts = [p0, sStub, { x: eStub.x, y: sStub.y }, eStub, pEnd]
  }
 }

 const cleaned: Pt[] = []
 for (const pt of pts) {
  const prev = cleaned[cleaned.length - 1]
  if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) > 0.5) {
   cleaned.push(pt)
  }
 }
 if (cleaned.length < 2) cleaned.push(pEnd)

 const firstNext = cleaned[1]
 const lastPrev = cleaned[cleaned.length - 2]
 const startTipAngleRad = Math.atan2(p0.y - firstNext.y, p0.x - firstNext.x)
 const endTipAngleRad = Math.atan2(pEnd.y - lastPrev.y, pEnd.x - lastPrev.x)

 let handleX = (startX + endX) / 2
 let handleY = (startY + endY) / 2
 if (waypoint) {
  handleX = waypoint.x
  handleY = waypoint.y
 } else if (cleaned.length >= 2) {
  const midIdx = Math.floor((cleaned.length - 1) / 2)
  handleX = (cleaned[midIdx].x + cleaned[midIdx + 1].x) / 2
  handleY = (cleaned[midIdx].y + cleaned[midIdx + 1].y) / 2
 }

 return {
  points: cleaned,
  handleX,
  handleY,
  startTipAngleRad,
  endTipAngleRad,
 }
}

export const getParallelOffsetForConnector = (
 conn: Connector,
 allConnectors: Connector[],
): number => {
 const keyA = conn.fromId < conn.toId ? conn.fromId : conn.toId
 const keyB = conn.fromId < conn.toId ? conn.toId : conn.fromId
 const siblings = allConnectors.filter((c) => {
  const cA = c.fromId < c.toId ? c.fromId : c.toId
  const cB = c.fromId < c.toId ? c.toId : c.fromId
  return cA === keyA && cB === keyB
 })
 if (siblings.length <= 1) return 0
 const idx = siblings.findIndex((c) => c.id === conn.id)
 const centeredIdx = idx - (siblings.length - 1) / 2
 const sign = conn.fromId < conn.toId ? 1 : -1
 return centeredIdx * 24 * sign
}

const getConnectorPolylineSegments = (
 conn: Connector,
 allShapes: Shape[],
 allConnectors: Connector[],
 depth = 0,
): Pt[] | null => {
 if (depth > 1 || conn.lineType === "curve") return null
 const hiddenSet = getHiddenShapeIdsByCollapsedLanes(allShapes)
 if (hiddenSet.has(conn.fromId) || hiddenSet.has(conn.toId)) return null
 const fromShape = allShapes.find((s) => s.id === conn.fromId)
 const toShape = allShapes.find((s) => s.id === conn.toId)
 if (!fromShape || !toShape) return null

 const fromBounds = getShapeBounds(fromShape)
 const toBounds = getShapeBounds(toShape)
 const fromCenter = getBoundsCenter(fromBounds)
 const toCenter = getBoundsCenter(toBounds)
 const aimFrom = conn.waypoint ?? toCenter
 const aimTo = conn.waypoint ?? fromCenter

 let startX = fromCenter.x
 let startY = fromCenter.y
 let endX = toCenter.x
 let endY = toCenter.y
 let startNx = 0
 let startNy = 0
 let endNx = 0
 let endNy = 0

 const isSelfLoop = conn.fromId === conn.toId
 if (conn.anchorMode === "edge") {
  const defaultFromPort: ConnectorPort = isSelfLoop
   ? (conn.fromPort ?? "top")
   : (conn.fromPort ?? "auto")
  const defaultToPort: ConnectorPort = isSelfLoop
   ? (conn.toPort ?? "right")
   : (conn.toPort ?? "auto")

  const p1 = getShapePortPoint(
   fromShape,
   fromBounds,
   defaultFromPort,
   aimFrom.x,
   aimFrom.y,
   conn.fromPortIndex,
  )
  const p2 = getShapePortPoint(
   toShape,
   toBounds,
   defaultToPort,
   aimTo.x,
   aimTo.y,
   conn.toPortIndex,
  )

  startX = p1.x
  startY = p1.y
  startNx = p1.nx
  startNy = p1.ny
  endX = p2.x
  endY = p2.y
  endNx = p2.nx
  endNy = p2.ny
 }

 const parallelOffset = conn.waypoint
  ? 0
  : getParallelOffsetForConnector(conn, allConnectors)
 if (conn.lineType === "straight") {
  if (parallelOffset !== 0 && !conn.waypoint) return null
  return conn.waypoint
   ? [
      { x: startX, y: startY },
      { x: conn.waypoint.x, y: conn.waypoint.y },
      { x: endX, y: endY },
     ]
   : [
      { x: startX, y: startY },
      { x: endX, y: endY },
     ]
 }

 return buildOrthogonalPoints(
  startX,
  startY,
  startNx,
  startNy,
  endX,
  endY,
  endNx,
  endNy,
  conn.waypoint,
  parallelOffset,
  isSelfLoop,
 ).points
}

const segmentIntersection = (
 a1: Pt,
 a2: Pt,
 b1: Pt,
 b2: Pt,
): { pt: Pt; t: number } | null => {
 const rX = a2.x - a1.x
 const rY = a2.y - a1.y
 const sX = b2.x - b1.x
 const sY = b2.y - b1.y
 const denom = rX * sY - rY * sX
 if (Math.abs(denom) < 1e-6) return null
 const qpx = b1.x - a1.x
 const qpy = b1.y - a1.y
 const t = (qpx * sY - qpy * sX) / denom
 const u = (qpx * rY - qpy * rX) / denom
 if (t > 0.04 && t < 0.96 && u > 0.04 && u < 0.96) {
  return { pt: { x: a1.x + t * rX, y: a1.y + t * rY }, t }
 }
 return null
}

const buildPolylinePath = (
 points: Pt[],
 cornerRadius: number,
 crossSegments: Array<[Pt, Pt]>,
): string => {
 if (points.length < 2) return ""
 const r = Math.max(0, cornerRadius)
 const bridgeR = 6
 const cmds: string[] = [`M ${fmtNum(points[0].x)} ${fmtNum(points[0].y)}`]

 for (let i = 0; i < points.length - 1; i++) {
  const pA = points[i]
  const pB = points[i + 1]
  const segLen = Math.hypot(pB.x - pA.x, pB.y - pA.y)
  if (segLen < 1e-4) continue

  const ux = (pB.x - pA.x) / segLen
  const uy = (pB.y - pA.y) / segLen

  const trimStart = i > 0 && r > 0 ? Math.min(r, segLen * 0.35) : 0
  const trimEnd =
   i < points.length - 2 && r > 0 ? Math.min(r, segLen * 0.35) : 0

  const lineStart: Pt = {
   x: pA.x + ux * trimStart,
   y: pA.y + uy * trimStart,
  }
  const lineEnd: Pt = { x: pB.x - ux * trimEnd, y: pB.y - uy * trimEnd }

  if (trimStart > 0) {
   cmds.push(
    `Q ${fmtNum(pA.x)} ${fmtNum(pA.y)}, ${fmtNum(lineStart.x)} ${fmtNum(lineStart.y)}`,
   )
  }

  const hits: Pt[] = []
  if (crossSegments.length > 0 && segLen > bridgeR * 3) {
   const rawHits: Array<{ pt: Pt; dist: number }> = []
   for (const [c1, c2] of crossSegments) {
    const hit = segmentIntersection(lineStart, lineEnd, c1, c2)
    if (hit) {
     rawHits.push({
      pt: hit.pt,
      dist: Math.hypot(hit.pt.x - lineStart.x, hit.pt.y - lineStart.y),
     })
    }
   }
   rawHits.sort((a, b) => a.dist - b.dist)
   let lastDist = -Infinity
   for (const h of rawHits) {
    if (
     h.dist - lastDist >= bridgeR * 2.4 &&
     h.dist > bridgeR + 2 &&
     segLen - h.dist > bridgeR + 2
    ) {
     hits.push(h.pt)
     lastDist = h.dist
    }
   }
  }

  for (const h of hits) {
   const bStart = { x: h.x - ux * bridgeR, y: h.y - uy * bridgeR }
   const bEnd = { x: h.x + ux * bridgeR, y: h.y + uy * bridgeR }
   cmds.push(`L ${fmtNum(bStart.x)} ${fmtNum(bStart.y)}`)
   cmds.push(
    `A ${bridgeR} ${bridgeR} 0 0 1 ${fmtNum(bEnd.x)} ${fmtNum(bEnd.y)}`,
   )
  }

  cmds.push(`L ${fmtNum(lineEnd.x)} ${fmtNum(lineEnd.y)}`)
 }

 return cmds.join(" ")
}

export const computeConnectorGeometry = (
 conn: Connector,
 allShapes: Shape[],
 allConnectors: Connector[],
): ConnectorGeometryResult | null => {
 const hiddenSet = getHiddenShapeIdsByCollapsedLanes(allShapes)
 if (hiddenSet.has(conn.fromId) || hiddenSet.has(conn.toId)) return null

 const fromShape = allShapes.find((s) => s.id === conn.fromId)
 const toShape = allShapes.find((s) => s.id === conn.toId)
 if (!fromShape || !toShape) return null

 const fromBounds = getShapeBounds(fromShape)
 const toBounds = getShapeBounds(toShape)
 const fromCenter = getBoundsCenter(fromBounds)
 const toCenter = getBoundsCenter(toBounds)

 const aimFrom = conn.waypoint ?? toCenter
 const aimTo = conn.waypoint ?? fromCenter

 let startX = fromCenter.x
 let startY = fromCenter.y
 let endX = toCenter.x
 let endY = toCenter.y
 let startNx = 0
 let startNy = 0
 let endNx = 0
 let endNy = 0

 const isSelfLoop = conn.fromId === conn.toId

 if (conn.anchorMode === "edge") {
  const defaultFromPort: ConnectorPort = isSelfLoop
   ? (conn.fromPort ?? "top")
   : (conn.fromPort ?? "auto")
  const defaultToPort: ConnectorPort = isSelfLoop
   ? (conn.toPort ?? "right")
   : (conn.toPort ?? "auto")

/*
  const p1 = getShapePortPoint(
   fromShape,
   fromBounds,
   defaultFromPort,
   aimFrom.x,
   aimFrom.y,
  )
  const p2 = getShapePortPoint(
   toShape,
   toBounds,
   defaultToPort,
   aimTo.x,
   aimTo.y,
  )
*/
const p1 = getShapePortPoint(
  fromShape,
  fromBounds,
  defaultFromPort,
  aimFrom.x,
  aimFrom.y,
  conn.fromPortIndex,
)
const p2 = getShapePortPoint(
  toShape,
  toBounds,
  defaultToPort,
  aimTo.x,
  aimTo.y,
  conn.toPortIndex,
)

  startX = p1.x
  startY = p1.y
  startNx = p1.nx
  startNy = p1.ny
  endX = p2.x
  endY = p2.y
  endNx = p2.nx
  endNy = p2.ny
 }

 const parallelOffset = conn.waypoint
  ? 0
  : getParallelOffsetForConnector(conn, allConnectors)
 const lineDx = endX - startX
 const lineDy = endY - startY
 const lineLen = Math.max(1, Math.hypot(lineDx, lineDy))
 const perpX = (-lineDy / lineLen) * parallelOffset
 const perpY = (lineDx / lineLen) * parallelOffset

 if (parallelOffset !== 0) {
  startX += perpX * 0.45
  startY += perpY * 0.45
  endX += perpX * 0.45
  endY += perpY * 0.45
 }

 let pathD = ""
 let startTipAngleRad = Math.atan2(startY - endY, startX - endX)
 let endTipAngleRad = Math.atan2(endY - startY, endX - startX)
 let handleX = (startX + endX) / 2 + perpX
 let handleY = (startY + endY) / 2 + perpY

 const crossSegments: Array<[Pt, Pt]> = []
 if (conn.bridgeCrossings && conn.lineType !== "curve") {
  for (const other of allConnectors) {
   if (other.id === conn.id) continue
   const segPts = getConnectorPolylineSegments(
    other,
    allShapes,
    allConnectors,
    1,
   )
   if (!segPts) continue
   for (let i = 0; i < segPts.length - 1; i++) {
    crossSegments.push([segPts[i], segPts[i + 1]])
   }
  }
 }

 if (conn.lineType === "orthogonal") {
  const ortho = buildOrthogonalPoints(
   startX,
   startY,
   startNx,
   startNy,
   endX,
   endY,
   endNx,
   endNy,
   conn.waypoint,
   parallelOffset,
   isSelfLoop,
  )
  pathD = buildPolylinePath(ortho.points, conn.cornerRadius ?? 0, crossSegments)
  startTipAngleRad = ortho.startTipAngleRad
  endTipAngleRad = ortho.endTipAngleRad
  handleX = ortho.handleX
  handleY = ortho.handleY
 } else if (conn.waypoint) {
  const wx = conn.waypoint.x
  const wy = conn.waypoint.y
  handleX = wx
  handleY = wy

  if (conn.lineType === "straight") {
   const straightPts: Pt[] = [
    { x: startX, y: startY },
    { x: wx, y: wy },
    { x: endX, y: endY },
   ]
   pathD = buildPolylinePath(straightPts, 0, crossSegments)
   startTipAngleRad = Math.atan2(startY - wy, startX - wx)
   endTipAngleRad = Math.atan2(endY - wy, endX - wx)
  } else {
   pathD = `M ${fmtNum(startX)} ${fmtNum(startY)} Q ${fmtNum(wx)} ${fmtNum(wy)}, ${fmtNum(endX)} ${fmtNum(endY)}`
   startTipAngleRad = Math.atan2(startY - wy, startX - wx)
   endTipAngleRad = Math.atan2(endY - wy, endX - wx)
  }
 } else if (conn.lineType === "straight") {
  if (parallelOffset !== 0) {
   pathD = `M ${fmtNum(startX)} ${fmtNum(startY)} Q ${fmtNum(handleX)} ${fmtNum(handleY)}, ${fmtNum(endX)} ${fmtNum(endY)}`
   startTipAngleRad = Math.atan2(startY - handleY, startX - handleX)
   endTipAngleRad = Math.atan2(endY - handleY, endX - handleX)
  } else {
   pathD = `M ${fmtNum(startX)} ${fmtNum(startY)} L ${fmtNum(endX)} ${fmtNum(endY)}`
   startTipAngleRad = Math.atan2(startY - endY, startX - endX)
   endTipAngleRad = Math.atan2(endY - startY, endX - startX)
  }
 } else {
  const dist = Math.hypot(endX - startX, endY - startY)
  const curveOffset = Math.max(30, Math.min(120, dist * 0.4))

  const c1x =
   (conn.anchorMode === "edge"
    ? startX + startNx * curveOffset
    : startX + (endX - startX) * 0.35) + perpX
  const c1y =
   (conn.anchorMode === "edge" ? startY + startNy * curveOffset : startY - 30) +
   perpY

  const c2x =
   (conn.anchorMode === "edge"
    ? endX + endNx * curveOffset
    : startX + (endX - startX) * 0.65) + perpX
  const c2y =
   (conn.anchorMode === "edge" ? endY + endNy * curveOffset : endY - 30) + perpY

  pathD = `M ${fmtNum(startX)} ${fmtNum(startY)} C ${fmtNum(c1x)} ${fmtNum(c1y)}, ${fmtNum(c2x)} ${fmtNum(c2y)}, ${fmtNum(endX)} ${fmtNum(endY)}`
  startTipAngleRad = Math.atan2(startY - c1y, startX - c1x)
  endTipAngleRad = Math.atan2(endY - c2y, endX - c2x)
  handleX = 0.125 * startX + 0.375 * c1x + 0.375 * c2x + 0.125 * endX
  handleY = 0.125 * startY + 0.375 * c1y + 0.375 * c2y + 0.125 * endY
 }

 const effectiveStartEndType: ConnectorEdgeEndType =
  conn.anchorMode === "edge" ? conn.startEdgeEndType : "none"
 const effectiveEndEdgeType: ConnectorEdgeEndType =
  conn.anchorMode === "edge" ? conn.endEdgeEndType : "none"

 const labelX = handleX + (conn.labelOffsetX ?? 0)
 const labelY = handleY + (conn.labelOffsetY ?? 0)

 return {
  startX,
  startY,
  endX,
  endY,
  midX: handleX,
  midY: handleY,
  labelX,
  labelY,
  pathD,
  startTipAngleDeg: (startTipAngleRad * 180) / Math.PI,
  endTipAngleDeg: (endTipAngleRad * 180) / Math.PI,
  effectiveStartEndType,
  effectiveEndEdgeType,
 }
}

export const isIntersecting = (a: Bounds, b: Bounds) =>
 a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY

export const translateShape = (s: Shape, dx: number, dy: number): Shape => {
 if (s.type === "line") {
  return {
   ...s,
   x: s.x + dx,
   y: s.y + dy,
   x2: (s.x2 ?? s.x + 100) + dx,
   y2: (s.y2 ?? s.y) + dy,
  }
 }
 if (s.type === "group" && s.children) {
  const movedChildren = s.children.map((c) => translateShape(c, dx, dy))
  const nextGroup: Shape = { ...s, children: movedChildren }
  const b = getShapeBounds(nextGroup)
  return {
   ...nextGroup,
   x: b.minX,
   y: b.minY,
   width: b.maxX - b.minX,
   height: b.maxY - b.minY,
  }
 }
 return { ...s, x: s.x + dx, y: s.y + dy }
}

export const scaleShapeToBounds = (
 s: Shape,
 origBounds: Bounds,
 nextBounds: Bounds,
): Shape => {
 const origW = Math.max(1e-6, origBounds.maxX - origBounds.minX)
 const origH = Math.max(1e-6, origBounds.maxY - origBounds.minY)
 const nextW = Math.max(1e-6, nextBounds.maxX - nextBounds.minX)
 const nextH = Math.max(1e-6, nextBounds.maxY - nextBounds.minY)
 const sx = nextW / origW
 const sy = nextH / origH

 const mapX = (val: number) => nextBounds.minX + (val - origBounds.minX) * sx
 const mapY = (val: number) => nextBounds.minY + (val - origBounds.minY) * sy

 if (s.type === "line") {
  const x2 = s.x2 ?? s.x + 100
  const y2 = s.y2 ?? s.y
  return { ...s, x: mapX(s.x), y: mapY(s.y), x2: mapX(x2), y2: mapY(y2) }
 }

 if (s.type === "text") {
  const uniformScale = Math.max(0.2, Math.sqrt(Math.abs(sx * sy)))
  return {
   ...s,
   x: mapX(s.x),
   y: mapY(s.y),
   fontSize: Math.max(8, (s.fontSize || 24) * uniformScale),
  }
 }

 if (s.type === "group" && s.children) {
  const scaledChildren = s.children.map((child) => {
   const childOrigBounds = getShapeBounds(child)
   const childTargetBounds: Bounds = {
    minX: mapX(childOrigBounds.minX),
    minY: mapY(childOrigBounds.minY),
    maxX: mapX(childOrigBounds.maxX),
    maxY: mapY(childOrigBounds.maxY),
   }
   return scaleShapeToBounds(child, childOrigBounds, childTargetBounds)
  })

  const nextGroup: Shape = { ...s, children: scaledChildren }
  const b = getShapeBounds(nextGroup)
  return {
   ...nextGroup,
   x: b.minX,
   y: b.minY,
   width: b.maxX - b.minX,
   height: b.maxY - b.minY,
  }
 }

 const newMinX = mapX(s.x)
 const newMinY = mapY(s.y)
 const newMaxX = mapX(s.x + s.width)
 const newMaxY = mapY(s.y + s.height)
 const nextWVal = Math.max(1, newMaxX - newMinX)
 const nextHVal = Math.max(1, newMaxY - newMinY)
 return {
  ...s,
  x: newMinX,
  y: newMinY,
  width: nextWVal,
  height: nextHVal,
  expandedHeight:
   s.type === "lane" && !s.collapsed ? nextHVal : s.expandedHeight,
 }
}

export const cloneShapeWithNewIds = (s: Shape): Shape => ({
 ...s,
 id: crypto.randomUUID(),
 children: s.children ? s.children.map(cloneShapeWithNewIds) : undefined,
})

export const computeAutoCanvasSize = (
 shapes: Shape[],
 fallbackWidth = 680,
 fallbackHeight = 460,
 padding = 48,
): { width: number; height: number } => {
 const hiddenSet = getHiddenShapeIdsByCollapsedLanes(shapes)
 const visible = shapes.filter((s) => !hiddenSet.has(s.id))
 if (visible.length === 0) {
  return { width: fallbackWidth, height: fallbackHeight }
 }
 const allBounds = visible.map(getShapeBounds)
 const maxX = Math.max(...allBounds.map((b) => b.maxX))
 const maxY = Math.max(...allBounds.map((b) => b.maxY))
 return {
  width: Math.max(320, Math.ceil(maxX + padding)),
  height: Math.max(240, Math.ceil(maxY + padding)),
 }
}


// レイヤー順（背面→前面）に並べ替え、表示中の図形配列（Shape[]）を直接返す
export const getOrderedVisibleShapes = (
 shapes: Shape[],
 layers?: EditorLayer[],
): Shape[] => {
 const hiddenByLane = getHiddenShapeIdsByCollapsedLanes(shapes)
 const isShapeVisible = (s: Shape) =>
  !hiddenByLane.has(s.id) && s.visible !== false

 if (!layers || layers.length === 0) {
  return shapes.filter(isShapeVisible)
 }

 const layerMap = new Map(layers.map((l) => [l.id, l]))
 const defaultLayer = layers[0]
 const buckets = new Map<string, Shape[]>()
 for (const l of layers) {
  buckets.set(l.id, [])
 }

 for (const s of shapes) {
  if (!isShapeVisible(s)) continue
  const targetLayerId =
   s.layerId && layerMap.has(s.layerId) ? s.layerId : defaultLayer.id
  buckets.get(targetLayerId)!.push(s)
 }

 const result: Shape[] = []
 for (const layer of layers) {
  if (!layer.visible) continue
  const list = buckets.get(layer.id)
  if (list) result.push(...list)
 }
 return result
}


// レイヤー順（背面→前面）に並べ替え、レイヤー側の非表示・ロック状態も継承した有効状態付きの図形一覧を返す
export const getOrderedRenderShapes = (
 shapes: Shape[],
 layers?: EditorLayer[],
): Array<{ shape: Shape; effectiveVisible: boolean; effectiveLocked: boolean }> => {
 const hiddenByLane = getHiddenShapeIdsByCollapsedLanes(shapes)
 if (!layers || layers.length === 0) {
  return shapes.map((s) => ({
   shape: s,
   effectiveVisible: !hiddenByLane.has(s.id) && s.visible !== false,
   effectiveLocked: Boolean(s.locked),
  }))
 }

 const layerMap = new Map(layers.map((l) => [l.id, l]))
 const defaultLayer = layers[0]
 const buckets = new Map<string, Shape[]>()
 for (const l of layers) {
  buckets.set(l.id, [])
 }

 for (const s of shapes) {
  const targetLayerId =
   s.layerId && layerMap.has(s.layerId) ? s.layerId : defaultLayer.id
  buckets.get(targetLayerId)!.push(s)
 }

 const result: Array<{
  shape: Shape
  effectiveVisible: boolean
  effectiveLocked: boolean
 }> = []

 for (const layer of layers) {
  const list = buckets.get(layer.id) || []
  for (const s of list) {
   result.push({
    shape: s,
    effectiveVisible:
     layer.visible && !hiddenByLane.has(s.id) && s.visible !== false,
    effectiveLocked: layer.locked || Boolean(s.locked),
   })
  }
 }
 return result
}


// コネクタが有効に表示されるか（自身のvisible・所属レイヤー・始点/終点図形の可視性をすべて判定）
export const isConnectorEffectivelyVisible = (
 conn: Connector,
 shapes: Shape[],
 layers?: EditorLayer[],
): boolean => {
 if (conn.visible === false) return false
 const hiddenByLane = getHiddenShapeIdsByCollapsedLanes(shapes)
 if (hiddenByLane.has(conn.fromId) || hiddenByLane.has(conn.toId)) return false

 const fromShape = shapes.find((s) => s.id === conn.fromId)
 const toShape = shapes.find((s) => s.id === conn.toId)
 if (!fromShape || !toShape) return false
 if (fromShape.visible === false || toShape.visible === false) return false

 if (!layers || layers.length === 0) return true
 const layerMap = new Map(layers.map((l) => [l.id, l]))
 const defaultLayer = layers[0]

 const getLayer = (lid?: string) =>
  lid && layerMap.has(lid) ? layerMap.get(lid)! : defaultLayer

 const connLayer = getLayer(conn.layerId ?? fromShape.layerId)
 const fromLayer = getLayer(fromShape.layerId)
 const toLayer = getLayer(toShape.layerId)

 return connLayer.visible && fromLayer.visible && toLayer.visible
}

// コネクタがロック状態か（自身のlocked・所属レイヤー・始点/終点レイヤーのロックを判定）
export const isConnectorEffectivelyLocked = (
 conn: Connector,
 shapes: Shape[],
 layers?: EditorLayer[],
): boolean => {
 if (conn.locked) return true
 if (!layers || layers.length === 0) return false
 const fromShape = shapes.find((s) => s.id === conn.fromId)
 const toShape = shapes.find((s) => s.id === conn.toId)
 const layerMap = new Map(layers.map((l) => [l.id, l]))
 const defaultLayer = layers[0]
 const getLayer = (lid?: string) =>
  lid && layerMap.has(lid) ? layerMap.get(lid)! : defaultLayer

 if (getLayer(conn.layerId ?? fromShape?.layerId).locked) return true
 if (fromShape && getLayer(fromShape.layerId).locked) return true
 if (toShape && getLayer(toShape.layerId).locked) return true
 return false
}

