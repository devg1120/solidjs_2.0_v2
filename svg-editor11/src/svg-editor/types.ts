// 図形データの型定義
export type ShapeType =
 "rect" | "ellipse" | "diamond" | "text" | "line" | "group" | "lane" | "cluster"
export type ShapeBorderStyle = "solid" | "dashed" | "dotted" | "double"
export type FillType = "solid" | "gradient"
export type TextAlignType = "start" | "middle" | "end"
export type DiagramPresetType =
 "flowchart" | "sequence" | "mindmap" | "swimlane"
export type AlignType =
 "left" | "centerX" | "right" | "top" | "centerY" | "bottom" | "distH" | "distV"


export interface ShapePortCounts {
  top?: number
  right?: number
  bottom?: number
  left?: number
}

export interface Shape {
 id: string
 type: ShapeType
 x: number
 y: number
 width: number
 height: number
 fill: string
 fillType?: FillType
 gradientEndColor?: string
 gradientAngle?: number
 opacity?: number
 cornerRadius?: number
 shadowEnabled?: boolean
 shadowColor?: string
 shadowBlur?: number
 shadowOffsetX?: number
 shadowOffsetY?: number
 borderEnabled?: boolean
 borderStyle?: ShapeBorderStyle
 borderColor?: string
 borderWidth?: number
 // 図形内ラベル（ノードテキスト）
 label?: string
 labelColor?: string
 labelFontSize?: number
 labelFontWeight?: "normal" | "bold"
 labelTextAlign?: TextAlignType
 autoFitLabel?: boolean

 ports?: ShapePortCounts

 // レイヤー管理用（追加）
 layerId?: string
 visible?: boolean
 locked?: boolean


 // スイムレーン / コンテナ用
 collapsed?: boolean
 expandedHeight?: number
 // テキスト図形・線分・グループ用
 text?: string
 fontSize?: number
 fontFamily?: string
 fontWeight?: "normal" | "bold"
 fontStyle?: "normal" | "italic"
 textAlign?: TextAlignType
 x2?: number
 y2?: number
 strokeWidth?: number
 children?: Shape[]
}

// コネクタの型定義
export type ConnectorLineType = "curve" | "orthogonal" | "straight"
export type ConnectorAnchorMode = "center" | "edge"
export type ConnectorPort = "auto" | "top" | "right" | "bottom" | "left"
export type ConnectorStrokeStyle = "solid" | "dashed" | "dotted"
export type ConnectorEdgeEndType =
 | "none"
 | "arrow"
 | "triangle"
 | "hollow-triangle"
 | "diamond"
 | "hollow-diamond"
 | "circle"

export interface Connector {
 id: string
 fromId: string
 toId: string

 layerId?: string
 visible?: boolean
 locked?: boolean

 lineType: ConnectorLineType
 anchorMode: ConnectorAnchorMode

 fromPort?: ConnectorPort
 fromPortIndex?: number // 0始まりのポート番号（複数ポート時）
 toPort?: ConnectorPort
 toPortIndex?: number   // 0始まりのポート番号（複数ポート時）

 startEdgeEndType: ConnectorEdgeEndType
 endEdgeEndType: ConnectorEdgeEndType
 stroke: string
 strokeWidth: number
 strokeStyle?: ConnectorStrokeStyle
 cornerRadius?: number
 bridgeCrossings?: boolean
 opacity?: number
 label?: string
 labelOffsetX?: number
 labelOffsetY?: number
 labelFontSize?: number
 waypoint?: { x: number; y: number } | null
}

export interface HistorySnapshot {
 shapes: Shape[]
 connectors: Connector[]
 canvasBg: string
}

export interface Bounds {
 minX: number
 minY: number
 maxX: number
 maxY: number
}

export interface MarqueeBox {
 startX: number
 startY: number
 currentX: number
 currentY: number
 additive: boolean
 baseSelectedIds: string[]
}

export type ResizeCorner = "nw" | "ne" | "se" | "sw"
export type DragMode =
 "move" | "endpoint1" | "endpoint2" | "resize" | "marquee" | "waypoint" | null
export type OrderDirection = "front" | "forward" | "backward" | "back"

export interface ResizeSession {
 shapeId: string
 corner: ResizeCorner
 initialBounds: Bounds
 initialShape: Shape
}

export interface EdgePointResult {
 x: number
 y: number
 nx: number
 ny: number
}

export interface ConnectorGeometryResult {
 startX: number
 startY: number
 endX: number
 endY: number
 midX: number
 midY: number
 labelX: number
 labelY: number
 pathD: string
 startTipAngleDeg: number
 endTipAngleDeg: number
 effectiveStartEndType: ConnectorEdgeEndType
 effectiveEndEdgeType: ConnectorEdgeEndType
}

export interface EditorTheme {
 appBg: string
 surface: string
 surfaceAlt: string
 surfaceHover: string
 border: string
 borderStrong: string
 text: string
 textMuted: string
 textSubtle: string
 workspaceBg: string
 workspaceDot: string
 inputBg: string
 inputBorder: string
 activeBg: string
 activeBorder: string
 activeText: string
}

export type PageSizeMode = "fixed" | "unbounded"

export type PagePresetKey =
 | "unbounded"
 | "default"
 | "a4-landscape"
 | "a4-portrait"
 | "a3-landscape"
 | "a3-portrait"
export type PageOrientation = "landscape" | "portrait"

export interface PageSizeOption {
 key: PagePresetKey
 label: string
 mode: PageSizeMode
 width: number
 height: number
}


export interface EditorLayer {
 id: string
 name: string
 visible: boolean
 locked: boolean
}

export interface EditorPage {
 id: string
 name: string
 layers: EditorLayer[]
 activeLayerId: string
 shapes: Shape[]
 connectors: Connector[]
 canvasBg: string
 pageSizeMode: PageSizeMode
 canvasWidth: number
 canvasHeight: number
}



export interface HistorySnapshot {
 pages: EditorPage[]
 activePageId: string
}

export type SplitMode = "single" | "horizontal" | "vertical"

export interface CanvasPaneState {
  id: "primary" | "secondary"
  pageId: string
  zoom: number
}

