import { createSignal, For, Show, Switch, Match, onCleanup } from 'solid-js';

// 図形データの型定義
type ShapeType = 'rect' | 'ellipse' | 'diamond' | 'text' | 'line' | 'group' | 'lane';
type ShapeBorderStyle = 'solid' | 'dashed' | 'dotted' | 'double';
type FillType = 'solid' | 'gradient';
type TextAlignType = 'start' | 'middle' | 'end';
type DiagramPresetType = 'flowchart' | 'sequence' | 'mindmap' | 'swimlane';
type AlignType = 'left' | 'centerX' | 'right' | 'top' | 'centerY' | 'bottom' | 'distH' | 'distV';

interface Shape {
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
  opacity?: number;
  label?: string;
  waypoint?: { x: number; y: number } | null;
}

interface HistorySnapshot {
  shapes: Shape[];
  connectors: Connector[];
  canvasBg: string;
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
type DragMode = 'move' | 'endpoint1' | 'endpoint2' | 'resize' | 'marquee' | 'waypoint' | null;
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

const CANVAS_WIDTH = 680;
const CANVAS_HEIGHT = 460;
const LANE_HEADER_HEIGHT = 32;
const DEFAULT_LIGHT_CANVAS_BG = '#f8fafc';
const DEFAULT_DARK_CANVAS_BG = '#0f172a';
const DEFAULT_BORDER_COLOR = '#1e293b';
const DEFAULT_BORDER_STYLE: ShapeBorderStyle = 'solid';
const DEFAULT_BORDER_WIDTH = 2;
const DEFAULT_GRADIENT_END = '#6366f1';
const DEFAULT_GRADIENT_ANGLE = 135;
const DEFAULT_SHADOW_COLOR = '#0f172a';
const DEFAULT_SHADOW_BLUR = 8;
const DEFAULT_SHADOW_OFFSET_X = 0;
const DEFAULT_SHADOW_OFFSET_Y = 4;
const PASTE_STEP = 20;
const MIN_SIZE = 10;
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.25;
const MAX_HISTORY = 50;

const COLOR_SWATCHES = [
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

const BG_PRESETS = [
  { label: 'スレート', color: '#f8fafc' },
  { label: 'ホワイト', color: '#ffffff' },
  { label: 'ウォーム', color: '#fefce8' },
  { label: 'ダーク', color: '#0f172a' },
];

const FONT_OPTIONS = [
  { label: 'ゴシック (Sans)', value: 'sans-serif' },
  { label: '明朝 (Serif)', value: 'serif' },
  { label: '等幅 (Mono)', value: 'monospace' },
  { label: '丸ゴシック風', value: "'Hiragino Maru Gothic ProN', 'Yu Gothic', sans-serif" },
];

const RESIZE_CORNERS: { key: ResizeCorner; cursor: string }[] = [
  { key: 'nw', cursor: 'nwse-resize' },
  { key: 'ne', cursor: 'nesw-resize' },
  { key: 'se', cursor: 'nwse-resize' },
  { key: 'sw', cursor: 'nesw-resize' },
];

const fmtNum = (n: number) => Math.round(n * 100) / 100;

const sanitizeIdToken = (id: string) => id.replace(/[^a-zA-Z0-9_-]/g, '_');

const angleToGradientCoords = (angleDeg = DEFAULT_GRADIENT_ANGLE) => {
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

const getEffectiveLabelFontSize = (s: Shape): number => {
  const base = s.labelFontSize ?? 14;
  if (!s.autoFitLabel || !s.label) return base;
  const usableW = s.type === 'diamond' ? Math.max(24, s.width * 0.56) : Math.max(24, s.width - 20);
  const charCount = Math.max(1, s.label.length);
  const fitted = Math.floor(usableW / Math.max(0.55, charCount * 0.62));
  return Math.max(9, Math.min(base, fitted));
};

export default function SvgEditor() {
  const [darkMode, setDarkMode] = createSignal<boolean>(false);

  const [shapes, setShapes] = createSignal<Shape[]>([
    {
      id: '1',
      type: 'rect',
      x: 60,
      y: 60,
      width: 160,
      height: 90,
      fill: '#3b82f6',
      fillType: 'gradient',
      gradientEndColor: '#6366f1',
      gradientAngle: 135,
      cornerRadius: 14,
      opacity: 1,
      shadowEnabled: true,
      shadowColor: '#1e3a8a',
      shadowBlur: 8,
      shadowOffsetX: 0,
      shadowOffsetY: 4,
      label: '開始 / 入力',
      labelColor: '#ffffff',
      labelFontSize: 15,
      labelFontWeight: 'bold',
      labelTextAlign: 'middle',
      autoFitLabel: true,
    },
    {
      id: '2',
      type: 'ellipse',
      x: 300,
      y: 70,
      width: 150,
      height: 90,
      fill: '#ec4899',
      fillType: 'gradient',
      gradientEndColor: '#f59e0b',
      gradientAngle: 120,
      opacity: 1,
      shadowEnabled: true,
      shadowColor: '#831843',
      shadowBlur: 8,
      shadowOffsetX: 0,
      shadowOffsetY: 4,
      label: '処理ステップ',
      labelColor: '#ffffff',
      labelFontSize: 14,
      labelFontWeight: 'bold',
      labelTextAlign: 'middle',
      autoFitLabel: true,
    },
    {
      id: '3',
      type: 'diamond',
      x: 420,
      y: 240,
      width: 130,
      height: 100,
      fill: '#8b5cf6',
      fillType: 'solid',
      opacity: 0.95,
      borderEnabled: true,
      borderStyle: 'double',
      borderColor: '#4c1d95',
      borderWidth: 3,
      shadowEnabled: true,
      shadowColor: '#3b0764',
      shadowBlur: 6,
      shadowOffsetX: 0,
      shadowOffsetY: 3,
      label: '分岐判定?',
      labelColor: '#ffffff',
      labelFontSize: 14,
      labelFontWeight: 'bold',
      labelTextAlign: 'middle',
      autoFitLabel: true,
    },
    {
      id: '4',
      type: 'text',
      x: 70,
      y: 260,
      width: 0,
      height: 0,
      fill: '#3b82f6',
      text: 'Modern SVG Studio',
      fontSize: 28,
      fontFamily: 'sans-serif',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'start',
      opacity: 1,
    },
    {
      id: '5',
      type: 'line',
      x: 480,
      y: 50,
      x2: 610,
      y2: 140,
      width: 0,
      height: 0,
      fill: '#06b6d4',
      strokeWidth: 4,
      opacity: 1,
    },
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
      stroke: '#64748b',
      strokeWidth: 2,
      opacity: 1,
      label: '次へ',
      waypoint: null,
    },
  ]);

  const [undoStack, setUndoStack] = createSignal<HistorySnapshot[]>([]);
  const [redoStack, setRedoStack] = createSignal<HistorySnapshot[]>([]);

  const [selectedIds, setSelectedIds] = createSignal<string[]>(['1']);
  const [selectedConnectorId, setSelectedConnectorId] = createSignal<string | null>(null);
  const [editingShapeId, setEditingShapeId] = createSignal<string | null>(null);
  const [connectMode, setConnectMode] = createSignal<boolean>(false);
  const [connectSourceId, setConnectSourceId] = createSignal<string | null>(null);

  const [canvasBg, setCanvasBg] = createSignal<string>(DEFAULT_LIGHT_CANVAS_BG);
  const [clipboardShapes, setClipboardShapes] = createSignal<Shape[]>([]);
  const [pasteCount, setPasteCount] = createSignal<number>(0);

  const [snapEnabled, setSnapEnabled] = createSignal<boolean>(true);
  const [gridSize, setGridSize] = createSignal<number>(20);
  const [zoom, setZoom] = createSignal<number>(1);

  const [dragMode, setDragMode] = createSignal<DragMode>(null);
  const [activeEndpointId, setActiveEndpointId] = createSignal<string | null>(null);
  const [activeWaypointConnId, setActiveWaypointConnId] = createSignal<string | null>(null);
  const [resizeSession, setResizeSession] = createSignal<ResizeSession | null>(null);
  const [lastPointer, setLastPointer] = createSignal({ x: 0, y: 0 });
  const [marquee, setMarquee] = createSignal<MarqueeBox | null>(null);
  const [didMutateInDrag, setDidMutateInDrag] = createSignal<boolean>(false);

  const [replaceOnImport, setReplaceOnImport] = createSignal(true);
  const [statusMessage, setStatusMessage] = createSignal<string>('');
  const [showSvgModal, setShowSvgModal] = createSignal<boolean>(false);
  const [presetType, setPresetType] = createSignal<DiagramPresetType>('flowchart');

  let fileInputRef: HTMLInputElement | undefined;
  let svgRef: SVGSVGElement | undefined;

  const cloneShapesDeep = (list: Shape[]): Shape[] =>
    list.map((s) => ({
      ...s,
      children: s.children ? cloneShapesDeep(s.children) : undefined,
    }));

  const cloneConnectorsDeep = (list: Connector[]): Connector[] =>
    list.map((c) => ({
      ...c,
      waypoint: c.waypoint ? { ...c.waypoint } : null,
    }));

  const pushHistory = () => {
    const snap: HistorySnapshot = {
      shapes: cloneShapesDeep(shapes()),
      connectors: cloneConnectorsDeep(connectors()),
      canvasBg: canvasBg(),
    };
    setUndoStack((prev) => [...prev.slice(-(MAX_HISTORY - 1)), snap]);
    setRedoStack([]);
  };

  const undo = () => {
    const stack = undoStack();
    if (stack.length === 0) return;
    const prevSnap = stack[stack.length - 1];
    const currentSnap: HistorySnapshot = {
      shapes: cloneShapesDeep(shapes()),
      connectors: cloneConnectorsDeep(connectors()),
      canvasBg: canvasBg(),
    };
    setUndoStack(stack.slice(0, -1));
    setRedoStack((r) => [...r, currentSnap]);
    setShapes(cloneShapesDeep(prevSnap.shapes));
    setConnectors(cloneConnectorsDeep(prevSnap.connectors));
    setCanvasBg(prevSnap.canvasBg);
    setSelectedIds([]);
    setSelectedConnectorId(null);
    setEditingShapeId(null);
    notify('操作を元に戻しました');
  };

  const redo = () => {
    const stack = redoStack();
    if (stack.length === 0) return;
    const nextSnap = stack[stack.length - 1];
    const currentSnap: HistorySnapshot = {
      shapes: cloneShapesDeep(shapes()),
      connectors: cloneConnectorsDeep(connectors()),
      canvasBg: canvasBg(),
    };
    setRedoStack(stack.slice(0, -1));
    setUndoStack((u) => [...u, currentSnap]);
    setShapes(cloneShapesDeep(nextSnap.shapes));
    setConnectors(cloneConnectorsDeep(nextSnap.connectors));
    setCanvasBg(nextSnap.canvasBg);
    setSelectedIds([]);
    setSelectedConnectorId(null);
    setEditingShapeId(null);
    notify('操作をやり直しました');
  };

  const toggleDarkMode = () => {
    const next = !darkMode();
    setDarkMode(next);
    const currentBg = canvasBg().toLowerCase();
    if (next && currentBg === DEFAULT_LIGHT_CANVAS_BG.toLowerCase()) {
      setCanvasBg(DEFAULT_DARK_CANVAS_BG);
    } else if (!next && currentBg === DEFAULT_DARK_CANVAS_BG.toLowerCase()) {
      setCanvasBg(DEFAULT_LIGHT_CANVAS_BG);
    }
    notify(next ? 'ダークモードに切り替えました' : 'ライトモードに切り替えました');
  };

  const theme = () =>
    darkMode()
      ? {
          appBg: '#090d16',
          surface: '#111827',
          surfaceAlt: '#1e293b',
          surfaceHover: '#273549',
          border: '#1f2937',
          borderStrong: '#334155',
          text: '#f1f5f9',
          textMuted: '#94a3b8',
          textSubtle: '#64748b',
          workspaceBg: '#0b1120',
          workspaceDot: '#1e293b',
          inputBg: '#0f172a',
          inputBorder: '#334155',
          activeBg: 'rgba(59, 130, 246, 0.18)',
          activeBorder: '#3b82f6',
          activeText: '#93c5fd',
        }
      : {
          appBg: '#f1f5f9',
          surface: '#ffffff',
          surfaceAlt: '#f8fafc',
          surfaceHover: '#f1f5f9',
          border: '#e2e8f0',
          borderStrong: '#cbd5e1',
          text: '#0f172a',
          textMuted: '#64748b',
          textSubtle: '#475569',
          workspaceBg: '#e2e8f0',
          workspaceDot: '#cbd5e1',
          inputBg: '#ffffff',
          inputBorder: '#cbd5e1',
          activeBg: '#eff6ff',
          activeBorder: '#3b82f6',
          activeText: '#1d4ed8',
        };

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
      const estW = Math.max(24, (s.text?.length || 1) * fs * 0.62);
      const estH = fs * 1.25;
      const align = s.textAlign || 'start';
      if (align === 'middle') {
        return {
          minX: s.x - estW / 2,
          minY: s.y,
          maxX: s.x + estW / 2,
          maxY: s.y + estH,
        };
      }
      if (align === 'end') {
        return {
          minX: s.x - estW,
          minY: s.y,
          maxX: s.x,
          maxY: s.y + estH,
        };
      }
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
    if (s.type === 'lane') {
      const h = s.collapsed ? LANE_HEADER_HEIGHT : s.height;
      return {
        minX: s.x,
        minY: s.y,
        maxX: s.x + s.width,
        maxY: s.y + h,
      };
    }
    return {
      minX: s.x,
      minY: s.y,
      maxX: s.x + s.width,
      maxY: s.y + s.height,
    };
  };

  // 折りたたまれたスイムレーンに内包されている非レーン図形を判定
  const hiddenShapeIdsByCollapsedLanes = (): Set<string> => {
    const hidden = new Set<string>();
    const allShapes = shapes();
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

  const getShapeArea = (s: Shape): number => {
    const b = getShapeBounds(s);
    return Math.max(1, (b.maxX - b.minX) * (b.maxY - b.minY));
  };

  const bringSmallShapesToFront = () => {
    if (shapes().length < 2) return;
    pushHistory();
    setShapes((prev) =>
      [...prev].sort((a, b) => {
        if (a.type === 'lane' && b.type !== 'lane') return -1;
        if (b.type === 'lane' && a.type !== 'lane') return 1;
        return getShapeArea(b) - getShapeArea(a);
      })
    );
    notify('スイムレーンを背面に、小さい図形を前面に整理しました');
  };

  // 複数選択図形の整列・等間隔配置
  const alignSelectedShapes = (mode: AlignType) => {
    const ids = selectedIds();
    if (ids.length < 2) return;
    const targetShapes = shapes().filter((s) => ids.includes(s.id));
    if (targetShapes.length < 2) return;

    pushHistory();
    const entries = targetShapes.map((s) => ({ shape: s, bounds: getShapeBounds(s) }));
    const groupMinX = Math.min(...entries.map((e) => e.bounds.minX));
    const groupMaxX = Math.max(...entries.map((e) => e.bounds.maxX));
    const groupMinY = Math.min(...entries.map((e) => e.bounds.minY));
    const groupMaxY = Math.max(...entries.map((e) => e.bounds.maxY));
    const groupCenterX = (groupMinX + groupMaxX) / 2;
    const groupCenterY = (groupMinY + groupMaxY) / 2;

    const deltaMap = new Map<string, { dx: number; dy: number }>();

    if (mode === 'distH' && entries.length >= 3) {
      const sorted = [...entries].sort((a, b) => a.bounds.minX - b.bounds.minX);
      const totalWidth = sorted.reduce((acc, e) => acc + (e.bounds.maxX - e.bounds.minX), 0);
      const span = groupMaxX - groupMinX;
      const gap = (span - totalWidth) / (sorted.length - 1);
      let cursor = groupMinX;
      for (const item of sorted) {
        deltaMap.set(item.shape.id, { dx: cursor - item.bounds.minX, dy: 0 });
        cursor += (item.bounds.maxX - item.bounds.minX) + gap;
      }
    } else if (mode === 'distV' && entries.length >= 3) {
      const sorted = [...entries].sort((a, b) => a.bounds.minY - b.bounds.minY);
      const totalHeight = sorted.reduce((acc, e) => acc + (e.bounds.maxY - e.bounds.minY), 0);
      const span = groupMaxY - groupMinY;
      const gap = (span - totalHeight) / (sorted.length - 1);
      let cursor = groupMinY;
      for (const item of sorted) {
        deltaMap.set(item.shape.id, { dx: 0, dy: cursor - item.bounds.minY });
        cursor += (item.bounds.maxY - item.bounds.minY) + gap;
      }
    } else {
      for (const { shape, bounds } of entries) {
        const w = bounds.maxX - bounds.minX;
        const h = bounds.maxY - bounds.minY;
        let dx = 0;
        let dy = 0;
        if (mode === 'left') dx = groupMinX - bounds.minX;
        if (mode === 'centerX') dx = groupCenterX - (bounds.minX + w / 2);
        if (mode === 'right') dx = groupMaxX - bounds.maxX;
        if (mode === 'top') dy = groupMinY - bounds.minY;
        if (mode === 'centerY') dy = groupCenterY - (bounds.minY + h / 2);
        if (mode === 'bottom') dy = groupMaxY - bounds.maxY;
        deltaMap.set(shape.id, { dx, dy });
      }
    }

    setShapes((prev) =>
      prev.map((s) => {
        const d = deltaMap.get(s.id);
        return d ? translateShape(s, d.dx, d.dy) : s;
      })
    );
    notify('選択要素を整列・配置しました');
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

  // 同一ペアのコネクタに対する平行オフセット値を算出
  const getParallelOffsetForConnector = (conn: Connector): number => {
    const keyA = conn.fromId < conn.toId ? conn.fromId : conn.toId;
    const keyB = conn.fromId < conn.toId ? conn.toId : conn.fromId;
    const siblings = connectors().filter((c) => {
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

  const computeConnectorGeometry = (conn: Connector) => {
    const hiddenSet = hiddenShapeIdsByCollapsedLanes();
    if (hiddenSet.has(conn.fromId) || hiddenSet.has(conn.toId)) return null;

    const currentShapes = shapes();
    const fromShape = currentShapes.find((s) => s.id === conn.fromId);
    const toShape = currentShapes.find((s) => s.id === conn.toId);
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

    const parallelOffset = conn.waypoint ? 0 : getParallelOffsetForConnector(conn);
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

  const createConnector = (fromId: string, toId: string, label = '') => {
    if (fromId === toId) {
      notify('同じ要素同士は接続できません');
      return;
    }
    pushHistory();
    const newConn: Connector = {
      id: crypto.randomUUID(),
      fromId,
      toId,
      lineType: 'curve',
      anchorMode: 'edge',
      startEdgeEndType: 'none',
      endEdgeEndType: 'arrow',
      stroke: '#64748b',
      strokeWidth: 2,
      opacity: 1,
      label,
      waypoint: null,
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

  const updateConnector = (id: string, updates: Partial<Connector>, recordHistory = false) => {
    if (recordHistory) pushHistory();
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
    pushHistory();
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

    pushHistory();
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
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) {
        redo();
      } else {
        undo();
      }
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      redo();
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
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      if (selectedIds().length > 0 || selectedConnectorId()) {
        e.preventDefault();
        removeSelected();
      }
    }
  };

  window.addEventListener('keydown', handleKeyDown);
  onCleanup(() => window.removeEventListener('keydown', handleKeyDown));

  const addShape = (type: Exclude<ShapeType, 'group'>, customLabel?: string) => {
    pushHistory();
    const baseX = snapVal(120 + Math.round(Math.random() * 80));
    const baseY = snapVal(100 + Math.round(Math.random() * 80));
    const id = crypto.randomUUID();

    let newShape: Shape;
    if (type === 'lane') {
      newShape = {
        id,
        type: 'lane',
        x: 40,
        y: snapVal(40 + Math.round(Math.random() * 60)),
        width: 580,
        height: 150,
        expandedHeight: 150,
        collapsed: false,
        fill: '#3b82f6',
        opacity: 1,
        cornerRadius: 10,
        borderEnabled: true,
        borderStyle: 'solid',
        borderColor: '#3b82f6',
        borderWidth: 1.5,
        label: customLabel ?? 'スイムレーン / 担当領域',
        labelColor: '#ffffff',
        labelFontSize: 13,
        labelFontWeight: 'bold',
      };
      setShapes((prev) => [newShape, ...prev]);
      setSelectedIds([newShape.id]);
      setSelectedConnectorId(null);
      notify('スイムレーンを追加しました');
      return;
    }

    if (type === 'text') {
      newShape = {
        id,
        type,
        x: baseX,
        y: baseY,
        width: 0,
        height: 0,
        fill: darkMode() ? '#f1f5f9' : '#0f172a',
        opacity: 1,
        borderEnabled: false,
        borderStyle: DEFAULT_BORDER_STYLE,
        borderColor: DEFAULT_BORDER_COLOR,
        borderWidth: DEFAULT_BORDER_WIDTH,
        text: customLabel || '新規テキスト',
        fontSize: 24,
        fontFamily: 'sans-serif',
        fontWeight: 'normal',
        fontStyle: 'normal',
        textAlign: 'start',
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
        fill: '#06b6d4',
        opacity: 1,
        strokeWidth: 4,
      };
    } else if (type === 'rect') {
      newShape = {
        id,
        type,
        x: baseX,
        y: baseY,
        width: snapVal(150) || 150,
        height: snapVal(86) || 86,
        fill: '#10b981',
        fillType: 'solid',
        gradientEndColor: DEFAULT_GRADIENT_END,
        gradientAngle: DEFAULT_GRADIENT_ANGLE,
        opacity: 1,
        cornerRadius: 10,
        borderEnabled: false,
        borderStyle: DEFAULT_BORDER_STYLE,
        borderColor: DEFAULT_BORDER_COLOR,
        borderWidth: DEFAULT_BORDER_WIDTH,
        label: customLabel ?? 'ステップ',
        labelColor: '#ffffff',
        labelFontSize: 14,
        labelFontWeight: 'bold',
        labelTextAlign: 'middle',
        autoFitLabel: true,
      };
    } else if (type === 'diamond') {
      newShape = {
        id,
        type,
        x: baseX,
        y: baseY,
        width: snapVal(130) || 130,
        height: snapVal(100) || 100,
        fill: '#8b5cf6',
        fillType: 'solid',
        gradientEndColor: DEFAULT_GRADIENT_END,
        gradientAngle: DEFAULT_GRADIENT_ANGLE,
        opacity: 1,
        borderEnabled: false,
        borderStyle: DEFAULT_BORDER_STYLE,
        borderColor: DEFAULT_BORDER_COLOR,
        borderWidth: DEFAULT_BORDER_WIDTH,
        label: customLabel ?? '条件分岐',
        labelColor: '#ffffff',
        labelFontSize: 14,
        labelFontWeight: 'bold',
        labelTextAlign: 'middle',
        autoFitLabel: true,
      };
    } else {
      newShape = {
        id,
        type,
        x: baseX,
        y: baseY,
        width: snapVal(140) || 140,
        height: snapVal(90) || 90,
        fill: '#f59e0b',
        fillType: 'solid',
        gradientEndColor: DEFAULT_GRADIENT_END,
        gradientAngle: DEFAULT_GRADIENT_ANGLE,
        opacity: 1,
        borderEnabled: false,
        borderStyle: DEFAULT_BORDER_STYLE,
        borderColor: DEFAULT_BORDER_COLOR,
        borderWidth: DEFAULT_BORDER_WIDTH,
        label: customLabel ?? 'ノード',
        labelColor: '#ffffff',
        labelFontSize: 14,
        labelFontWeight: 'bold',
        labelTextAlign: 'middle',
        autoFitLabel: true,
      };
    }

    setShapes((prev) => [...prev, newShape]);
    setSelectedIds([newShape.id]);
    setSelectedConnectorId(null);
  };

  // スイムレーン折りたたみ切り替え
  const toggleLaneCollapse = (laneId: string) => {
    const target = shapes().find((s) => s.id === laneId && s.type === 'lane');
    if (!target) return;
    pushHistory();
    const nextCollapsed = !target.collapsed;
    setShapes((prev) =>
      prev.map((s) => {
        if (s.id !== laneId) return s;
        if (nextCollapsed) {
          return {
            ...s,
            collapsed: true,
            expandedHeight: s.height > LANE_HEADER_HEIGHT ? s.height : s.expandedHeight ?? 150,
            height: LANE_HEADER_HEIGHT,
          };
        } else {
          return {
            ...s,
            collapsed: false,
            height: s.expandedHeight ?? 150,
          };
        }
      })
    );
    notify(nextCollapsed ? 'スイムレーンを折りたたみました' : 'スイムレーンを展開しました');
  };

  // 選択中の図形からクイックノード追加＆コネクタ自動生成
  const addConnectedNodeFromSelected = (direction: 'right' | 'down') => {
    const src = singleSelectedShape();
    if (!src || src.type === 'lane') return;
    pushHistory();
    const b = getShapeBounds(src);
    const w = Math.max(120, src.width || 140);
    const h = Math.max(70, src.height || 80);
    const gap = 50;

    const rawX = direction === 'right' ? b.maxX + gap : b.minX;
    const rawY = direction === 'down' ? b.maxY + gap : b.minY;
    const nextX = Math.min(CANVAS_WIDTH - w - 20, Math.max(20, snapVal(rawX)));
    const nextY = Math.min(CANVAS_HEIGHT - h - 20, Math.max(20, snapVal(rawY)));

    const nextNode: Shape = {
      id: crypto.randomUUID(),
      type: 'rect',
      x: nextX,
      y: nextY,
      width: w,
      height: h,
      fill: '#3b82f6',
      fillType: 'solid',
      opacity: 1,
      cornerRadius: 10,
      label: '次の処理',
      labelColor: '#ffffff',
      labelFontSize: 14,
      labelFontWeight: 'bold',
      labelTextAlign: 'middle',
      autoFitLabel: true,
    };

    const nextConn: Connector = {
      id: crypto.randomUUID(),
      fromId: src.id,
      toId: nextNode.id,
      lineType: direction === 'down' ? 'orthogonal' : 'curve',
      anchorMode: 'edge',
      startEdgeEndType: 'none',
      endEdgeEndType: 'arrow',
      stroke: '#64748b',
      strokeWidth: 2,
      opacity: 1,
      label: '',
      waypoint: null,
    };

    setShapes((prev) => [...prev, nextNode]);
    setConnectors((prev) => [...prev, nextConn]);
    setSelectedIds([nextNode.id]);
    setSelectedConnectorId(null);
    notify('接続済みノードを追加しました');
  };

  // ダイアグラムテンプレート展開
  const applyDiagramPreset = (kind: DiagramPresetType) => {
    pushHistory();
    const mkId = () => crypto.randomUUID();

    if (kind === 'swimlane') {
      const lane1 = mkId();
      const lane2 = mkId();
      const s1 = mkId();
      const s2 = mkId();
      const s3 = mkId();
      const presetShapes: Shape[] = [
        {
          id: lane1,
          type: 'lane',
          x: 40,
          y: 40,
          width: 600,
          height: 170,
          expandedHeight: 170,
          collapsed: false,
          fill: '#3b82f6',
          opacity: 1,
          cornerRadius: 10,
          borderEnabled: true,
          borderStyle: 'solid',
          borderColor: '#3b82f6',
          borderWidth: 1.5,
          label: '担当A（受付・申請）',
          labelColor: '#ffffff',
          labelFontSize: 13,
          labelFontWeight: 'bold',
        },
        {
          id: lane2,
          type: 'lane',
          x: 40,
          y: 230,
          width: 600,
          height: 180,
          expandedHeight: 180,
          collapsed: false,
          fill: '#10b981',
          opacity: 1,
          cornerRadius: 10,
          borderEnabled: true,
          borderStyle: 'solid',
          borderColor: '#10b981',
          borderWidth: 1.5,
          label: '担当B（承認・処理）',
          labelColor: '#ffffff',
          labelFontSize: 13,
          labelFontWeight: 'bold',
        },
        {
          id: s1,
          type: 'rect',
          x: 80,
          y: 95,
          width: 140,
          height: 75,
          fill: '#3b82f6',
          cornerRadius: 10,
          opacity: 1,
          label: '申請作成',
          labelColor: '#ffffff',
          labelFontWeight: 'bold',
          autoFitLabel: true,
        },
        {
          id: s2,
          type: 'rect',
          x: 270,
          y: 290,
          width: 140,
          height: 75,
          fill: '#10b981',
          cornerRadius: 10,
          opacity: 1,
          label: '内容審査',
          labelColor: '#ffffff',
          labelFontWeight: 'bold',
          autoFitLabel: true,
        },
        {
          id: s3,
          type: 'rect',
          x: 460,
          y: 95,
          width: 140,
          height: 75,
          fill: '#6366f1',
          cornerRadius: 10,
          opacity: 1,
          label: '完了通知',
          labelColor: '#ffffff',
          labelFontWeight: 'bold',
          autoFitLabel: true,
        },
      ];
      const presetConns: Connector[] = [
        {
          id: mkId(),
          fromId: s1,
          toId: s2,
          lineType: 'orthogonal',
          anchorMode: 'edge',
          startEdgeEndType: 'none',
          endEdgeEndType: 'arrow',
          stroke: '#64748b',
          strokeWidth: 2,
          opacity: 1,
          label: '提出',
        },
        {
          id: mkId(),
          fromId: s2,
          toId: s3,
          lineType: 'orthogonal',
          anchorMode: 'edge',
          startEdgeEndType: 'none',
          endEdgeEndType: 'arrow',
          stroke: '#64748b',
          strokeWidth: 2,
          opacity: 1,
          label: '承認',
        },
      ];
      setShapes(presetShapes);
      setConnectors(presetConns);
      setSelectedIds([lane1]);
      notify('スイムレーン業務フローを展開しました');
      return;
    }

    if (kind === 'flowchart') {
      const n1 = mkId();
      const n2 = mkId();
      const n3 = mkId();
      const n4 = mkId();
      const presetShapes: Shape[] = [
        {
          id: n1,
          type: 'ellipse',
          x: 60,
          y: 170,
          width: 120,
          height: 70,
          fill: '#10b981',
          opacity: 1,
          label: '開始',
          labelColor: '#ffffff',
          labelFontSize: 14,
          labelFontWeight: 'bold',
          autoFitLabel: true,
        },
        {
          id: n2,
          type: 'rect',
          x: 220,
          y: 165,
          width: 140,
          height: 80,
          fill: '#3b82f6',
          cornerRadius: 10,
          opacity: 1,
          label: 'データ検証',
          labelColor: '#ffffff',
          labelFontSize: 14,
          labelFontWeight: 'bold',
          autoFitLabel: true,
        },
        {
          id: n3,
          type: 'diamond',
          x: 400,
          y: 155,
          width: 120,
          height: 100,
          fill: '#8b5cf6',
          opacity: 1,
          label: 'OK?',
          labelColor: '#ffffff',
          labelFontSize: 14,
          labelFontWeight: 'bold',
          autoFitLabel: true,
        },
        {
          id: n4,
          type: 'rect',
          x: 540,
          y: 165,
          width: 110,
          height: 80,
          fill: '#f59e0b',
          cornerRadius: 10,
          opacity: 1,
          label: '完了出力',
          labelColor: '#ffffff',
          labelFontSize: 14,
          labelFontWeight: 'bold',
          autoFitLabel: true,
        },
      ];
      const presetConns: Connector[] = [
        {
          id: mkId(),
          fromId: n1,
          toId: n2,
          lineType: 'straight',
          anchorMode: 'edge',
          startEdgeEndType: 'none',
          endEdgeEndType: 'arrow',
          stroke: '#64748b',
          strokeWidth: 2,
          opacity: 1,
        },
        {
          id: mkId(),
          fromId: n2,
          toId: n3,
          lineType: 'straight',
          anchorMode: 'edge',
          startEdgeEndType: 'none',
          endEdgeEndType: 'arrow',
          stroke: '#64748b',
          strokeWidth: 2,
          opacity: 1,
        },
        {
          id: mkId(),
          fromId: n3,
          toId: n4,
          lineType: 'straight',
          anchorMode: 'edge',
          startEdgeEndType: 'none',
          endEdgeEndType: 'arrow',
          stroke: '#64748b',
          strokeWidth: 2,
          opacity: 1,
          label: 'Yes',
        },
      ];
      setShapes(presetShapes);
      setConnectors(presetConns);
      setSelectedIds([n1]);
      notify('フローチャートテンプレートを展開しました');
      return;
    }

    if (kind === 'sequence') {
      const a1 = mkId();
      const a2 = mkId();
      const a3 = mkId();
      const l1 = mkId();
      const l2 = mkId();
      const l3 = mkId();
      const presetShapes: Shape[] = [
        {
          id: a1,
          type: 'rect',
          x: 80,
          y: 40,
          width: 120,
          height: 50,
          fill: '#3b82f6',
          cornerRadius: 8,
          opacity: 1,
          label: 'Client',
          labelColor: '#ffffff',
          labelFontWeight: 'bold',
          autoFitLabel: true,
        },
        {
          id: a2,
          type: 'rect',
          x: 280,
          y: 40,
          width: 120,
          height: 50,
          fill: '#6366f1',
          cornerRadius: 8,
          opacity: 1,
          label: 'API Server',
          labelColor: '#ffffff',
          labelFontWeight: 'bold',
          autoFitLabel: true,
        },
        {
          id: a3,
          type: 'rect',
          x: 480,
          y: 40,
          width: 120,
          height: 50,
          fill: '#10b981',
          cornerRadius: 8,
          opacity: 1,
          label: 'Database',
          labelColor: '#ffffff',
          labelFontWeight: 'bold',
          autoFitLabel: true,
        },
        {
          id: l1,
          type: 'line',
          x: 140,
          y: 95,
          x2: 140,
          y2: 390,
          width: 0,
          height: 0,
          fill: '#94a3b8',
          strokeWidth: 2,
          opacity: 0.7,
        },
        {
          id: l2,
          type: 'line',
          x: 340,
          y: 95,
          x2: 340,
          y2: 390,
          width: 0,
          height: 0,
          fill: '#94a3b8',
          strokeWidth: 2,
          opacity: 0.7,
        },
        {
          id: l3,
          type: 'line',
          x: 540,
          y: 95,
          x2: 540,
          y2: 390,
          width: 0,
          height: 0,
          fill: '#94a3b8',
          strokeWidth: 2,
          opacity: 0.7,
        },
      ];
      setShapes(presetShapes);
      setConnectors([]);
      setSelectedIds([a1]);
      notify('シーケンス図テンプレートを展開しました');
      return;
    }

    const center = mkId();
    const b1 = mkId();
    const b2 = mkId();
    const b3 = mkId();
    const presetShapes: Shape[] = [
      {
        id: center,
        type: 'ellipse',
        x: 260,
        y: 180,
        width: 160,
        height: 86,
        fill: '#ec4899',
        opacity: 1,
        label: '中心テーマ',
        labelColor: '#ffffff',
        labelFontSize: 15,
        labelFontWeight: 'bold',
        autoFitLabel: true,
      },
      {
        id: b1,
        type: 'rect',
        x: 50,
        y: 80,
        width: 130,
        height: 60,
        fill: '#3b82f6',
        cornerRadius: 16,
        opacity: 1,
        label: 'アイデア A',
        labelColor: '#ffffff',
        labelFontWeight: 'bold',
        autoFitLabel: true,
      },
      {
        id: b2,
        type: 'rect',
        x: 500,
        y: 90,
        width: 130,
        height: 60,
        fill: '#10b981',
        cornerRadius: 16,
        opacity: 1,
        label: 'アイデア B',
        labelColor: '#ffffff',
        labelFontWeight: 'bold',
        autoFitLabel: true,
      },
      {
        id: b3,
        type: 'rect',
        x: 500,
        y: 290,
        width: 130,
        height: 60,
        fill: '#f59e0b',
        cornerRadius: 16,
        opacity: 1,
        label: 'アイデア C',
        labelColor: '#ffffff',
        labelFontWeight: 'bold',
        autoFitLabel: true,
      },
    ];
    const presetConns: Connector[] = [
      {
        id: mkId(),
        fromId: center,
        toId: b1,
        lineType: 'curve',
        anchorMode: 'edge',
        startEdgeEndType: 'none',
        endEdgeEndType: 'none',
        stroke: '#ec4899',
        strokeWidth: 2.5,
        opacity: 1,
      },
      {
        id: mkId(),
        fromId: center,
        toId: b2,
        lineType: 'curve',
        anchorMode: 'edge',
        startEdgeEndType: 'none',
        endEdgeEndType: 'none',
        stroke: '#3b82f6',
        strokeWidth: 2.5,
        opacity: 1,
      },
      {
        id: mkId(),
        fromId: center,
        toId: b3,
        lineType: 'curve',
        anchorMode: 'edge',
        startEdgeEndType: 'none',
        endEdgeEndType: 'none',
        stroke: '#10b981',
        strokeWidth: 2.5,
        opacity: 1,
      },
    ];
    setShapes(presetShapes);
    setConnectors(presetConns);
    setSelectedIds([center]);
    notify('マインドマップテンプレートを展開しました');
  };

  const updateShape = (id: string, updates: Partial<Shape>, recordHistory = false) => {
    if (recordHistory) pushHistory();
    setShapes((prev) =>
      prev.map((shape) => (shape.id === id ? { ...shape, ...updates } : shape))
    );
  };

  // 複数選択時のバルクスタイル適用
  const updateSelectedShapesBulk = (updates: Partial<Shape>) => {
    const ids = selectedIds();
    if (ids.length === 0) return;
    pushHistory();
    const idSet = new Set(ids);
    setShapes((prev) => prev.map((s) => (idSet.has(s.id) ? { ...s, ...updates } : s)));
    notify(`${ids.length} 件の要素スタイルを一括更新しました`);
  };

  const groupSelected = () => {
    const ids = selectedIds();
    if (ids.length < 2) return;

    const currentShapes = shapes();
    const targets = currentShapes.filter((s) => ids.includes(s.id) && s.type !== 'lane');
    if (targets.length < 2) return;

    pushHistory();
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
      opacity: 1,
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

    const targetIds = new Set(targets.map((t) => t.id));
    const remainingBefore = currentShapes
      .slice(0, insertIndex + 1)
      .filter((s) => !targetIds.has(s.id));
    const remainingAfter = currentShapes
      .slice(insertIndex + 1)
      .filter((s) => !targetIds.has(s.id));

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
      pushHistory();
      setShapes(nextShapes);
      setSelectedIds(nextSelected);
      notify(`${ungroupedCount} 個の合成グループを解除しました`);
    }
  };

  const moveOrder = (direction: OrderDirection) => {
    const ids = selectedIds();
    if (ids.length === 0) return;

    pushHistory();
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
    pushHistory();
    const selectedSet = new Set(ids);
    setShapes((prev) => prev.filter((s) => !selectedSet.has(s.id)));
    setConnectors((prev) =>
      prev.filter((c) => !selectedSet.has(c.fromId) && !selectedSet.has(c.toId))
    );
    setSelectedIds([]);
  };

  const handleCanvasPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    setEditingShapeId(null);
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const pt = toSvgCoords(e.clientX, e.clientY);
    const additive = e.shiftKey;
    const baseSelectedIds = additive ? [...selectedIds()] : [];

    setSelectedConnectorId(null);
    if (!additive) {
      setSelectedIds([]);
    }
    setDragMode('marquee');
    setDidMutateInDrag(false);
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
    if (editingShapeId() === shape.id) return;

    if (connectMode()) {
      if (shape.type === 'lane') {
        notify('スイムレーン自体にはコネクタを接続できません');
        return;
      }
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
    setDidMutateInDrag(false);
    setDragMode('move');
  };

  const handleShapeDoubleClick = (e: MouseEvent, shape: Shape) => {
    e.stopPropagation();
    if (
      shape.type === 'rect' ||
      shape.type === 'ellipse' ||
      shape.type === 'diamond' ||
      shape.type === 'text' ||
      shape.type === 'lane'
    ) {
      setEditingShapeId(shape.id);
      setSelectedIds([shape.id]);
      setSelectedConnectorId(null);
    }
  };

  const handleResizeCornerDown = (e: PointerEvent, shape: Shape, corner: ResizeCorner) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    svgRef?.setPointerCapture(e.pointerId);

    setSelectedConnectorId(null);
    setSelectedIds([shape.id]);
    setDidMutateInDrag(false);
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
    setDidMutateInDrag(false);
    setDragMode(mode);
    setLastPointer(toSvgCoords(e.clientX, e.clientY));
  };

  const handleWaypointDown = (e: PointerEvent, connId: string) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    svgRef?.setPointerCapture(e.pointerId);
    setSelectedConnectorId(connId);
    setSelectedIds([]);
    setActiveWaypointConnId(connId);
    setDidMutateInDrag(false);
    setDragMode('waypoint');
  };

  // 移動対象にスイムレーンが含まれる場合、その内包要素も連動して移動対象に含める
  const expandMoveTargetIds = (baseIds: string[], allShapes: Shape[]): Set<string> => {
    const result = new Set(baseIds);
    for (const id of baseIds) {
      const lane = allShapes.find((s) => s.id === id && s.type === 'lane');
      if (!lane) continue;
      const fullH = lane.collapsed ? (lane.expandedHeight ?? 150) : lane.height;
      const laneBox: Bounds = {
        minX: lane.x,
        minY: lane.y,
        maxX: lane.x + lane.width,
        maxY: lane.y + fullH,
      };
      for (const s of allShapes) {
        if (s.type === 'lane' || result.has(s.id)) continue;
        const b = getShapeBounds(s);
        const cx = (b.minX + b.maxX) / 2;
        const cy = (b.minY + b.maxY) / 2;
        if (cx >= laneBox.minX && cx <= laneBox.maxX && cy >= laneBox.minY && cy <= laneBox.maxY) {
          result.add(s.id);
        }
      }
    }
    return result;
  };

  const handleCanvasPointerMove = (e: PointerEvent) => {
    const mode = dragMode();
    if (!mode) return;

    const pt = toSvgCoords(e.clientX, e.clientY);

    if (mode === 'waypoint') {
      const cid = activeWaypointConnId();
      if (!cid) return;
      if (!didMutateInDrag()) {
        pushHistory();
        setDidMutateInDrag(true);
      }
      const wx = snapVal(pt.x);
      const wy = snapVal(pt.y);
      setConnectors((prev) =>
        prev.map((c) => (c.id === cid ? { ...c, waypoint: { x: wx, y: wy } } : c))
      );
      return;
    }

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

      const hiddenSet = hiddenShapeIdsByCollapsedLanes();
      const hitIds = shapes()
        .filter((s) => s.type !== 'lane' && !hiddenSet.has(s.id) && isIntersecting(getShapeBounds(s), box))
        .map((s) => s.id);

      const merged = Array.from(new Set([...nextMarquee.baseSelectedIds, ...hitIds]));
      setSelectedIds(merged);
      return;
    }

    if (mode === 'resize') {
      const session = resizeSession();
      if (!session) return;
      if (!didMutateInDrag()) {
        pushHistory();
        setDidMutateInDrag(true);
      }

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

      const allShapes = shapes();
      const selectedSet = expandMoveTargetIds(selectedIds(), allShapes);
      const firstTarget = allShapes.find((s) => selectedIds().includes(s.id));

      if (snapEnabled() && firstTarget) {
        const b = getShapeBounds(firstTarget);
        const snappedMinX = snapVal(b.minX + rawDx);
        const snappedMinY = snapVal(b.minY + rawDy);
        const snapDx = snappedMinX - b.minX;
        const snapDy = snappedMinY - b.minY;
        if (snapDx === 0 && snapDy === 0) return;

        if (!didMutateInDrag()) {
          pushHistory();
          setDidMutateInDrag(true);
        }
        setLastPointer({ x: prevPt.x + snapDx, y: prevPt.y + snapDy });
        setShapes((prev) =>
          prev.map((s) => (selectedSet.has(s.id) ? translateShape(s, snapDx, snapDy) : s))
        );
      } else {
        if (!didMutateInDrag()) {
          pushHistory();
          setDidMutateInDrag(true);
        }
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
      if (!didMutateInDrag()) {
        pushHistory();
        setDidMutateInDrag(true);
      }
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
    setActiveWaypointConnId(null);
    setResizeSession(null);
    setMarquee(null);
    setDidMutateInDrag(false);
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

  const collectShapesWithEffects = (list: Shape[]): Shape[] => {
    const out: Shape[] = [];
    for (const s of list) {
      out.push(s);
      if (s.type === 'group' && s.children) {
        out.push(...collectShapesWithEffects(s.children));
      }
    }
    return out;
  };

  const getGradientDefId = (s: Shape) => `grad-${sanitizeIdToken(s.id)}`;
  const getShadowDefId = (s: Shape) => `shadow-${sanitizeIdToken(s.id)}`;

  const resolveFillAttr = (s: Shape): string => {
    if (s.fillType === 'gradient') {
      return `url(#${getGradientDefId(s)})`;
    }
    return s.fill;
  };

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

  const serializeNodeLabelToSvg = (s: Shape, indent: string): string => {
    if (!s.label || (s.type !== 'rect' && s.type !== 'ellipse' && s.type !== 'diamond')) {
      return '';
    }
    const cx = s.x + s.width / 2;
    const cy = s.y + s.height / 2;
    const fs = getEffectiveLabelFontSize(s);
    const color = escapeXml(s.labelColor || '#ffffff');
    const weight = s.labelFontWeight === 'bold' ? ' font-weight="bold"' : '';
    return `${indent}<text data-node-label-for="${escapeXml(s.id)}" x="${fmtNum(cx)}" y="${fmtNum(cy)}" fill="${color}" font-size="${fmtNum(fs)}"${weight} text-anchor="middle" dominant-baseline="central">${escapeXml(s.label)}</text>`;
  };

  const serializeShapeToSvg = (s: Shape, indent = '  '): string => {
    const idAttr = ` data-shape-id="${escapeXml(s.id)}"`;
    const borderAttrs = buildShapeBorderAttrs(s);
    const isDouble = Boolean(s.borderEnabled) && s.borderStyle === 'double';
    const borderColor = escapeXml(s.borderColor || DEFAULT_BORDER_COLOR);
    const borderWidth = Math.max(1, s.borderWidth ?? DEFAULT_BORDER_WIDTH);
    const { subStrokeWidth, inset } = getDoubleLineMetrics(borderWidth);
    const opacityAttr =
      s.opacity !== undefined && s.opacity < 1 ? ` opacity="${fmtNum(s.opacity)}"` : '';
    const filterAttr = s.shadowEnabled ? ` filter="url(#${getShadowDefId(s)})"` : '';
    const fillVal = resolveFillAttr(s);

    if (s.type === 'lane') {
      const h = s.collapsed ? LANE_HEADER_HEIGHT : s.height;
      const rx = Math.max(0, s.cornerRadius ?? 8);
      const laneStroke = escapeXml(s.borderColor || s.fill || '#3b82f6');
      return [
        `${indent}<g${idAttr} data-shape-type="lane"${opacityAttr}>`,
        `${indent}  <rect x="${fmtNum(s.x)}" y="${fmtNum(s.y)}" width="${fmtNum(s.width)}" height="${fmtNum(h)}" rx="${fmtNum(rx)}" ry="${fmtNum(rx)}" fill="${escapeXml(s.fill)}" fill-opacity="0.08" stroke="${laneStroke}" stroke-width="${fmtNum(s.borderWidth ?? 1.5)}" />`,
        `${indent}  <rect x="${fmtNum(s.x)}" y="${fmtNum(s.y)}" width="${fmtNum(s.width)}" height="${LANE_HEADER_HEIGHT}" rx="${fmtNum(rx)}" ry="${fmtNum(rx)}" fill="${escapeXml(s.fill)}" />`,
        `${indent}  <text x="${fmtNum(s.x + 14)}" y="${fmtNum(s.y + LANE_HEADER_HEIGHT / 2)}" fill="${escapeXml(s.labelColor || '#ffffff')}" font-size="${fmtNum(s.labelFontSize ?? 13)}" font-weight="bold" dominant-baseline="central">${escapeXml(s.label || 'スイムレーン')}</text>`,
        `${indent}</g>`,
      ].join('\n');
    }

    if (s.type === 'rect') {
      const rx = Math.max(0, s.cornerRadius ?? 0);
      const rxAttr = rx > 0 ? ` rx="${fmtNum(rx)}" ry="${fmtNum(rx)}"` : '';
      const outer = `${indent}<rect${idAttr} x="${fmtNum(s.x)}" y="${fmtNum(s.y)}" width="${fmtNum(s.width)}" height="${fmtNum(s.height)}"${rxAttr} fill="${fillVal}"${opacityAttr}${filterAttr}${borderAttrs} />`;
      const parts = [outer];
      if (isDouble) {
        const innerW = Math.max(1, s.width - inset * 2);
        const innerH = Math.max(1, s.height - inset * 2);
        const innerRx = Math.max(0, rx - inset * 0.6);
        const innerRxAttr = innerRx > 0 ? ` rx="${fmtNum(innerRx)}" ry="${fmtNum(innerRx)}"` : '';
        parts.push(
          `${indent}<rect x="${fmtNum(s.x + inset)}" y="${fmtNum(s.y + inset)}" width="${fmtNum(innerW)}" height="${fmtNum(innerH)}"${innerRxAttr} fill="none" stroke="${borderColor}" stroke-width="${fmtNum(subStrokeWidth)}"${opacityAttr} />`
        );
      }
      const lbl = serializeNodeLabelToSvg(s, indent);
      if (lbl) parts.push(lbl);
      return parts.join('\n');
    }
    if (s.type === 'ellipse') {
      const rx = s.width / 2;
      const ry = s.height / 2;
      const cx = s.x + rx;
      const cy = s.y + ry;
      const outer = `${indent}<ellipse${idAttr} cx="${fmtNum(cx)}" cy="${fmtNum(cy)}" rx="${fmtNum(rx)}" ry="${fmtNum(ry)}" fill="${fillVal}"${opacityAttr}${filterAttr}${borderAttrs} />`;
      const parts = [outer];
      if (isDouble) {
        const innerRx = Math.max(1, rx - inset);
        const innerRy = Math.max(1, ry - inset);
        parts.push(
          `${indent}<ellipse cx="${fmtNum(cx)}" cy="${fmtNum(cy)}" rx="${fmtNum(innerRx)}" ry="${fmtNum(innerRy)}" fill="none" stroke="${borderColor}" stroke-width="${fmtNum(subStrokeWidth)}"${opacityAttr} />`
        );
      }
      const lbl = serializeNodeLabelToSvg(s, indent);
      if (lbl) parts.push(lbl);
      return parts.join('\n');
    }
    if (s.type === 'diamond') {
      const outer = `${indent}<polygon${idAttr} points="${getDiamondPoints(s)}" fill="${fillVal}"${opacityAttr}${filterAttr}${borderAttrs} />`;
      const parts = [outer];
      if (isDouble) {
        parts.push(
          `${indent}<polygon points="${getDiamondPoints(s, inset)}" fill="none" stroke="${borderColor}" stroke-width="${fmtNum(subStrokeWidth)}"${opacityAttr} />`
        );
      }
      const lbl = serializeNodeLabelToSvg(s, indent);
      if (lbl) parts.push(lbl);
      return parts.join('\n');
    }
    if (s.type === 'line') {
      const x2 = s.x2 ?? s.x + 100;
      const y2 = s.y2 ?? s.y;
      const sw = s.strokeWidth ?? 4;
      return `${indent}<line${idAttr} x1="${fmtNum(s.x)}" y1="${fmtNum(s.y)}" x2="${fmtNum(x2)}" y2="${fmtNum(y2)}" stroke="${s.fill}" stroke-width="${fmtNum(sw)}" stroke-linecap="round"${opacityAttr}${filterAttr} />`;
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
      return `${indent}<g${idAttr}${opacityAttr}${filterAttr}>\n${childrenSvg}${groupBorderRect}\n${indent}</g>`;
    }
    const textDecor = s.borderEnabled ? ` text-decoration="underline"` : '';
    const textStroke = s.borderEnabled
      ? ` stroke="${borderColor}" stroke-width="${fmtNum(Math.max(0.5, borderWidth * 0.4))}"${getBorderDashArray(s.borderStyle, s.borderWidth) ? ` stroke-dasharray="${getBorderDashArray(s.borderStyle, s.borderWidth)}"` : ''}`
      : '';
    const fontFamilyAttr = s.fontFamily ? ` font-family="${escapeXml(s.fontFamily)}"` : ` font-family="sans-serif"`;
    const fontWeightAttr = s.fontWeight === 'bold' ? ` font-weight="bold"` : '';
    const fontStyleAttr = s.fontStyle === 'italic' ? ` font-style="italic"` : '';
    const textAnchorAttr =
      s.textAlign && s.textAlign !== 'start' ? ` text-anchor="${s.textAlign}"` : '';
    return `${indent}<text${idAttr} x="${fmtNum(s.x)}" y="${fmtNum(s.y)}" fill="${s.fill}"${textStroke}${textDecor} font-size="${fmtNum(s.fontSize || 24)}"${fontFamilyAttr}${fontWeightAttr}${fontStyleAttr}${textAnchorAttr}${opacityAttr}${filterAttr} dominant-baseline="hanging">${escapeXml(s.text || '')}</text>`;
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

    const opacityAttr =
      conn.opacity !== undefined && conn.opacity < 1 ? ` opacity="${fmtNum(conn.opacity)}"` : '';
    const metaAttrs = `data-connector-id="${escapeXml(conn.id)}" data-from-id="${escapeXml(conn.fromId)}" data-to-id="${escapeXml(conn.toId)}" data-line-type="${escapeXml(conn.lineType)}" data-anchor-mode="${escapeXml(conn.anchorMode)}" data-start-edge="${escapeXml(conn.startEdgeEndType)}" data-end-edge="${escapeXml(conn.endEdgeEndType)}"`;
    const lines: string[] = [
      `${indent}<g ${metaAttrs}${opacityAttr}>`,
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

    if (conn.label) {
      const badgeW = Math.max(28, conn.label.length * 11 + 14);
      lines.push(
        `${indent}  <rect x="${fmtNum(geom.midX - badgeW / 2)}" y="${fmtNum(geom.midY - 11)}" width="${fmtNum(badgeW)}" height="22" rx="11" fill="${escapeXml(canvasBg())}" stroke="${escapeXml(conn.stroke)}" stroke-width="1" />`,
        `${indent}  <text x="${fmtNum(geom.midX)}" y="${fmtNum(geom.midY)}" fill="${escapeXml(conn.stroke)}" font-size="11" font-weight="700" text-anchor="middle" dominant-baseline="central">${escapeXml(conn.label)}</text>`
      );
    }

    lines.push(`${indent}</g>`);
    return lines.join('\n');
  };

  const encodeProjectMetaComment = (): string => {
    const payload = {
      shapes: shapes(),
      connectors: connectors(),
    };
    const json = JSON.stringify(payload).replace(/--/g, '\\u002d\\u002d');
    return `<!-- svg-studio-meta: ${json} -->`;
  };

  const buildSvgDefsCode = (): string => {
    const allShapes = collectShapesWithEffects(shapes());
    const defLines: string[] = [];

    for (const s of allShapes) {
      if (s.fillType === 'gradient') {
        const coords = angleToGradientCoords(s.gradientAngle ?? DEFAULT_GRADIENT_ANGLE);
        defLines.push(
          `    <linearGradient id="${getGradientDefId(s)}" x1="${coords.x1}" y1="${coords.y1}" x2="${coords.x2}" y2="${coords.y2}">`,
          `      <stop offset="0%" stop-color="${escapeXml(s.fill)}" />`,
          `      <stop offset="100%" stop-color="${escapeXml(s.gradientEndColor || DEFAULT_GRADIENT_END)}" />`,
          `    </linearGradient>`
        );
      }
      if (s.shadowEnabled) {
        const dx = s.shadowOffsetX ?? DEFAULT_SHADOW_OFFSET_X;
        const dy = s.shadowOffsetY ?? DEFAULT_SHADOW_OFFSET_Y;
        const blur = s.shadowBlur ?? DEFAULT_SHADOW_BLUR;
        const color = escapeXml(s.shadowColor || DEFAULT_SHADOW_COLOR);
        defLines.push(
          `    <filter id="${getShadowDefId(s)}" x="-30%" y="-30%" width="160%" height="160%">`,
          `      <feDropShadow dx="${fmtNum(dx)}" dy="${fmtNum(dy)}" stdDeviation="${fmtNum(blur / 2)}" flood-color="${color}" flood-opacity="0.32" />`,
          `    </filter>`
        );
      }
    }

    if (defLines.length === 0) return '';
    return `  <defs>\n${defLines.join('\n')}\n  </defs>`;
  };

  const generateSvgCode = () => {
    const hiddenSet = hiddenShapeIdsByCollapsedLanes();
    const visibleShapes = shapes().filter((s) => !hiddenSet.has(s.id));
    const defsBlock = buildSvgDefsCode();
    const bgRect = `  <rect x="0" y="0" width="${CANVAS_WIDTH}" height="${CANVAS_HEIGHT}" fill="${escapeXml(canvasBg())}" />`;
    const centerConnsSvg = connectors()
      .filter((c) => c.anchorMode === 'center')
      .map((c) => serializeConnectorToSvg(c, '  '))
      .filter(Boolean)
      .join('\n');
    const shapesSvg = visibleShapes
      .map((s) => serializeShapeToSvg(s, '  '))
      .join('\n');
    const edgeConnsSvg = connectors()
      .filter((c) => c.anchorMode === 'edge')
      .map((c) => serializeConnectorToSvg(c, '  '))
      .filter(Boolean)
      .join('\n');
    const metaComment = `  ${encodeProjectMetaComment()}`;

    const parts = [defsBlock, bgRect, centerConnsSvg, shapesSvg, edgeConnsSvg, metaComment]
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

  // 高解像度 PNG エクスポート
  const exportPngFile = () => {
    const svgString = generateSvgCode();
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = CANVAS_WIDTH * scale;
      canvas.height = CANVAS_HEIGHT * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0);
        canvas.toBlob((pngBlob) => {
          if (pngBlob) {
            const pngUrl = URL.createObjectURL(pngBlob);
            const a = document.createElement('a');
            a.href = pngUrl;
            a.download = 'drawing.png';
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(pngUrl);
            notify('drawing.png (2x) を保存しました');
          }
        }, 'image/png');
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      notify('PNG変換に失敗しました');
    };
    img.src = url;
  };

  const exportJsonFile = () => {
    const payload = JSON.stringify(
      {
        version: 9,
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
        const waypoint =
          c.waypoint && typeof c.waypoint.x === 'number' && typeof c.waypoint.y === 'number'
            ? { x: c.waypoint.x, y: c.waypoint.y }
            : null;
        return {
          id: crypto.randomUUID(),
          fromId: mappedFromId,
          toId: mappedToId,
          lineType,
          anchorMode,
          startEdgeEndType,
          endEdgeEndType,
          stroke: typeof c.stroke === 'string' ? c.stroke : '#64748b',
          strokeWidth: Number(c.strokeWidth) || 2,
          opacity: c.opacity !== undefined ? Math.max(0.1, Math.min(1, Number(c.opacity))) : 1,
          label: typeof c.label === 'string' ? c.label : '',
          waypoint,
        };
      });

  const normalizeJsonShapes = (rawList: any[], idMap?: Map<string, string>): Shape[] =>
    rawList
      .filter(
        (item: any) =>
          item &&
          ['rect', 'ellipse', 'circle', 'diamond', 'text', 'line', 'group', 'lane'].includes(
            item.type
          )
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
          fillType: item.fillType === 'gradient' ? 'gradient' : 'solid',
          gradientEndColor:
            typeof item.gradientEndColor === 'string' ? item.gradientEndColor : DEFAULT_GRADIENT_END,
          gradientAngle:
            item.gradientAngle !== undefined ? Number(item.gradientAngle) || 0 : DEFAULT_GRADIENT_ANGLE,
          opacity: item.opacity !== undefined ? Math.max(0.1, Math.min(1, Number(item.opacity))) : 1,
          cornerRadius: item.cornerRadius !== undefined ? Math.max(0, Number(item.cornerRadius) || 0) : 0,
          shadowEnabled: Boolean(item.shadowEnabled),
          shadowColor: typeof item.shadowColor === 'string' ? item.shadowColor : DEFAULT_SHADOW_COLOR,
          shadowBlur: item.shadowBlur !== undefined ? Math.max(0, Number(item.shadowBlur) || 0) : DEFAULT_SHADOW_BLUR,
          shadowOffsetX: item.shadowOffsetX !== undefined ? Number(item.shadowOffsetX) || 0 : DEFAULT_SHADOW_OFFSET_X,
          shadowOffsetY: item.shadowOffsetY !== undefined ? Number(item.shadowOffsetY) || 0 : DEFAULT_SHADOW_OFFSET_Y,
          borderEnabled: Boolean(item.borderEnabled),
          borderStyle,
          borderColor: typeof item.borderColor === 'string' ? item.borderColor : DEFAULT_BORDER_COLOR,
          borderWidth: item.borderWidth !== undefined ? Math.max(1, Number(item.borderWidth) || DEFAULT_BORDER_WIDTH) : DEFAULT_BORDER_WIDTH,
          label: typeof item.label === 'string' ? item.label : '',
          labelColor: typeof item.labelColor === 'string' ? item.labelColor : '#ffffff',
          labelFontSize: item.labelFontSize !== undefined ? Number(item.labelFontSize) || 14 : 14,
          labelFontWeight: item.labelFontWeight === 'normal' ? 'normal' : 'bold',
          labelTextAlign:
            item.labelTextAlign === 'start' || item.labelTextAlign === 'end' ? item.labelTextAlign : 'middle',
          autoFitLabel: item.autoFitLabel !== undefined ? Boolean(item.autoFitLabel) : true,
          collapsed: Boolean(item.collapsed),
          expandedHeight: item.expandedHeight !== undefined ? Number(item.expandedHeight) : undefined,
          text: typeof item.text === 'string' ? item.text : undefined,
          fontSize: item.fontSize !== undefined ? Number(item.fontSize) || 24 : undefined,
          fontFamily: typeof item.fontFamily === 'string' ? item.fontFamily : 'sans-serif',
          fontWeight: item.fontWeight === 'bold' ? 'bold' : 'normal',
          fontStyle: item.fontStyle === 'italic' ? 'italic' : 'normal',
          textAlign:
            item.textAlign === 'middle' || item.textAlign === 'end' ? item.textAlign : 'start',
          x2: item.x2 !== undefined ? Number(item.x2) : undefined,
          y2: item.y2 !== undefined ? Number(item.y2) : undefined,
          strokeWidth: item.strokeWidth !== undefined ? Number(item.strokeWidth) || 4 : undefined,
          children,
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
        // フォールバックへ
      }
    }

    const attrGroups = Array.from(doc.querySelectorAll('g[data-from-id][data-to-id]'));
    if (attrGroups.length > 0) {
      const rawFromAttrs = attrGroups.map((el) => {
        const pathEl = el.querySelector('path');
        const textEl = el.querySelector('text');
        return {
          id: el.getAttribute('data-connector-id') || crypto.randomUUID(),
          fromId: el.getAttribute('data-from-id') || '',
          toId: el.getAttribute('data-to-id') || '',
          lineType: el.getAttribute('data-line-type') || 'curve',
          anchorMode: el.getAttribute('data-anchor-mode') || 'edge',
          startEdgeEndType: el.getAttribute('data-start-edge') || 'none',
          endEdgeEndType: el.getAttribute('data-end-edge') || 'arrow',
          stroke: pathEl?.getAttribute('stroke') || '#64748b',
          strokeWidth: Number(pathEl?.getAttribute('stroke-width')) || 2,
          opacity: el.getAttribute('opacity') ? Number(el.getAttribute('opacity')) : 1,
          label: textEl?.textContent || '',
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
    const firstNonDefsIdx = childElements.findIndex((el) => el.tagName.toLowerCase() !== 'defs');
    if (
      firstNonDefsIdx >= 0 &&
      childElements[firstNonDefsIdx].tagName.toLowerCase() === 'rect'
    ) {
      const firstRect = childElements[firstNonDefsIdx];
      const rx = num(firstRect, 'x', 0);
      const ry = num(firstRect, 'y', 0);
      const rw = num(firstRect, 'width', 0);
      const rh = num(firstRect, 'height', 0);
      if (rx === 0 && ry === 0 && rw >= CANVAS_WIDTH && rh >= CANVAS_HEIGHT) {
        detectedBg = firstRect.getAttribute('fill') || undefined;
      }
    }

    const studioMetaMatch = svgText.match(/<!--\s*svg-studio-meta:\s*([\s\S]*?)\s*-->/);
    if (studioMetaMatch && studioMetaMatch[1]) {
      try {
        const parsedMeta = JSON.parse(studioMetaMatch[1]);
        if (parsedMeta && Array.isArray(parsedMeta.shapes)) {
          const idMap = new Map<string, string>();
          const importedShapes = normalizeJsonShapes(parsedMeta.shapes, idMap);
          const importedConnectors = Array.isArray(parsedMeta.connectors)
            ? normalizeConnectorsList(parsedMeta.connectors, idMap)
            : [];
          return {
            importedShapes,
            importedConnectors,
            importedBg: detectedBg,
          };
        }
      } catch {
        // メタ解析失敗時はDOMパースへフォールバック
      }
    }

    const shapeIdMap = new Map<string, string>();
    const registerShapeId = (el: Element, newId: string) => {
      const origId = el.getAttribute('data-shape-id') || el.getAttribute('id');
      if (origId) {
        shapeIdMap.set(origId, newId);
      }
    };

    const parseChildren = (parent: Element, bgRectEl?: Element): Shape[] => {
      const list: Shape[] = [];
      const childrenArr = Array.from(parent.children);

      for (let idx = 0; idx < childrenArr.length; idx++) {
        const child = childrenArr[idx];
        if (child === bgRectEl) continue;
        const tag = child.tagName.toLowerCase();
        if (tag === 'defs') continue;
        if (child.hasAttribute('data-from-id') && child.hasAttribute('data-to-id')) continue;

        const id = crypto.randomUUID();
        const nextChild = childrenArr[idx + 1];
        const hasDoubleInnerFollower =
          child.getAttribute('data-border-style') === 'double' &&
          nextChild &&
          nextChild.tagName.toLowerCase() === tag &&
          nextChild.getAttribute('fill') === 'none' &&
          !nextChild.hasAttribute('data-shape-id');
        const op = child.getAttribute('opacity') ? Math.max(0.1, Math.min(1, num(child, 'opacity', 1))) : 1;

        if (tag === 'rect') {
          registerShapeId(child, id);
          const x = num(child, 'x', 0);
          const y = num(child, 'y', 0);
          const width = Math.max(MIN_SIZE, num(child, 'width', 120));
          const height = Math.max(MIN_SIZE, num(child, 'height', 80));
          const rx = Math.max(0, num(child, 'rx', 0));
          const rawFill = child.getAttribute('fill') || '#3b82f6';
          const fill = rawFill.startsWith('url(') ? '#3b82f6' : rawFill;
          const border = parseBorderStyleFromSvg(child);
          list.push({
            id,
            type: 'rect',
            x,
            y,
            width,
            height,
            cornerRadius: rx,
            opacity: op,
            fill,
            ...border,
          });
          if (hasDoubleInnerFollower) idx++;
        } else if (tag === 'ellipse') {
          registerShapeId(child, id);
          const cx = num(child, 'cx', 100);
          const cy = num(child, 'cy', 100);
          const rx = Math.max(5, num(child, 'rx', 60));
          const ry = Math.max(5, num(child, 'ry', 40));
          const rawFill = child.getAttribute('fill') || '#ef4444';
          const fill = rawFill.startsWith('url(') ? '#ef4444' : rawFill;
          const border = parseBorderStyleFromSvg(child);
          list.push({
            id,
            type: 'ellipse',
            x: cx - rx,
            y: cy - ry,
            width: rx * 2,
            height: ry * 2,
            opacity: op,
            fill,
            ...border,
          });
          if (hasDoubleInnerFollower) idx++;
        } else if (tag === 'circle') {
          registerShapeId(child, id);
          const cx = num(child, 'cx', 100);
          const cy = num(child, 'cy', 100);
          const r = Math.max(5, num(child, 'r', 40));
          const rawFill = child.getAttribute('fill') || '#ef4444';
          const fill = rawFill.startsWith('url(') ? '#ef4444' : rawFill;
          const border = parseBorderStyleFromSvg(child);
          list.push({
            id,
            type: 'ellipse',
            x: cx - r,
            y: cy - r,
            width: r * 2,
            height: r * 2,
            opacity: op,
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
            const rawFill = child.getAttribute('fill') || '#8b5cf6';
            const fill = rawFill.startsWith('url(') ? '#8b5cf6' : rawFill;
            const border = parseBorderStyleFromSvg(child);
            list.push({
              id,
              type: 'diamond',
              x: minX,
              y: minY,
              width: Math.max(MIN_SIZE, maxX - minX),
              height: Math.max(MIN_SIZE, maxY - minY),
              opacity: op,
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
            opacity: op,
            fill,
            strokeWidth,
          });
        } else if (tag === 'text') {
          const x = num(child, 'x', 50);
          const y = num(child, 'y', 50);
          const text = child.textContent || '';
          const fontSize = Math.max(8, num(child, 'font-size', 24));
          const fill = child.getAttribute('fill') || '#111827';
          const anchor = child.getAttribute('text-anchor');
          const baseline = child.getAttribute('dominant-baseline');

          const prevShape = list[list.length - 1];
          if (
            prevShape &&
            (prevShape.type === 'rect' || prevShape.type === 'ellipse' || prevShape.type === 'diamond') &&
            (child.hasAttribute('data-node-label-for') ||
              (anchor === 'middle' &&
                baseline === 'central' &&
                x >= prevShape.x &&
                x <= prevShape.x + prevShape.width &&
                y >= prevShape.y &&
                y <= prevShape.y + prevShape.height))
          ) {
            prevShape.label = text;
            prevShape.labelColor = fill;
            prevShape.labelFontSize = fontSize;
            prevShape.labelFontWeight = child.getAttribute('font-weight') === 'bold' ? 'bold' : 'normal';
            prevShape.autoFitLabel = true;
            continue;
          }

          registerShapeId(child, id);
          const fontFamily = child.getAttribute('font-family') || 'sans-serif';
          const fontWeight = child.getAttribute('font-weight') === 'bold' ? 'bold' : 'normal';
          const fontStyle = child.getAttribute('font-style') === 'italic' ? 'italic' : 'normal';
          const textAlign: TextAlignType =
            anchor === 'middle' || anchor === 'end' ? anchor : 'start';
          const border = parseBorderStyleFromSvg(child);
          list.push({
            id,
            type: 'text',
            x,
            y,
            width: 0,
            height: 0,
            opacity: op,
            fill,
            text,
            fontSize,
            fontFamily,
            fontWeight,
            fontStyle,
            textAlign,
            ...border,
          });
        } else if (tag === 'g') {
          if (child.getAttribute('data-shape-type') === 'lane') {
            const rects = child.querySelectorAll('rect');
            const textEl = child.querySelector('text');
            const outerRect = rects[0];
            const headerRect = rects[1];
            if (outerRect) {
              registerShapeId(child, id);
              list.push({
                id,
                type: 'lane',
                x: num(outerRect, 'x', 40),
                y: num(outerRect, 'y', 40),
                width: Math.max(120, num(outerRect, 'width', 580)),
                height: Math.max(LANE_HEADER_HEIGHT, num(outerRect, 'height', 150)),
                expandedHeight: Math.max(120, num(outerRect, 'height', 150)),
                collapsed: false,
                fill: headerRect?.getAttribute('fill') || '#3b82f6',
                opacity: op,
                cornerRadius: num(outerRect, 'rx', 10),
                borderEnabled: true,
                borderStyle: 'solid',
                borderColor: outerRect.getAttribute('stroke') || '#3b82f6',
                borderWidth: num(outerRect, 'stroke-width', 1.5),
                label: textEl?.textContent || 'スイムレーン',
                labelColor: textEl?.getAttribute('fill') || '#ffffff',
                labelFontSize: num(textEl || outerRect, 'font-size', 13),
                labelFontWeight: 'bold',
              });
              continue;
            }
          }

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
          const borderSourceEl = hasDoubleGroupOverlay
            ? secondLastChild
            : hasSingleGroupOverlay
              ? lastChild
              : undefined;

          const subParent =
            overlayCount > 0
              ? (() => {
                  const clone = child.cloneNode(false) as Element;
                  directChildElements
                    .slice(0, -overlayCount)
                    .forEach((el) => clone.appendChild(el.cloneNode(true)));
                  return clone;
                })()
              : child;

          const groupChildren = parseChildren(subParent);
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
              opacity: op,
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

    const bgRectEl = detectedBg && firstNonDefsIdx >= 0 ? childElements[firstNonDefsIdx] : undefined;
    const importedShapes = parseChildren(svgEl, bgRectEl);
    const importedConnectors = extractConnectorsFromSvg(svgText, doc, shapeIdMap);

    return {
      importedShapes,
      importedConnectors,
      importedBg: detectedBg,
    };
  };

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

      pushHistory();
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

  const copySvgCodeToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(generateSvgCode());
      notify('SVGコードをクリップボードにコピーしました');
    } catch {
      notify('クリップボードへのコピーに失敗しました');
    }
  };

  const hasRemovableTarget = () => selectedIds().length > 0 || Boolean(selectedConnectorId());

  const toolBtnStyle = (active = false, disabled = false): Record<string, string> => {
    const t = theme();
    return {
      display: 'inline-flex',
      'align-items': 'center',
      gap: '5px',
      padding: '6px 10px',
      'font-size': '12px',
      'font-weight': active ? '600' : '500',
      'border-radius': '7px',
      border: active ? `1px solid ${t.activeBorder}` : `1px solid ${t.border}`,
      'background-color': disabled ? t.surfaceAlt : active ? t.activeBg : t.surface,
      color: disabled ? t.textSubtle : active ? t.activeText : t.text,
      cursor: disabled ? 'not-allowed' : 'pointer',
      'box-shadow': disabled ? 'none' : '0 1px 2px rgba(0, 0, 0, 0.08)',
      transition: 'all 0.15s ease',
      'white-space': 'nowrap',
    };
  };

  const sectionCardStyle = (): Record<string, string> => {
    const t = theme();
    return {
      display: 'flex',
      'flex-direction': 'column',
      gap: '10px',
      padding: '12px',
      'background-color': t.surface,
      border: `1px solid ${t.border}`,
      'border-radius': '10px',
      'box-shadow': '0 1px 2px rgba(0, 0, 0, 0.08)',
    };
  };

  const sectionTitleStyle = (): Record<string, string> => ({
    'font-size': '11px',
    'font-weight': '700',
    'letter-spacing': '0.05em',
    color: theme().textMuted,
    'text-transform': 'uppercase',
  });

  const inputStyle = (): Record<string, string> => {
    const t = theme();
    return {
      padding: '5px 8px',
      'font-size': '12px',
      border: `1px solid ${t.inputBorder}`,
      'border-radius': '6px',
      'background-color': t.inputBg,
      color: t.text,
      outline: 'none',
      width: '100%',
      'min-width': '0',
      'box-sizing': 'border-box',
    };
  };

  const renderColorPalette = (currentColor: string, onSelect: (hex: string) => void) => (
    <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '5px', 'align-items': 'center' }}>
      <For each={COLOR_SWATCHES}>
        {(hex) => {
          const isMatch = () => currentColor.toLowerCase() === hex.toLowerCase();
          return (
            <button
              type="button"
              onClick={() => onSelect(hex)}
              title={hex}
              style={{
                width: '20px',
                height: '20px',
                'border-radius': '5px',
                'background-color': hex,
                border: isMatch()
                  ? '2px solid #3b82f6'
                  : hex === '#ffffff'
                    ? '1px solid #cbd5e1'
                    : '1px solid rgba(148,163,184,0.35)',
                cursor: 'pointer',
                padding: '0',
                'box-shadow': isMatch() ? '0 0 0 2px rgba(59,130,246,0.35)' : 'none',
              }}
            />
          );
        }}
      </For>
      <label
        title="カスタムカラー"
        style={{
          display: 'inline-flex',
          'align-items': 'center',
          gap: '4px',
          'margin-left': 'auto',
          'font-size': '11px',
          color: theme().textMuted,
          cursor: 'pointer',
        }}
      >
        <input
          type="color"
          value={currentColor}
          onInput={(e) => onSelect(e.currentTarget.value)}
          style={{
            width: '24px',
            height: '22px',
            border: `1px solid ${theme().inputBorder}`,
            'border-radius': '5px',
            padding: '0',
            cursor: 'pointer',
            background: 'none',
          }}
        />
      </label>
    </div>
  );

  const renderNodeLabelControls = (shape: Shape) => {
    if (
      shape.type !== 'rect' &&
      shape.type !== 'ellipse' &&
      shape.type !== 'diamond' &&
      shape.type !== 'lane'
    ) {
      return null;
    }
    const t = theme();
    return (
      <div style={sectionCardStyle()}>
        <div style={{ display: 'flex', 'justify-content': 'space-between', 'align-items': 'center' }}>
          <span style={sectionTitleStyle()}>
            {shape.type === 'lane' ? 'レーンタイトル' : '図形ラベル (Node Text)'}
          </span>
          <Show when={shape.type !== 'lane'}>
            <label
              style={{
                display: 'inline-flex',
                'align-items': 'center',
                gap: '4px',
                'font-size': '11px',
                color: shape.autoFitLabel ? '#3b82f6' : t.textMuted,
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={Boolean(shape.autoFitLabel)}
                onChange={(e) => updateShape(shape.id, { autoFitLabel: e.currentTarget.checked }, true)}
              />
              自動フィット
            </label>
          </Show>
        </div>

        <input
          type="text"
          style={inputStyle()}
          placeholder="ラベルを入力"
          value={shape.label || ''}
          onInput={(e) => updateShape(shape.id, { label: e.currentTarget.value })}
        />

        <div style={{ display: 'grid', 'grid-template-columns': '1fr 1fr', gap: '8px', 'align-items': 'center' }}>
          <label style={{ display: 'flex', 'align-items': 'center', justifyContent: 'space-between', 'font-size': '12px', color: t.textMuted }}>
            <span>文字色</span>
            <input
              type="color"
              value={shape.labelColor || '#ffffff'}
              onInput={(e) => updateShape(shape.id, { labelColor: e.currentTarget.value })}
              style={{ width: '28px', height: '22px', border: `1px solid ${t.inputBorder}`, 'border-radius': '4px', padding: 0 }}
            />
          </label>
          <label style={{ display: 'flex', 'align-items': 'center', gap: '6px', 'font-size': '12px', color: t.textMuted }}>
            <span>サイズ</span>
            <input
              type="number"
              min="8"
              max="64"
              style={inputStyle()}
              value={shape.labelFontSize ?? 14}
              onInput={(e) =>
                updateShape(shape.id, { labelFontSize: Math.max(8, Number(e.currentTarget.value) || 14) })
              }
            />
          </label>
        </div>

        <Show when={shape.type === 'lane'}>
          <button
            type="button"
            onClick={() => toggleLaneCollapse(shape.id)}
            style={{ ...toolBtnStyle(Boolean(shape.collapsed)), 'justify-content': 'center' }}
          >
            {shape.collapsed ? '▸ レーンを展開する' : '▾ レーンを折りたたむ'}
          </button>
        </Show>
      </div>
    );
  };

  const renderShapeFillControls = (shape: Shape) => {
    const t = theme();
    const isGradient = () => shape.fillType === 'gradient';
    const endColor = () => shape.gradientEndColor || DEFAULT_GRADIENT_END;
    const angle = () => shape.gradientAngle ?? DEFAULT_GRADIENT_ANGLE;

    return (
      <div style={sectionCardStyle()}>
        <div style={{ display: 'flex', 'justify-content': 'space-between', 'align-items': 'center' }}>
          <span style={sectionTitleStyle()}>
            {shape.type === 'line'
              ? 'ストロークカラー'
              : shape.type === 'lane'
                ? 'レーンテーマ色'
                : '塗りつぶし (Fill)'}
          </span>
          <Show when={shape.type !== 'line' && shape.type !== 'text' && shape.type !== 'lane'}>
            <div
              style={{
                display: 'inline-flex',
                'background-color': t.surfaceAlt,
                padding: '2px',
                'border-radius': '6px',
                border: `1px solid ${t.border}`,
              }}
            >
              <button
                type="button"
                onClick={() => updateShape(shape.id, { fillType: 'solid' }, true)}
                style={{
                  padding: '2px 8px',
                  'font-size': '11px',
                  'font-weight': '600',
                  border: 'none',
                  'border-radius': '5px',
                  'background-color': !isGradient() ? t.surface : 'transparent',
                  color: !isGradient() ? t.text : t.textMuted,
                  'box-shadow': !isGradient() ? '0 1px 2px rgba(0,0,0,0.12)' : 'none',
                  cursor: 'pointer',
                }}
              >
                単色
              </button>
              <button
                type="button"
                onClick={() =>
                  updateShape(
                    shape.id,
                    {
                      fillType: 'gradient',
                      gradientEndColor: endColor(),
                      gradientAngle: angle(),
                    },
                    true
                  )
                }
                style={{
                  padding: '2px 8px',
                  'font-size': '11px',
                  'font-weight': '600',
                  border: 'none',
                  'border-radius': '5px',
                  'background-color': isGradient() ? t.surface : 'transparent',
                  color: isGradient() ? t.text : t.textMuted,
                  'box-shadow': isGradient() ? '0 1px 2px rgba(0,0,0,0.12)' : 'none',
                  cursor: 'pointer',
                }}
              >
                グラデーション
              </button>
            </div>
          </Show>
        </div>

        <div>
          <div style={{ 'font-size': '11px', color: t.textMuted, 'margin-bottom': '4px' }}>
            {isGradient() ? '開始色' : 'カラー'}
          </div>
          {renderColorPalette(shape.fill, (hex) =>
            updateShape(
              shape.id,
              shape.type === 'lane' ? { fill: hex, borderColor: hex } : { fill: hex }
            )
          )}
        </div>

        <Show when={isGradient() && shape.type !== 'line' && shape.type !== 'text' && shape.type !== 'lane'}>
          <div>
            <div style={{ 'font-size': '11px', color: t.textMuted, 'margin-bottom': '4px' }}>終了色</div>
            {renderColorPalette(endColor(), (hex) =>
              updateShape(shape.id, { gradientEndColor: hex })
            )}
          </div>
          <label style={{ display: 'flex', 'align-items': 'center', gap: '8px', 'font-size': '12px', color: t.textSubtle }}>
            <span>角度</span>
            <input
              type="range"
              min="0"
              max="360"
              step="15"
              value={angle()}
              onInput={(e) =>
                updateShape(shape.id, { gradientAngle: Number(e.currentTarget.value) })
              }
              style={{ flex: 1 }}
            />
            <span style={{ 'min-width': '34px', 'text-align': 'right', 'font-variant-numeric': 'tabular-nums', color: t.text }}>
              {angle()}°
            </span>
          </label>
        </Show>
      </div>
    );
  };

  const renderShapeBorderControls = (shape: Shape) => {
    const t = theme();
    const enabled = () => Boolean(shape.borderEnabled);
    const styleVal = () => shape.borderStyle || DEFAULT_BORDER_STYLE;
    const colorVal = () => shape.borderColor || DEFAULT_BORDER_COLOR;
    const widthVal = () => shape.borderWidth ?? DEFAULT_BORDER_WIDTH;

    const styleChoices: { value: ShapeBorderStyle; label: string }[] = [
      { value: 'solid', label: '実線' },
      { value: 'dashed', label: '破線' },
      { value: 'dotted', label: '点線' },
      { value: 'double', label: '二重線' },
    ];

    return (
      <div style={sectionCardStyle()}>
        <div style={{ display: 'flex', 'justify-content': 'space-between', 'align-items': 'center' }}>
          <span style={sectionTitleStyle()}>枠線 (Border)</span>
          <label
            style={{
              display: 'inline-flex',
              'align-items': 'center',
              gap: '6px',
              'font-size': '12px',
              'font-weight': '600',
              color: enabled() ? '#3b82f6' : t.textMuted,
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={enabled()}
              onChange={(e) => {
                const isOn = e.currentTarget.checked;
                updateShape(
                  shape.id,
                  {
                    borderEnabled: isOn,
                    borderStyle: styleVal(),
                    borderColor: colorVal(),
                    borderWidth: widthVal(),
                  },
                  true
                );
              }}
            />
            {enabled() ? 'あり' : 'なし'}
          </label>
        </div>

        <Show when={enabled()}>
          <div>
            <div style={{ 'font-size': '11px', color: t.textMuted, 'margin-bottom': '4px' }}>線種</div>
            <div
              style={{
                display: 'grid',
                'grid-template-columns': 'repeat(4, 1fr)',
                gap: '4px',
                'background-color': t.surfaceAlt,
                padding: '3px',
                'border-radius': '7px',
                border: `1px solid ${t.border}`,
              }}
            >
              <For each={styleChoices}>
                {(item) => {
                  const active = () => styleVal() === item.value;
                  return (
                    <button
                      type="button"
                      onClick={() => updateShape(shape.id, { borderStyle: item.value }, true)}
                      style={{
                        padding: '4px 2px',
                        'font-size': '11px',
                        'font-weight': active() ? '700' : '500',
                        border: 'none',
                        'border-radius': '5px',
                        'background-color': active() ? t.surface : 'transparent',
                        color: active() ? t.activeText : t.textMuted,
                        'box-shadow': active() ? '0 1px 2px rgba(0,0,0,0.12)' : 'none',
                        cursor: 'pointer',
                      }}
                    >
                      {item.label}
                    </button>
                  );
                }}
              </For>
            </div>
          </div>

          <div>
            <div style={{ 'font-size': '11px', color: t.textMuted, 'margin-bottom': '4px' }}>枠線カラー</div>
            {renderColorPalette(colorVal(), (hex) =>
              updateShape(shape.id, { borderColor: hex })
            )}
          </div>

          <label style={{ display: 'flex', 'align-items': 'center', gap: '8px', 'font-size': '12px', color: t.textSubtle }}>
            <span>太さ</span>
            <input
              type="range"
              min="1"
              max="16"
              value={widthVal()}
              onInput={(e) =>
                updateShape(shape.id, {
                  borderWidth: Math.max(1, Number(e.currentTarget.value) || DEFAULT_BORDER_WIDTH),
                })
              }
              style={{ flex: 1 }}
            />
            <span style={{ 'min-width': '34px', 'text-align': 'right', 'font-variant-numeric': 'tabular-nums', color: t.text }}>
              {widthVal()}px
            </span>
          </label>
        </Show>
      </div>
    );
  };

  const renderShapeEffectsControls = (shape: Shape) => {
    const t = theme();
    const opacityPct = () => Math.round((shape.opacity ?? 1) * 100);
    const hasShadow = () => Boolean(shape.shadowEnabled);
    const shadowBlur = () => shape.shadowBlur ?? DEFAULT_SHADOW_BLUR;
    const shadowOffsetY = () => shape.shadowOffsetY ?? DEFAULT_SHADOW_OFFSET_Y;
    const shadowColor = () => shape.shadowColor || DEFAULT_SHADOW_COLOR;

    return (
      <div style={sectionCardStyle()}>
        <span style={sectionTitleStyle()}>スタイル・エフェクト</span>

        <label style={{ display: 'flex', 'align-items': 'center', gap: '8px', 'font-size': '12px', color: t.textSubtle }}>
          <span>不透明度</span>
          <input
            type="range"
            min="10"
            max="100"
            step="5"
            value={opacityPct()}
            onInput={(e) =>
              updateShape(shape.id, { opacity: Number(e.currentTarget.value) / 100 })
            }
            style={{ flex: 1 }}
          />
          <span style={{ 'min-width': '36px', 'text-align': 'right', 'font-variant-numeric': 'tabular-nums', color: t.text }}>
            {opacityPct()}%
          </span>
        </label>

        <Show when={shape.type === 'rect' || shape.type === 'lane'}>
          <label style={{ display: 'flex', 'align-items': 'center', gap: '8px', 'font-size': '12px', color: t.textSubtle }}>
            <span>角丸</span>
            <input
              type="range"
              min="0"
              max="60"
              value={shape.cornerRadius ?? 0}
              onInput={(e) =>
                updateShape(shape.id, { cornerRadius: Math.max(0, Number(e.currentTarget.value) || 0) })
              }
              style={{ flex: 1 }}
            />
            <span style={{ 'min-width': '36px', 'text-align': 'right', 'font-variant-numeric': 'tabular-nums', color: t.text }}>
              {shape.cornerRadius ?? 0}px
            </span>
          </label>
        </Show>

        <div style={{ 'border-top': `1px solid ${t.border}`, 'padding-top': '8px' }}>
          <div style={{ display: 'flex', 'justify-content': 'space-between', 'align-items': 'center' }}>
            <span style={{ 'font-size': '12px', 'font-weight': '600', color: t.text }}>
              ドロップシャドウ
            </span>
            <label
              style={{
                display: 'inline-flex',
                'align-items': 'center',
                gap: '5px',
                'font-size': '12px',
                color: hasShadow() ? '#3b82f6' : t.textMuted,
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={hasShadow()}
                onChange={(e) =>
                  updateShape(
                    shape.id,
                    {
                      shadowEnabled: e.currentTarget.checked,
                      shadowColor: shadowColor(),
                      shadowBlur: shadowBlur(),
                      shadowOffsetX: shape.shadowOffsetX ?? DEFAULT_SHADOW_OFFSET_X,
                      shadowOffsetY: shadowOffsetY(),
                    },
                    true
                  )
                }
              />
              {hasShadow() ? 'ON' : 'OFF'}
            </label>
          </div>

          <Show when={hasShadow()}>
            <div style={{ display: 'flex', 'flex-direction': 'column', gap: '6px', 'margin-top': '8px' }}>
              <label style={{ display: 'flex', 'align-items': 'center', gap: '8px', 'font-size': '12px', color: t.textMuted }}>
                <span>ぼかし</span>
                <input
                  type="range"
                  min="0"
                  max="24"
                  value={shadowBlur()}
                  onInput={(e) =>
                    updateShape(shape.id, { shadowBlur: Number(e.currentTarget.value) })
                  }
                  style={{ flex: 1 }}
                />
                <span style={{ 'min-width': '34px', 'text-align': 'right', color: t.text }}>{shadowBlur()}px</span>
              </label>

              <label style={{ display: 'flex', 'align-items': 'center', gap: '8px', 'font-size': '12px', color: t.textMuted }}>
                <span>縦ずれ</span>
                <input
                  type="range"
                  min="-16"
                  max="24"
                  value={shadowOffsetY()}
                  onInput={(e) =>
                    updateShape(shape.id, { shadowOffsetY: Number(e.currentTarget.value) })
                  }
                  style={{ flex: 1 }}
                />
                <span style={{ 'min-width': '34px', 'text-align': 'right', color: t.text }}>{shadowOffsetY()}px</span>
              </label>

              <div style={{ display: 'flex', 'align-items': 'center', 'justify-content': 'space-between', 'font-size': '12px', color: t.textMuted }}>
                <span>影の色</span>
                <input
                  type="color"
                  value={shadowColor()}
                  onInput={(e) => updateShape(shape.id, { shadowColor: e.currentTarget.value })}
                  style={{ width: '28px', height: '22px', border: `1px solid ${t.inputBorder}`, 'border-radius': '4px', padding: 0 }}
                />
              </div>
            </div>
          </Show>
        </div>
      </div>
    );
  };

  const renderNodeLabelOverlay = (shape: Shape) => {
    if (!shape.label || (shape.type !== 'rect' && shape.type !== 'ellipse' && shape.type !== 'diamond')) {
      return null;
    }
    const cx = shape.x + shape.width / 2;
    const cy = shape.y + shape.height / 2;
    const fs = getEffectiveLabelFontSize(shape);
    return (
      <text
        x={cx}
        y={cy}
        fill={shape.labelColor || '#ffffff'}
        font-size={fs}
        font-weight={shape.labelFontWeight || 'bold'}
        text-anchor="middle"
        dominant-baseline="central"
        style={{ 'pointer-events': 'none', 'user-select': 'none' }}
      >
        {shape.label}
      </text>
    );
  };

  const editingShape = () => {
    const eid = editingShapeId();
    if (!eid) return null;
    return shapes().find((s) => s.id === eid) || null;
  };

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        height: '100vh',
        'min-height': '640px',
        'font-family': "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans JP', sans-serif",
        'background-color': theme().appBg,
        color: theme().text,
        overflow: 'hidden',
        transition: 'background-color 0.18s ease, color 0.18s ease',
      }}
    >
      {/* トップヘッダー・ツールバー */}
      <header
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
          gap: '10px',
          padding: '10px 16px',
          'background-color': theme().surface,
          'border-bottom': `1px solid ${theme().border}`,
          'box-shadow': '0 1px 3px rgba(0, 0, 0, 0.08)',
          'flex-wrap': 'wrap',
          'z-index': 10,
        }}
      >
        <div style={{ display: 'flex', 'align-items': 'center', gap: '10px' }}>
          <div
            style={{
              width: '30px',
              height: '30px',
              'border-radius': '8px',
              background: 'linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)',
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              color: '#ffffff',
              'font-weight': '800',
              'font-size': '14px',
              'box-shadow': '0 2px 6px rgba(59, 130, 246, 0.35)',
            }}
          >
            D
          </div>
          <div>
            <div style={{ 'font-size': '14px', 'font-weight': '700', 'line-height': '1.2' }}>
              SVG &amp; Diagram Studio
            </div>
            <div style={{ 'font-size': '11px', color: theme().textMuted }}>
              図形・スイムレーン・フローチャート作図エディタ
            </div>
          </div>
        </div>

        {/* 図形追加＆ダイアグラムツール群 */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '6px',
            padding: '4px',
            'background-color': theme().surfaceAlt,
            border: `1px solid ${theme().border}`,
            'border-radius': '9px',
            'flex-wrap': 'wrap',
          }}
        >
          <button style={toolBtnStyle()} onClick={() => addShape('rect')} title="長方形を追加">
            <span style={{ color: '#10b981', 'font-weight': '700' }}>▭</span> 長方形
          </button>
          <button style={toolBtnStyle()} onClick={() => addShape('ellipse')} title="楕円を追加">
            <span style={{ color: '#f59e0b', 'font-weight': '700' }}>◯</span> 楕円
          </button>
          <button style={toolBtnStyle()} onClick={() => addShape('diamond')} title="ひし形を追加">
            <span style={{ color: '#8b5cf6', 'font-weight': '700' }}>◇</span> ひし形
          </button>
          <button style={toolBtnStyle()} onClick={() => addShape('line')} title="線分を追加">
            <span style={{ color: '#06b6d4', 'font-weight': '700' }}>╱</span> 線分
          </button>
          <button style={toolBtnStyle()} onClick={() => addShape('text')} title="テキストを追加">
            <span style={{ 'font-weight': '700' }}>T</span> テキスト
          </button>
          <button style={toolBtnStyle()} onClick={() => addShape('lane')} title="スイムレーン領域を追加">
            <span style={{ color: '#3b82f6', 'font-weight': '700' }}>▤</span> レーン
          </button>

          <div style={{ width: '1px', height: '20px', 'background-color': theme().borderStrong, margin: '0 2px' }} />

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
            style={toolBtnStyle(connectMode())}
          >
            <span>☍</span> {connectMode() ? '接続キャンセル' : 'コネクタ接続'}
          </button>

          <Show when={selectedIds().length === 2}>
            <button type="button" onClick={connectSelectedTwoShapes} style={toolBtnStyle(true)}>
              2要素を接続
            </button>
          </Show>

          <Show
            when={
              singleSelectedShape() &&
              singleSelectedShape()!.type !== 'line' &&
              singleSelectedShape()!.type !== 'lane'
            }
          >
            <button
              type="button"
              onClick={() => addConnectedNodeFromSelected('right')}
              style={toolBtnStyle()}
              title="右側に接続済みノードを追加"
            >
              +右ノード
            </button>
            <button
              type="button"
              onClick={() => addConnectedNodeFromSelected('down')}
              style={toolBtnStyle()}
              title="下側に接続済みノードを追加"
            >
              +下ノード
            </button>
          </Show>

          <div style={{ width: '1px', height: '20px', 'background-color': theme().borderStrong, margin: '0 2px' }} />

          <select
            value={presetType()}
            onChange={(e) => setPresetType(e.currentTarget.value as DiagramPresetType)}
            style={{
              ...inputStyle(),
              width: '108px',
              'min-width': '0',
              'max-width': '108px',
              'flex-shrink': '0',
            }}
            title="ダイアグラムテンプレート種別"
          >
            <option value="flowchart">フロー</option>
            <option value="swimlane">レーン</option>
            <option value="sequence">シーケンス</option>
            <option value="mindmap">マインド</option>
          </select>
          <button
            type="button"
            onClick={() => applyDiagramPreset(presetType())}
            style={toolBtnStyle()}
            title="テンプレートをキャンバスに展開"
          >
            テンプレ挿入
          </button>
        </div>

        {/* 入出力・テーマ・コード表示アクション */}
        <div style={{ display: 'flex', 'align-items': 'center', gap: '6px', 'flex-wrap': 'wrap' }}>
          <button
            type="button"
            style={toolBtnStyle(darkMode())}
            onClick={toggleDarkMode}
            title="ライト/ダークモード切り替え"
          >
            <span>{darkMode() ? '☀' : '☾'}</span>
            {darkMode() ? 'ライト' : 'ダーク'}
          </button>
          <button style={toolBtnStyle()} onClick={exportSvgFile}>
            SVG保存
          </button>
          <button style={toolBtnStyle()} onClick={exportPngFile}>
            PNG保存
          </button>
          <button style={toolBtnStyle()} onClick={exportJsonFile}>
            JSON保存
          </button>
          <button style={toolBtnStyle()} onClick={() => fileInputRef?.click()}>
            読込
          </button>
          <button
            style={{
              ...toolBtnStyle(showSvgModal()),
              ...(showSvgModal()
                ? {
                    'background-color': '#3b82f6',
                    color: '#ffffff',
                    border: '1px solid #3b82f6',
                  }
                : {}),
            }}
            onClick={() => setShowSvgModal((v) => !v)}
          >
            {'</>'} SVGコード
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".svg,.json,image/svg+xml,application/json"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
        </div>
      </header>

      {/* サブツールバー（履歴・編集・整列・レイヤー・グリッド・ズーム・背景） */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
          gap: '10px',
          padding: '7px 16px',
          'background-color': theme().surfaceAlt,
          'border-bottom': `1px solid ${theme().border}`,
          'font-size': '12px',
          'flex-wrap': 'wrap',
        }}
      >
        <div style={{ display: 'flex', 'align-items': 'center', gap: '6px', 'flex-wrap': 'wrap' }}>
          <button
            style={toolBtnStyle(false, undoStack().length === 0)}
            onClick={undo}
            disabled={undoStack().length === 0}
            title="元に戻す (Ctrl/Cmd+Z)"
          >
            ↶ 戻す ({undoStack().length})
          </button>
          <button
            style={toolBtnStyle(false, redoStack().length === 0)}
            onClick={redo}
            disabled={redoStack().length === 0}
            title="やり直す (Ctrl/Cmd+Shift+Z)"
          >
            ↷ やり直し ({redoStack().length})
          </button>

          <span style={{ color: theme().borderStrong }}>|</span>

          <button
            style={toolBtnStyle(false, selectedIds().length === 0)}
            onClick={copySelected}
            disabled={selectedIds().length === 0}
          >
            コピー
          </button>
          <button
            style={toolBtnStyle(false, clipboardShapes().length === 0)}
            onClick={pasteShapes}
            disabled={clipboardShapes().length === 0}
          >
            ペースト ({clipboardShapes().length})
          </button>

          <span style={{ color: theme().borderStrong }}>|</span>

          <button
            style={toolBtnStyle(selectedIds().length >= 2, selectedIds().length < 2)}
            onClick={groupSelected}
            disabled={selectedIds().length < 2}
          >
            グループ化
          </button>
          <button
            style={toolBtnStyle(hasSelectedGroup(), !hasSelectedGroup())}
            onClick={ungroupSelected}
            disabled={!hasSelectedGroup()}
          >
            解除
          </button>

          <span style={{ color: theme().borderStrong }}>|</span>

          <button
            style={toolBtnStyle(false, selectedIds().length === 0)}
            onClick={() => moveOrder('front')}
            disabled={selectedIds().length === 0}
            title="最前面へ"
          >
            最前面
          </button>
          <button
            style={toolBtnStyle(false, selectedIds().length === 0)}
            onClick={() => moveOrder('forward')}
            disabled={selectedIds().length === 0}
            title="前面へ"
          >
            前面
          </button>
          <button
            style={toolBtnStyle(false, selectedIds().length === 0)}
            onClick={() => moveOrder('backward')}
            disabled={selectedIds().length === 0}
            title="背面へ"
          >
            背面
          </button>
          <button
            style={toolBtnStyle(false, selectedIds().length === 0)}
            onClick={() => moveOrder('back')}
            disabled={selectedIds().length === 0}
            title="最背面へ"
          >
            最背面
          </button>
          <button
            style={toolBtnStyle()}
            onClick={bringSmallShapesToFront}
            title="小さい図形を前面に自動配置"
          >
            小図形を前へ
          </button>

          <span style={{ color: theme().borderStrong }}>|</span>

          <button
            style={{
              ...toolBtnStyle(false, !hasRemovableTarget()),
              color: hasRemovableTarget() ? '#ef4444' : theme().textSubtle,
              'border-color': hasRemovableTarget()
                ? darkMode()
                  ? '#7f1d1d'
                  : '#fecaca'
                : theme().border,
            }}
            onClick={removeSelected}
            disabled={!hasRemovableTarget()}
          >
            削除 ({selectedConnectorId() ? 1 : selectedIds().length})
          </button>
        </div>

        {/* 右側コントロール群（水平配置・ズーム表示維持） */}
        <div
          style={{
            display: 'flex',
            'flex-direction': 'row',
            'align-items': 'center',
            'flex-wrap': 'wrap',
            gap: '8px',
          }}
        >
          <button
            type="button"
            style={{ ...toolBtnStyle(snapEnabled()), 'flex-shrink': '0' }}
            onClick={() => setSnapEnabled((p) => !p)}
          >
            スナップ: {snapEnabled() ? 'ON' : 'OFF'}
          </button>

          <select
            value={gridSize()}
            onChange={(e) => setGridSize(Number(e.currentTarget.value) || 20)}
            style={{
              ...inputStyle(),
              width: 'auto',
              'min-width': '74px',
              'max-width': 'max-content',
              'flex-shrink': '0',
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
              display: 'inline-flex',
              'flex-direction': 'row',
              'align-items': 'center',
              'flex-shrink': '0',
              gap: '4px',
              'background-color': theme().surface,
              border: `1px solid ${theme().border}`,
              'border-radius': '7px',
              padding: '3px 8px',
            }}
          >
            <button
              type="button"
              onClick={zoomOut}
              disabled={zoom() <= MIN_ZOOM}
              title="ズームアウト"
              style={{
                border: 'none',
                background: 'none',
                cursor: zoom() <= MIN_ZOOM ? 'not-allowed' : 'pointer',
                'font-weight': '700',
                'font-size': '13px',
                padding: '0 4px',
                color: zoom() <= MIN_ZOOM ? theme().textSubtle : theme().text,
              }}
            >
              －
            </button>
            <span
              style={{
                'min-width': '42px',
                'text-align': 'center',
                'font-weight': '600',
                'font-size': '11px',
                color: theme().text,
              }}
            >
              {Math.round(zoom() * 100)}%
            </span>
            <button
              type="button"
              onClick={zoomIn}
              disabled={zoom() >= MAX_ZOOM}
              title="ズームイン"
              style={{
                border: 'none',
                background: 'none',
                cursor: zoom() >= MAX_ZOOM ? 'not-allowed' : 'pointer',
                'font-weight': '700',
                'font-size': '13px',
                padding: '0 4px',
                color: zoom() >= MAX_ZOOM ? theme().textSubtle : theme().text,
              }}
            >
              ＋
            </button>
            <button
              type="button"
              onClick={resetZoom}
              disabled={zoom() === 1}
              title="100%に戻す"
              style={{
                border: 'none',
                background: 'none',
                cursor: zoom() === 1 ? 'not-allowed' : 'pointer',
                'font-size': '11px',
                padding: '0 2px',
                color: zoom() === 1 ? theme().textSubtle : theme().textMuted,
              }}
            >
              100%
            </button>
          </div>

          <div
            style={{
              display: 'inline-flex',
              'flex-direction': 'row',
              'align-items': 'center',
              'flex-shrink': '0',
              gap: '4px',
            }}
          >
            <input
              type="color"
              value={canvasBg()}
              onInput={(e) => {
                pushHistory();
                setCanvasBg(e.currentTarget.value);
              }}
              title="キャンバス背景色"
              style={{
                width: '24px',
                height: '24px',
                border: `1px solid ${theme().inputBorder}`,
                'border-radius': '5px',
                padding: 0,
                cursor: 'pointer',
                'flex-shrink': '0',
              }}
            />
            <For each={BG_PRESETS}>
              {(preset) => (
                <button
                  type="button"
                  onClick={() => {
                    pushHistory();
                    setCanvasBg(preset.color);
                  }}
                  style={{
                    padding: '3px 7px',
                    'font-size': '11px',
                    'background-color': preset.color,
                    color: preset.color === '#0f172a' ? '#ffffff' : '#1e293b',
                    border:
                      canvasBg().toLowerCase() === preset.color.toLowerCase()
                        ? '2px solid #3b82f6'
                        : '1px solid #94a3b8',
                    'border-radius': '5px',
                    cursor: 'pointer',
                    'white-space': 'nowrap',
                    'flex-shrink': '0',
                  }}
                >
                  {preset.label}
                </button>
              )}
            </For>
          </div>

          <label
            style={{
              display: 'inline-flex',
              'flex-direction': 'row',
              'align-items': 'center',
              'flex-shrink': '0',
              gap: '4px',
              'font-size': '11px',
              color: theme().textMuted,
              'white-space': 'nowrap',
            }}
          >
            <input
              type="checkbox"
              checked={replaceOnImport()}
              onChange={(e) => setReplaceOnImport(e.currentTarget.checked)}
            />
            読込時置換
          </label>
        </div>
      </div>

      {/* メインワークスペース（キャンバス + 右インスペクター） */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* 中央キャンバスエリア */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            'flex-direction': 'column',
            'background-color': theme().workspaceBg,
            'background-image': `radial-gradient(${theme().workspaceDot} 1px, transparent 1px)`,
            'background-size': '16px 16px',
            overflow: 'hidden',
            position: 'relative',
          }}
        >
          <Show when={statusMessage()}>
            <div
              style={{
                position: 'absolute',
                top: '14px',
                left: '50%',
                transform: 'translateX(-50%)',
                'background-color': darkMode() ? '#3b82f6' : '#0f172a',
                color: '#ffffff',
                padding: '6px 14px',
                'border-radius': '999px',
                'font-size': '12px',
                'font-weight': '500',
                'box-shadow': '0 4px 12px rgba(0, 0, 0, 0.28)',
                'z-index': 20,
              }}
            >
              {statusMessage()}
            </div>
          </Show>

          {/* インラインラベル／テキスト編集バー */}
          <Show when={editingShape()}>
            {(es) => (
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  position: 'absolute',
                  top: '50px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  display: 'flex',
                  'align-items': 'center',
                  gap: '8px',
                  padding: '8px 12px',
                  'border-radius': '10px',
                  'background-color': theme().surface,
                  border: `1px solid ${theme().activeBorder}`,
                  'box-shadow': '0 10px 24px rgba(0, 0, 0, 0.25)',
                  'z-index': 25,
                }}
              >
                <span style={{ 'font-size': '11px', 'font-weight': '700', color: theme().activeText }}>
                  {es().type === 'text' ? 'テキスト編集' : 'ラベル編集'}
                </span>
                <input
                  type="text"
                  autofocus
                  value={es().type === 'text' ? es().text || '' : es().label || ''}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === 'Escape') {
                      setEditingShapeId(null);
                    }
                  }}
                  onInput={(e) => {
                    const val = e.currentTarget.value;
                    if (!didMutateInDrag()) {
                      pushHistory();
                      setDidMutateInDrag(true);
                    }
                    if (es().type === 'text') {
                      updateShape(es().id, { text: val });
                    } else {
                      updateShape(es().id, { label: val });
                    }
                  }}
                  style={{ ...inputStyle(), width: '220px' }}
                />
                <button
                  type="button"
                  style={toolBtnStyle(true)}
                  onClick={() => {
                    setEditingShapeId(null);
                    setDidMutateInDrag(false);
                  }}
                >
                  完了
                </button>
              </div>
            )}
          </Show>

          <div
            style={{
              flex: 1,
              overflow: 'auto',
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              padding: '28px',
            }}
          >
            <div
              style={{
                width: `${CANVAS_WIDTH * zoom()}px`,
                height: `${CANVAS_HEIGHT * zoom()}px`,
                'box-shadow': darkMode()
                  ? '0 16px 36px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(148, 163, 184, 0.14)'
                  : '0 12px 32px rgba(15, 23, 42, 0.14), 0 2px 6px rgba(15, 23, 42, 0.08)',
                'border-radius': '4px',
                'background-color': canvasBg(),
                flex: 'none',
              }}
            >
              <svg
                ref={svgRef}
                width={CANVAS_WIDTH}
                height={CANVAS_HEIGHT}
                style={{
                  'background-color': canvasBg(),
                  'touch-action': 'none',
                  'user-select': 'none',
                  transform: `scale(${zoom()})`,
                  'transform-origin': 'top left',
                  display: 'block',
                }}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
              >
                <defs>
                  <Show when={snapEnabled()}>
                    <pattern
                      id="editor-grid-pattern"
                      width={gridSize()}
                      height={gridSize()}
                      patternUnits="userSpaceOnUse"
                    >
                      <path
                        d={`M ${gridSize()} 0 L 0 0 0 ${gridSize()}`}
                        fill="none"
                        stroke={canvasBg().toLowerCase() === '#0f172a' ? '#1e293b' : '#e2e8f0'}
                        stroke-width={1}
                      />
                    </pattern>
                  </Show>

                  <For each={collectShapesWithEffects(shapes())}>
                    {(s) => {
                      const coords = () => angleToGradientCoords(s.gradientAngle ?? DEFAULT_GRADIENT_ANGLE);
                      return (
                        <>
                          <Show when={s.fillType === 'gradient'}>
                            <linearGradient
                              id={getGradientDefId(s)}
                              x1={coords().x1}
                              y1={coords().y1}
                              x2={coords().x2}
                              y2={coords().y2}
                            >
                              <stop offset="0%" stop-color={s.fill} />
                              <stop offset="100%" stop-color={s.gradientEndColor || DEFAULT_GRADIENT_END} />
                            </linearGradient>
                          </Show>
                          <Show when={s.shadowEnabled}>
                            <filter id={getShadowDefId(s)} x="-30%" y="-30%" width="160%" height="160%">
                              <feDropShadow
                                dx={s.shadowOffsetX ?? DEFAULT_SHADOW_OFFSET_X}
                                dy={s.shadowOffsetY ?? DEFAULT_SHADOW_OFFSET_Y}
                                stdDeviation={(s.shadowBlur ?? DEFAULT_SHADOW_BLUR) / 2}
                                flood-color={s.shadowColor || DEFAULT_SHADOW_COLOR}
                                flood-opacity="0.32"
                              />
                            </filter>
                          </Show>
                        </>
                      );
                    }}
                  </For>
                </defs>

                <Show when={snapEnabled()}>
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
                    const strokeColor = () => (isSelected() ? '#3b82f6' : conn.stroke);
                    return (
                      <Show when={geom()}>
                        {(g) => (
                          <g opacity={conn.opacity ?? 1}>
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
                            <Show when={isSelected()}>
                              <circle
                                cx={g().midX}
                                cy={g().midY}
                                r={6}
                                fill="#f59e0b"
                                stroke="#ffffff"
                                stroke-width={2}
                                style={{ cursor: 'move' }}
                                onPointerDown={(e) => handleWaypointDown(e, conn.id)}
                              />
                            </Show>
                          </g>
                        )}
                      </Show>
                    );
                  }}
                </For>

                {/* 2. 図形要素（折りたたみレーン内の要素は非表示） */}
                <For each={shapes().filter((s) => !hiddenShapeIdsByCollapsedLanes().has(s.id))}>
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
                    const resolvedFill = () => resolveFillAttr(shape);
                    const resolvedFilter = () =>
                      shape.shadowEnabled ? `url(#${getShadowDefId(shape)})` : undefined;
                    const shapeOpacity = () => shape.opacity ?? 1;

                    return (
                      <Switch>
                        <Match when={shape.type === 'lane'}>
                          {(() => {
                            const h = () => (shape.collapsed ? LANE_HEADER_HEIGHT : shape.height);
                            const rx = () => Math.max(0, shape.cornerRadius ?? 8);
                            return (
                              <g opacity={shapeOpacity()}>
                                <rect
                                  x={shape.x}
                                  y={shape.y}
                                  width={shape.width}
                                  height={h()}
                                  rx={rx()}
                                  ry={rx()}
                                  fill={shape.fill}
                                  fill-opacity={0.08}
                                  stroke={shape.borderColor || shape.fill}
                                  stroke-width={shape.borderWidth ?? 1.5}
                                  style={{ cursor: 'grab' }}
                                  onPointerDown={(e) => handleShapePointerDown(e, shape)}
                                  onDblClick={(e) => handleShapeDoubleClick(e, shape)}
                                />
                                <rect
                                  x={shape.x}
                                  y={shape.y}
                                  width={shape.width}
                                  height={LANE_HEADER_HEIGHT}
                                  rx={rx()}
                                  ry={rx()}
                                  fill={shape.fill}
                                  style={{ cursor: 'grab' }}
                                  onPointerDown={(e) => handleShapePointerDown(e, shape)}
                                  onDblClick={(e) => handleShapeDoubleClick(e, shape)}
                                />
                                <text
                                  x={shape.x + 14}
                                  y={shape.y + LANE_HEADER_HEIGHT / 2}
                                  fill={shape.labelColor || '#ffffff'}
                                  font-size={shape.labelFontSize ?? 13}
                                  font-weight="bold"
                                  dominant-baseline="central"
                                  style={{ 'pointer-events': 'none', 'user-select': 'none' }}
                                >
                                  {shape.label || 'スイムレーン'}
                                </text>
                                <g
                                  style={{ cursor: 'pointer' }}
                                  onPointerDown={(e) => {
                                    e.stopPropagation();
                                    toggleLaneCollapse(shape.id);
                                  }}
                                >
                                  <rect
                                    x={shape.x + shape.width - 28}
                                    y={shape.y + 6}
                                    width={20}
                                    height={20}
                                    rx={4}
                                    fill="rgba(255,255,255,0.22)"
                                  />
                                  <text
                                    x={shape.x + shape.width - 18}
                                    y={shape.y + 16}
                                    fill="#ffffff"
                                    font-size="11"
                                    font-weight="bold"
                                    text-anchor="middle"
                                    dominant-baseline="central"
                                  >
                                    {shape.collapsed ? '▸' : '▾'}
                                  </text>
                                </g>
                                <Show when={isSelected()}>
                                  <rect
                                    x={shape.x - 2}
                                    y={shape.y - 2}
                                    width={shape.width + 4}
                                    height={h() + 4}
                                    rx={rx() + 2}
                                    ry={rx() + 2}
                                    fill="none"
                                    stroke="#3b82f6"
                                    stroke-width={2}
                                    stroke-dasharray="4 2"
                                    style={{ 'pointer-events': 'none' }}
                                  />
                                </Show>
                                <Show when={isSingleSelected() && !shape.collapsed}>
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
                                          rx={2}
                                          fill="#ffffff"
                                          stroke="#3b82f6"
                                          stroke-width={2}
                                          style={{ cursor: c.cursor }}
                                          onPointerDown={(e) => handleResizeCornerDown(e, shape, c.key)}
                                        />
                                      );
                                    }}
                                  </For>
                                </Show>
                              </g>
                            );
                          })()}
                        </Match>

                        <Match when={shape.type === 'rect'}>
                          <g opacity={shapeOpacity()}>
                            <rect
                              x={shape.x}
                              y={shape.y}
                              width={shape.width}
                              height={shape.height}
                              rx={Math.max(0, shape.cornerRadius ?? 0)}
                              ry={Math.max(0, shape.cornerRadius ?? 0)}
                              fill={resolvedFill()}
                              filter={resolvedFilter()}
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
                              onDblClick={(e) => handleShapeDoubleClick(e, shape)}
                            />
                            {renderNodeLabelOverlay(shape)}
                            <Show when={isDoubleBorder()}>
                              <rect
                                x={shape.x + doubleMetrics().inset}
                                y={shape.y + doubleMetrics().inset}
                                width={Math.max(1, shape.width - doubleMetrics().inset * 2)}
                                height={Math.max(1, shape.height - doubleMetrics().inset * 2)}
                                rx={Math.max(0, (shape.cornerRadius ?? 0) - doubleMetrics().inset * 0.6)}
                                ry={Math.max(0, (shape.cornerRadius ?? 0) - doubleMetrics().inset * 0.6)}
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
                                rx={Math.max(0, (shape.cornerRadius ?? 0) + 2)}
                                ry={Math.max(0, (shape.cornerRadius ?? 0) + 2)}
                                fill="none"
                                stroke={isConnectSource() ? '#16a34a' : '#3b82f6'}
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
                                      rx={2}
                                      fill="#ffffff"
                                      stroke="#3b82f6"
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
                          <g opacity={shapeOpacity()}>
                            <ellipse
                              cx={shape.x + shape.width / 2}
                              cy={shape.y + shape.height / 2}
                              rx={shape.width / 2}
                              ry={shape.height / 2}
                              fill={resolvedFill()}
                              filter={resolvedFilter()}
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
                              onDblClick={(e) => handleShapeDoubleClick(e, shape)}
                            />
                            {renderNodeLabelOverlay(shape)}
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
                                stroke={isConnectSource() ? '#16a34a' : '#3b82f6'}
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
                                      rx={2}
                                      fill="#ffffff"
                                      stroke="#3b82f6"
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
                          <g opacity={shapeOpacity()}>
                            <polygon
                              points={getDiamondPoints(shape)}
                              fill={resolvedFill()}
                              filter={resolvedFilter()}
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
                              onDblClick={(e) => handleShapeDoubleClick(e, shape)}
                            />
                            {renderNodeLabelOverlay(shape)}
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
                                stroke={isConnectSource() ? '#16a34a' : '#3b82f6'}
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
                                      rx={2}
                                      fill="#ffffff"
                                      stroke="#3b82f6"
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
                          <g opacity={shapeOpacity()}>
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
                              filter={resolvedFilter()}
                              style={{ 'pointer-events': 'none' }}
                            />
                            <Show when={isSingleSelected() && !connectMode()}>
                              <circle
                                cx={shape.x}
                                cy={shape.y}
                                r={6}
                                fill="#ffffff"
                                stroke="#3b82f6"
                                stroke-width={2}
                                style={{ cursor: 'move' }}
                                onPointerDown={(e) => handleEndpointDown(e, shape, 'endpoint1')}
                              />
                              <circle
                                cx={shape.x2 ?? shape.x + 100}
                                cy={shape.y2 ?? shape.y}
                                r={6}
                                fill="#ffffff"
                                stroke="#3b82f6"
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
                            opacity={shapeOpacity()}
                            filter={resolvedFilter()}
                            stroke={hasBorder() ? borderColor() : 'none'}
                            stroke-width={hasBorder() ? Math.max(0.5, borderWidth() * 0.4) : 0}
                            stroke-dasharray={hasBorder() && !isDoubleBorder() ? borderDash() : undefined}
                            font-size={shape.fontSize || 24}
                            font-family={shape.fontFamily || 'sans-serif'}
                            font-weight={shape.fontWeight || 'normal'}
                            font-style={shape.fontStyle || 'normal'}
                            text-anchor={shape.textAlign || 'start'}
                            dominant-baseline="hanging"
                            style={{
                              cursor: connectMode() ? 'crosshair' : 'grab',
                              'user-select': 'none',
                              'text-decoration': isConnectSource()
                                ? 'underline wavy #16a34a'
                                : isSelected()
                                  ? 'underline dashed #3b82f6'
                                  : hasBorder()
                                    ? isDoubleBorder()
                                      ? 'underline double'
                                      : 'underline'
                                    : 'none',
                            }}
                            onPointerDown={(e) => handleShapePointerDown(e, shape)}
                            onDblClick={(e) => handleShapeDoubleClick(e, shape)}
                          >
                            {shape.text}
                          </text>
                        </Match>

                        <Match when={shape.type === 'group'}>
                          <g
                            opacity={shapeOpacity()}
                            filter={resolvedFilter()}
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
                                const cFill = () => resolveFillAttr(child);
                                const cFilter = () =>
                                  child.shadowEnabled ? `url(#${getShadowDefId(child)})` : undefined;

                                return (
                                  <Switch>
                                    <Match when={child.type === 'rect'}>
                                      <g opacity={child.opacity ?? 1}>
                                        <rect
                                          x={child.x}
                                          y={child.y}
                                          width={child.width}
                                          height={child.height}
                                          rx={Math.max(0, child.cornerRadius ?? 0)}
                                          ry={Math.max(0, child.cornerRadius ?? 0)}
                                          fill={cFill()}
                                          filter={cFilter()}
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
                                        {renderNodeLabelOverlay(child)}
                                        <Show when={cIsDouble()}>
                                          <rect
                                            x={child.x + cDouble().inset}
                                            y={child.y + cDouble().inset}
                                            width={Math.max(1, child.width - cDouble().inset * 2)}
                                            height={Math.max(1, child.height - cDouble().inset * 2)}
                                            rx={Math.max(0, (child.cornerRadius ?? 0) - cDouble().inset * 0.6)}
                                            ry={Math.max(0, (child.cornerRadius ?? 0) - cDouble().inset * 0.6)}
                                            fill="none"
                                            stroke={cBorderColor()}
                                            stroke-width={cDouble().subStrokeWidth}
                                          />
                                        </Show>
                                      </g>
                                    </Match>
                                    <Match when={child.type === 'ellipse'}>
                                      <g opacity={child.opacity ?? 1}>
                                        <ellipse
                                          cx={child.x + child.width / 2}
                                          cy={child.y + child.height / 2}
                                          rx={child.width / 2}
                                          ry={child.height / 2}
                                          fill={cFill()}
                                          filter={cFilter()}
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
                                        {renderNodeLabelOverlay(child)}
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
                                      <g opacity={child.opacity ?? 1}>
                                        <polygon
                                          points={getDiamondPoints(child)}
                                          fill={cFill()}
                                          filter={cFilter()}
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
                                        {renderNodeLabelOverlay(child)}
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
                                        opacity={child.opacity ?? 1}
                                        stroke-width={child.strokeWidth ?? 4}
                                        stroke-linecap="round"
                                      />
                                    </Match>
                                    <Match when={child.type === 'text'}>
                                      <text
                                        x={child.x}
                                        y={child.y}
                                        fill={child.fill}
                                        opacity={child.opacity ?? 1}
                                        font-size={child.fontSize || 24}
                                        font-family={child.fontFamily || 'sans-serif'}
                                        font-weight={child.fontWeight || 'normal'}
                                        font-style={child.fontStyle || 'normal'}
                                        text-anchor={child.textAlign || 'start'}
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
                                stroke={isConnectSource() ? '#16a34a' : '#8b5cf6'}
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
                                      rx={2}
                                      fill="#ffffff"
                                      stroke="#3b82f6"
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

                {/* 3. 終端位置が「辺」のコネクタ（前面 + ウェイポイントハンドル + ラベルバッジ） */}
                <For each={connectors().filter((c) => c.anchorMode === 'edge')}>
                  {(conn) => {
                    const geom = () => computeConnectorGeometry(conn);
                    const isSelected = () => selectedConnectorId() === conn.id;
                    const strokeColor = () => (isSelected() ? '#3b82f6' : conn.stroke);
                    const tipSize = () => Math.max(8, conn.strokeWidth * 4 + 4);

                    return (
                      <Show when={geom()}>
                        {(g) => (
                          <g opacity={conn.opacity ?? 1}>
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

                            {/* コネクタラベルバッジ */}
                            <Show when={conn.label}>
                              {(() => {
                                const badgeW = () => Math.max(28, (conn.label?.length || 1) * 11 + 14);
                                return (
                                  <g
                                    style={{ cursor: 'pointer' }}
                                    onPointerDown={(e) => {
                                      e.stopPropagation();
                                      setSelectedIds([]);
                                      setSelectedConnectorId(conn.id);
                                    }}
                                  >
                                    <rect
                                      x={g().midX - badgeW() / 2}
                                      y={g().midY - 11}
                                      width={badgeW()}
                                      height={22}
                                      rx={11}
                                      fill={canvasBg()}
                                      stroke={strokeColor()}
                                      stroke-width={1.2}
                                    />
                                    <text
                                      x={g().midX}
                                      y={g().midY}
                                      fill={strokeColor()}
                                      font-size="11"
                                      font-weight="700"
                                      text-anchor="middle"
                                      dominant-baseline="central"
                                      style={{ 'user-select': 'none' }}
                                    >
                                      {conn.label}
                                    </text>
                                  </g>
                                );
                              })()}
                            </Show>

                            {/* 選択時の経由点（ウェイポイント）ドラッグハンドル */}
                            <Show when={isSelected()}>
                              <circle
                                cx={g().midX}
                                cy={g().midY - (conn.label ? 18 : 0)}
                                r={6}
                                fill="#f59e0b"
                                stroke="#ffffff"
                                stroke-width={2}
                                style={{ cursor: 'move' }}
                                onPointerDown={(e) => handleWaypointDown(e, conn.id)}
                              />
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
                        stroke="#3b82f6"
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

          {/* 下部ステータスバー */}
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
              padding: '6px 16px',
              'background-color': theme().surface,
              'border-top': `1px solid ${theme().border}`,
              'font-size': '11px',
              color: theme().textMuted,
            }}
          >
            <div>
              アートボード: {CANVAS_WIDTH} × {CANVAS_HEIGHT}px ｜ 要素: {shapes().length}個 ｜ コネクタ: {connectors().length}本
            </div>
            <div>
              ダブルクリックでラベル編集 ・ オレンジ点で線経由点調整 ・ Ctrl/Cmd+Z で元に戻す
            </div>
          </div>
        </div>

        {/* 右サイドバー・インスペクターパネル */}
        <aside
          style={{
            width: '320px',
            'background-color': theme().surfaceAlt,
            'border-left': `1px solid ${theme().border}`,
            padding: '14px',
            'overflow-y': 'auto',
            display: 'flex',
            'flex-direction': 'column',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', 'align-items': 'center', 'justify-content': 'space-between' }}>
            <h2 style={{ margin: 0, 'font-size': '14px', 'font-weight': '700', color: theme().text }}>
              インスペクター
            </h2>
            <span style={{ 'font-size': '11px', color: theme().textMuted }}>
              {selectedConnector()
                ? 'コネクタ'
                : selectedIds().length > 1
                  ? `${selectedIds().length}個選択`
                  : singleSelectedShape()
                    ? singleSelectedShape()!.type.toUpperCase()
                    : '未選択'}
            </span>
          </div>

          <Switch
            fallback={
              <div
                style={{
                  ...sectionCardStyle(),
                  'align-items': 'center',
                  'text-align': 'center',
                  padding: '28px 16px',
                  color: theme().textMuted,
                  'font-size': '12px',
                }}
              >
                <div style={{ 'font-size': '22px', 'margin-bottom': '6px', color: theme().textSubtle }}>✦</div>
                <div>キャンバス上の図形またはコネクタをクリックしてスタイルを編集できます（ダブルクリックでラベル編集）</div>
              </div>
            }
          >
            {/* コネクタ選択時 */}
            <Match when={selectedConnector()}>
              {(conn) => (
                <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
                  <div style={sectionCardStyle()}>
                    <span style={sectionTitleStyle()}>コネクタ形状・ラベル</span>

                    <label style={{ display: 'flex', 'flex-direction': 'column', gap: '4px', 'font-size': '12px' }}>
                      <span>線ラベル（バッジ表示）</span>
                      <input
                        type="text"
                        style={inputStyle()}
                        placeholder="例: Yes / No / 送信"
                        value={conn().label || ''}
                        onInput={(e) => updateConnector(conn().id, { label: e.currentTarget.value })}
                      />
                    </label>

                    <label style={{ display: 'flex', 'flex-direction': 'column', gap: '4px', 'font-size': '12px' }}>
                      <span>線タイプ</span>
                      <select
                        value={conn().lineType}
                        style={inputStyle()}
                        onChange={(e) =>
                          updateConnector(
                            conn().id,
                            { lineType: e.currentTarget.value as ConnectorLineType },
                            true
                          )
                        }
                      >
                        <option value="curve">曲線 (Bezier)</option>
                        <option value="orthogonal">カギ型 (Orthogonal)</option>
                        <option value="straight">直線 (Straight)</option>
                      </select>
                    </label>

                    <label style={{ display: 'flex', 'flex-direction': 'column', gap: '4px', 'font-size': '12px' }}>
                      <span>終端アンカー位置</span>
                      <select
                        value={conn().anchorMode}
                        style={inputStyle()}
                        onChange={(e) =>
                          updateConnector(
                            conn().id,
                            { anchorMode: e.currentTarget.value as ConnectorAnchorMode },
                            true
                          )
                        }
                      >
                        <option value="edge">辺（前面表示）</option>
                        <option value="center">中心（背面表示）</option>
                      </select>
                    </label>

                    <div style={{ display: 'grid', 'grid-template-columns': '1fr 1fr', gap: '8px' }}>
                      <label style={{ display: 'flex', 'flex-direction': 'column', gap: '4px', 'font-size': '12px', 'min-width': '0' }}>
                        <span>A端（始点）</span>
                        <select
                          disabled={conn().anchorMode !== 'edge'}
                          style={inputStyle()}
                          value={conn().anchorMode === 'edge' ? conn().startEdgeEndType : 'none'}
                          onChange={(e) =>
                            updateConnector(
                              conn().id,
                              { startEdgeEndType: e.currentTarget.value as ConnectorEdgeEndType },
                              true
                            )
                          }
                        >
                          <option value="none">なし</option>
                          <option value="arrow">矢</option>
                          <option value="triangle">三角</option>
                        </select>
                      </label>

                      <label style={{ display: 'flex', 'flex-direction': 'column', gap: '4px', 'font-size': '12px', 'min-width': '0' }}>
                        <span>B端（終点）</span>
                        <select
                          disabled={conn().anchorMode !== 'edge'}
                          style={inputStyle()}
                          value={conn().anchorMode === 'edge' ? conn().endEdgeEndType : 'none'}
                          onChange={(e) =>
                            updateConnector(
                              conn().id,
                              { endEdgeEndType: e.currentTarget.value as ConnectorEdgeEndType },
                              true
                            )
                          }
                        >
                          <option value="none">なし</option>
                          <option value="arrow">矢</option>
                          <option value="triangle">三角</option>
                        </select>
                      </label>
                    </div>

                    <Show when={conn().waypoint}>
                      <button
                        type="button"
                        onClick={() => updateConnector(conn().id, { waypoint: null }, true)}
                        style={{ ...toolBtnStyle(), 'justify-content': 'center' }}
                      >
                        経由点 (Waypoint) をリセット
                      </button>
                    </Show>
                  </div>

                  <div style={sectionCardStyle()}>
                    <span style={sectionTitleStyle()}>コネクタスタイル</span>
                    {renderColorPalette(conn().stroke, (hex) =>
                      updateConnector(conn().id, { stroke: hex })
                    )}

                    <label style={{ display: 'flex', 'align-items': 'center', gap: '8px', 'font-size': '12px' }}>
                      <span>太さ</span>
                      <input
                        type="range"
                        min="1"
                        max="12"
                        value={conn().strokeWidth}
                        onInput={(e) =>
                          updateConnector(conn().id, {
                            strokeWidth: Math.max(1, Number(e.currentTarget.value) || 2),
                          })
                        }
                        style={{ flex: 1 }}
                      />
                      <span style={{ 'min-width': '34px', 'text-align': 'right' }}>{conn().strokeWidth}px</span>
                    </label>

                    <label style={{ display: 'flex', 'align-items': 'center', gap: '8px', 'font-size': '12px' }}>
                      <span>不透明度</span>
                      <input
                        type="range"
                        min="10"
                        max="100"
                        step="5"
                        value={Math.round((conn().opacity ?? 1) * 100)}
                        onInput={(e) =>
                          updateConnector(conn().id, {
                            opacity: Number(e.currentTarget.value) / 100,
                          })
                        }
                        style={{ flex: 1 }}
                      />
                      <span style={{ 'min-width': '36px', 'text-align': 'right' }}>
                        {Math.round((conn().opacity ?? 1) * 100)}%
                      </span>
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeConnector(conn().id)}
                    style={{
                      ...toolBtnStyle(),
                      'justify-content': 'center',
                      color: '#ef4444',
                      'border-color': darkMode() ? '#7f1d1d' : '#fecaca',
                      'background-color': darkMode() ? 'rgba(127, 29, 29, 0.25)' : '#fef2f2',
                    }}
                  >
                    このコネクタを削除
                  </button>
                </div>
              )}
            </Match>

            {/* 複数選択時（整列・等間隔配置＋バルク編集＋グループ化・接続） */}
            <Match when={selectedIds().length > 1}>
              <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
                <div style={sectionCardStyle()}>
                  <span style={sectionTitleStyle()}>整列・等間隔配置</span>
                  <div style={{ display: 'grid', 'grid-template-columns': 'repeat(3, 1fr)', gap: '5px' }}>
                    <button style={{ ...toolBtnStyle(), 'justify-content': 'center', padding: '5px 4px' }} onClick={() => alignSelectedShapes('left')}>
                      左揃え
                    </button>
                    <button style={{ ...toolBtnStyle(), 'justify-content': 'center', padding: '5px 4px' }} onClick={() => alignSelectedShapes('centerX')}>
                      左右中央
                    </button>
                    <button style={{ ...toolBtnStyle(), 'justify-content': 'center', padding: '5px 4px' }} onClick={() => alignSelectedShapes('right')}>
                      右揃え
                    </button>
                    <button style={{ ...toolBtnStyle(), 'justify-content': 'center', padding: '5px 4px' }} onClick={() => alignSelectedShapes('top')}>
                      上揃え
                    </button>
                    <button style={{ ...toolBtnStyle(), 'justify-content': 'center', padding: '5px 4px' }} onClick={() => alignSelectedShapes('centerY')}>
                      上下中央
                    </button>
                    <button style={{ ...toolBtnStyle(), 'justify-content': 'center', padding: '5px 4px' }} onClick={() => alignSelectedShapes('bottom')}>
                      下揃え
                    </button>
                  </div>
                  <Show when={selectedIds().length >= 3}>
                    <div style={{ display: 'grid', 'grid-template-columns': '1fr 1fr', gap: '5px' }}>
                      <button style={{ ...toolBtnStyle(), 'justify-content': 'center' }} onClick={() => alignSelectedShapes('distH')}>
                        水平等間隔
                      </button>
                      <button style={{ ...toolBtnStyle(), 'justify-content': 'center' }} onClick={() => alignSelectedShapes('distV')}>
                        垂直等間隔
                      </button>
                    </div>
                  </Show>
                </div>

                <div style={sectionCardStyle()}>
                  <span style={sectionTitleStyle()}>複数選択アクション</span>
                  <div style={{ 'font-size': '13px', 'font-weight': '600', color: theme().activeText }}>
                    {selectedIds().length} 個の要素を選択中
                  </div>
                  <Show when={selectedIds().length === 2}>
                    <button
                      type="button"
                      onClick={connectSelectedTwoShapes}
                      style={{ ...toolBtnStyle(true), 'justify-content': 'center' }}
                    >
                      選択2要素をコネクタ接続
                    </button>
                  </Show>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      onClick={groupSelected}
                      style={{ ...toolBtnStyle(), flex: 1, 'justify-content': 'center' }}
                    >
                      グループ化
                    </button>
                    <Show when={hasSelectedGroup()}>
                      <button
                        onClick={ungroupSelected}
                        style={{ ...toolBtnStyle(), flex: 1, 'justify-content': 'center' }}
                      >
                        解除
                      </button>
                    </Show>
                  </div>
                </div>

                <div style={sectionCardStyle()}>
                  <span style={sectionTitleStyle()}>一括スタイル変更</span>
                  <div>
                    <div style={{ 'font-size': '11px', color: theme().textMuted, 'margin-bottom': '4px' }}>
                      一括塗りつぶし / 線色
                    </div>
                    {renderColorPalette('#3b82f6', (hex) =>
                      updateSelectedShapesBulk({ fill: hex, fillType: 'solid' })
                    )}
                  </div>
                  <div>
                    <div style={{ 'font-size': '11px', color: theme().textMuted, 'margin-bottom': '4px' }}>
                      一括枠線色
                    </div>
                    {renderColorPalette(DEFAULT_BORDER_COLOR, (hex) =>
                      updateSelectedShapesBulk({ borderEnabled: true, borderColor: hex })
                    )}
                  </div>
                </div>
              </div>
            </Match>

            {/* 単一図形選択時 */}
            <Match when={singleSelectedShape()}>
              {(shape) => (
                <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
                  {/* 座標・サイズ・レイヤー */}
                  <div style={sectionCardStyle()}>
                    <div style={{ display: 'flex', 'justify-content': 'space-between', 'align-items': 'center' }}>
                      <span style={sectionTitleStyle()}>配置・サイズ</span>
                      <span style={{ 'font-size': '11px', color: theme().textMuted }}>
                        レイヤー {singleSelectedIndex() + 1} / {shapes().length}
                      </span>
                    </div>

                    <Show when={shape().type !== 'line'}>
                      <div style={{ display: 'grid', 'grid-template-columns': '1fr 1fr', gap: '8px', 'font-size': '12px' }}>
                        <label style={{ display: 'flex', 'flex-direction': 'column', gap: '3px', 'min-width': '0' }}>
                          <span style={{ 'font-size': '11px', color: theme().textMuted }}>X 座標</span>
                          <input
                            type="number"
                            style={inputStyle()}
                            value={Math.round(shape().x)}
                            onInput={(e) =>
                              updateShape(shape().id, { x: Number(e.currentTarget.value) || 0 })
                            }
                          />
                        </label>
                        <label style={{ display: 'flex', 'flex-direction': 'column', gap: '3px', 'min-width': '0' }}>
                          <span style={{ 'font-size': '11px', color: theme().textMuted }}>Y 座標</span>
                          <input
                            type="number"
                            style={inputStyle()}
                            value={Math.round(shape().y)}
                            onInput={(e) =>
                              updateShape(shape().id, { y: Number(e.currentTarget.value) || 0 })
                            }
                          />
                        </label>
                      </div>
                    </Show>

                    <Show
                      when={
                        shape().type === 'rect' ||
                        shape().type === 'ellipse' ||
                        shape().type === 'diamond' ||
                        shape().type === 'lane'
                      }
                    >
                      <div style={{ display: 'grid', 'grid-template-columns': '1fr 1fr', gap: '8px', 'font-size': '12px' }}>
                        <label style={{ display: 'flex', 'flex-direction': 'column', gap: '3px', 'min-width': '0' }}>
                          <span style={{ 'font-size': '11px', color: theme().textMuted }}>幅 (W)</span>
                          <input
                            type="number"
                            min="10"
                            max="680"
                            style={inputStyle()}
                            value={Math.round(shape().width)}
                            onInput={(e) =>
                              updateShape(shape().id, {
                                width: Math.max(10, Number(e.currentTarget.value) || 10),
                              })
                            }
                          />
                        </label>
                        <label style={{ display: 'flex', 'flex-direction': 'column', gap: '3px', 'min-width': '0' }}>
                          <span style={{ 'font-size': '11px', color: theme().textMuted }}>高さ (H)</span>
                          <input
                            type="number"
                            min="10"
                            max="460"
                            disabled={Boolean(shape().collapsed)}
                            style={inputStyle()}
                            value={Math.round(shape().height)}
                            onInput={(e) => {
                              const nextH = Math.max(10, Number(e.currentTarget.value) || 10);
                              updateShape(shape().id, {
                                height: nextH,
                                expandedHeight: shape().type === 'lane' ? nextH : shape().expandedHeight,
                              });
                            }}
                          />
                        </label>
                      </div>
                    </Show>

                    <Show when={shape().type === 'line'}>
                      <label style={{ display: 'flex', 'align-items': 'center', gap: '8px', 'font-size': '12px' }}>
                        <span>線の太さ</span>
                        <input
                          type="range"
                          min="1"
                          max="30"
                          value={shape().strokeWidth ?? 4}
                          onInput={(e) =>
                            updateShape(shape().id, {
                              strokeWidth: Math.max(1, Number(e.currentTarget.value) || 1),
                            })
                          }
                          style={{ flex: 1 }}
                        />
                        <span style={{ 'min-width': '34px', 'text-align': 'right' }}>{shape().strokeWidth ?? 4}px</span>
                      </label>
                      <div style={{ display: 'grid', 'grid-template-columns': '1fr 1fr', gap: '8px', 'font-size': '12px' }}>
                        <label style={{ display: 'flex', 'flex-direction': 'column', gap: '3px', 'min-width': '0' }}>
                          <span style={{ 'font-size': '11px', color: theme().textMuted }}>始点 X1</span>
                          <input
                            type="number"
                            style={inputStyle()}
                            value={Math.round(shape().x)}
                            onInput={(e) => updateShape(shape().id, { x: Number(e.currentTarget.value) || 0 })}
                          />
                        </label>
                        <label style={{ display: 'flex', 'flex-direction': 'column', gap: '3px', 'min-width': '0' }}>
                          <span style={{ 'font-size': '11px', color: theme().textMuted }}>始点 Y1</span>
                          <input
                            type="number"
                            style={inputStyle()}
                            value={Math.round(shape().y)}
                            onInput={(e) => updateShape(shape().id, { y: Number(e.currentTarget.value) || 0 })}
                          />
                        </label>
                        <label style={{ display: 'flex', 'flex-direction': 'column', gap: '3px', 'min-width': '0' }}>
                          <span style={{ 'font-size': '11px', color: theme().textMuted }}>終点 X2</span>
                          <input
                            type="number"
                            style={inputStyle()}
                            value={Math.round(shape().x2 ?? shape().x + 100)}
                            onInput={(e) => updateShape(shape().id, { x2: Number(e.currentTarget.value) || 0 })}
                          />
                        </label>
                        <label style={{ display: 'flex', 'flex-direction': 'column', gap: '3px', 'min-width': '0' }}>
                          <span style={{ 'font-size': '11px', color: theme().textMuted }}>終点 Y2</span>
                          <input
                            type="number"
                            style={inputStyle()}
                            value={Math.round(shape().y2 ?? shape().y)}
                            onInput={(e) => updateShape(shape().id, { y2: Number(e.currentTarget.value) || 0 })}
                          />
                        </label>
                      </div>
                    </Show>
                  </div>

                  {/* 図形内ラベル */}
                  {renderNodeLabelControls(shape())}

                  {/* テキスト専用プロパティ */}
                  <Show when={shape().type === 'text'}>
                    <div style={sectionCardStyle()}>
                      <span style={sectionTitleStyle()}>タイポグラフィ</span>
                      <label style={{ display: 'flex', 'flex-direction': 'column', gap: '4px', 'font-size': '12px' }}>
                        <span style={{ 'font-size': '11px', color: theme().textMuted }}>テキスト内容</span>
                        <input
                          type="text"
                          style={inputStyle()}
                          value={shape().text || ''}
                          onInput={(e) => updateShape(shape().id, { text: e.currentTarget.value })}
                        />
                      </label>

                      <div style={{ display: 'grid', 'grid-template-columns': '1.4fr 1fr', gap: '8px' }}>
                        <label style={{ display: 'flex', 'flex-direction': 'column', gap: '3px', 'min-width': '0' }}>
                          <span style={{ 'font-size': '11px', color: theme().textMuted }}>フォント</span>
                          <select
                            style={inputStyle()}
                            value={shape().fontFamily || 'sans-serif'}
                            onChange={(e) =>
                              updateShape(shape().id, { fontFamily: e.currentTarget.value }, true)
                            }
                          >
                            <For each={FONT_OPTIONS}>
                              {(opt) => <option value={opt.value}>{opt.label}</option>}
                            </For>
                          </select>
                        </label>

                        <label style={{ display: 'flex', 'flex-direction': 'column', gap: '3px', 'min-width': '0' }}>
                          <span style={{ 'font-size': '11px', color: theme().textMuted }}>サイズ (px)</span>
                          <input
                            type="number"
                            min="8"
                            max="200"
                            style={inputStyle()}
                            value={Math.round(shape().fontSize || 24)}
                            onInput={(e) =>
                              updateShape(shape().id, { fontSize: Number(e.currentTarget.value) || 12 })
                            }
                          />
                        </label>
                      </div>

                      <div style={{ display: 'flex', gap: '6px', 'align-items': 'center' }}>
                        <button
                          type="button"
                          onClick={() =>
                            updateShape(
                              shape().id,
                              { fontWeight: shape().fontWeight === 'bold' ? 'normal' : 'bold' },
                              true
                            )
                          }
                          style={{
                            ...toolBtnStyle(shape().fontWeight === 'bold'),
                            'font-weight': '800',
                            padding: '4px 10px',
                          }}
                          title="太字"
                        >
                          B
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateShape(
                              shape().id,
                              { fontStyle: shape().fontStyle === 'italic' ? 'normal' : 'italic' },
                              true
                            )
                          }
                          style={{
                            ...toolBtnStyle(shape().fontStyle === 'italic'),
                            'font-style': 'italic',
                            padding: '4px 10px',
                          }}
                          title="斜体"
                        >
                          I
                        </button>

                        <div
                          style={{
                            display: 'inline-flex',
                            'margin-left': 'auto',
                            'background-color': theme().surfaceAlt,
                            padding: '2px',
                            'border-radius': '6px',
                            border: `1px solid ${theme().border}`,
                          }}
                        >
                          {(
                            [
                              { value: 'start', label: '左' },
                              { value: 'middle', label: '中央' },
                              { value: 'end', label: '右' },
                            ] as { value: TextAlignType; label: string }[]
                          ).map((al) => {
                            const isAct = () => (shape().textAlign || 'start') === al.value;
                            return (
                              <button
                                type="button"
                                onClick={() => updateShape(shape().id, { textAlign: al.value }, true)}
                                style={{
                                  padding: '3px 8px',
                                  'font-size': '11px',
                                  border: 'none',
                                  'border-radius': '5px',
                                  'background-color': isAct() ? theme().surface : 'transparent',
                                  color: isAct() ? theme().text : theme().textMuted,
                                  cursor: 'pointer',
                                }}
                              >
                                {al.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </Show>

                  {/* グループ時 */}
                  <Show
                    when={shape().type !== 'group'}
                    fallback={
                      <div style={sectionCardStyle()}>
                        <span style={sectionTitleStyle()}>グループ操作</span>
                        <div style={{ 'font-size': '12px', color: darkMode() ? '#c4b5fd' : '#5b21b6' }}>
                          内包要素数: <strong>{shape().children?.length ?? 0}</strong> 個
                        </div>
                        <button
                          onClick={ungroupSelected}
                          style={{ ...toolBtnStyle(true), 'justify-content': 'center' }}
                        >
                          グループを解除する
                        </button>
                      </div>
                    }
                  >
                    {renderShapeFillControls(shape())}
                  </Show>

                  <Show when={shape().type !== 'line' && shape().type !== 'lane'}>
                    {renderShapeBorderControls(shape())}
                  </Show>

                  {renderShapeEffectsControls(shape())}
                </div>
              )}
            </Match>
          </Switch>
        </aside>
      </div>

      {/* SVGコード確認モーダル */}
      <Show when={showSvgModal()}>
        <div
          onClick={() => setShowSvgModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            'background-color': 'rgba(2, 6, 23, 0.65)',
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            padding: '24px',
            'z-index': 50,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              'max-width': '720px',
              'background-color': theme().surface,
              border: `1px solid ${theme().border}`,
              'border-radius': '12px',
              'box-shadow': '0 20px 45px rgba(0, 0, 0, 0.45)',
              padding: '18px',
              display: 'flex',
              'flex-direction': 'column',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', 'justify-content': 'space-between', 'align-items': 'center' }}>
              <h3 style={{ margin: 0, 'font-size': '15px', 'font-weight': '700', color: theme().text }}>
                生成された SVG コード
              </h3>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button style={toolBtnStyle(true)} onClick={copySvgCodeToClipboard}>
                  コードをコピー
                </button>
                <button style={toolBtnStyle()} onClick={() => setShowSvgModal(false)}>
                  閉じる
                </button>
              </div>
            </div>
            <pre
              style={{
                margin: 0,
                padding: '14px',
                'background-color': '#0b1120',
                color: '#e2e8f0',
                'border-radius': '8px',
                'font-size': '12px',
                'line-height': '1.5',
                'max-height': '420px',
                overflow: 'auto',
                'font-family': "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
              }}
            >
              {generateSvgCode()}
            </pre>
          </div>
        </div>
      </Show>
    </div>
  );
}