// 図形データの型定義
export type ShapeType = 'rect' | 'ellipse' | 'diamond' | 'text' | 'line' | 'group' | 'lane';
export type ShapeBorderStyle = 'solid' | 'dashed' | 'dotted' | 'double';
export type FillType = 'solid' | 'gradient';
export type TextAlignType = 'start' | 'middle' | 'end';
export type DiagramPresetType = 'flowchart' | 'sequence' | 'mindmap' | 'swimlane';
export type AlignType =
  | 'left'
  | 'centerX'
  | 'right'
  | 'top'
  | 'centerY'
  | 'bottom'
  | 'distH'
  | 'distV';

export interface Shape {
  id: string;
  type: ShapeType;
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string;
  fillType?: FillType;
  gradientEndColor?: string;
  gradientAngle?: number;
  opacity?: number;
  cornerRadius?: number;
  shadowEnabled?: boolean;
  shadowColor?: string;
  shadowBlur?: number;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  borderEnabled?: boolean;
  borderStyle?: ShapeBorderStyle;
  borderColor?: string;
  borderWidth?: number;
  // 図形内ラベル（ノードテキスト）
  label?: string;
  labelColor?: string;
  labelFontSize?: number;
  labelFontWeight?: 'normal' | 'bold';
  labelTextAlign?: TextAlignType;
  autoFitLabel?: boolean;
  // スイムレーン / コンテナ用
  collapsed?: boolean;
  expandedHeight?: number;
  // テキスト図形・線分・グループ用
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: 'normal' | 'bold';
  fontStyle?: 'normal' | 'italic';
  textAlign?: TextAlignType;
  x2?: number;
  y2?: number;
  strokeWidth?: number;
  children?: Shape[];
}

// コネクタの型定義
export type ConnectorLineType = 'curve' | 'orthogonal' | 'straight';
export type ConnectorAnchorMode = 'center' | 'edge';
export type ConnectorEdgeEndType = 'none' | 'arrow' | 'triangle';

export interface Connector {
  id: string;
  fromId: string;
  toId: string;
  lineType: ConnectorLineType;
  anchorMode: ConnectorAnchorMode;
  startEdgeEndType: ConnectorEdgeEndType;
  endEdgeEndType: ConnectorEdgeEndType;
  stroke: string;
  strokeWidth: number;
  opacity?: number;
  label?: string;
  waypoint?: { x: number; y: number } | null;
}

export interface HistorySnapshot {
  shapes: Shape[];
  connectors: Connector[];
  canvasBg: string;
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface MarqueeBox {
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  additive: boolean;
  baseSelectedIds: string[];
}

export type ResizeCorner = 'nw' | 'ne' | 'se' | 'sw';
export type DragMode = 'move' | 'endpoint1' | 'endpoint2' | 'resize' | 'marquee' | 'waypoint' | null;
export type OrderDirection = 'front' | 'forward' | 'backward' | 'back';

export interface ResizeSession {
  shapeId: string;
  corner: ResizeCorner;
  initialBounds: Bounds;
  initialShape: Shape;
}

export interface EdgePointResult {
  x: number;
  y: number;
  nx: number;
  ny: number;
}

export interface ConnectorGeometryResult {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  midX: number;
  midY: number;
  pathD: string;
  startTipAngleDeg: number;
  endTipAngleDeg: number;
  effectiveStartEndType: ConnectorEdgeEndType;
  effectiveEndEdgeType: ConnectorEdgeEndType;
}

export interface EditorTheme {
  appBg: string;
  surface: string;
  surfaceAlt: string;
  surfaceHover: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  workspaceBg: string;
  workspaceDot: string;
  inputBg: string;
  inputBorder: string;
  activeBg: string;
  activeBorder: string;
  activeText: string;
}
```[cite: 1]

---

### 2. `constants.ts`

```ts
import type { ResizeCorner, ShapeBorderStyle } from './types';

export const CANVAS_WIDTH = 680;
export const CANVAS_HEIGHT = 460;
export const LANE_HEADER_HEIGHT = 32;
export const DEFAULT_LIGHT_CANVAS_BG = '#f8fafc';
export const DEFAULT_DARK_CANVAS_BG = '#0f172a';
export const DEFAULT_BORDER_COLOR = '#1e293b';
export const DEFAULT_BORDER_STYLE: ShapeBorderStyle = 'solid';
export const DEFAULT_BORDER_WIDTH = 2;
export const DEFAULT_GRADIENT_END = '#6366f1';
export const DEFAULT_GRADIENT_ANGLE = 135;
export const DEFAULT_SHADOW_COLOR = '#0f172a';
export const DEFAULT_SHADOW_BLUR = 8;
export const DEFAULT_SHADOW_OFFSET_X = 0;
export const DEFAULT_SHADOW_OFFSET_Y = 4;
export const PASTE_STEP = 20;
export const MIN_SIZE = 10;
export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 3;
export const ZOOM_STEP = 0.25;
export const MAX_HISTORY = 50;

export const COLOR_SWATCHES = [
  '#3b82f6',
  '#6366f1',
  '#8b5cf6',
  '#ec4899',
  '#ef4444',
  '#f59e0b',
  '#10b981',
  '#06b6d4',
  '#1e293b',
  '#ffffff',
];

export const BG_PRESETS = [
  { label: 'スレート', color: '#f8fafc' },
  { label: 'ホワイト', color: '#ffffff' },
  { label: 'ウォーム', color: '#fefce8' },
  { label: 'ダーク', color: '#0f172a' },
];

export const FONT_OPTIONS = [
  { label: 'ゴシック (Sans)', value: 'sans-serif' },
  { label: '明朝 (Serif)', value: 'serif' },
  { label: '等幅 (Mono)', value: 'monospace' },
  { label: '丸ゴシック風', value: "'Hiragino Maru Gothic ProN', 'Yu Gothic', sans-serif" },
];

export const RESIZE_CORNERS: { key: ResizeCorner; cursor: string }[] = [
  { key: 'nw', cursor: 'nwse-resize' },
  { key: 'ne', cursor: 'nesw-resize' },
  { key: 'se', cursor: 'nwse-resize' },
  { key: 'sw', cursor: 'nesw-resize' },
];
```[cite: 1]

---

### 3. `geometry.ts`

```ts
import type {
  Bounds,
  Connector,
  ConnectorEdgeEndType,
  ConnectorGeometryResult,
  EdgePointResult,
  Shape,
} from './types';
import {
  DEFAULT_BORDER_STYLE,
  DEFAULT_BORDER_WIDTH,
  DEFAULT_GRADIENT_ANGLE,
  LANE_HEADER_HEIGHT,
} from './constants';

export const fmtNum = (n: number) => Math.round(n * 100) / 100;

export const sanitizeIdToken = (id: string) => id.replace(/[^a-zA-Z0-9_-]/g, '_');

export const angleToGradientCoords = (angleDeg = DEFAULT_GRADIENT_ANGLE) => {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const x1 = 50 - Math.cos(rad) * 50;
  const y1 = 50 - Math.sin(rad) * 50;
  const x2 = 50 + Math.cos(rad) * 50;
  const y2 = 50 + Math.sin(rad) * 50;
  return {
    x1: `${fmtNum(x1)}%`,
    y1: `${fmtNum(y1)}%`,
    x2: `${fmtNum(x2)}%`,
    y2: `${fmtNum(y2)}%`,
  };
};

export const getDiamondPoints = (s: Shape, inset = 0): string => {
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

export const getBorderDashArray = (
  style?: ShapeBorderStyle,
  width = DEFAULT_BORDER_WIDTH
): string | undefined => {
  const s = style || DEFAULT_BORDER_STYLE;
  const w = Math.max(1, width);
  if (s === 'dashed') return `${fmtNum(w * 4)} ${fmtNum(w * 2.5)}`;
  if (s === 'dotted') return `${fmtNum(w)} ${fmtNum(w * 2.2)}`;
  return undefined;
};

export const getDoubleLineMetrics = (borderWidth = DEFAULT_BORDER_WIDTH) => {
  const subStrokeWidth = Math.max(1, fmtNum(borderWidth * 0.45));
  const gap = Math.max(2, fmtNum(borderWidth * 0.9));
  const inset = fmtNum(subStrokeWidth + gap);
  return { subStrokeWidth, gap, inset };
};

export const getEffectiveLabelFontSize = (s: Shape): number => {
  const base = s.labelFontSize ?? 14;
  if (!s.autoFitLabel || !s.label) return base;
  const usableW =
    s.type === 'diamond' ? Math.max(24, s.width * 0.56) : Math.max(24, s.width - 20);
  const charCount = Math.max(1, s.label.length);
  const fitted = Math.floor(usableW / Math.max(0.55, charCount * 0.62));
  return Math.max(9, Math.min(base, fitted));
};

export const getShapeBounds = (s: Shape): Bounds => {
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
    const estW = Math.max(24, (s.text?.length || 1) * fs * 0.62);
    const estH = fs * 1.25;
    const align = s.textAlign || 'start';
    if (align === 'middle') {
      return { minX: s.x - estW / 2, minY: s.y, maxX: s.x + estW / 2, maxY: s.y + estH };
    }
    if (align === 'end') {
      return { minX: s.x - estW, minY: s.y, maxX: s.x, maxY: s.y + estH };
    }
    return { minX: s.x, minY: s.y, maxX: s.x + estW, maxY: s.y + estH };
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
  if (s.type === 'lane') {
    const h = s.collapsed ? LANE_HEADER_HEIGHT : s.height;
    return { minX: s.x, minY: s.y, maxX: s.x + s.width, maxY: s.y + h };
  }
  return { minX: s.x, minY: s.y, maxX: s.x + s.width, maxY: s.y + s.height };
};

export const getHiddenShapeIdsByCollapsedLanes = (allShapes: Shape[]): Set<string> => {
  const hidden = new Set<string>();
  const collapsedLanes = allShapes.filter((s) => s.type === 'lane' && s.collapsed);
  if (collapsedLanes.length === 0) return hidden;

  for (const lane of collapsedLanes) {
    const fullH = lane.expandedHeight ?? Math.max(lane.height, 140);
    const fullBounds: Bounds = {
      minX: lane.x,
      minY: lane.y,
      maxX: lane.x + lane.width,
      maxY: lane.y + fullH,
    };
    for (const s of allShapes) {
      if (s.id === lane.id || s.type === 'lane') continue;
      const b = getShapeBounds(s);
      const cx = (b.minX + b.maxX) / 2;
      const cy = (b.minY + b.maxY) / 2;
      if (
        cx >= fullBounds.minX &&
        cx <= fullBounds.maxX &&
        cy >= fullBounds.minY &&
        cy <= fullBounds.maxY
      ) {
        hidden.add(s.id);
      }
    }
  }
  return hidden;
};

export const getShapeArea = (s: Shape): number => {
  const b = getShapeBounds(s);
  return Math.max(1, (b.maxX - b.minX) * (b.maxY - b.minY));
};

export const getBoundsCenter = (b: Bounds) => ({
  x: (b.minX + b.maxX) / 2,
  y: (b.minY + b.maxY) / 2,
});

export const getRectEdgePointToward = (
  bounds: Bounds,
  targetX: number,
  targetY: number
): EdgePointResult => {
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
    return { x: signX > 0 ? bounds.maxX : bounds.minX, y: clampedY, nx: signX, ny: 0 };
  }
  const signY = dy >= 0 ? 1 : -1;
  const clampedX = Math.max(
    bounds.minX,
    Math.min(bounds.maxX, center.x + (dx / Math.max(1e-6, Math.abs(dy))) * halfH)
  );
  return { x: clampedX, y: signY > 0 ? bounds.maxY : bounds.minY, nx: 0, ny: signY };
};

export const getParallelOffsetForConnector = (
  conn: Connector,
  allConnectors: Connector[]
): number => {
  const keyA = conn.fromId < conn.toId ? conn.fromId : conn.toId;
  const keyB = conn.fromId < conn.toId ? conn.toId : conn.fromId;
  const siblings = allConnectors.filter((c) => {
    const cA = c.fromId < c.toId ? c.fromId : c.toId;
    const cB = c.fromId < c.toId ? c.toId : c.fromId;
    return cA === keyA && cB === keyB;
  });
  if (siblings.length <= 1) return 0;
  const idx = siblings.findIndex((c) => c.id === conn.id);
  const centeredIdx = idx - (siblings.length - 1) / 2;
  const sign = conn.fromId < conn.toId ? 1 : -1;
  return centeredIdx * 24 * sign;
};

export const computeConnectorGeometry = (
  conn: Connector,
  allShapes: Shape[],
  allConnectors: Connector[]
): ConnectorGeometryResult | null => {
  const hiddenSet = getHiddenShapeIdsByCollapsedLanes(allShapes);
  if (hiddenSet.has(conn.fromId) || hiddenSet.has(conn.toId)) return null;

  const fromShape = allShapes.find((s) => s.id === conn.fromId);
  const toShape = allShapes.find((s) => s.id === conn.toId);
  if (!fromShape || !toShape) return null;

  const fromBounds = getShapeBounds(fromShape);
  const toBounds = getShapeBounds(toShape);
  const fromCenter = getBoundsCenter(fromBounds);
  const toCenter = getBoundsCenter(toBounds);

  const aimFrom = conn.waypoint ?? toCenter;
  const aimTo = conn.waypoint ?? fromCenter;

  let startX = fromCenter.x;
  let startY = fromCenter.y;
  let endX = toCenter.x;
  let endY = toCenter.y;
  let startNx = 0;
  let startNy = 0;
  let endNx = 0;
  let endNy = 0;

  if (conn.anchorMode === 'edge') {
    const p1 = getRectEdgePointToward(fromBounds, aimFrom.x, aimFrom.y);
    const p2 = getRectEdgePointToward(toBounds, aimTo.x, aimTo.y);
    startX = p1.x;
    startY = p1.y;
    startNx = p1.nx;
    startNy = p1.ny;
    endX = p2.x;
    endY = p2.y;
    endNx = p2.nx;
    endNy = p2.ny;
  }

  const parallelOffset = conn.waypoint ? 0 : getParallelOffsetForConnector(conn, allConnectors);
  const lineDx = endX - startX;
  const lineDy = endY - startY;
  const lineLen = Math.max(1, Math.hypot(lineDx, lineDy));
  const perpX = (-lineDy / lineLen) * parallelOffset;
  const perpY = (lineDx / lineLen) * parallelOffset;

  if (parallelOffset !== 0) {
    startX += perpX * 0.45;
    startY += perpY * 0.45;
    endX += perpX * 0.45;
    endY += perpY * 0.45;
  }

  let pathD = '';
  let startTipAngleRad = Math.atan2(startY - endY, startX - endX);
  let endTipAngleRad = Math.atan2(endY - startY, endX - startX);
  let handleX = (startX + endX) / 2 + perpX;
  let handleY = (startY + endY) / 2 + perpY;

  if (conn.waypoint) {
    const wx = conn.waypoint.x;
    const wy = conn.waypoint.y;
    handleX = wx;
    handleY = wy;

    if (conn.lineType === 'straight') {
      pathD = `M ${fmtNum(startX)} ${fmtNum(startY)} L ${fmtNum(wx)} ${fmtNum(wy)} L ${fmtNum(endX)} ${fmtNum(endY)}`;
      startTipAngleRad = Math.atan2(startY - wy, startX - wx);
      endTipAngleRad = Math.atan2(endY - wy, endX - wx);
    } else if (conn.lineType === 'orthogonal') {
      pathD = `M ${fmtNum(startX)} ${fmtNum(startY)} L ${fmtNum(wx)} ${fmtNum(startY)} L ${fmtNum(wx)} ${fmtNum(wy)} L ${fmtNum(wx)} ${fmtNum(endY)} L ${fmtNum(endX)} ${fmtNum(endY)}`;
      startTipAngleRad = Math.atan2(0, startX - wx);
      endTipAngleRad = Math.atan2(0, endX - wx);
    } else {
      pathD = `M ${fmtNum(startX)} ${fmtNum(startY)} Q ${fmtNum(wx)} ${fmtNum(wy)}, ${fmtNum(endX)} ${fmtNum(endY)}`;
      startTipAngleRad = Math.atan2(startY - wy, startX - wx);
      endTipAngleRad = Math.atan2(endY - wy, endX - wx);
    }
  } else if (conn.lineType === 'straight') {
    if (parallelOffset !== 0) {
      pathD = `M ${fmtNum(startX)} ${fmtNum(startY)} Q ${fmtNum(handleX)} ${fmtNum(handleY)}, ${fmtNum(endX)} ${fmtNum(endY)}`;
      startTipAngleRad = Math.atan2(startY - handleY, startX - handleX);
      endTipAngleRad = Math.atan2(endY - handleY, endX - handleX);
    } else {
      pathD = `M ${fmtNum(startX)} ${fmtNum(startY)} L ${fmtNum(endX)} ${fmtNum(endY)}`;
      startTipAngleRad = Math.atan2(startY - endY, startX - endX);
      endTipAngleRad = Math.atan2(endY - startY, endX - startX);
    }
  } else if (conn.lineType === 'curve') {
    const dist = Math.hypot(endX - startX, endY - startY);
    const curveOffset = Math.max(30, Math.min(120, dist * 0.4));

    const c1x =
      (conn.anchorMode === 'edge'
        ? startX + startNx * curveOffset
        : startX + (endX - startX) * 0.35) + perpX;
    const c1y =
      (conn.anchorMode === 'edge'
        ? startY + startNy * curveOffset
        : startY - 30) + perpY;

    const c2x =
      (conn.anchorMode === 'edge'
        ? endX + endNx * curveOffset
        : startX + (endX - startX) * 0.65) + perpX;
    const c2y =
      (conn.anchorMode === 'edge'
        ? endY + endNy * curveOffset
        : endY - 30) + perpY;

    pathD = `M ${fmtNum(startX)} ${fmtNum(startY)} C ${fmtNum(c1x)} ${fmtNum(c1y)}, ${fmtNum(c2x)} ${fmtNum(c2y)}, ${fmtNum(endX)} ${fmtNum(endY)}`;
    startTipAngleRad = Math.atan2(startY - c1y, startX - c1x);
    endTipAngleRad = Math.atan2(endY - c2y, endX - c2x);
    handleX = 0.125 * startX + 0.375 * c1x + 0.375 * c2x + 0.125 * endX;
    handleY = 0.125 * startY + 0.375 * c1y + 0.375 * c2y + 0.125 * endY;
  } else {
    const midX = (startX + endX) / 2 + parallelOffset * 0.6;
    if (conn.anchorMode === 'edge') {
      if (Math.abs(startNx) > 0 && Math.abs(endNx) > 0) {
        pathD = `M ${fmtNum(startX)} ${fmtNum(startY)} L ${fmtNum(midX)} ${fmtNum(startY)} L ${fmtNum(midX)} ${fmtNum(endY)} L ${fmtNum(endX)} ${fmtNum(endY)}`;
        startTipAngleRad = Math.atan2(0, startX - midX);
        endTipAngleRad = Math.atan2(0, endX - midX);
        handleX = midX;
        handleY = (startY + endY) / 2;
      } else if (Math.abs(startNy) > 0 && Math.abs(endNy) > 0) {
        const midY = (startY + endY) / 2 + parallelOffset * 0.6;
        pathD = `M ${fmtNum(startX)} ${fmtNum(startY)} L ${fmtNum(startX)} ${fmtNum(midY)} L ${fmtNum(endX)} ${fmtNum(midY)} L ${fmtNum(endX)} ${fmtNum(endY)}`;
        startTipAngleRad = Math.atan2(startY - midY, 0);
        endTipAngleRad = Math.atan2(endY - midY, 0);
        handleX = (startX + endX) / 2;
        handleY = midY;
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
        handleX = endX;
        handleY = startY;
      }
    } else {
      pathD = `M ${fmtNum(startX)} ${fmtNum(startY)} L ${fmtNum(midX)} ${fmtNum(startY)} L ${fmtNum(midX)} ${fmtNum(endY)} L ${fmtNum(endX)} ${fmtNum(endY)}`;
      startTipAngleRad = Math.atan2(0, startX - midX);
      endTipAngleRad = Math.atan2(0, endX - midX);
      handleX = midX;
      handleY = (startY + endY) / 2;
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
    midX: handleX,
    midY: handleY,
    pathD,
    startTipAngleDeg: (startTipAngleRad * 180) / Math.PI,
    endTipAngleDeg: (endTipAngleRad * 180) / Math.PI,
    effectiveStartEndType,
    effectiveEndEdgeType,
  };
};

export const isIntersecting = (a: Bounds, b: Bounds) =>
  a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY;

export const translateShape = (s: Shape, dx: number, dy: number): Shape => {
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
  return { ...s, x: s.x + dx, y: s.y + dy };
};

export const scaleShapeToBounds = (s: Shape, origBounds: Bounds, nextBounds: Bounds): Shape => {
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
    return { ...s, x: mapX(s.x), y: mapY(s.y), x2: mapX(x2), y2: mapY(y2) };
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
  const nextWVal = Math.max(1, newMaxX - newMinX);
  const nextHVal = Math.max(1, newMaxY - newMinY);
  return {
    ...s,
    x: newMinX,
    y: newMinY,
    width: nextWVal,
    height: nextHVal,
    expandedHeight: s.type === 'lane' && !s.collapsed ? nextHVal : s.expandedHeight,
  };
};

export const cloneShapeWithNewIds = (s: Shape): Shape => ({
  ...s,
  id: crypto.randomUUID(),
  children: s.children ? s.children.map(cloneShapeWithNewIds) : undefined,
});
```[cite: 1]

---

続けて **`presets.ts`** と **`serializer.ts`** を作成しましょうか？