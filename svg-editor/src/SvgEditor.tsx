import { createSignal, For, Show, Switch, Match, onCleanup } from 'solid-js';

// 図形データの型定義
type ShapeType = 'rect' | 'ellipse' | 'diamond' | 'text' | 'line' | 'group';
type ShapeBorderStyle = 'solid' | 'dashed' | 'dotted' | 'double';

interface Shape {
  id: string;
  type: ShapeType;
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string;
  borderEnabled?: boolean;
  borderStyle?: ShapeBorderStyle;
  borderColor?: string;
  borderWidth?: number;
  text?: string;
  fontSize?: number;
  x2?: number;
  y2?: number;
  strokeWidth?: number;
  children?: Shape[];
}

// コネクタの型定義
type ConnectorLineType = 'curve' | 'orthogonal' | 'straight';
type ConnectorAnchorMode = 'center' | 'edge';
type ConnectorEdgeEndType = 'none' | 'arrow' | 'triangle';

interface Connector {
  id: string;
  fromId: string;
  toId: string;
  lineType: ConnectorLineType;
  anchorMode: ConnectorAnchorMode;
  startEdgeEndType: ConnectorEdgeEndType;
  endEdgeEndType: ConnectorEdgeEndType;
  stroke: string;
  strokeWidth: number;
}

interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

interface MarqueeBox {
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  additive: boolean;
  baseSelectedIds: string[];
}

type ResizeCorner = 'nw' | 'ne' | 'se' | 'sw';
type DragMode = 'move' | 'endpoint1' | 'endpoint2' | 'resize' | 'marquee' | null;
type OrderDirection = 'front' | 'forward' | 'backward' | 'back';

interface ResizeSession {
  shapeId: string;
  corner: ResizeCorner;
  initialBounds: Bounds;
  initialShape: Shape;
}

interface EdgePointResult {
  x: number;
  y: number;
  nx: number;
  ny: number;
}

const CANVAS_WIDTH = 600;
const CANVAS_HEIGHT = 400;
const DEFAULT_CANVAS_BG = '#f9fafb';
const DEFAULT_BORDER_COLOR = '#1f2937';
const DEFAULT_BORDER_STYLE: ShapeBorderStyle = 'solid';
const DEFAULT_BORDER_WIDTH = 2;
const PASTE_STEP = 20;
const MIN_SIZE = 10;
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.25;

const BG_PRESETS = [
  { label: '薄灰', color: '#f9fafb' },
  { label: '白', color: '#ffffff' },
  { label: 'クリーム', color: '#fefce8' },
  { label: 'ダーク', color: '#111827' },
];

const RESIZE_CORNERS: { key: ResizeCorner; cursor: string }[] = [
  { key: 'nw', cursor: 'nwse-resize' },
  { key: 'ne', cursor: 'nesw-resize' },
  { key: 'se', cursor: 'nwse-resize' },
  { key: 'sw', cursor: 'nesw-resize' },
];

const fmtNum = (n: number) => Math.round(n * 100) / 100;

const getDiamondPoints = (s: Shape, inset = 0): string => {
  const x = s.x + inset;
  const y = s.y + inset;
  const w = Math.max(1, s.width - inset * 2);
  const h = Math.max(1, s.height - inset * 2);
  const cx = x + w / 2;
  const cy = y + h / 2;
  const rightX = x + w;
  const bottomY = y + h;
  return `${fmtNum(cx)},${fmtNum(y)} ${fmtNum(rightX)},${fmtNum(cy)} ${fmtNum(cx)},${fmtNum(bottomY)} ${fmtNum(x)},${fmtNum(cy)}`;
};

const getBoundsDiamondPoints = (b: Bounds, inset = 0): string => {
  const x = b.minX + inset;
  const y = b.minY + inset;
  const w = Math.max(1, b.maxX - b.minX - inset * 2);
  const h = Math.max(1, b.maxY - b.minY - inset * 2);
  const cx = x + w / 2;
  const cy = y + h / 2;
  const rightX = x + w;
  const bottomY = y + h;
  return `${fmtNum(cx)},${fmtNum(y)} ${fmtNum(rightX)},${fmtNum(cy)} ${fmtNum(cx)},${fmtNum(bottomY)} ${fmtNum(x)},${fmtNum(cy)}`;
};

const getBorderDashArray = (style?: ShapeBorderStyle, width = DEFAULT_BORDER_WIDTH): string | undefined => {
  const s = style || DEFAULT_BORDER_STYLE;
  const w = Math.max(1, width);
  if (s === 'dashed') return `${fmtNum(w * 4)} ${fmtNum(w * 2.5)}`;
  if (s === 'dotted') return `${fmtNum(w)} ${fmtNum(w * 2.2)}`;
  return undefined;
};

const getDoubleLineMetrics = (borderWidth = DEFAULT_BORDER_WIDTH) => {
  const subStrokeWidth = Math.max(1, fmtNum(borderWidth * 0.45));
  const gap = Math.max(2, fmtNum(borderWidth * 0.9));
  const inset = fmtNum(subStrokeWidth + gap);
  return { subStrokeWidth, gap, inset };
};

export default function SvgEditor() {
  const [shapes, setShapes] = createSignal<Shape[]>([
    { id: '1', type: 'rect', x: 60, y: 60, width: 140, height: 80, fill: '#3b82f6' },
    { id: '2', type: 'ellipse', x: 260, y: 80, width: 140, height: 80, fill: '#ef4444' },
    { id: '3', type: 'diamond', x: 380, y: 220, width: 120, height: 90, fill: '#8b5cf6' },
    { id: '4', type: 'text', x: 80, y: 240, width: 0, height: 0, fill: '#111827', text: 'Hello SolidJS!', fontSize: 28 },
    { id: '5', type: 'line', x: 420, y: 50, x2: 550, y2: 140, width: 0, height: 0, fill: '#0ea5e9', strokeWidth: 4 },
  ]);

  const [connectors, setConnectors] = createSignal<Connector[]>([
    {
      id: 'conn-1',
      fromId: '1',
      toId: '2',
      lineType: 'curve',
      anchorMode: 'edge',
      startEdgeEndType: 'none',
      endEdgeEndType: 'triangle',
      stroke: '#374151',
      strokeWidth: 2,
    },
  ]);

  const [selectedIds, setSelectedIds] = createSignal<string[]>(['1']);
  const [selectedConnectorId, setSelectedConnectorId] = createSignal<string | null>(null);
  const [connectMode, setConnectMode] = createSignal<boolean>(false);
  const [connectSourceId, setConnectSourceId] = createSignal<string | null>(null);

  const [canvasBg, setCanvasBg] = createSignal<string>(DEFAULT_CANVAS_BG);
  const [clipboardShapes, setClipboardShapes] = createSignal<Shape[]>([]);
  const [pasteCount, setPasteCount] = createSignal<number>(0);

  const [snapEnabled, setSnapEnabled] = createSignal<boolean>(true);
  const [gridSize, setGridSize] = createSignal<number>(20);
  const [zoom, setZoom] = createSignal<number>(1);

  const [dragMode, setDragMode] = createSignal<DragMode>(null);
  const [activeEndpointId, setActiveEndpointId] = createSignal<string | null>(null);
  const [resizeSession, setResizeSession] = createSignal<ResizeSession | null>(null);
  const [lastPointer, setLastPointer] = createSignal({ x: 0, y: 0 });
  const [marquee, setMarquee] = createSignal<MarqueeBox | null>(null);

  const [replaceOnImport, setReplaceOnImport] = createSignal(true);
  const [statusMessage, setStatusMessage] = createSignal<string>('');

  let fileInputRef: HTMLInputElement | undefined;
  let svgRef: SVGSVGElement | undefined;

  const zoomIn = () => {
    setZoom((z) => Math.min(MAX_ZOOM, Math.round((z + ZOOM_STEP) * 100) / 100));
  };

  const zoomOut = () => {
    setZoom((z) => Math.max(MIN_ZOOM, Math.round((z - ZOOM_STEP) * 100) / 100));
  };

  const resetZoom = () => {
    setZoom(1);
  };

  const snapVal = (val: number) => {
    if (!snapEnabled()) return val;
    const g = gridSize();
    return Math.round(val / g) * g;
  };

  const singleSelectedShape = () => {
    const ids = selectedIds();
    if (ids.length !== 1) return null;
    return shapes().find((s) => s.id === ids[0]) || null;
  };

  const singleSelectedIndex = () => {
    const ids = selectedIds();
    if (ids.length !== 1) return -1;
    return shapes().findIndex((s) => s.id === ids[0]);
  };

  const selectedConnector = () => {
    const cid = selectedConnectorId();
    if (!cid) return null;
    return connectors().find((c) => c.id === cid) || null;
  };

  const hasSelectedGroup = () =>
    shapes().some((s) => selectedIds().includes(s.id) && s.type === 'group');

  const notify = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => {
      setStatusMessage((curr) => (curr === msg ? '' : curr));
    }, 3500);
  };

  const toSvgCoords = (clientX: number, clientY: number) => {
    if (!svgRef) return { x: clientX, y: clientY };
    const rect = svgRef.getBoundingClientRect();
    const scaleX = rect.width > 0 ? rect.width / CANVAS_WIDTH : zoom();
    const scaleY = rect.height > 0 ? rect.height / CANVAS_HEIGHT : zoom();
    return {
      x: (clientX - rect.left) / (scaleX || 1),
      y: (clientY - rect.top) / (scaleY || 1),
    };
  };

  const getShapeBounds = (s: Shape): Bounds => {
    if (s.type === 'line') {
      const x2 = s.x2 ?? s.x + 100;
      const y2 = s.y2 ?? s.y;
      return {
        minX: Math.min(s.x, x2),
        minY: Math.min(s.y, y2),
        maxX: Math.max(s.x, x2),
        maxY: Math.max(s.y, y2),
      };
    }
    if (s.type === 'text') {
      const fs = s.fontSize || 24;
      const estW = Math.max(20, (s.text?.length || 1) * fs * 0.65);
      const estH = fs * 1.2;
      return {
        minX: s.x,
        minY: s.y,
        maxX: s.x + estW,
        maxY: s.y + estH,
      };
    }
    if (s.type === 'group' && s.children && s.children.length > 0) {
      const childBounds = s.children.map(getShapeBounds);
      return {
        minX: Math.min(...childBounds.map((b) => b.minX)),
        minY: Math.min(...childBounds.map((b) => b.minY)),
        maxX: Math.max(...childBounds.map((b) => b.maxX)),
        maxY: Math.max(...childBounds.map((b) => b.maxY)),
      };
    }
    return {
      minX: s.x,
      minY: s.y,
      maxX: s.x + s.width,
      maxY: s.y + s.height,
    };
  };

  const getBoundsCenter = (b: Bounds) => ({
    x: (b.minX + b.maxX) / 2,
    y: (b.minY + b.maxY) / 2,
  });

  const getRectEdgePointToward = (bounds: Bounds, targetX: number, targetY: number): EdgePointResult => {
    const center = getBoundsCenter(bounds);
    const halfW = Math.max(1, (bounds.maxX - bounds.minX) / 2);
    const halfH = Math.max(1, (bounds.maxY - bounds.minY) / 2);
    const dx = targetX - center.x;
    const dy = targetY - center.y;

    if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) {
      return { x: center.x + halfW, y: center.y, nx: 1, ny: 0 };
    }

    const tx = Math.abs(dx) / halfW;
    const ty = Math.abs(dy) / halfH;

    if (tx >= ty) {
      const signX = dx >= 0 ? 1 : -1;
      const clampedY = Math.max(
        bounds.minY,
        Math.min(bounds.maxY, center.y + (dy / Math.max(1e-6, Math.abs(dx))) * halfW)
      );
      return {
        x: signX > 0 ? bounds.maxX : bounds.minX,
        y: clampedY,
        nx: signX,
        ny: 0,
      };
    } else {
      const signY = dy >= 0 ? 1 : -1;
      const clampedX = Math.max(
        bounds.minX,
        Math.min(bounds.maxX, center.x + (dx / Math.max(1e-6, Math.abs(dy))) * halfH)
      );
      return {
        x: clampedX,
        y: signY > 0 ? bounds.maxY : bounds.minY,
        nx: 0,
        ny: signY,
      };
    }
  };

  const computeConnectorGeometry = (conn: Connector) => {
    const currentShapes = shapes();
    const fromShape = currentShapes.find((s) => s.id === conn.fromId);
    const toShape = currentShapes.find((s) => s.id === conn.toId);
    if (!fromShape || !toShape) return null;

    const fromBounds = getShapeBounds(fromShape);
    const toBounds = getShapeBounds(toShape);
    const fromCenter = getBoundsCenter(fromBounds);
    const toCenter = getBoundsCenter(toBounds);

    let startX = fromCenter.x;
    let startY = fromCenter.y;
    let endX = toCenter.x;
    let endY = toCenter.y;
    let startNx = 0;
    let startNy = 0;
    let endNx = 0;
    let endNy = 0;

    if (conn.anchorMode === 'edge') {
      const p1 = getRectEdgePointToward(fromBounds, toCenter.x, toCenter.y);
      const p2 = getRectEdgePointToward(toBounds, fromCenter.x, fromCenter.y);
      startX = p1.x;
      startY = p1.y;
      startNx = p1.nx;
      startNy = p1.ny;
      endX = p2.x;
      endY = p2.y;
      endNx = p2.nx;
      endNy = p2.ny;
    }

    let pathD = '';
    let startTipAngleRad = Math.atan2(startY - endY, startX - endX);
    let endTipAngleRad = Math.atan2(endY - startY, endX - startX);

    if (conn.lineType === 'straight') {
      pathD = `M ${fmtNum(startX)} ${fmtNum(startY)} L ${fmtNum(endX)} ${fmtNum(endY)}`;
      startTipAngleRad = Math.atan2(startY - endY, startX - endX);
      endTipAngleRad = Math.atan2(endY - startY, endX - startX);
    } else if (conn.lineType === 'curve') {
      const dist = Math.hypot(endX - startX, endY - startY);
      const curveOffset = Math.max(30, Math.min(120, dist * 0.4));

      const c1x =
        conn.anchorMode === 'edge'
          ? startX + startNx * curveOffset
          : startX + (endX - startX) * 0.35;
      const c1y =
        conn.anchorMode === 'edge'
          ? startY + startNy * curveOffset
          : startY - 30;

      const c2x =
        conn.anchorMode === 'edge'
          ? endX + endNx * curveOffset
          : startX + (endX - startX) * 0.65;
      const c2y =
        conn.anchorMode === 'edge'
          ? endY + endNy * curveOffset
          : endY - 30;

      pathD = `M ${fmtNum(startX)} ${fmtNum(startY)} C ${fmtNum(c1x)} ${fmtNum(c1y)}, ${fmtNum(c2x)} ${fmtNum(c2y)}, ${fmtNum(endX)} ${fmtNum(endY)}`;
      startTipAngleRad = Math.atan2(startY - c1y, startX - c1x);
      endTipAngleRad = Math.atan2(endY - c2y, endX - c2x);
    } else {
      const midX = (startX + endX) / 2;
      if (conn.anchorMode === 'edge') {
        if (Math.abs(startNx) > 0 && Math.abs(endNx) > 0) {
          pathD = `M ${fmtNum(startX)} ${fmtNum(startY)} L ${fmtNum(midX)} ${fmtNum(startY)} L ${fmtNum(midX)} ${fmtNum(endY)} L ${fmtNum(endX)} ${fmtNum(endY)}`;
          startTipAngleRad = Math.atan2(0, startX - midX);
          endTipAngleRad = Math.atan2(0, endX - midX);
        } else if (Math.abs(startNy) > 0 && Math.abs(endNy) > 0) {
          const midY = (startY + endY) / 2;
          pathD = `M ${fmtNum(startX)} ${fmtNum(startY)} L ${fmtNum(startX)} ${fmtNum(midY)} L ${fmtNum(endX)} ${fmtNum(midY)} L ${fmtNum(endX)} ${fmtNum(endY)}`;
          startTipAngleRad = Math.atan2(startY - midY, 0);
          endTipAngleRad = Math.atan2(endY - midY, 0);
        } else {
          pathD = `M ${fmtNum(startX)} ${fmtNum(startY)} L ${fmtNum(endX)} ${fmtNum(startY)} L ${fmtNum(endX)} ${fmtNum(endY)}`;
          startTipAngleRad = Math.atan2(0, startX - endX);
          if (Math.abs(startX - endX) < 1e-4) {
            startTipAngleRad = Math.atan2(startY - endY, 0);
          }
          endTipAngleRad = Math.atan2(endY - startY, 0);
          if (Math.abs(endY - startY) < 1e-4) {
            endTipAngleRad = Math.atan2(0, endX - startX);
          }
        }
      } else {
        pathD = `M ${fmtNum(startX)} ${fmtNum(startY)} L ${fmtNum(midX)} ${fmtNum(startY)} L ${fmtNum(midX)} ${fmtNum(endY)} L ${fmtNum(endX)} ${fmtNum(endY)}`;
        startTipAngleRad = Math.atan2(0, startX - midX);
        endTipAngleRad = Math.atan2(0, endX - midX);
      }
    }

    const effectiveStartEndType: ConnectorEdgeEndType =
      conn.anchorMode === 'edge' ? conn.startEdgeEndType : 'none';
    const effectiveEndEdgeType: ConnectorEdgeEndType =
      conn.anchorMode === 'edge' ? conn.endEdgeEndType : 'none';

    return {
      startX,
      startY,
      endX,
      endY,
      pathD,
      startTipAngleDeg: (startTipAngleRad * 180) / Math.PI,
      endTipAngleDeg: (endTipAngleRad * 180) / Math.PI,
      effectiveStartEndType,
      effectiveEndEdgeType,
    };
  };

  const createConnector = (fromId: string, toId: string) => {
    if (fromId === toId) {
      notify('同じ要素同士は接続できません');
      return;
    }
    const newConn: Connector = {
      id: crypto.randomUUID(),
      fromId,
      toId,
      lineType: 'curve',
      anchorMode: 'edge',
      startEdgeEndType: 'none',
      endEdgeEndType: 'arrow',
      stroke: '#374151',
      strokeWidth: 2,
    };
    setConnectors((prev) => [...prev, newConn]);
    setSelectedConnectorId(newConn.id);
    setSelectedIds([]);
    notify('コネクタを作成しました');
  };

  const connectSelectedTwoShapes = () => {
    const ids = selectedIds();
    if (ids.length !== 2) return;
    createConnector(ids[0], ids[1]);
  };

  const updateConnector = (id: string, updates: Partial<Connector>) => {
    setConnectors((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const next = { ...c, ...updates };
        if (next.anchorMode === 'center') {
          next.startEdgeEndType = 'none';
          next.endEdgeEndType = 'none';
        }
        return next;
      })
    );
  };

  const removeConnector = (id: string) => {
    setConnectors((prev) => prev.filter((c) => c.id !== id));
    if (selectedConnectorId() === id) {
      setSelectedConnectorId(null);
    }
    notify('コネクタを削除しました');
  };

  const isIntersecting = (a: Bounds, b: Bounds) =>
    a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY;

  const translateShape = (s: Shape, dx: number, dy: number): Shape => {
    if (s.type === 'line') {
      return {
        ...s,
        x: s.x + dx,
        y: s.y + dy,
        x2: (s.x2 ?? s.x + 100) + dx,
        y2: (s.y2 ?? s.y) + dy,
      };
    }
    if (s.type === 'group' && s.children) {
      const movedChildren = s.children.map((c) => translateShape(c, dx, dy));
      const nextGroup: Shape = { ...s, children: movedChildren };
      const b = getShapeBounds(nextGroup);
      return {
        ...nextGroup,
        x: b.minX,
        y: b.minY,
        width: b.maxX - b.minX,
        height: b.maxY - b.minY,
      };
    }
    return {
      ...s,
      x: s.x + dx,
      y: s.y + dy,
    };
  };

  const scaleShapeToBounds = (s: Shape, origBounds: Bounds, nextBounds: Bounds): Shape => {
    const origW = Math.max(1e-6, origBounds.maxX - origBounds.minX);
    const origH = Math.max(1e-6, origBounds.maxY - origBounds.minY);
    const nextW = Math.max(1e-6, nextBounds.maxX - nextBounds.minX);
    const nextH = Math.max(1e-6, nextBounds.maxY - nextBounds.minY);
    const sx = nextW / origW;
    const sy = nextH / origH;

    const mapX = (val: number) => nextBounds.minX + (val - origBounds.minX) * sx;
    const mapY = (val: number) => nextBounds.minY + (val - origBounds.minY) * sy;

    if (s.type === 'line') {
      const x2 = s.x2 ?? s.x + 100;
      const y2 = s.y2 ?? s.y;
      return {
        ...s,
        x: mapX(s.x),
        y: mapY(s.y),
        x2: mapX(x2),
        y2: mapY(y2),
      };
    }

    if (s.type === 'text') {
      const uniformScale = Math.max(0.2, Math.sqrt(Math.abs(sx * sy)));
      return {
        ...s,
        x: mapX(s.x),
        y: mapY(s.y),
        fontSize: Math.max(8, (s.fontSize || 24) * uniformScale),
      };
    }

    if (s.type === 'group' && s.children) {
      const scaledChildren = s.children.map((child) => {
        const childOrigBounds = getShapeBounds(child);
        const childTargetBounds: Bounds = {
          minX: mapX(childOrigBounds.minX),
          minY: mapY(childOrigBounds.minY),
          maxX: mapX(childOrigBounds.maxX),
          maxY: mapY(childOrigBounds.maxY),
        };
        return scaleShapeToBounds(child, childOrigBounds, childTargetBounds);
      });

      const nextGroup: Shape = { ...s, children: scaledChildren };
      const b = getShapeBounds(nextGroup);
      return {
        ...nextGroup,
        x: b.minX,
        y: b.minY,
        width: b.maxX - b.minX,
        height: b.maxY - b.minY,
      };
    }

    const newMinX = mapX(s.x);
    const newMinY = mapY(s.y);
    const newMaxX = mapX(s.x + s.width);
    const newMaxY = mapY(s.y + s.height);
    return {
      ...s,
      x: newMinX,
      y: newMinY,
      width: Math.max(1, newMaxX - newMinX),
      height: Math.max(1, newMaxY - newMinY),
    };
  };

  const computeNextBoundsFromCorner = (
    corner: ResizeCorner,
    initial: Bounds,
    ptX: number,
    ptY: number
  ): Bounds => {
    let { minX, minY, maxX, maxY } = initial;
    const sx = snapVal(ptX);
    const sy = snapVal(ptY);

    if (corner === 'nw') {
      minX = Math.min(sx, maxX - MIN_SIZE);
      minY = Math.min(sy, maxY - MIN_SIZE);
    } else if (corner === 'ne') {
      maxX = Math.max(sx, minX + MIN_SIZE);
      minY = Math.min(sy, maxY - MIN_SIZE);
    } else if (corner === 'se') {
      maxX = Math.max(sx, minX + MIN_SIZE);
      maxY = Math.max(sy, minY + MIN_SIZE);
    } else if (corner === 'sw') {
      minX = Math.min(sx, maxX - MIN_SIZE);
      maxY = Math.max(sy, minY + MIN_SIZE);
    }

    return { minX, minY, maxX, maxY };
  };

  const cloneShapeWithNewIds = (s: Shape): Shape => ({
    ...s,
    id: crypto.randomUUID(),
    children: s.children ? s.children.map(cloneShapeWithNewIds) : undefined,
  });

  const copySelected = () => {
    const ids = selectedIds();
    if (ids.length === 0) return;

    const selectedSet = new Set(ids);
    const copied = shapes()
      .filter((s) => selectedSet.has(s.id))
      .map(cloneShapeWithNewIds);

    if (copied.length === 0) return;

    setClipboardShapes(copied);
    setPasteCount(0);
    notify(`${copied.length} 件の要素をコピーしました`);
  };

  const pasteShapes = () => {
    const source = clipboardShapes();
    if (source.length === 0) return;

    const nextCount = pasteCount() + 1;
    setPasteCount(nextCount);

    const step = snapEnabled() ? gridSize() : PASTE_STEP;
    const offset = step * nextCount;
    const pasted = source.map((s) => translateShape(cloneShapeWithNewIds(s), offset, offset));

    setShapes((prev) => [...prev, ...pasted]);
    setSelectedIds(pasted.map((s) => s.id));
    setSelectedConnectorId(null);
    notify(`${pasted.length} 件の要素をペーストしました`);
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable)
    ) {
      return;
    }

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c') {
      if (selectedIds().length > 0) {
        e.preventDefault();
        copySelected();
      }
    } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v') {
      if (clipboardShapes().length > 0) {
        e.preventDefault();
        pasteShapes();
      }
    }
  };

  window.addEventListener('keydown', handleKeyDown);
  onCleanup(() => window.removeEventListener('keydown', handleKeyDown));

  const addShape = (type: Exclude<ShapeType, 'group'>) => {
    const baseX = snapVal(100 + Math.round(Math.random() * 60));
    const baseY = snapVal(100 + Math.round(Math.random() * 60));
    const id = crypto.randomUUID();

    let newShape: Shape;
    if (type === 'text') {
      newShape = {
        id,
        type,
        x: baseX,
        y: baseY,
        width: 0,
        height: 0,
        fill: '#111827',
        borderEnabled: false,
        borderStyle: DEFAULT_BORDER_STYLE,
        borderColor: DEFAULT_BORDER_COLOR,
        borderWidth: DEFAULT_BORDER_WIDTH,
        text: '新規テキスト',
        fontSize: 24,
      };
    } else if (type === 'line') {
      newShape = {
        id,
        type,
        x: baseX,
        y: baseY,
        x2: snapVal(baseX + 140),
        y2: snapVal(baseY + 60),
        width: 0,
        height: 0,
        fill: '#0ea5e9',
        strokeWidth: 4,
      };
    } else if (type === 'rect') {
      newShape = {
        id,
        type,
        x: baseX,
        y: baseY,
        width: snapVal(140) || 140,
        height: snapVal(80) || 80,
        fill: '#10b981',
        borderEnabled: false,
        borderStyle: DEFAULT_BORDER_STYLE,
        borderColor: DEFAULT_BORDER_COLOR,
        borderWidth: DEFAULT_BORDER_WIDTH,
      };
    } else if (type === 'diamond') {
      newShape = {
        id,
        type,
        x: baseX,
        y: baseY,
        width: snapVal(120) || 120,
        height: snapVal(100) || 100,
        fill: '#8b5cf6',
        borderEnabled: false,
        borderStyle: DEFAULT_BORDER_STYLE,
        borderColor: DEFAULT_BORDER_COLOR,
        borderWidth: DEFAULT_BORDER_WIDTH,
      };
    } else {
      newShape = {
        id,
        type,
        x: baseX,
        y: baseY,
        width: snapVal(140) || 140,
        height: snapVal(80) || 80,
        fill: '#f59e0b',
        borderEnabled: false,
        borderStyle: DEFAULT_BORDER_STYLE,
        borderColor: DEFAULT_BORDER_COLOR,
        borderWidth: DEFAULT_BORDER_WIDTH,
      };
    }

    setShapes((prev) => [...prev, newShape]);
    setSelectedIds([newShape.id]);
    setSelectedConnectorId(null);
  };

  const updateShape = (id: string, updates: Partial<Shape>) => {
    setShapes((prev) =>
      prev.map((shape) => (shape.id === id ? { ...shape, ...updates } : shape))
    );
  };

  const groupSelected = () => {
    const ids = selectedIds();
    if (ids.length < 2) return;

    const currentShapes = shapes();
    const targets = currentShapes.filter((s) => ids.includes(s.id));
    if (targets.length < 2) return;

    let insertIndex = 0;
    currentShapes.forEach((s, idx) => {
      if (ids.includes(s.id)) insertIndex = idx;
    });

    const newGroupId = crypto.randomUUID();
    const tempGroup: Shape = {
      id: newGroupId,
      type: 'group',
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      fill: 'none',
      borderEnabled: false,
      borderStyle: DEFAULT_BORDER_STYLE,
      borderColor: DEFAULT_BORDER_COLOR,
      borderWidth: DEFAULT_BORDER_WIDTH,
      children: targets,
    };
    const bounds = getShapeBounds(tempGroup);
    const groupShape: Shape = {
      ...tempGroup,
      x: bounds.minX,
      y: bounds.minY,
      width: bounds.maxX - bounds.minX,
      height: bounds.maxY - bounds.minY,
    };

    const remainingBefore = currentShapes
      .slice(0, insertIndex + 1)
      .filter((s) => !ids.includes(s.id));
    const remainingAfter = currentShapes
      .slice(insertIndex + 1)
      .filter((s) => !ids.includes(s.id));

    setShapes([...remainingBefore, groupShape, ...remainingAfter]);
    setSelectedIds([newGroupId]);
    notify(`${targets.length} 個の要素を合成しました`);
  };

  const ungroupSelected = () => {
    const ids = selectedIds();
    if (ids.length === 0) return;

    const nextShapes: Shape[] = [];
    const nextSelected: string[] = [];
    let ungroupedCount = 0;

    for (const s of shapes()) {
      if (ids.includes(s.id) && s.type === 'group' && s.children) {
        for (const child of s.children) {
          nextShapes.push(child);
          nextSelected.push(child.id);
        }
        ungroupedCount++;
      } else {
        nextShapes.push(s);
        if (ids.includes(s.id)) {
          nextSelected.push(s.id);
        }
      }
    }

    if (ungroupedCount > 0) {
      setShapes(nextShapes);
      setSelectedIds(nextSelected);
      notify(`${ungroupedCount} 個の合成グループを解除しました`);
    }
  };

  const moveOrder = (direction: OrderDirection) => {
    const ids = selectedIds();
    if (ids.length === 0) return;

    setShapes((prev) => {
      const selectedSet = new Set(ids);
      if (direction === 'front') {
        const unselected = prev.filter((s) => !selectedSet.has(s.id));
        const selected = prev.filter((s) => selectedSet.has(s.id));
        return [...unselected, ...selected];
      }
      if (direction === 'back') {
        const selected = prev.filter((s) => selectedSet.has(s.id));
        const unselected = prev.filter((s) => !selectedSet.has(s.id));
        return [...selected, ...unselected];
      }

      const next = [...prev];
      if (direction === 'forward') {
        for (let i = next.length - 2; i >= 0; i--) {
          if (selectedSet.has(next[i].id) && !selectedSet.has(next[i + 1].id)) {
            [next[i], next[i + 1]] = [next[i + 1], next[i]];
          }
        }
      } else if (direction === 'backward') {
        for (let i = 1; i < next.length; i++) {
          if (selectedSet.has(next[i].id) && !selectedSet.has(next[i - 1].id)) {
            [next[i], next[i - 1]] = [next[i - 1], next[i]];
          }
        }
      }
      return next;
    });
  };

  const removeSelected = () => {
    const cid = selectedConnectorId();
    if (cid) {
      removeConnector(cid);
      return;
    }

    const ids = selectedIds();
    if (ids.length === 0) return;
    const selectedSet = new Set(ids);
    setShapes((prev) => prev.filter((s) => !selectedSet.has(s.id)));
    setConnectors((prev) =>
      prev.filter((c) => !selectedSet.has(c.fromId) && !selectedSet.has(c.toId))
    );
    setSelectedIds([]);
  };

  const handleCanvasPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const pt = toSvgCoords(e.clientX, e.clientY);
    const additive = e.shiftKey;
    const baseSelectedIds = additive ? [...selectedIds()] : [];

    setSelectedConnectorId(null);
    if (!additive) {
      setSelectedIds([]);
    }
    setDragMode('marquee');
    setMarquee({
      startX: pt.x,
      startY: pt.y,
      currentX: pt.x,
      currentY: pt.y,
      additive,
      baseSelectedIds,
    });
  };

  const handleShapePointerDown = (e: PointerEvent, shape: Shape) => {
    e.stopPropagation();
    if (e.button !== 0) return;

    if (connectMode()) {
      const src = connectSourceId();
      if (!src) {
        setConnectSourceId(shape.id);
        setSelectedIds([shape.id]);
        setSelectedConnectorId(null);
        notify('接続先の要素をクリックしてください');
      } else {
        createConnector(src, shape.id);
        setConnectSourceId(null);
        setConnectMode(false);
      }
      return;
    }

    svgRef?.setPointerCapture(e.pointerId);
    setSelectedConnectorId(null);

    const current = selectedIds();
    if (e.shiftKey) {
      if (current.includes(shape.id)) {
        setSelectedIds(current.filter((id) => id !== shape.id));
        return;
      } else {
        setSelectedIds([...current, shape.id]);
      }
    } else if (!current.includes(shape.id)) {
      setSelectedIds([shape.id]);
    }

    const pt = toSvgCoords(e.clientX, e.clientY);
    setLastPointer(pt);
    setDragMode('move');
  };

  const handleResizeCornerDown = (e: PointerEvent, shape: Shape, corner: ResizeCorner) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    svgRef?.setPointerCapture(e.pointerId);

    setSelectedConnectorId(null);
    setSelectedIds([shape.id]);
    setResizeSession({
      shapeId: shape.id,
      corner,
      initialBounds: getShapeBounds(shape),
      initialShape: cloneShapeWithNewIds(shape),
    });
    setDragMode('resize');
  };

  const handleEndpointDown = (e: PointerEvent, shape: Shape, mode: 'endpoint1' | 'endpoint2') => {
    e.stopPropagation();
    if (e.button !== 0) return;
    svgRef?.setPointerCapture(e.pointerId);

    setSelectedConnectorId(null);
    setSelectedIds([shape.id]);
    setActiveEndpointId(shape.id);
    setDragMode(mode);
    setLastPointer(toSvgCoords(e.clientX, e.clientY));
  };

  const handleCanvasPointerMove = (e: PointerEvent) => {
    const mode = dragMode();
    if (!mode) return;

    const pt = toSvgCoords(e.clientX, e.clientY);

    if (mode === 'marquee') {
      const m = marquee();
      if (!m) return;
      const nextMarquee: MarqueeBox = { ...m, currentX: pt.x, currentY: pt.y };
      setMarquee(nextMarquee);

      const box: Bounds = {
        minX: Math.min(nextMarquee.startX, nextMarquee.currentX),
        minY: Math.min(nextMarquee.startY, nextMarquee.currentY),
        maxX: Math.max(nextMarquee.startX, nextMarquee.currentX),
        maxY: Math.max(nextMarquee.startY, nextMarquee.currentY),
      };

      const hitIds = shapes()
        .filter((s) => isIntersecting(getShapeBounds(s), box))
        .map((s) => s.id);

      const merged = Array.from(new Set([...nextMarquee.baseSelectedIds, ...hitIds]));
      setSelectedIds(merged);
      return;
    }

    if (mode === 'resize') {
      const session = resizeSession();
      if (!session) return;

      const nextBounds = computeNextBoundsFromCorner(
        session.corner,
        session.initialBounds,
        pt.x,
        pt.y
      );

      setShapes((prev) =>
        prev.map((s) => {
          if (s.id !== session.shapeId) return s;
          return scaleShapeToBounds(
            { ...session.initialShape, id: s.id },
            session.initialBounds,
            nextBounds
          );
        })
      );
      return;
    }

    if (mode === 'move') {
      const prevPt = lastPointer();
      const rawDx = pt.x - prevPt.x;
      const rawDy = pt.y - prevPt.y;
      if (rawDx === 0 && rawDy === 0) return;

      const selectedSet = new Set(selectedIds());
      const firstTarget = shapes().find((s) => selectedSet.has(s.id));

      if (snapEnabled() && firstTarget) {
        const b = getShapeBounds(firstTarget);
        const snappedMinX = snapVal(b.minX + rawDx);
        const snappedMinY = snapVal(b.minY + rawDy);
        const snapDx = snappedMinX - b.minX;
        const snapDy = snappedMinY - b.minY;
        if (snapDx === 0 && snapDy === 0) return;

        setLastPointer({ x: prevPt.x + snapDx, y: prevPt.y + snapDy });
        setShapes((prev) =>
          prev.map((s) => (selectedSet.has(s.id) ? translateShape(s, snapDx, snapDy) : s))
        );
      } else {
        setLastPointer(pt);
        setShapes((prev) =>
          prev.map((s) => (selectedSet.has(s.id) ? translateShape(s, rawDx, rawDy) : s))
        );
      }
      return;
    }

    if (mode === 'endpoint1' || mode === 'endpoint2') {
      const targetId = activeEndpointId();
      if (!targetId) return;
      const nx = snapVal(pt.x);
      const ny = snapVal(pt.y);
      setLastPointer(pt);
      setShapes((prev) =>
        prev.map((s) => {
          if (s.id !== targetId || s.type !== 'line') return s;
          if (mode === 'endpoint1') {
            return { ...s, x: nx, y: ny };
          }
          return { ...s, x2: nx, y2: ny };
        })
      );
    }
  };

  const handleCanvasPointerUp = () => {
    setDragMode(null);
    setActiveEndpointId(null);
    setResizeSession(null);
    setMarquee(null);
  };

  const escapeXml = (unsafe: string) =>
    unsafe.replace(/[<>&'"]/g, (c) => {
      switch (c) {
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '&': return '&amp;';
        case "'": return '&apos;';
        case '"': return '&quot;';
        default: return c;
      }
    });

  const buildShapeBorderAttrs = (s: Shape): string => {
    if (!s.borderEnabled) return '';
    const color = escapeXml(s.borderColor || DEFAULT_BORDER_COLOR);
    const width = Math.max(1, s.borderWidth ?? DEFAULT_BORDER_WIDTH);
    if (s.borderStyle === 'double') {
      const { subStrokeWidth } = getDoubleLineMetrics(width);
      return ` stroke="${color}" stroke-width="${fmtNum(subStrokeWidth)}" data-border-style="double" data-border-width="${fmtNum(width)}"`;
    }
    const dash = getBorderDashArray(s.borderStyle, width);
    const dashAttr = dash ? ` stroke-dasharray="${dash}"` : '';
    return ` stroke="${color}" stroke-width="${fmtNum(width)}"${dashAttr}`;
  };

  const serializeShapeToSvg = (s: Shape, indent = '  '): string => {
    const idAttr = ` data-shape-id="${escapeXml(s.id)}"`;
    const borderAttrs = buildShapeBorderAttrs(s);
    const isDouble = Boolean(s.borderEnabled) && s.borderStyle === 'double';
    const borderColor = escapeXml(s.borderColor || DEFAULT_BORDER_COLOR);
    const borderWidth = Math.max(1, s.borderWidth ?? DEFAULT_BORDER_WIDTH);
    const { subStrokeWidth, inset } = getDoubleLineMetrics(borderWidth);

    if (s.type === 'rect') {
      const outer = `${indent}<rect${idAttr} x="${fmtNum(s.x)}" y="${fmtNum(s.y)}" width="${fmtNum(s.width)}" height="${fmtNum(s.height)}" fill="${s.fill}"${borderAttrs} />`;
      if (!isDouble) return outer;
      const innerW = Math.max(1, s.width - inset * 2);
      const innerH = Math.max(1, s.height - inset * 2);
      const inner = `${indent}<rect x="${fmtNum(s.x + inset)}" y="${fmtNum(s.y + inset)}" width="${fmtNum(innerW)}" height="${fmtNum(innerH)}" fill="none" stroke="${borderColor}" stroke-width="${fmtNum(subStrokeWidth)}" />`;
      return `${outer}\n${inner}`;
    }
    if (s.type === 'ellipse') {
      const rx = s.width / 2;
      const ry = s.height / 2;
      const cx = s.x + rx;
      const cy = s.y + ry;
      const outer = `${indent}<ellipse${idAttr} cx="${fmtNum(cx)}" cy="${fmtNum(cy)}" rx="${fmtNum(rx)}" ry="${fmtNum(ry)}" fill="${s.fill}"${borderAttrs} />`;
      if (!isDouble) return outer;
      const innerRx = Math.max(1, rx - inset);
      const innerRy = Math.max(1, ry - inset);
      const inner = `${indent}<ellipse cx="${fmtNum(cx)}" cy="${fmtNum(cy)}" rx="${fmtNum(innerRx)}" ry="${fmtNum(innerRy)}" fill="none" stroke="${borderColor}" stroke-width="${fmtNum(subStrokeWidth)}" />`;
      return `${outer}\n${inner}`;
    }
    if (s.type === 'diamond') {
      const outer = `${indent}<polygon${idAttr} points="${getDiamondPoints(s)}" fill="${s.fill}"${borderAttrs} />`;
      if (!isDouble) return outer;
      const inner = `${indent}<polygon points="${getDiamondPoints(s, inset)}" fill="none" stroke="${borderColor}" stroke-width="${fmtNum(subStrokeWidth)}" />`;
      return `${outer}\n${inner}`;
    }
    if (s.type === 'line') {
      const x2 = s.x2 ?? s.x + 100;
      const y2 = s.y2 ?? s.y;
      const sw = s.strokeWidth ?? 4;
      return `${indent}<line${idAttr} x1="${fmtNum(s.x)}" y1="${fmtNum(s.y)}" x2="${fmtNum(x2)}" y2="${fmtNum(y2)}" stroke="${s.fill}" stroke-width="${fmtNum(sw)}" stroke-linecap="round" />`;
    }
    if (s.type === 'group') {
      const childrenSvg = (s.children || [])
        .map((c) => serializeShapeToSvg(c, indent + '  '))
        .join('\n');
      const b = getShapeBounds(s);
      const groupW = Math.max(1, b.maxX - b.minX);
      const groupH = Math.max(1, b.maxY - b.minY);
      let groupBorderRect = '';
      if (s.borderEnabled) {
        groupBorderRect = `\n${indent}  <rect x="${fmtNum(b.minX)}" y="${fmtNum(b.minY)}" width="${fmtNum(groupW)}" height="${fmtNum(groupH)}" fill="none"${borderAttrs} />`;
        if (isDouble) {
          groupBorderRect += `\n${indent}  <rect x="${fmtNum(b.minX + inset)}" y="${fmtNum(b.minY + inset)}" width="${fmtNum(Math.max(1, groupW - inset * 2))}" height="${fmtNum(Math.max(1, groupH - inset * 2))}" fill="none" stroke="${borderColor}" stroke-width="${fmtNum(subStrokeWidth)}" />`;
        }
      }
      return `${indent}<g${idAttr}>\n${childrenSvg}${groupBorderRect}\n${indent}</g>`;
    }
    const textDecor = s.borderEnabled ? ` text-decoration="underline"` : '';
    const textStroke = s.borderEnabled
      ? ` stroke="${borderColor}" stroke-width="${fmtNum(Math.max(0.5, borderWidth * 0.4))}"${getBorderDashArray(s.borderStyle, s.borderWidth) ? ` stroke-dasharray="${getBorderDashArray(s.borderStyle, s.borderWidth)}"` : ''}`
      : '';
    return `${indent}<text${idAttr} x="${fmtNum(s.x)}" y="${fmtNum(s.y)}" fill="${s.fill}"${textStroke}${textDecor} font-size="${fmtNum(s.fontSize || 24)}" font-family="sans-serif" dominant-baseline="hanging">${escapeXml(s.text || '')}</text>`;
  };

  const buildEdgeEndSvg = (
    endType: ConnectorEdgeEndType,
    x: number,
    y: number,
    angleDeg: number,
    stroke: string,
    strokeWidth: number,
    indent: string
  ): string => {
    if (endType === 'none') return '';
    const size = Math.max(8, strokeWidth * 4 + 4);
    const transform = `translate(${fmtNum(x)}, ${fmtNum(y)}) rotate(${fmtNum(angleDeg)})`;
    if (endType === 'arrow') {
      return `${indent}<path d="M ${fmtNum(-size)} ${fmtNum(-size * 0.65)} L 0 0 L ${fmtNum(-size)} ${fmtNum(size * 0.65)}" fill="none" stroke="${escapeXml(stroke)}" stroke-width="${fmtNum(Math.max(2, strokeWidth))}" stroke-linecap="round" stroke-linejoin="round" transform="${transform}" />`;
    }
    return `${indent}<polygon points="0,0 ${fmtNum(-size * 1.15)},${fmtNum(-size * 0.65)} ${fmtNum(-size * 1.15)},${fmtNum(size * 0.65)}" fill="${escapeXml(stroke)}" transform="${transform}" />`;
  };

  const serializeConnectorToSvg = (conn: Connector, indent = '  '): string => {
    const geom = computeConnectorGeometry(conn);
    if (!geom) return '';

    const metaAttrs = `data-connector-id="${escapeXml(conn.id)}" data-from-id="${escapeXml(conn.fromId)}" data-to-id="${escapeXml(conn.toId)}" data-line-type="${escapeXml(conn.lineType)}" data-anchor-mode="${escapeXml(conn.anchorMode)}" data-start-edge="${escapeXml(conn.startEdgeEndType)}" data-end-edge="${escapeXml(conn.endEdgeEndType)}"`;
    const lines: string[] = [
      `${indent}<g ${metaAttrs}>`,
      `${indent}  <path d="${geom.pathD}" fill="none" stroke="${escapeXml(conn.stroke)}" stroke-width="${fmtNum(conn.strokeWidth)}" />`,
    ];

    const startCap = buildEdgeEndSvg(
      geom.effectiveStartEndType,
      geom.startX,
      geom.startY,
      geom.startTipAngleDeg,
      conn.stroke,
      conn.strokeWidth,
      indent + '  '
    );
    if (startCap) lines.push(startCap);

    const endCap = buildEdgeEndSvg(
      geom.effectiveEndEdgeType,
      geom.endX,
      geom.endY,
      geom.endTipAngleDeg,
      conn.stroke,
      conn.strokeWidth,
      indent + '  '
    );
    if (endCap) lines.push(endCap);

    lines.push(`${indent}</g>`);
    return lines.join('\n');
  };

  const encodeConnectorCommentData = (conns: Connector[]): string => {
    const json = JSON.stringify(conns).replace(/--/g, '\\u002d\\u002d');
    return `<!-- connectors: ${json} -->`;
  };

  const generateSvgCode = () => {
    const bgRect = `  <rect x="0" y="0" width="${CANVAS_WIDTH}" height="${CANVAS_HEIGHT}" fill="${escapeXml(canvasBg())}" />`;
    const centerConnsSvg = connectors()
      .filter((c) => c.anchorMode === 'center')
      .map((c) => serializeConnectorToSvg(c, '  '))
      .filter(Boolean)
      .join('\n');
    const shapesSvg = shapes()
      .map((s) => serializeShapeToSvg(s, '  '))
      .join('\n');
    const edgeConnsSvg = connectors()
      .filter((c) => c.anchorMode === 'edge')
      .map((c) => serializeConnectorToSvg(c, '  '))
      .filter(Boolean)
      .join('\n');
    const connMetaComment =
      connectors().length > 0 ? `  ${encodeConnectorCommentData(connectors())}` : '';

    const parts = [bgRect, centerConnsSvg, shapesSvg, edgeConnsSvg, connMetaComment]
      .filter(Boolean)
      .join('\n');
    return `<svg width="${CANVAS_WIDTH}" height="${CANVAS_HEIGHT}" xmlns="http://www.w3.org/2000/svg">\n${parts}\n</svg>`;
  };

  const triggerDownload = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const exportSvgFile = () => {
    triggerDownload(generateSvgCode(), 'drawing.svg', 'image/svg+xml;charset=utf-8');
    notify('drawing.svg を保存しました');
  };

  const exportJsonFile = () => {
    const payload = JSON.stringify(
      {
        version: 6,
        width: CANVAS_WIDTH,
        height: CANVAS_HEIGHT,
        backgroundColor: canvasBg(),
        shapes: shapes(),
        connectors: connectors(),
      },
      null,
      2
    );
    triggerDownload(payload, 'drawing-project.json', 'application/json;charset=utf-8');
    notify('drawing-project.json を保存しました');
  };

  const parseEdgeEndType = (val: unknown, fallback: ConnectorEdgeEndType): ConnectorEdgeEndType =>
    typeof val === 'string' && ['none', 'arrow', 'triangle'].includes(val)
      ? (val as ConnectorEdgeEndType)
      : fallback;

  const parseBorderStyleFromSvg = (
    el: Element
  ): { borderEnabled: boolean; borderStyle: ShapeBorderStyle; borderColor: string; borderWidth: number } => {
    const stroke = el.getAttribute('stroke');
    const dash = el.getAttribute('stroke-dasharray');
    const explicitStyle = el.getAttribute('data-border-style');
    const explicitWidth = parseFloat(el.getAttribute('data-border-width') || '');
    const sw = parseFloat(el.getAttribute('stroke-width') || '');
    const hasBorder = Boolean(stroke && stroke !== 'none');

    let borderStyle: ShapeBorderStyle = DEFAULT_BORDER_STYLE;
    if (explicitStyle === 'double') {
      borderStyle = 'double';
    } else if (dash) {
      const parts = dash.split(/[\s,]+/).map(Number).filter(Number.isFinite);
      if (parts.length >= 2 && parts[0] <= Math.max(2, (Number.isFinite(sw) ? sw : 2) * 1.3)) {
        borderStyle = 'dotted';
      } else {
        borderStyle = 'dashed';
      }
    }

    const resolvedWidth =
      Number.isFinite(explicitWidth) && explicitWidth > 0
        ? explicitWidth
        : Number.isFinite(sw) && sw > 0
          ? sw
          : DEFAULT_BORDER_WIDTH;

    return {
      borderEnabled: hasBorder,
      borderStyle,
      borderColor: hasBorder && stroke ? stroke : DEFAULT_BORDER_COLOR,
      borderWidth: resolvedWidth,
    };
  };

  const normalizeConnectorsList = (
    rawList: any[],
    shapeIdMap?: Map<string, string>
  ): Connector[] =>
    rawList
      .filter((c: any) => c && typeof c.fromId === 'string' && typeof c.toId === 'string')
      .map((c: any): Connector => {
        const anchorMode: ConnectorAnchorMode = c.anchorMode === 'center' ? 'center' : 'edge';
        const lineType: ConnectorLineType =
          c.lineType === 'orthogonal'
            ? 'orthogonal'
            : c.lineType === 'straight'
              ? 'straight'
              : 'curve';
        const legacyEnd = parseEdgeEndType(c.edgeEndType, 'arrow');
        const startEdgeEndType: ConnectorEdgeEndType =
          anchorMode === 'center' ? 'none' : parseEdgeEndType(c.startEdgeEndType, 'none');
        const endEdgeEndType: ConnectorEdgeEndType =
          anchorMode === 'center' ? 'none' : parseEdgeEndType(c.endEdgeEndType, legacyEnd);
        const mappedFromId = shapeIdMap ? (shapeIdMap.get(c.fromId) ?? c.fromId) : c.fromId;
        const mappedToId = shapeIdMap ? (shapeIdMap.get(c.toId) ?? c.toId) : c.toId;
        return {
          id: crypto.randomUUID(),
          fromId: mappedFromId,
          toId: mappedToId,
          lineType,
          anchorMode,
          startEdgeEndType,
          endEdgeEndType,
          stroke: typeof c.stroke === 'string' ? c.stroke : '#374151',
          strokeWidth: Number(c.strokeWidth) || 2,
        };
      });

  const extractConnectorsFromSvg = (
    svgText: string,
    doc: Document,
    shapeIdMap: Map<string, string>
  ): Connector[] => {
    const commentMatch = svgText.match(/<!--\s*connectors:\s*([\s\S]*?)\s*-->/);
    if (commentMatch && commentMatch[1]) {
      try {
        const parsed = JSON.parse(commentMatch[1]);
        if (Array.isArray(parsed)) {
          return normalizeConnectorsList(parsed, shapeIdMap);
        }
      } catch {
        // コメントJSONの解析に失敗した場合は属性からの抽出へフォールバック
      }
    }

    const attrGroups = Array.from(doc.querySelectorAll('g[data-from-id][data-to-id]'));
    if (attrGroups.length > 0) {
      const rawFromAttrs = attrGroups.map((el) => {
        const pathEl = el.querySelector('path');
        return {
          id: el.getAttribute('data-connector-id') || crypto.randomUUID(),
          fromId: el.getAttribute('data-from-id') || '',
          toId: el.getAttribute('data-to-id') || '',
          lineType: el.getAttribute('data-line-type') || 'curve',
          anchorMode: el.getAttribute('data-anchor-mode') || 'edge',
          startEdgeEndType: el.getAttribute('data-start-edge') || 'none',
          endEdgeEndType: el.getAttribute('data-end-edge') || 'arrow',
          stroke: pathEl?.getAttribute('stroke') || '#374151',
          strokeWidth: Number(pathEl?.getAttribute('stroke-width')) || 2,
        };
      });
      return normalizeConnectorsList(rawFromAttrs, shapeIdMap);
    }

    return [];
  };

  const parseSvgToShapes = (
    svgText: string
  ): { importedShapes: Shape[]; importedConnectors: Connector[]; importedBg?: string } => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgText, 'image/svg+xml');
    if (doc.querySelector('parsererror')) {
      throw new Error('SVGファイルの解析に失敗しました');
    }

    const svgEl = doc.querySelector('svg');
    if (!svgEl) {
      throw new Error('<svg> 要素が見つかりません');
    }

    const num = (el: Element, attr: string, fallback = 0) => {
      const raw = el.getAttribute(attr);
      if (!raw) return fallback;
      const n = parseFloat(raw);
      return Number.isFinite(n) ? n : fallback;
    };

    let detectedBg: string | undefined;
    const childElements = Array.from(svgEl.children);
    if (childElements.length > 0 && childElements[0].tagName.toLowerCase() === 'rect') {
      const firstRect = childElements[0];
      const rx = num(firstRect, 'x', 0);
      const ry = num(firstRect, 'y', 0);
      const rw = num(firstRect, 'width', 0);
      const rh = num(firstRect, 'height', 0);
      if (rx === 0 && ry === 0 && rw >= CANVAS_WIDTH && rh >= CANVAS_HEIGHT) {
        detectedBg = firstRect.getAttribute('fill') || undefined;
      }
    }

    const shapeIdMap = new Map<string, string>();
    const registerShapeId = (el: Element, newId: string) => {
      const origId = el.getAttribute('data-shape-id') || el.getAttribute('id');
      if (origId) {
        shapeIdMap.set(origId, newId);
      }
    };

    const parseChildren = (parent: Element, skipFirstBgRect: boolean): Shape[] => {
      const list: Shape[] = [];
      const childrenArr = Array.from(parent.children);

      for (let idx = 0; idx < childrenArr.length; idx++) {
        const child = childrenArr[idx];
        if (skipFirstBgRect && idx === 0) continue;
        if (child.hasAttribute('data-from-id') && child.hasAttribute('data-to-id')) continue;

        const tag = child.tagName.toLowerCase();
        const id = crypto.randomUUID();
        const nextChild = childrenArr[idx + 1];
        const hasDoubleInnerFollower =
          child.getAttribute('data-border-style') === 'double' &&
          nextChild &&
          nextChild.tagName.toLowerCase() === tag &&
          nextChild.getAttribute('fill') === 'none' &&
          !nextChild.hasAttribute('data-shape-id');

        if (tag === 'rect') {
          registerShapeId(child, id);
          const x = num(child, 'x', 0);
          const y = num(child, 'y', 0);
          const width = Math.max(MIN_SIZE, num(child, 'width', 120));
          const height = Math.max(MIN_SIZE, num(child, 'height', 80));
          const fill = child.getAttribute('fill') || '#3b82f6';
          const border = parseBorderStyleFromSvg(child);
          list.push({ id, type: 'rect', x, y, width, height, fill, ...border });
          if (hasDoubleInnerFollower) idx++;
        } else if (tag === 'ellipse') {
          registerShapeId(child, id);
          const cx = num(child, 'cx', 100);
          const cy = num(child, 'cy', 100);
          const rx = Math.max(5, num(child, 'rx', 60));
          const ry = Math.max(5, num(child, 'ry', 40));
          const fill = child.getAttribute('fill') || '#ef4444';
          const border = parseBorderStyleFromSvg(child);
          list.push({
            id,
            type: 'ellipse',
            x: cx - rx,
            y: cy - ry,
            width: rx * 2,
            height: ry * 2,
            fill,
            ...border,
          });
          if (hasDoubleInnerFollower) idx++;
        } else if (tag === 'circle') {
          registerShapeId(child, id);
          const cx = num(child, 'cx', 100);
          const cy = num(child, 'cy', 100);
          const r = Math.max(5, num(child, 'r', 40));
          const fill = child.getAttribute('fill') || '#ef4444';
          const border = parseBorderStyleFromSvg(child);
          list.push({
            id,
            type: 'ellipse',
            x: cx - r,
            y: cy - r,
            width: r * 2,
            height: r * 2,
            fill,
            ...border,
          });
        } else if (tag === 'polygon') {
          registerShapeId(child, id);
          const rawPts = child.getAttribute('points') || '';
          const coords = rawPts
            .trim()
            .split(/[\s,]+/)
            .map((v) => parseFloat(v))
            .filter((n) => Number.isFinite(n));
          if (coords.length >= 6) {
            const xs: number[] = [];
            const ys: number[] = [];
            for (let i = 0; i + 1 < coords.length; i += 2) {
              xs.push(coords[i]);
              ys.push(coords[i + 1]);
            }
            const minX = Math.min(...xs);
            const minY = Math.min(...ys);
            const maxX = Math.max(...xs);
            const maxY = Math.max(...ys);
            const fill = child.getAttribute('fill') || '#8b5cf6';
            const border = parseBorderStyleFromSvg(child);
            list.push({
              id,
              type: 'diamond',
              x: minX,
              y: minY,
              width: Math.max(MIN_SIZE, maxX - minX),
              height: Math.max(MIN_SIZE, maxY - minY),
              fill,
              ...border,
            });
          }
          if (hasDoubleInnerFollower) idx++;
        } else if (tag === 'line') {
          registerShapeId(child, id);
          const x = num(child, 'x1', 0);
          const y = num(child, 'y1', 0);
          const x2 = num(child, 'x2', x + 100);
          const y2 = num(child, 'y2', y);
          const strokeWidth = Math.max(1, num(child, 'stroke-width', 4));
          const fill = child.getAttribute('stroke') || '#0ea5e9';
          list.push({
            id,
            type: 'line',
            x,
            y,
            x2,
            y2,
            width: 0,
            height: 0,
            fill,
            strokeWidth,
          });
        } else if (tag === 'text') {
          registerShapeId(child, id);
          const x = num(child, 'x', 50);
          const y = num(child, 'y', 50);
          const fontSize = Math.max(8, num(child, 'font-size', 24));
          const fill = child.getAttribute('fill') || '#111827';
          const text = child.textContent || '';
          const border = parseBorderStyleFromSvg(child);
          list.push({
            id,
            type: 'text',
            x,
            y,
            width: 0,
            height: 0,
            fill,
            text,
            fontSize,
            ...border,
          });
        } else if (tag === 'g') {
          const directChildElements = Array.from(child.children);
          const lastChild = directChildElements[directChildElements.length - 1];
          const secondLastChild = directChildElements[directChildElements.length - 2];

          const hasDoubleGroupOverlay =
            lastChild &&
            secondLastChild &&
            lastChild.tagName.toLowerCase() === 'rect' &&
            secondLastChild.tagName.toLowerCase() === 'rect' &&
            lastChild.getAttribute('fill') === 'none' &&
            secondLastChild.getAttribute('fill') === 'none' &&
            secondLastChild.getAttribute('data-border-style') === 'double';

          const hasSingleGroupOverlay =
            !hasDoubleGroupOverlay &&
            lastChild &&
            lastChild.tagName.toLowerCase() === 'rect' &&
            lastChild.getAttribute('fill') === 'none' &&
            Boolean(lastChild.getAttribute('stroke'));

          const overlayCount = hasDoubleGroupOverlay ? 2 : hasSingleGroupOverlay ? 1 : 0;
          const borderSourceEl = hasDoubleGroupOverlay ? secondLastChild : hasSingleGroupOverlay ? lastChild : undefined;

          const subParent =
            overlayCount > 0
              ? (() => {
                  const clone = child.cloneNode(false) as Element;
                  directChildElements.slice(0, -overlayCount).forEach((el) => clone.appendChild(el.cloneNode(true)));
                  return clone;
                })()
              : child;

          const groupChildren = parseChildren(subParent, false);
          if (groupChildren.length > 0) {
            registerShapeId(child, id);
            const border = borderSourceEl
              ? parseBorderStyleFromSvg(borderSourceEl)
              : {
                  borderEnabled: false,
                  borderStyle: DEFAULT_BORDER_STYLE,
                  borderColor: DEFAULT_BORDER_COLOR,
                  borderWidth: DEFAULT_BORDER_WIDTH,
                };
            const tempGroup: Shape = {
              id,
              type: 'group',
              x: 0,
              y: 0,
              width: 0,
              height: 0,
              fill: 'none',
              ...border,
              children: groupChildren,
            };
            const b = getShapeBounds(tempGroup);
            list.push({
              ...tempGroup,
              x: b.minX,
              y: b.minY,
              width: b.maxX - b.minX,
              height: b.maxY - b.minY,
            });
          }
        }
      }
      return list;
    };

    const importedShapes = parseChildren(svgEl, Boolean(detectedBg));
    const importedConnectors = extractConnectorsFromSvg(svgText, doc, shapeIdMap);

    return {
      importedShapes,
      importedConnectors,
      importedBg: detectedBg,
    };
  };

  const normalizeJsonShapes = (rawList: any[], idMap?: Map<string, string>): Shape[] =>
    rawList
      .filter(
        (item: any) =>
          item && ['rect', 'ellipse', 'circle', 'diamond', 'text', 'line', 'group'].includes(item.type)
      )
      .map((item: any): Shape => {
        const type = (item.type === 'circle' ? 'ellipse' : item.type) as ShapeType;
        const newId = crypto.randomUUID();
        if (idMap && typeof item.id === 'string') {
          idMap.set(item.id, newId);
        }
        const children =
          type === 'group' && Array.isArray(item.children)
            ? normalizeJsonShapes(item.children, idMap)
            : undefined;
        const borderStyle: ShapeBorderStyle =
          typeof item.borderStyle === 'string' &&
          ['solid', 'dashed', 'dotted', 'double'].includes(item.borderStyle)
            ? (item.borderStyle as ShapeBorderStyle)
            : DEFAULT_BORDER_STYLE;
        return {
          id: newId,
          type,
          x: Number(item.x) || 0,
          y: Number(item.y) || 0,
          width: Number(item.width) || 100,
          height: Number(item.height) || 80,
          fill: typeof item.fill === 'string' ? item.fill : '#3b82f6',
          borderEnabled: Boolean(item.borderEnabled),
          borderStyle,
          borderColor: typeof item.borderColor === 'string' ? item.borderColor : DEFAULT_BORDER_COLOR,
          borderWidth: item.borderWidth !== undefined ? Math.max(1, Number(item.borderWidth) || DEFAULT_BORDER_WIDTH) : DEFAULT_BORDER_WIDTH,
          text: typeof item.text === 'string' ? item.text : undefined,
          fontSize: item.fontSize !== undefined ? Number(item.fontSize) || 24 : undefined,
          x2: item.x2 !== undefined ? Number(item.x2) : undefined,
          y2: item.y2 !== undefined ? Number(item.y2) : undefined,
          strokeWidth: item.strokeWidth !== undefined ? Number(item.strokeWidth) || 4 : undefined,
          children,
        };
      });

  const parseJsonToShapes = (
    jsonText: string
  ): { importedShapes: Shape[]; importedConnectors: Connector[]; importedBg?: string } => {
    const data = JSON.parse(jsonText);
    const rawShapes = Array.isArray(data) ? data : data?.shapes;
    if (!Array.isArray(rawShapes)) {
      throw new Error('有効なプロジェクトJSONではありません');
    }
    const importedBg =
      !Array.isArray(data) && typeof data?.backgroundColor === 'string'
        ? data.backgroundColor
        : undefined;
    const idMap = new Map<string, string>();
    const importedShapes = normalizeJsonShapes(rawShapes, idMap);
    const rawConnectors = !Array.isArray(data) && Array.isArray(data?.connectors) ? data.connectors : [];
    const normalizedConnectors = normalizeConnectorsList(rawConnectors, idMap);

    return {
      importedShapes,
      importedConnectors: normalizedConnectors,
      importedBg,
    };
  };

  const handleFileChange = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const lowerName = file.name.toLowerCase();
      let importedShapes: Shape[] = [];
      let importedConnectors: Connector[] = [];
      let importedBg: string | undefined;

      if (lowerName.endsWith('.json') || file.type === 'application/json') {
        const parsed = parseJsonToShapes(text);
        importedShapes = parsed.importedShapes;
        importedConnectors = parsed.importedConnectors;
        importedBg = parsed.importedBg;
      } else if (lowerName.endsWith('.svg') || file.type.includes('svg')) {
        const parsed = parseSvgToShapes(text);
        importedShapes = parsed.importedShapes;
        importedConnectors = parsed.importedConnectors;
        importedBg = parsed.importedBg;
      } else {
        try {
          const parsed = parseSvgToShapes(text);
          importedShapes = parsed.importedShapes;
          importedConnectors = parsed.importedConnectors;
          importedBg = parsed.importedBg;
        } catch {
          const parsed = parseJsonToShapes(text);
          importedShapes = parsed.importedShapes;
          importedConnectors = parsed.importedConnectors;
          importedBg = parsed.importedBg;
        }
      }

      if (importedShapes.length === 0) {
        notify('読み込める図形要素が見つかりませんでした');
        return;
      }

      if (replaceOnImport()) {
        setShapes(importedShapes);
        setConnectors(importedConnectors);
        if (importedBg) {
          setCanvasBg(importedBg);
        }
      } else {
        setShapes((prev) => [...prev, ...importedShapes]);
        setConnectors((prev) => [...prev, ...importedConnectors]);
      }
      setSelectedIds(importedShapes.map((s) => s.id));
      setSelectedConnectorId(null);
      notify(
        `${file.name} から ${importedShapes.length} 件の要素と ${importedConnectors.length} 件のコネクタを読み込みました`
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'ファイルの読み込みに失敗しました';
      notify(`エラー: ${message}`);
    } finally {
      input.value = '';
    }
  };

  const hasRemovableTarget = () => selectedIds().length > 0 || Boolean(selectedConnectorId());

  const renderShapeBorderControls = (shape: Shape) => {
    const enabled = () => Boolean(shape.borderEnabled);
    const styleVal = () => shape.borderStyle || DEFAULT_BORDER_STYLE;
    const colorVal = () => shape.borderColor || DEFAULT_BORDER_COLOR;
    const widthVal = () => shape.borderWidth ?? DEFAULT_BORDER_WIDTH;

    return (
      <div
        style={{
          display: 'flex',
          'flex-direction': 'column',
          gap: '8px',
          'font-size': '13px',
          padding: '8px',
          'background-color': '#f9fafb',
          border: '1px solid #e5e7eb',
          'border-radius': '4px',
        }}
      >
        <label style={{ display: 'flex', 'flex-direction': 'column', gap: '4px' }}>
          枠線:
          <select
            value={enabled() ? 'on' : 'off'}
            onChange={(e) => {
              const isOn = e.currentTarget.value === 'on';
              updateShape(shape.id, {
                borderEnabled: isOn,
                borderStyle: styleVal(),
                borderColor: colorVal(),
                borderWidth: widthVal(),
              });
            }}
          >
            <option value="off">なし（デフォルト）</option>
            <option value="on">あり</option>
          </select>
        </label>

        <Show when={enabled()}>
          <label style={{ display: 'flex', 'flex-direction': 'column', gap: '4px' }}>
            線種:
            <select
              value={styleVal()}
              onChange={(e) =>
                updateShape(shape.id, {
                  borderStyle: e.currentTarget.value as ShapeBorderStyle,
                })
              }
            >
              <option value="solid">実線</option>
              <option value="dashed">破線</option>
              <option value="dotted">点線</option>
              <option value="double">二重線</option>
            </select>
          </label>

          <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
            <label style={{ display: 'inline-flex', 'align-items': 'center', gap: '4px' }}>
              枠線カラー:
              <input
                type="color"
                value={colorVal()}
                onInput={(e) =>
                  updateShape(shape.id, {
                    borderColor: e.currentTarget.value,
                  })
                }
              />
            </label>

            <label style={{ display: 'inline-flex', 'align-items': 'center', gap: '4px' }}>
              太さ:
              <input
                type="number"
                min="1"
                max="20"
                style={{ width: '56px' }}
                value={widthVal()}
                onInput={(e) =>
                  updateShape(shape.id, {
                    borderWidth: Math.max(1, Number(e.currentTarget.value) || DEFAULT_BORDER_WIDTH),
                  })
                }
              />
            </label>
          </div>
        </Show>
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', gap: '20px', 'font-family': 'sans-serif', padding: '20px' }}>
      <div>
        <div style={{ 'margin-bottom': '8px', display: 'flex', gap: '8px', 'flex-wrap': 'wrap' }}>
          <button onClick={() => addShape('rect')}>＋ 長方形</button>
          <button onClick={() => addShape('ellipse')}>＋ 楕円</button>
          <button onClick={() => addShape('diamond')}>＋ ひし形</button>
          <button onClick={() => addShape('line')}>＋ 線分</button>
          <button onClick={() => addShape('text')}>＋ テキスト</button>

          <button
            type="button"
            onClick={() => {
              const next = !connectMode();
              setConnectMode(next);
              setConnectSourceId(null);
              notify(
                next
                  ? 'コネクタ接続モード: 始点となる要素をクリックしてください'
                  : 'コネクタ接続モードを終了しました'
              );
            }}
            style={{
              'font-weight': 'bold',
              'background-color': connectMode() ? '#dcfce7' : undefined,
              color: connectMode() ? '#15803d' : undefined,
              border: connectMode() ? '1px solid #16a34a' : undefined,
            }}
          >
            {connectMode() ? '接続中 (キャンセル)' : '＋ コネクタ接続'}
          </button>

          <button
            type="button"
            onClick={connectSelectedTwoShapes}
            disabled={selectedIds().length !== 2}
          >
            選択2要素を接続
          </button>

          <button
            onClick={removeSelected}
            disabled={!hasRemovableTarget()}
            style={{ 'margin-left': 'auto' }}
          >
            選択を削除 ({selectedConnectorId() ? 1 : selectedIds().length})
          </button>
        </div>

        <div
          style={{
            'margin-bottom': '8px',
            display: 'flex',
            gap: '6px',
            'align-items': 'center',
            'flex-wrap': 'wrap',
            'font-size': '13px',
          }}
        >
          <button onClick={copySelected} disabled={selectedIds().length === 0}>
            コピー
          </button>
          <button onClick={pasteShapes} disabled={clipboardShapes().length === 0}>
            ペースト ({clipboardShapes().length})
          </button>

          <span style={{ 'margin-left': '4px', color: '#6b7280' }}>|</span>

          <button
            onClick={groupSelected}
            disabled={selectedIds().length < 2}
            style={{ 'font-weight': selectedIds().length >= 2 ? 'bold' : 'normal' }}
          >
            合成
          </button>
          <button
            onClick={ungroupSelected}
            disabled={!hasSelectedGroup()}
            style={{ 'font-weight': hasSelectedGroup() ? 'bold' : 'normal' }}
          >
            合成解除
          </button>

          <span style={{ 'margin-left': '4px', color: '#6b7280' }}>|</span>
          <span>重なり順:</span>
          <button onClick={() => moveOrder('front')} disabled={selectedIds().length === 0}>
            最前面へ
          </button>
          <button onClick={() => moveOrder('forward')} disabled={selectedIds().length === 0}>
            前面へ
          </button>
          <button onClick={() => moveOrder('backward')} disabled={selectedIds().length === 0}>
            背面へ
          </button>
          <button onClick={() => moveOrder('back')} disabled={selectedIds().length === 0}>
            最背面へ
          </button>
        </div>

        <div
          style={{
            'margin-bottom': '10px',
            display: 'flex',
            gap: '8px',
            'align-items': 'center',
            'flex-wrap': 'wrap',
            'font-size': '13px',
            padding: '6px 8px',
            'background-color': '#f3f4f6',
            'border-radius': '4px',
          }}
        >
          <button
            onClick={() => setSnapEnabled((prev) => !prev)}
            style={{
              'font-weight': 'bold',
              'background-color': snapEnabled() ? '#dbeafe' : '#ffffff',
              color: snapEnabled() ? '#1d4ed8' : '#374151',
              border: snapEnabled() ? '1px solid #2563eb' : '1px solid #9ca3af',
              'border-radius': '4px',
              padding: '3px 8px',
            }}
          >
            グリッドスナップ: {snapEnabled() ? 'ON' : 'OFF'}
          </button>

          <label style={{ display: 'inline-flex', 'align-items': 'center', gap: '4px' }}>
            格子間隔:
            <select
              value={gridSize()}
              onChange={(e) => setGridSize(Number(e.currentTarget.value) || 20)}
            >
              <option value={10}>10px</option>
              <option value={20}>20px</option>
              <option value={40}>40px</option>
            </select>
          </label>

          <span style={{ color: '#9ca3af' }}>|</span>

          <div style={{ display: 'inline-flex', 'align-items': 'center', gap: '4px' }}>
            <button onClick={zoomOut} disabled={zoom() <= MIN_ZOOM} title="ズームOUT">
              － ズームOUT
            </button>
            <span style={{ 'min-width': '46px', 'text-align': 'center', 'font-weight': 'bold' }}>
              {Math.round(zoom() * 100)}%
            </span>
            <button onClick={zoomIn} disabled={zoom() >= MAX_ZOOM} title="ズームIN">
              ＋ ズームIN
            </button>
            <button onClick={resetZoom} disabled={zoom() === 1}>
              リセット
            </button>
          </div>

          <span style={{ color: '#9ca3af' }}>|</span>

          <div style={{ display: 'inline-flex', 'align-items': 'center', gap: '4px' }}>
            <label style={{ display: 'inline-flex', 'align-items': 'center', gap: '4px' }}>
              背景色:
              <input
                type="color"
                value={canvasBg()}
                onInput={(e) => setCanvasBg(e.currentTarget.value)}
              />
            </label>
            <For each={BG_PRESETS}>
              {(preset) => (
                <button
                  type="button"
                  onClick={() => setCanvasBg(preset.color)}
                  title={`${preset.label} (${preset.color})`}
                  style={{
                    padding: '2px 6px',
                    'font-size': '11px',
                    'background-color': preset.color,
                    color: preset.color === '#111827' ? '#ffffff' : '#111827',
                    border:
                      canvasBg().toLowerCase() === preset.color.toLowerCase()
                        ? '2px solid #2563eb'
                        : '1px solid #9ca3af',
                    'border-radius': '3px',
                  }}
                >
                  {preset.label}
                </button>
              )}
            </For>
          </div>
        </div>

        <div
          style={{
            'margin-bottom': '10px',
            display: 'flex',
            gap: '8px',
            'align-items': 'center',
            'flex-wrap': 'wrap',
            'font-size': '13px',
            padding: '6px 8px',
            'background-color': '#f3f4f6',
            'border-radius': '4px',
          }}
        >
          <button onClick={exportSvgFile}>SVG保存</button>
          <button onClick={exportJsonFile}>JSON保存</button>
          <button onClick={() => fileInputRef?.click()}>ファイル読込 (.svg / .json)</button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".svg,.json,image/svg+xml,application/json"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
          <label style={{ display: 'inline-flex', 'align-items': 'center', gap: '4px', 'margin-left': 'auto' }}>
            <input
              type="checkbox"
              checked={replaceOnImport()}
              onChange={(e) => setReplaceOnImport(e.currentTarget.checked)}
            />
            読込時に上書き置換
          </label>
        </div>

        <Show when={statusMessage()}>
          <div style={{ 'margin-bottom': '8px', 'font-size': '12px', color: '#1d4ed8' }}>
            {statusMessage()}
          </div>
        </Show>

        <div
          style={{
            width: '620px',
            height: '420px',
            overflow: 'auto',
            border: '1px solid #ccc',
            'background-color': '#e5e7eb',
            padding: '8px',
            'box-sizing': 'border-box',
          }}
        >
          <div
            style={{
              width: `${CANVAS_WIDTH * zoom()}px`,
              height: `${CANVAS_HEIGHT * zoom()}px`,
            }}
          >
            <svg
              ref={svgRef}
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              style={{
                border: '1px solid #9ca3af',
                'background-color': canvasBg(),
                'touch-action': 'none',
                'user-select': 'none',
                transform: `scale(${zoom()})`,
                'transform-origin': 'top left',
              }}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
            >
              <Show when={snapEnabled()}>
                <defs>
                  <pattern
                    id="editor-grid-pattern"
                    width={gridSize()}
                    height={gridSize()}
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d={`M ${gridSize()} 0 L 0 0 0 ${gridSize()}`}
                      fill="none"
                      stroke={canvasBg().toLowerCase() === '#111827' ? '#374151' : '#d1d5db'}
                      stroke-width={1}
                    />
                  </pattern>
                </defs>
                <rect
                  x={0}
                  y={0}
                  width={CANVAS_WIDTH}
                  height={CANVAS_HEIGHT}
                  fill="url(#editor-grid-pattern)"
                  style={{ 'pointer-events': 'none' }}
                />
              </Show>

              {/* 1. 終端位置が「中心」のコネクタ（要素の背面） */}
              <For each={connectors().filter((c) => c.anchorMode === 'center')}>
                {(conn) => {
                  const geom = () => computeConnectorGeometry(conn);
                  const isSelected = () => selectedConnectorId() === conn.id;
                  const strokeColor = () => (isSelected() ? '#2563eb' : conn.stroke);
                  return (
                    <Show when={geom()}>
                      {(g) => (
                        <g>
                          <path
                            d={g().pathD}
                            fill="none"
                            stroke="transparent"
                            stroke-width={Math.max(12, conn.strokeWidth + 8)}
                            style={{ cursor: 'pointer' }}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              setSelectedIds([]);
                              setSelectedConnectorId(conn.id);
                            }}
                          />
                          <path
                            d={g().pathD}
                            fill="none"
                            stroke={strokeColor()}
                            stroke-width={isSelected() ? conn.strokeWidth + 1 : conn.strokeWidth}
                            stroke-dasharray={isSelected() ? '6 3' : undefined}
                            style={{ 'pointer-events': 'none' }}
                          />
                        </g>
                      )}
                    </Show>
                  );
                }}
              </For>

              {/* 2. 図形要素 */}
              <For each={shapes()}>
                {(shape) => {
                  const isSelected = () => selectedIds().includes(shape.id);
                  const isSingleSelected = () =>
                    selectedIds().length === 1 && selectedIds()[0] === shape.id;
                  const isConnectSource = () => connectSourceId() === shape.id;
                  const bounds = () => getShapeBounds(shape);
                  const hasBorder = () => Boolean(shape.borderEnabled);
                  const isDoubleBorder = () => hasBorder() && shape.borderStyle === 'double';
                  const borderColor = () => shape.borderColor || DEFAULT_BORDER_COLOR;
                  const borderWidth = () => Math.max(1, shape.borderWidth ?? DEFAULT_BORDER_WIDTH);
                  const borderDash = () => getBorderDashArray(shape.borderStyle, borderWidth());
                  const doubleMetrics = () => getDoubleLineMetrics(borderWidth());

                  return (
                    <Switch>
                      <Match when={shape.type === 'rect'}>
                        <g>
                          <rect
                            x={shape.x}
                            y={shape.y}
                            width={shape.width}
                            height={shape.height}
                            fill={shape.fill}
                            stroke={hasBorder() ? borderColor() : 'none'}
                            stroke-width={
                              hasBorder()
                                ? isDoubleBorder()
                                  ? doubleMetrics().subStrokeWidth
                                  : borderWidth()
                                : 0
                            }
                            stroke-dasharray={hasBorder() && !isDoubleBorder() ? borderDash() : undefined}
                            style={{ cursor: connectMode() ? 'crosshair' : 'grab' }}
                            onPointerDown={(e) => handleShapePointerDown(e, shape)}
                          />
                          <Show when={isDoubleBorder()}>
                            <rect
                              x={shape.x + doubleMetrics().inset}
                              y={shape.y + doubleMetrics().inset}
                              width={Math.max(1, shape.width - doubleMetrics().inset * 2)}
                              height={Math.max(1, shape.height - doubleMetrics().inset * 2)}
                              fill="none"
                              stroke={borderColor()}
                              stroke-width={doubleMetrics().subStrokeWidth}
                              style={{ 'pointer-events': 'none' }}
                            />
                          </Show>
                          <Show when={isConnectSource() || isSelected()}>
                            <rect
                              x={shape.x - 2}
                              y={shape.y - 2}
                              width={shape.width + 4}
                              height={shape.height + 4}
                              fill="none"
                              stroke={isConnectSource() ? '#16a34a' : '#2563eb'}
                              stroke-width={2}
                              stroke-dasharray={isConnectSource() ? undefined : '4 2'}
                              style={{ 'pointer-events': 'none' }}
                            />
                          </Show>
                          <Show when={isSingleSelected() && !connectMode()}>
                            <For each={RESIZE_CORNERS}>
                              {(c) => {
                                const b = bounds();
                                const cx = c.key === 'nw' || c.key === 'sw' ? b.minX : b.maxX;
                                const cy = c.key === 'nw' || c.key === 'ne' ? b.minY : b.maxY;
                                return (
                                  <rect
                                    x={cx - 4}
                                    y={cy - 4}
                                    width={8}
                                    height={8}
                                    fill="#ffffff"
                                    stroke="#2563eb"
                                    stroke-width={2}
                                    style={{ cursor: c.cursor }}
                                    onPointerDown={(e) => handleResizeCornerDown(e, shape, c.key)}
                                  />
                                );
                              }}
                            </For>
                          </Show>
                        </g>
                      </Match>

                      <Match when={shape.type === 'ellipse'}>
                        <g>
                          <ellipse
                            cx={shape.x + shape.width / 2}
                            cy={shape.y + shape.height / 2}
                            rx={shape.width / 2}
                            ry={shape.height / 2}
                            fill={shape.fill}
                            stroke={hasBorder() ? borderColor() : 'none'}
                            stroke-width={
                              hasBorder()
                                ? isDoubleBorder()
                                  ? doubleMetrics().subStrokeWidth
                                  : borderWidth()
                                : 0
                            }
                            stroke-dasharray={hasBorder() && !isDoubleBorder() ? borderDash() : undefined}
                            style={{ cursor: connectMode() ? 'crosshair' : 'grab' }}
                            onPointerDown={(e) => handleShapePointerDown(e, shape)}
                          />
                          <Show when={isDoubleBorder()}>
                            <ellipse
                              cx={shape.x + shape.width / 2}
                              cy={shape.y + shape.height / 2}
                              rx={Math.max(1, shape.width / 2 - doubleMetrics().inset)}
                              ry={Math.max(1, shape.height / 2 - doubleMetrics().inset)}
                              fill="none"
                              stroke={borderColor()}
                              stroke-width={doubleMetrics().subStrokeWidth}
                              style={{ 'pointer-events': 'none' }}
                            />
                          </Show>
                          <Show when={isConnectSource() || isSelected()}>
                            <ellipse
                              cx={shape.x + shape.width / 2}
                              cy={shape.y + shape.height / 2}
                              rx={shape.width / 2 + 2}
                              ry={shape.height / 2 + 2}
                              fill="none"
                              stroke={isConnectSource() ? '#16a34a' : '#2563eb'}
                              stroke-width={2}
                              stroke-dasharray={isConnectSource() ? undefined : '4 2'}
                              style={{ 'pointer-events': 'none' }}
                            />
                          </Show>
                          <Show when={isSingleSelected() && !connectMode()}>
                            <For each={RESIZE_CORNERS}>
                              {(c) => {
                                const b = bounds();
                                const cx = c.key === 'nw' || c.key === 'sw' ? b.minX : b.maxX;
                                const cy = c.key === 'nw' || c.key === 'ne' ? b.minY : b.maxY;
                                return (
                                  <rect
                                    x={cx - 4}
                                    y={cy - 4}
                                    width={8}
                                    height={8}
                                    fill="#ffffff"
                                    stroke="#2563eb"
                                    stroke-width={2}
                                    style={{ cursor: c.cursor }}
                                    onPointerDown={(e) => handleResizeCornerDown(e, shape, c.key)}
                                  />
                                );
                              }}
                            </For>
                          </Show>
                        </g>
                      </Match>

                      <Match when={shape.type === 'diamond'}>
                        <g>
                          <polygon
                            points={getDiamondPoints(shape)}
                            fill={shape.fill}
                            stroke={hasBorder() ? borderColor() : 'none'}
                            stroke-width={
                              hasBorder()
                                ? isDoubleBorder()
                                  ? doubleMetrics().subStrokeWidth
                                  : borderWidth()
                                : 0
                            }
                            stroke-dasharray={hasBorder() && !isDoubleBorder() ? borderDash() : undefined}
                            style={{ cursor: connectMode() ? 'crosshair' : 'grab' }}
                            onPointerDown={(e) => handleShapePointerDown(e, shape)}
                          />
                          <Show when={isDoubleBorder()}>
                            <polygon
                              points={getDiamondPoints(shape, doubleMetrics().inset)}
                              fill="none"
                              stroke={borderColor()}
                              stroke-width={doubleMetrics().subStrokeWidth}
                              style={{ 'pointer-events': 'none' }}
                            />
                          </Show>
                          <Show when={isConnectSource() || isSelected()}>
                            <polygon
                              points={getDiamondPoints(shape)}
                              fill="none"
                              stroke={isConnectSource() ? '#16a34a' : '#2563eb'}
                              stroke-width={2}
                              stroke-dasharray={isConnectSource() ? undefined : '4 2'}
                              style={{ 'pointer-events': 'none' }}
                            />
                          </Show>
                          <Show when={isSingleSelected() && !connectMode()}>
                            <For each={RESIZE_CORNERS}>
                              {(c) => {
                                const b = bounds();
                                const cx = c.key === 'nw' || c.key === 'sw' ? b.minX : b.maxX;
                                const cy = c.key === 'nw' || c.key === 'ne' ? b.minY : b.maxY;
                                return (
                                  <rect
                                    x={cx - 4}
                                    y={cy - 4}
                                    width={8}
                                    height={8}
                                    fill="#ffffff"
                                    stroke="#2563eb"
                                    stroke-width={2}
                                    style={{ cursor: c.cursor }}
                                    onPointerDown={(e) => handleResizeCornerDown(e, shape, c.key)}
                                  />
                                );
                              }}
                            </For>
                          </Show>
                        </g>
                      </Match>

                      <Match when={shape.type === 'line'}>
                        <g>
                          <line
                            x1={shape.x}
                            y1={shape.y}
                            x2={shape.x2 ?? shape.x + 100}
                            y2={shape.y2 ?? shape.y}
                            stroke="transparent"
                            stroke-width={Math.max(14, (shape.strokeWidth ?? 4) + 10)}
                            stroke-linecap="round"
                            style={{ cursor: connectMode() ? 'crosshair' : 'grab' }}
                            onPointerDown={(e) => handleShapePointerDown(e, shape)}
                          />
                          <line
                            x1={shape.x}
                            y1={shape.y}
                            x2={shape.x2 ?? shape.x + 100}
                            y2={shape.y2 ?? shape.y}
                            stroke={isConnectSource() ? '#16a34a' : shape.fill}
                            stroke-width={shape.strokeWidth ?? 4}
                            stroke-linecap="round"
                            style={{ 'pointer-events': 'none' }}
                          />
                          <Show when={isSingleSelected() && !connectMode()}>
                            <circle
                              cx={shape.x}
                              cy={shape.y}
                              r={6}
                              fill="#ffffff"
                              stroke="#2563eb"
                              stroke-width={2}
                              style={{ cursor: 'move' }}
                              onPointerDown={(e) => handleEndpointDown(e, shape, 'endpoint1')}
                            />
                            <circle
                              cx={shape.x2 ?? shape.x + 100}
                              cy={shape.y2 ?? shape.y}
                              r={6}
                              fill="#ffffff"
                              stroke="#2563eb"
                              stroke-width={2}
                              style={{ cursor: 'move' }}
                              onPointerDown={(e) => handleEndpointDown(e, shape, 'endpoint2')}
                            />
                          </Show>
                        </g>
                      </Match>

                      <Match when={shape.type === 'text'}>
                        <text
                          x={shape.x}
                          y={shape.y}
                          fill={shape.fill}
                          stroke={hasBorder() ? borderColor() : 'none'}
                          stroke-width={hasBorder() ? Math.max(0.5, borderWidth() * 0.4) : 0}
                          stroke-dasharray={hasBorder() && !isDoubleBorder() ? borderDash() : undefined}
                          font-size={shape.fontSize || 24}
                          dominant-baseline="hanging"
                          style={{
                            cursor: connectMode() ? 'crosshair' : 'grab',
                            'user-select': 'none',
                            'text-decoration': isConnectSource()
                              ? 'underline wavy #16a34a'
                              : isSelected()
                                ? 'underline dashed #2563eb'
                                : hasBorder()
                                  ? isDoubleBorder()
                                    ? 'underline double'
                                    : 'underline'
                                  : 'none',
                          }}
                          onPointerDown={(e) => handleShapePointerDown(e, shape)}
                        >
                          {shape.text}
                        </text>
                      </Match>

                      <Match when={shape.type === 'group'}>
                        <g
                          style={{ cursor: connectMode() ? 'crosshair' : 'grab' }}
                          onPointerDown={(e) => handleShapePointerDown(e, shape)}
                        >
                          <rect
                            x={bounds().minX}
                            y={bounds().minY}
                            width={Math.max(1, bounds().maxX - bounds().minX)}
                            height={Math.max(1, bounds().maxY - bounds().minY)}
                            fill="transparent"
                          />
                          <For each={shape.children || []}>
                            {(child) => {
                              const cHasBorder = () => Boolean(child.borderEnabled);
                              const cIsDouble = () => cHasBorder() && child.borderStyle === 'double';
                              const cBorderColor = () => child.borderColor || DEFAULT_BORDER_COLOR;
                              const cBorderWidth = () => Math.max(1, child.borderWidth ?? DEFAULT_BORDER_WIDTH);
                              const cDouble = () => getDoubleLineMetrics(cBorderWidth());

                              return (
                                <Switch>
                                  <Match when={child.type === 'rect'}>
                                    <g>
                                      <rect
                                        x={child.x}
                                        y={child.y}
                                        width={child.width}
                                        height={child.height}
                                        fill={child.fill}
                                        stroke={cHasBorder() ? cBorderColor() : 'none'}
                                        stroke-width={
                                          cHasBorder()
                                            ? cIsDouble()
                                              ? cDouble().subStrokeWidth
                                              : cBorderWidth()
                                            : 0
                                        }
                                        stroke-dasharray={
                                          cHasBorder() && !cIsDouble()
                                            ? getBorderDashArray(child.borderStyle, cBorderWidth())
                                            : undefined
                                        }
                                      />
                                      <Show when={cIsDouble()}>
                                        <rect
                                          x={child.x + cDouble().inset}
                                          y={child.y + cDouble().inset}
                                          width={Math.max(1, child.width - cDouble().inset * 2)}
                                          height={Math.max(1, child.height - cDouble().inset * 2)}
                                          fill="none"
                                          stroke={cBorderColor()}
                                          stroke-width={cDouble().subStrokeWidth}
                                        />
                                      </Show>
                                    </g>
                                  </Match>
                                  <Match when={child.type === 'ellipse'}>
                                    <g>
                                      <ellipse
                                        cx={child.x + child.width / 2}
                                        cy={child.y + child.height / 2}
                                        rx={child.width / 2}
                                        ry={child.height / 2}
                                        fill={child.fill}
                                        stroke={cHasBorder() ? cBorderColor() : 'none'}
                                        stroke-width={
                                          cHasBorder()
                                            ? cIsDouble()
                                              ? cDouble().subStrokeWidth
                                              : cBorderWidth()
                                            : 0
                                        }
                                        stroke-dasharray={
                                          cHasBorder() && !cIsDouble()
                                            ? getBorderDashArray(child.borderStyle, cBorderWidth())
                                            : undefined
                                        }
                                      />
                                      <Show when={cIsDouble()}>
                                        <ellipse
                                          cx={child.x + child.width / 2}
                                          cy={child.y + child.height / 2}
                                          rx={Math.max(1, child.width / 2 - cDouble().inset)}
                                          ry={Math.max(1, child.height / 2 - cDouble().inset)}
                                          fill="none"
                                          stroke={cBorderColor()}
                                          stroke-width={cDouble().subStrokeWidth}
                                        />
                                      </Show>
                                    </g>
                                  </Match>
                                  <Match when={child.type === 'diamond'}>
                                    <g>
                                      <polygon
                                        points={getDiamondPoints(child)}
                                        fill={child.fill}
                                        stroke={cHasBorder() ? cBorderColor() : 'none'}
                                        stroke-width={
                                          cHasBorder()
                                            ? cIsDouble()
                                              ? cDouble().subStrokeWidth
                                              : cBorderWidth()
                                            : 0
                                        }
                                        stroke-dasharray={
                                          cHasBorder() && !cIsDouble()
                                            ? getBorderDashArray(child.borderStyle, cBorderWidth())
                                            : undefined
                                        }
                                      />
                                      <Show when={cIsDouble()}>
                                        <polygon
                                          points={getDiamondPoints(child, cDouble().inset)}
                                          fill="none"
                                          stroke={cBorderColor()}
                                          stroke-width={cDouble().subStrokeWidth}
                                        />
                                      </Show>
                                    </g>
                                  </Match>
                                  <Match when={child.type === 'line'}>
                                    <line
                                      x1={child.x}
                                      y1={child.y}
                                      x2={child.x2 ?? child.x + 100}
                                      y2={child.y2 ?? child.y}
                                      stroke={child.fill}
                                      stroke-width={child.strokeWidth ?? 4}
                                      stroke-linecap="round"
                                    />
                                  </Match>
                                  <Match when={child.type === 'text'}>
                                    <text
                                      x={child.x}
                                      y={child.y}
                                      fill={child.fill}
                                      font-size={child.fontSize || 24}
                                      dominant-baseline="hanging"
                                    >
                                      {child.text}
                                    </text>
                                  </Match>
                                </Switch>
                              );
                            }}
                          </For>
                          <Show when={hasBorder()}>
                            <g style={{ 'pointer-events': 'none' }}>
                              <rect
                                x={bounds().minX}
                                y={bounds().minY}
                                width={Math.max(1, bounds().maxX - bounds().minX)}
                                height={Math.max(1, bounds().maxY - bounds().minY)}
                                fill="none"
                                stroke={borderColor()}
                                stroke-width={isDoubleBorder() ? doubleMetrics().subStrokeWidth : borderWidth()}
                                stroke-dasharray={!isDoubleBorder() ? borderDash() : undefined}
                              />
                              <Show when={isDoubleBorder()}>
                                <rect
                                  x={bounds().minX + doubleMetrics().inset}
                                  y={bounds().minY + doubleMetrics().inset}
                                  width={Math.max(1, bounds().maxX - bounds().minX - doubleMetrics().inset * 2)}
                                  height={Math.max(1, bounds().maxY - bounds().minY - doubleMetrics().inset * 2)}
                                  fill="none"
                                  stroke={borderColor()}
                                  stroke-width={doubleMetrics().subStrokeWidth}
                                />
                              </Show>
                            </g>
                          </Show>
                          <Show when={isSelected() || isConnectSource()}>
                            <rect
                              x={bounds().minX - 2}
                              y={bounds().minY - 2}
                              width={bounds().maxX - bounds().minX + 4}
                              height={bounds().maxY - bounds().minY + 4}
                              fill="none"
                              stroke={isConnectSource() ? '#16a34a' : '#7c3aed'}
                              stroke-width={1.5}
                              stroke-dasharray="4 3"
                              style={{ 'pointer-events': 'none' }}
                            />
                          </Show>
                          <Show when={isSingleSelected() && !connectMode()}>
                            <For each={RESIZE_CORNERS}>
                              {(c) => {
                                const b = bounds();
                                const cx = c.key === 'nw' || c.key === 'sw' ? b.minX : b.maxX;
                                const cy = c.key === 'nw' || c.key === 'ne' ? b.minY : b.maxY;
                                return (
                                  <rect
                                    x={cx - 4}
                                    y={cy - 4}
                                    width={8}
                                    height={8}
                                    fill="#ffffff"
                                    stroke="#2563eb"
                                    stroke-width={2}
                                    style={{ cursor: c.cursor }}
                                    onPointerDown={(e) => handleResizeCornerDown(e, shape, c.key)}
                                  />
                                );
                              }}
                            </For>
                          </Show>
                        </g>
                      </Match>
                    </Switch>
                  );
                }}
              </For>

              {/* 3. 終端位置が「辺」のコネクタ（要素の前面 + A端・B端エッジ形状） */}
              <For each={connectors().filter((c) => c.anchorMode === 'edge')}>
                {(conn) => {
                  const geom = () => computeConnectorGeometry(conn);
                  const isSelected = () => selectedConnectorId() === conn.id;
                  const strokeColor = () => (isSelected() ? '#2563eb' : conn.stroke);
                  const tipSize = () => Math.max(8, conn.strokeWidth * 4 + 4);

                  return (
                    <Show when={geom()}>
                      {(g) => (
                        <g>
                          <path
                            d={g().pathD}
                            fill="none"
                            stroke="transparent"
                            stroke-width={Math.max(12, conn.strokeWidth + 8)}
                            style={{ cursor: 'pointer' }}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              setSelectedIds([]);
                              setSelectedConnectorId(conn.id);
                            }}
                          />
                          <path
                            d={g().pathD}
                            fill="none"
                            stroke={strokeColor()}
                            stroke-width={isSelected() ? conn.strokeWidth + 1 : conn.strokeWidth}
                            stroke-dasharray={isSelected() ? '6 3' : undefined}
                            style={{ 'pointer-events': 'none' }}
                          />

                          {/* A端（始点）エッジ形状 */}
                          <Show when={g().effectiveStartEndType === 'arrow'}>
                            <g
                              transform={`translate(${fmtNum(g().startX)}, ${fmtNum(g().startY)}) rotate(${fmtNum(g().startTipAngleDeg)})`}
                              style={{ 'pointer-events': 'none' }}
                            >
                              <path
                                d={`M ${fmtNum(-tipSize())} ${fmtNum(-tipSize() * 0.65)} L 0 0 L ${fmtNum(-tipSize())} ${fmtNum(tipSize() * 0.65)}`}
                                fill="none"
                                stroke={strokeColor()}
                                stroke-width={Math.max(2, conn.strokeWidth)}
                                stroke-linecap="round"
                                stroke-linejoin="round"
                              />
                            </g>
                          </Show>
                          <Show when={g().effectiveStartEndType === 'triangle'}>
                            <g
                              transform={`translate(${fmtNum(g().startX)}, ${fmtNum(g().startY)}) rotate(${fmtNum(g().startTipAngleDeg)})`}
                              style={{ 'pointer-events': 'none' }}
                            >
                              <polygon
                                points={`0,0 ${fmtNum(-tipSize() * 1.15)},${fmtNum(-tipSize() * 0.65)} ${fmtNum(-tipSize() * 1.15)},${fmtNum(tipSize() * 0.65)}`}
                                fill={strokeColor()}
                              />
                            </g>
                          </Show>

                          {/* B端（終点）エッジ形状 */}
                          <Show when={g().effectiveEndEdgeType === 'arrow'}>
                            <g
                              transform={`translate(${fmtNum(g().endX)}, ${fmtNum(g().endY)}) rotate(${fmtNum(g().endTipAngleDeg)})`}
                              style={{ 'pointer-events': 'none' }}
                            >
                              <path
                                d={`M ${fmtNum(-tipSize())} ${fmtNum(-tipSize() * 0.65)} L 0 0 L ${fmtNum(-tipSize())} ${fmtNum(tipSize() * 0.65)}`}
                                fill="none"
                                stroke={strokeColor()}
                                stroke-width={Math.max(2, conn.strokeWidth)}
                                stroke-linecap="round"
                                stroke-linejoin="round"
                              />
                            </g>
                          </Show>
                          <Show when={g().effectiveEndEdgeType === 'triangle'}>
                            <g
                              transform={`translate(${fmtNum(g().endX)}, ${fmtNum(g().endY)}) rotate(${fmtNum(g().endTipAngleDeg)})`}
                              style={{ 'pointer-events': 'none' }}
                            >
                              <polygon
                                points={`0,0 ${fmtNum(-tipSize() * 1.15)},${fmtNum(-tipSize() * 0.65)} ${fmtNum(-tipSize() * 1.15)},${fmtNum(tipSize() * 0.65)}`}
                                fill={strokeColor()}
                              />
                            </g>
                          </Show>
                        </g>
                      )}
                    </Show>
                  );
                }}
              </For>

              <Show when={marquee()}>
                {(box) => {
                  const x = () => Math.min(box().startX, box().currentX);
                  const y = () => Math.min(box().startY, box().currentY);
                  const w = () => Math.abs(box().currentX - box().startX);
                  const h = () => Math.abs(box().currentY - box().startY);
                  return (
                    <rect
                      x={x()}
                      y={y()}
                      width={w()}
                      height={h()}
                      fill="rgba(59, 130, 246, 0.12)"
                      stroke="#2563eb"
                      stroke-width={1}
                      stroke-dasharray="4 2"
                      style={{ 'pointer-events': 'none' }}
                    />
                  );
                }}
              </Show>
            </svg>
          </div>
        </div>

        <div style={{ 'margin-top': '6px', 'font-size': '12px', color: '#6b7280' }}>
          ※ コネクタ: {connectors().length}本 / 背景色: {canvasBg()} / ズーム {Math.round(zoom() * 100)}% / スナップ {snapEnabled() ? `ON (${gridSize()}px)` : 'OFF'}
        </div>
      </div>

      <div style={{ width: '300px' }}>
        <h3>プロパティ</h3>
        <Switch
          fallback={<p style={{ color: '#666' }}>要素またはコネクタを選択してください</p>}
        >
          <Match when={selectedConnector()}>
            {(conn) => (
              <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px', 'font-size': '13px' }}>
                <div
                  style={{
                    color: '#1e40af',
                    'background-color': '#eff6ff',
                    padding: '6px 8px',
                    'border-radius': '4px',
                  }}
                >
                  <strong>コネクタ</strong>を選択中
                </div>

                <label style={{ display: 'flex', 'flex-direction': 'column', gap: '4px' }}>
                  コネクタ線タイプ:
                  <select
                    value={conn().lineType}
                    onChange={(e) =>
                      updateConnector(conn().id, {
                        lineType: e.currentTarget.value as ConnectorLineType,
                      })
                    }
                  >
                    <option value="curve">曲線</option>
                    <option value="orthogonal">カギ型</option>
                    <option value="straight">直線</option>
                  </select>
                </label>

                <label style={{ display: 'flex', 'flex-direction': 'column', gap: '4px' }}>
                  コネクタ終端位置:
                  <select
                    value={conn().anchorMode}
                    onChange={(e) =>
                      updateConnector(conn().id, {
                        anchorMode: e.currentTarget.value as ConnectorAnchorMode,
                      })
                    }
                  >
                    <option value="edge">辺（前面表示）</option>
                    <option value="center">中心（背面表示）</option>
                  </select>
                </label>

                <label style={{ display: 'flex', 'flex-direction': 'column', gap: '4px' }}>
                  A端（始点）エッジ形状（終端位置が「辺」のみ）:
                  <select
                    disabled={conn().anchorMode !== 'edge'}
                    value={conn().anchorMode === 'edge' ? conn().startEdgeEndType : 'none'}
                    onChange={(e) =>
                      updateConnector(conn().id, {
                        startEdgeEndType: e.currentTarget.value as ConnectorEdgeEndType,
                      })
                    }
                  >
                    <option value="none">なし</option>
                    <option value="arrow">矢</option>
                    <option value="triangle">三角</option>
                  </select>
                </label>

                <label style={{ display: 'flex', 'flex-direction': 'column', gap: '4px' }}>
                  B端（終点）エッジ形状（終端位置が「辺」のみ）:
                  <select
                    disabled={conn().anchorMode !== 'edge'}
                    value={conn().anchorMode === 'edge' ? conn().endEdgeEndType : 'none'}
                    onChange={(e) =>
                      updateConnector(conn().id, {
                        endEdgeEndType: e.currentTarget.value as ConnectorEdgeEndType,
                      })
                    }
                  >
                    <option value="none">なし</option>
                    <option value="arrow">矢</option>
                    <option value="triangle">三角</option>
                  </select>
                </label>

                <label>
                  線の色:{' '}
                  <input
                    type="color"
                    value={conn().stroke}
                    onInput={(e) => updateConnector(conn().id, { stroke: e.currentTarget.value })}
                  />
                </label>

                <label>
                  線の太さ (px):{' '}
                  <input
                    type="number"
                    min="1"
                    max="12"
                    value={conn().strokeWidth}
                    onInput={(e) =>
                      updateConnector(conn().id, {
                        strokeWidth: Math.max(1, Number(e.currentTarget.value) || 2),
                      })
                    }
                  />
                </label>

                <button
                  type="button"
                  onClick={() => removeConnector(conn().id)}
                  style={{ padding: '6px' }}
                >
                  このコネクタを削除
                </button>
              </div>
            )}
          </Match>

          <Match when={selectedIds().length > 1}>
            <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
              <div
                style={{
                  'font-size': '13px',
                  color: '#1e40af',
                  'background-color': '#eff6ff',
                  padding: '8px 10px',
                  'border-radius': '4px',
                }}
              >
                <strong>{selectedIds().length} 個</strong>の要素を選択中
              </div>
              <Show when={selectedIds().length === 2}>
                <button type="button" onClick={connectSelectedTwoShapes} style={{ padding: '6px' }}>
                  選択2要素をコネクタ接続
                </button>
              </Show>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button onClick={groupSelected} style={{ flex: 1, padding: '6px' }}>
                  選択要素を合成
                </button>
                <Show when={hasSelectedGroup()}>
                  <button onClick={ungroupSelected} style={{ flex: 1, padding: '6px' }}>
                    合成解除
                  </button>
                </Show>
              </div>
              <p style={{ 'font-size': '12px', color: '#555', margin: 0 }}>
                いずれかの選択要素をドラッグすると、選択中の全要素をまとめて移動できます。
              </p>
            </div>
          </Match>

          <Match when={singleSelectedShape()}>
            {(shape) => (
              <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
                <div
                  style={{
                    'font-size': '13px',
                    color: '#374151',
                    'background-color': '#f3f4f6',
                    padding: '6px 8px',
                    'border-radius': '4px',
                  }}
                >
                  重なり順: <strong>{singleSelectedIndex() + 1}</strong> / {shapes().length}
                </div>

                <Show
                  when={shape().type !== 'group'}
                  fallback={
                    <div style={{ display: 'flex', 'flex-direction': 'column', gap: '10px' }}>
                      <div style={{ 'font-size': '13px', color: '#5b21b6' }}>
                        合成グループ（内包要素数: <strong>{shape().children?.length ?? 0}</strong>）
                      </div>
                      {renderShapeBorderControls(shape())}
                      <button onClick={ungroupSelected} style={{ padding: '6px' }}>
                        合成を解除する
                      </button>
                    </div>
                  }
                >
                  <label>
                    {shape().type === 'line' ? '線の色 (Stroke): ' : '色 (Fill): '}
                    <input
                      type="color"
                      value={shape().fill}
                      onInput={(e) => updateShape(shape().id, { fill: e.currentTarget.value })}
                    />
                  </label>
                  <Show when={shape().type !== 'line'}>
                    {renderShapeBorderControls(shape())}
                  </Show>
                </Show>

                <Switch>
                  <Match when={shape().type === 'line'}>
                    <label>
                      線の太さ (px):{' '}
                      <input
                        type="number"
                        min="1"
                        max="50"
                        value={shape().strokeWidth ?? 4}
                        onInput={(e) =>
                          updateShape(shape().id, {
                            strokeWidth: Math.max(1, Number(e.currentTarget.value) || 1),
                          })
                        }
                      />
                    </label>
                    <div style={{ display: 'grid', 'grid-template-columns': '1fr 1fr', gap: '8px', 'font-size': '13px' }}>
                      <label>
                        始点 X:
                        <input
                          type="number"
                          style={{ width: '100%' }}
                          value={Math.round(shape().x)}
                          onInput={(e) => updateShape(shape().id, { x: Number(e.currentTarget.value) || 0 })}
                        />
                      </label>
                      <label>
                        始点 Y:
                        <input
                          type="number"
                          style={{ width: '100%' }}
                          value={Math.round(shape().y)}
                          onInput={(e) => updateShape(shape().id, { y: Number(e.currentTarget.value) || 0 })}
                        />
                      </label>
                      <label>
                        終点 X2:
                        <input
                          type="number"
                          style={{ width: '100%' }}
                          value={Math.round(shape().x2 ?? shape().x + 100)}
                          onInput={(e) => updateShape(shape().id, { x2: Number(e.currentTarget.value) || 0 })}
                        />
                      </label>
                      <label>
                        終点 Y2:
                        <input
                          type="number"
                          style={{ width: '100%' }}
                          value={Math.round(shape().y2 ?? shape().y)}
                          onInput={(e) => updateShape(shape().id, { y2: Number(e.currentTarget.value) || 0 })}
                        />
                      </label>
                    </div>
                  </Match>

                  <Match when={shape().type === 'text'}>
                    <label style={{ display: 'flex', 'flex-direction': 'column', gap: '4px' }}>
                      テキスト内容:
                      <input
                        type="text"
                        value={shape().text || ''}
                        onInput={(e) => updateShape(shape().id, { text: e.currentTarget.value })}
                      />
                    </label>

                    <label>
                      フォントサイズ (px):{' '}
                      <input
                        type="number"
                        min="8"
                        max="200"
                        value={Math.round(shape().fontSize || 24)}
                        onInput={(e) =>
                          updateShape(shape().id, { fontSize: Number(e.currentTarget.value) || 12 })
                        }
                      />
                    </label>
                  </Match>

                  <Match when={shape().type === 'rect' || shape().type === 'ellipse' || shape().type === 'diamond'}>
                    <div style={{ display: 'grid', 'grid-template-columns': '1fr 1fr', gap: '8px', 'font-size': '13px' }}>
                      <label>
                        幅 (Width):
                        <input
                          type="number"
                          min="10"
                          max="600"
                          style={{ width: '100%' }}
                          value={Math.round(shape().width)}
                          onInput={(e) => {
                            const val = Math.max(10, Number(e.currentTarget.value) || 10);
                            updateShape(shape().id, { width: val });
                          }}
                        />
                      </label>
                      <label>
                        高さ (Height):
                        <input
                          type="number"
                          min="10"
                          max="400"
                          style={{ width: '100%' }}
                          value={Math.round(shape().height)}
                          onInput={(e) => {
                            const val = Math.max(10, Number(e.currentTarget.value) || 10);
                            updateShape(shape().id, { height: val });
                          }}
                        />
                      </label>
                    </div>
                  </Match>
                </Switch>

                <Show when={shape().type !== 'line'}>
                  <div style={{ 'font-size': '13px', color: '#555' }}>
                    座標: X={Math.round(shape().x)}, Y={Math.round(shape().y)}
                  </div>
                </Show>
              </div>
            )}
          </Match>
        </Switch>

        <h3 style={{ 'margin-top': '24px' }}>SVGコード出力</h3>
        <textarea
          readOnly
          value={generateSvgCode()}
          rows={10}
          style={{ width: '100%', 'font-family': 'monospace', 'font-size': '12px' }}
        />
      </div>
    </div>
  );
}