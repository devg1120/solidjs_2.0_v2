import { For, Match, Show, Switch } from "solid-js"
import type {
    Connector,
    ConnectorEdgeEndType,
    EditorTheme,
    MarqueeBox,
    ResizeCorner,
    Shape,
} from "../types"
import {
    DEFAULT_BORDER_COLOR,
    DEFAULT_BORDER_WIDTH,
    DEFAULT_GRADIENT_ANGLE,
    DEFAULT_GRADIENT_END,
    DEFAULT_SHADOW_BLUR,
    DEFAULT_SHADOW_COLOR,
    DEFAULT_SHADOW_OFFSET_X,
    DEFAULT_SHADOW_OFFSET_Y,
    LANE_HEADER_HEIGHT,
    RESIZE_CORNERS,
} from "../constants"



import {
    angleToGradientCoords,
    computeConnectorGeometry,
    fmtNum,
    getBorderDashArray,
    getDiamondPoints,
    getDoubleLineMetrics,
    getEffectiveLabelFontSize,
    getHiddenShapeIdsByCollapsedLanes,
    getShapeBounds,
} from "../geometry"
import {
    collectShapesWithEffects,
    getGradientDefId,
    getShadowDefId,
    resolveFillAttr,
} from "../serializer"
import { getInputStyle, getToolBtnStyle } from "../styles"

export interface CanvasStageProps {
    theme: EditorTheme
    darkMode: boolean
    shapes: Shape[]
    connectors: Connector[]
    selectedIds: string[]
    selectedConnectorId: string | null
    editingShape: Shape | null
    connectMode: boolean
    connectSourceId: string | null
    canvasBg: string
    snapEnabled: boolean
    gridSize: number
    zoom: number
    marquee: MarqueeBox | null
    statusMessage: string
canvasWidth: number
canvasHeight: number
    onRegisterSvgRef: (el: SVGSVGElement) => void
    onCanvasPointerDown: (e: PointerEvent) => void
    onCanvasPointerMove: (e: PointerEvent) => void
    onCanvasPointerUp: () => void
    onShapePointerDown: (e: PointerEvent, shape: Shape) => void
    onShapeDoubleClick: (e: MouseEvent, shape: Shape) => void
    onResizeCornerDown: (
        e: PointerEvent,
        shape: Shape,
        corner: ResizeCorner,
    ) => void
    onEndpointDown: (
        e: PointerEvent,
        shape: Shape,
        mode: "endpoint1" | "endpoint2",
    ) => void
    onWaypointDown: (e: PointerEvent, connId: string) => void
    onSelectConnector: (connId: string) => void
    onToggleLaneCollapse: (laneId: string) => void
    onInlineEditInput: (shape: Shape, value: string) => void
    onInlineEditFinish: () => void
}

// CanvasStage.tsx 内のヘルパーコンポーネント
const renderConnectorCap = (
    endType: ConnectorEdgeEndType,
    x: number,
    y: number,
    angleDeg: number,
    strokeColor: string,
    fillBg: string,
    strokeWidth: number,
) => {
    if (endType === "none") return null
    const s = Math.max(8, strokeWidth * 3.8 + 4)
    const sw = Math.max(1.8, strokeWidth)
    return (
        <g
            transform={`translate(${fmtNum(x)}, ${fmtNum(y)}) rotate(${fmtNum(angleDeg)})`}
            style={{ "pointer-events": "none" }}
        >
            <Switch>
                <Match when={endType === "arrow"}>
                    <path
                        d={`M ${fmtNum(-s)} ${fmtNum(-s * 0.65)} L 0 0 L ${fmtNum(-s)} ${fmtNum(s * 0.65)}`}
                        fill="none"
                        stroke={strokeColor}
                        stroke-width={sw}
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    />
                </Match>
                <Match when={endType === "triangle"}>
                    <polygon
                        points={`0,0 ${fmtNum(-s * 1.15)},${fmtNum(-s * 0.65)} ${fmtNum(-s * 1.15)},${fmtNum(s * 0.65)}`}
                        fill={strokeColor}
                    />
                </Match>
                <Match when={endType === "hollow-triangle"}>
                    <polygon
                        points={`0,0 ${fmtNum(-s * 1.2)},${fmtNum(-s * 0.68)} ${fmtNum(-s * 1.2)},${fmtNum(s * 0.68)}`}
                        fill={fillBg}
                        stroke={strokeColor}
                        stroke-width={sw}
                        stroke-linejoin="round"
                    />
                </Match>
                <Match when={endType === "diamond"}>
                    <polygon
                        points={`0,0 ${fmtNum(-s * 0.75)},${fmtNum(-s * 0.52)} ${fmtNum(-s * 1.5)},0 ${fmtNum(-s * 0.75)},${fmtNum(s * 0.52)}`}
                        fill={strokeColor}
                    />
                </Match>
                <Match when={endType === "hollow-diamond"}>
                    <polygon
                        points={`0,0 ${fmtNum(-s * 0.75)},${fmtNum(-s * 0.52)} ${fmtNum(-s * 1.5)},0 ${fmtNum(-s * 0.75)},${fmtNum(s * 0.52)}`}
                        fill={fillBg}
                        stroke={strokeColor}
                        stroke-width={sw}
                        stroke-linejoin="round"
                    />
                </Match>
                <Match when={endType === "circle"}>
                    <circle
                        cx={fmtNum(-s * 0.5)}
                        cy={0}
                        r={fmtNum(s * 0.45)}
                        fill={strokeColor}
                    />
                </Match>
            </Switch>
        </g>
    )
}

export default function CanvasStage(props: CanvasStageProps) {
    const hiddenShapeIds = () => getHiddenShapeIdsByCollapsedLanes(props.shapes)

    const renderNodeLabelOverlay = (shape: Shape) => {
        if (
            !shape.label ||
            (shape.type !== "rect" &&
                shape.type !== "ellipse" &&
                shape.type !== "diamond")
        ) {
            return null
        }
        const cx = shape.x + shape.width / 2
        const cy = shape.y + shape.height / 2
        const fs = getEffectiveLabelFontSize(shape)
        return (
            <text
                x={cx}
                y={cy}
                fill={shape.labelColor || "#ffffff"}
                font-size={fs}
                font-weight={shape.labelFontWeight || "bold"}
                text-anchor="middle"
                dominant-baseline="central"
                style={{ "pointer-events": "none", "user-select": "none" }}
            >
                {shape.label}
            </text>
        )
    }

    return (
        <div
            style={{
                flex: 1,
                display: "flex",
                "flex-direction": "column",
                "background-color": props.theme.workspaceBg,
                "background-image": `radial-gradient(${props.theme.workspaceDot} 1px, transparent 1px)`,
                "background-size": "16px 16px",
                overflow: "hidden",
                position: "relative",
            }}
        >
            <Show when={props.statusMessage}>
                <div
                    style={{
                        position: "absolute",
                        top: "14px",
                        left: "50%",
                        transform: "translateX(-50%)",
                        "background-color": props.darkMode
                            ? "#3b82f6"
                            : "#0f172a",
                        color: "#ffffff",
                        padding: "6px 14px",
                        "border-radius": "999px",
                        "font-size": "12px",
                        "font-weight": "500",
                        "box-shadow": "0 4px 12px rgba(0, 0, 0, 0.28)",
                        "z-index": 20,
                    }}
                >
                    {props.statusMessage}
                </div>
            </Show>

            {/* インラインラベル／テキスト編集バー */}
            <Show when={props.editingShape}>
                {(es) => (
                    <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            position: "absolute",
                            top: "50px",
                            left: "50%",
                            transform: "translateX(-50%)",
                            display: "flex",
                            "align-items": "center",
                            gap: "8px",
                            padding: "8px 12px",
                            "border-radius": "10px",
                            "background-color": props.theme.surface,
                            border: `1px solid ${props.theme.activeBorder}`,
                            "box-shadow": "0 10px 24px rgba(0, 0, 0, 0.25)",
                            "z-index": 25,
                        }}
                    >
                        <span
                            style={{
                                "font-size": "11px",
                                "font-weight": "700",
                                color: props.theme.activeText,
                            }}
                        >
                            {es().type === "text"
                                ? "テキスト編集"
                                : "ラベル編集"}
                        </span>
                        <input
                            type="text"
                            autofocus
                            value={
                                es().type === "text"
                                    ? es().text || ""
                                    : es().label || ""
                            }
                            onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === "Escape") {
                                    props.onInlineEditFinish()
                                }
                            }}
                            onInput={(e) =>
                                props.onInlineEditInput(
                                    es(),
                                    e.currentTarget.value,
                                )
                            }
                            style={{
                                ...getInputStyle(props.theme),
                                width: "220px",
                            }}
                        />
                        <button
                            type="button"
                            style={getToolBtnStyle(props.theme, true)}
                            onClick={props.onInlineEditFinish}
                        >
                            完了
                        </button>
                    </div>
                )}
            </Show>

            <div
                style={{
                    flex: 1,
                    overflow: "auto",
                    display: "flex",
                    padding: "28px",
                }}
            >
                <div
                    style={{
			      margin: "auto",
                        width: `${props.canvasWidth * props.zoom}px`,
                        height: `${props.canvasHeight * props.zoom}px`,
                        "box-shadow": props.darkMode
                            ? "0 16px 36px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(148, 163, 184, 0.14)"
                            : "0 12px 32px rgba(15, 23, 42, 0.14), 0 2px 6px rgba(15, 23, 42, 0.08)",
                        "border-radius": "4px",
                        "background-color": props.canvasBg,
                        flex: "none",
                    }}
                >
                    <svg
                        ref={props.onRegisterSvgRef}
                        width={props.canvasWidth}
                        height={props.canvasHeight}
                        style={{
                            "background-color": props.canvasBg,
                            "touch-action": "none",
                            "user-select": "none",
                            transform: `scale(${props.zoom})`,
                            "transform-origin": "top left",
                            display: "block",
                        }}
                        onPointerDown={props.onCanvasPointerDown}
                        onPointerMove={props.onCanvasPointerMove}
                        onPointerUp={props.onCanvasPointerUp}
                    >
                        <defs>
                            <Show when={props.snapEnabled}>
                                <pattern
                                    id="editor-grid-pattern"
                                    width={props.gridSize}
                                    height={props.gridSize}
                                    patternUnits="userSpaceOnUse"
                                >
                                    <path
                                        d={`M ${props.gridSize} 0 L 0 0 0 ${props.gridSize}`}
                                        fill="none"
                                        stroke={
                                            props.canvasBg.toLowerCase() ===
                                            "#0f172a"
                                                ? "#1e293b"
                                                : "#e2e8f0"
                                        }
                                        stroke-width={1}
                                    />
                                </pattern>
                            </Show>

                            <For each={collectShapesWithEffects(props.shapes)}>
                                {(s) => {
                                    const coords = () =>
                                        angleToGradientCoords(
                                            s.gradientAngle ??
                                                DEFAULT_GRADIENT_ANGLE,
                                        )
                                    return (
                                        <>
                                            <Show
                                                when={s.fillType === "gradient"}
                                            >
                                                <linearGradient
                                                    id={getGradientDefId(s)}
                                                    x1={coords().x1}
                                                    y1={coords().y1}
                                                    x2={coords().x2}
                                                    y2={coords().y2}
                                                >
                                                    <stop
                                                        offset="0%"
                                                        stop-color={s.fill}
                                                    />
                                                    <stop
                                                        offset="100%"
                                                        stop-color={
                                                            s.gradientEndColor ||
                                                            DEFAULT_GRADIENT_END
                                                        }
                                                    />
                                                </linearGradient>
                                            </Show>
                                            <Show when={s.shadowEnabled}>
                                                <filter
                                                    id={getShadowDefId(s)}
                                                    x="-30%"
                                                    y="-30%"
                                                    width="160%"
                                                    height="160%"
                                                >
                                                    <feDropShadow
                                                        dx={
                                                            s.shadowOffsetX ??
                                                            DEFAULT_SHADOW_OFFSET_X
                                                        }
                                                        dy={
                                                            s.shadowOffsetY ??
                                                            DEFAULT_SHADOW_OFFSET_Y
                                                        }
                                                        stdDeviation={
                                                            (s.shadowBlur ??
                                                                DEFAULT_SHADOW_BLUR) /
                                                            2
                                                        }
                                                        flood-color={
                                                            s.shadowColor ||
                                                            DEFAULT_SHADOW_COLOR
                                                        }
                                                        flood-opacity="0.32"
                                                    />
                                                </filter>
                                            </Show>
                                        </>
                                    )
                                }}
                            </For>
                        </defs>

                        <Show when={props.snapEnabled}>
                            <rect
                                x={0}
                                y={0}
                                width={props.canvasWidth}
                                height={props.canvasHeight}
                                fill="url(#editor-grid-pattern)"
                                style={{ "pointer-events": "none" }}
                            />
                        </Show>

                        {/* 1. 終端位置が「中心」のコネクタ（要素の背面） */}
                        <For
                            each={props.connectors.filter(
                                (c) => c.anchorMode === "center",
                            )}
                        >
                            {(conn) => {
                                const geom = () =>
                                    computeConnectorGeometry(
                                        conn,
                                        props.shapes,
                                        props.connectors,
                                    )
                                const isSelected = () =>
                                    props.selectedConnectorId === conn.id
                                const strokeColor = () =>
                                    isSelected() ? "#3b82f6" : conn.stroke
                                return (
                                    <Show when={geom()}>
                                        {(g) => (
                                            <g opacity={conn.opacity ?? 1}>
                                                <path
                                                    d={g().pathD}
                                                    fill="none"
                                                    stroke="transparent"
                                                    stroke-width={Math.max(
                                                        12,
                                                        conn.strokeWidth + 8,
                                                    )}
                                                    style={{
                                                        cursor: "pointer",
                                                    }}
                                                    onPointerDown={(e) => {
                                                        e.stopPropagation()
                                                        props.onSelectConnector(
                                                            conn.id,
                                                        )
                                                    }}
                                                />
                                                <path
                                                    d={g().pathD}
                                                    fill="none"
                                                    stroke={strokeColor()}
                                                    stroke-width={
                                                        isSelected()
                                                            ? conn.strokeWidth +
                                                              1
                                                            : conn.strokeWidth
                                                    }
                                                    stroke-dasharray={
                                                        isSelected()
                                                            ? "6 3"
                                                            : undefined
                                                    }
                                                    style={{
                                                        "pointer-events":
                                                            "none",
                                                    }}
                                                />
                                                <Show when={isSelected()}>
                                                    <circle
                                                        cx={g().midX}
                                                        cy={g().midY}
                                                        r={6}
                                                        fill="#f59e0b"
                                                        stroke="#ffffff"
                                                        stroke-width={2}
                                                        style={{
                                                            cursor: "move",
                                                        }}
                                                        onPointerDown={(e) =>
                                                            props.onWaypointDown(
                                                                e,
                                                                conn.id,
                                                            )
                                                        }
                                                    />
                                                </Show>
                                            </g>
                                        )}
                                    </Show>
                                )
                            }}
                        </For>

                        {/* 2. 図形要素（折りたたみレーン内の要素は非表示） */}
                        <For
                            each={props.shapes.filter(
                                (s) => !hiddenShapeIds().has(s.id),
                            )}
                        >
                            {(shape) => {
                                const isSelected = () =>
                                    props.selectedIds.includes(shape.id)
                                const isSingleSelected = () =>
                                    props.selectedIds.length === 1 &&
                                    props.selectedIds[0] === shape.id
                                const isConnectSource = () =>
                                    props.connectSourceId === shape.id
                                const bounds = () => getShapeBounds(shape)
                                const hasBorder = () =>
                                    Boolean(shape.borderEnabled)
                                const isDoubleBorder = () =>
                                    hasBorder() &&
                                    shape.borderStyle === "double"
                                const borderColor = () =>
                                    shape.borderColor || DEFAULT_BORDER_COLOR
                                const borderWidth = () =>
                                    Math.max(
                                        1,
                                        shape.borderWidth ??
                                            DEFAULT_BORDER_WIDTH,
                                    )
                                const borderDash = () =>
                                    getBorderDashArray(
                                        shape.borderStyle,
                                        borderWidth(),
                                    )
                                const doubleMetrics = () =>
                                    getDoubleLineMetrics(borderWidth())
                                const resolvedFill = () =>
                                    resolveFillAttr(shape)
                                const resolvedFilter = () =>
                                    shape.shadowEnabled
                                        ? `url(#${getShadowDefId(shape)})`
                                        : undefined
                                const shapeOpacity = () => shape.opacity ?? 1

                                return (
                                    <Switch>
                                        <Match when={shape.type === "lane"}>
                                            {(() => {
                                                const h = () =>
                                                    shape.collapsed
                                                        ? LANE_HEADER_HEIGHT
                                                        : shape.height
                                                const rx = () =>
                                                    Math.max(
                                                        0,
                                                        shape.cornerRadius ?? 8,
                                                    )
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
                                                            stroke={
                                                                shape.borderColor ||
                                                                shape.fill
                                                            }
                                                            stroke-width={
                                                                shape.borderWidth ??
                                                                1.5
                                                            }
                                                            style={{
                                                                cursor: "grab",
                                                            }}
                                                            onPointerDown={(
                                                                e,
                                                            ) =>
                                                                props.onShapePointerDown(
                                                                    e,
                                                                    shape,
                                                                )
                                                            }
                                                            onDblClick={(e) =>
                                                                props.onShapeDoubleClick(
                                                                    e,
                                                                    shape,
                                                                )
                                                            }
                                                        />
                                                        <rect
                                                            x={shape.x}
                                                            y={shape.y}
                                                            width={shape.width}
                                                            height={
                                                                LANE_HEADER_HEIGHT
                                                            }
                                                            rx={rx()}
                                                            ry={rx()}
                                                            fill={shape.fill}
                                                            style={{
                                                                cursor: "grab",
                                                            }}
                                                            onPointerDown={(
                                                                e,
                                                            ) =>
                                                                props.onShapePointerDown(
                                                                    e,
                                                                    shape,
                                                                )
                                                            }
                                                            onDblClick={(e) =>
                                                                props.onShapeDoubleClick(
                                                                    e,
                                                                    shape,
                                                                )
                                                            }
                                                        />
                                                        <text
                                                            x={shape.x + 14}
                                                            y={
                                                                shape.y +
                                                                LANE_HEADER_HEIGHT /
                                                                    2
                                                            }
                                                            fill={
                                                                shape.labelColor ||
                                                                "#ffffff"
                                                            }
                                                            font-size={
                                                                shape.labelFontSize ??
                                                                13
                                                            }
                                                            font-weight="bold"
                                                            dominant-baseline="central"
                                                            style={{
                                                                "pointer-events":
                                                                    "none",
                                                                "user-select":
                                                                    "none",
                                                            }}
                                                        >
                                                            {shape.label ||
                                                                "スイムレーン"}
                                                        </text>
                                                        <g
                                                            style={{
                                                                cursor: "pointer",
                                                            }}
                                                            onPointerDown={(
                                                                e,
                                                            ) => {
                                                                e.stopPropagation()
                                                                props.onToggleLaneCollapse(
                                                                    shape.id,
                                                                )
                                                            }}
                                                        >
                                                            <rect
                                                                x={
                                                                    shape.x +
                                                                    shape.width -
                                                                    28
                                                                }
                                                                y={shape.y + 6}
                                                                width={20}
                                                                height={20}
                                                                rx={4}
                                                                fill="rgba(255,255,255,0.22)"
                                                            />
                                                            <text
                                                                x={
                                                                    shape.x +
                                                                    shape.width -
                                                                    18
                                                                }
                                                                y={shape.y + 16}
                                                                fill="#ffffff"
                                                                font-size="11"
                                                                font-weight="bold"
                                                                text-anchor="middle"
                                                                dominant-baseline="central"
                                                            >
                                                                {shape.collapsed
                                                                    ? "▸"
                                                                    : "▾"}
                                                            </text>
                                                        </g>
                                                        <Show
                                                            when={isSelected()}
                                                        >
                                                            <rect
                                                                x={shape.x - 2}
                                                                y={shape.y - 2}
                                                                width={
                                                                    shape.width +
                                                                    4
                                                                }
                                                                height={h() + 4}
                                                                rx={rx() + 2}
                                                                ry={rx() + 2}
                                                                fill="none"
                                                                stroke="#3b82f6"
                                                                stroke-width={2}
                                                                stroke-dasharray="4 2"
                                                                style={{
                                                                    "pointer-events":
                                                                        "none",
                                                                }}
                                                            />
                                                        </Show>
                                                        <Show
                                                            when={
                                                                isSingleSelected() &&
                                                                !shape.collapsed
                                                            }
                                                        >
                                                            <For
                                                                each={
                                                                    RESIZE_CORNERS
                                                                }
                                                            >
                                                                {(c) => {
                                                                    const b =
                                                                        bounds()
                                                                    const cx =
                                                                        c.key ===
                                                                            "nw" ||
                                                                        c.key ===
                                                                            "sw"
                                                                            ? b.minX
                                                                            : b.maxX
                                                                    const cy =
                                                                        c.key ===
                                                                            "nw" ||
                                                                        c.key ===
                                                                            "ne"
                                                                            ? b.minY
                                                                            : b.maxY
                                                                    return (
                                                                        <rect
                                                                            x={
                                                                                cx -
                                                                                4
                                                                            }
                                                                            y={
                                                                                cy -
                                                                                4
                                                                            }
                                                                            width={
                                                                                8
                                                                            }
                                                                            height={
                                                                                8
                                                                            }
                                                                            rx={
                                                                                2
                                                                            }
                                                                            fill="#ffffff"
                                                                            stroke="#3b82f6"
                                                                            stroke-width={
                                                                                2
                                                                            }
                                                                            style={{
                                                                                cursor: c.cursor,
                                                                            }}
                                                                            onPointerDown={(
                                                                                e,
                                                                            ) =>
                                                                                props.onResizeCornerDown(
                                                                                    e,
                                                                                    shape,
                                                                                    c.key,
                                                                                )
                                                                            }
                                                                        />
                                                                    )
                                                                }}
                                                            </For>
                                                        </Show>
                                                    </g>
                                                )
                                            })()}
                                        </Match>

                                        <Match when={shape.type === "rect"}>
                                            <g opacity={shapeOpacity()}>
                                                <rect
                                                    x={shape.x}
                                                    y={shape.y}
                                                    width={shape.width}
                                                    height={shape.height}
                                                    rx={Math.max(
                                                        0,
                                                        shape.cornerRadius ?? 0,
                                                    )}
                                                    ry={Math.max(
                                                        0,
                                                        shape.cornerRadius ?? 0,
                                                    )}
                                                    fill={resolvedFill()}
                                                    filter={resolvedFilter()}
                                                    stroke={
                                                        hasBorder()
                                                            ? borderColor()
                                                            : "none"
                                                    }
                                                    stroke-width={
                                                        hasBorder()
                                                            ? isDoubleBorder()
                                                                ? doubleMetrics()
                                                                      .subStrokeWidth
                                                                : borderWidth()
                                                            : 0
                                                    }
                                                    stroke-dasharray={
                                                        hasBorder() &&
                                                        !isDoubleBorder()
                                                            ? borderDash()
                                                            : undefined
                                                    }
                                                    style={{
                                                        cursor: props.connectMode
                                                            ? "crosshair"
                                                            : "grab",
                                                    }}
                                                    onPointerDown={(e) =>
                                                        props.onShapePointerDown(
                                                            e,
                                                            shape,
                                                        )
                                                    }
                                                    onDblClick={(e) =>
                                                        props.onShapeDoubleClick(
                                                            e,
                                                            shape,
                                                        )
                                                    }
                                                />
                                                {renderNodeLabelOverlay(shape)}
                                                <Show when={isDoubleBorder()}>
                                                    <rect
                                                        x={
                                                            shape.x +
                                                            doubleMetrics()
                                                                .inset
                                                        }
                                                        y={
                                                            shape.y +
                                                            doubleMetrics()
                                                                .inset
                                                        }
                                                        width={Math.max(
                                                            1,
                                                            shape.width -
                                                                doubleMetrics()
                                                                    .inset *
                                                                    2,
                                                        )}
                                                        height={Math.max(
                                                            1,
                                                            shape.height -
                                                                doubleMetrics()
                                                                    .inset *
                                                                    2,
                                                        )}
                                                        rx={Math.max(
                                                            0,
                                                            (shape.cornerRadius ??
                                                                0) -
                                                                doubleMetrics()
                                                                    .inset *
                                                                    0.6,
                                                        )}
                                                        ry={Math.max(
                                                            0,
                                                            (shape.cornerRadius ??
                                                                0) -
                                                                doubleMetrics()
                                                                    .inset *
                                                                    0.6,
                                                        )}
                                                        fill="none"
                                                        stroke={borderColor()}
                                                        stroke-width={
                                                            doubleMetrics()
                                                                .subStrokeWidth
                                                        }
                                                        style={{
                                                            "pointer-events":
                                                                "none",
                                                        }}
                                                    />
                                                </Show>
                                                <Show
                                                    when={
                                                        isConnectSource() ||
                                                        isSelected()
                                                    }
                                                >
                                                    <rect
                                                        x={shape.x - 2}
                                                        y={shape.y - 2}
                                                        width={shape.width + 4}
                                                        height={
                                                            shape.height + 4
                                                        }
                                                        rx={Math.max(
                                                            0,
                                                            (shape.cornerRadius ??
                                                                0) + 2,
                                                        )}
                                                        ry={Math.max(
                                                            0,
                                                            (shape.cornerRadius ??
                                                                0) + 2,
                                                        )}
                                                        fill="none"
                                                        stroke={
                                                            isConnectSource()
                                                                ? "#16a34a"
                                                                : "#3b82f6"
                                                        }
                                                        stroke-width={2}
                                                        stroke-dasharray={
                                                            isConnectSource()
                                                                ? undefined
                                                                : "4 2"
                                                        }
                                                        style={{
                                                            "pointer-events":
                                                                "none",
                                                        }}
                                                    />
                                                </Show>
                                                <Show
                                                    when={
                                                        isSingleSelected() &&
                                                        !props.connectMode
                                                    }
                                                >
                                                    <For each={RESIZE_CORNERS}>
                                                        {(c) => {
                                                            const b = bounds()
                                                            const cx =
                                                                c.key ===
                                                                    "nw" ||
                                                                c.key === "sw"
                                                                    ? b.minX
                                                                    : b.maxX
                                                            const cy =
                                                                c.key ===
                                                                    "nw" ||
                                                                c.key === "ne"
                                                                    ? b.minY
                                                                    : b.maxY
                                                            return (
                                                                <rect
                                                                    x={cx - 4}
                                                                    y={cy - 4}
                                                                    width={8}
                                                                    height={8}
                                                                    rx={2}
                                                                    fill="#ffffff"
                                                                    stroke="#3b82f6"
                                                                    stroke-width={
                                                                        2
                                                                    }
                                                                    style={{
                                                                        cursor: c.cursor,
                                                                    }}
                                                                    onPointerDown={(
                                                                        e,
                                                                    ) =>
                                                                        props.onResizeCornerDown(
                                                                            e,
                                                                            shape,
                                                                            c.key,
                                                                        )
                                                                    }
                                                                />
                                                            )
                                                        }}
                                                    </For>
                                                </Show>
                                            </g>
                                        </Match>

                                        <Match when={shape.type === "ellipse"}>
                                            <g opacity={shapeOpacity()}>
                                                <ellipse
                                                    cx={
                                                        shape.x +
                                                        shape.width / 2
                                                    }
                                                    cy={
                                                        shape.y +
                                                        shape.height / 2
                                                    }
                                                    rx={shape.width / 2}
                                                    ry={shape.height / 2}
                                                    fill={resolvedFill()}
                                                    filter={resolvedFilter()}
                                                    stroke={
                                                        hasBorder()
                                                            ? borderColor()
                                                            : "none"
                                                    }
                                                    stroke-width={
                                                        hasBorder()
                                                            ? isDoubleBorder()
                                                                ? doubleMetrics()
                                                                      .subStrokeWidth
                                                                : borderWidth()
                                                            : 0
                                                    }
                                                    stroke-dasharray={
                                                        hasBorder() &&
                                                        !isDoubleBorder()
                                                            ? borderDash()
                                                            : undefined
                                                    }
                                                    style={{
                                                        cursor: props.connectMode
                                                            ? "crosshair"
                                                            : "grab",
                                                    }}
                                                    onPointerDown={(e) =>
                                                        props.onShapePointerDown(
                                                            e,
                                                            shape,
                                                        )
                                                    }
                                                    onDblClick={(e) =>
                                                        props.onShapeDoubleClick(
                                                            e,
                                                            shape,
                                                        )
                                                    }
                                                />
                                                {renderNodeLabelOverlay(shape)}
                                                <Show when={isDoubleBorder()}>
                                                    <ellipse
                                                        cx={
                                                            shape.x +
                                                            shape.width / 2
                                                        }
                                                        cy={
                                                            shape.y +
                                                            shape.height / 2
                                                        }
                                                        rx={Math.max(
                                                            1,
                                                            shape.width / 2 -
                                                                doubleMetrics()
                                                                    .inset,
                                                        )}
                                                        ry={Math.max(
                                                            1,
                                                            shape.height / 2 -
                                                                doubleMetrics()
                                                                    .inset,
                                                        )}
                                                        fill="none"
                                                        stroke={borderColor()}
                                                        stroke-width={
                                                            doubleMetrics()
                                                                .subStrokeWidth
                                                        }
                                                        style={{
                                                            "pointer-events":
                                                                "none",
                                                        }}
                                                    />
                                                </Show>
                                                <Show
                                                    when={
                                                        isConnectSource() ||
                                                        isSelected()
                                                    }
                                                >
                                                    <ellipse
                                                        cx={
                                                            shape.x +
                                                            shape.width / 2
                                                        }
                                                        cy={
                                                            shape.y +
                                                            shape.height / 2
                                                        }
                                                        rx={shape.width / 2 + 2}
                                                        ry={
                                                            shape.height / 2 + 2
                                                        }
                                                        fill="none"
                                                        stroke={
                                                            isConnectSource()
                                                                ? "#16a34a"
                                                                : "#3b82f6"
                                                        }
                                                        stroke-width={2}
                                                        stroke-dasharray={
                                                            isConnectSource()
                                                                ? undefined
                                                                : "4 2"
                                                        }
                                                        style={{
                                                            "pointer-events":
                                                                "none",
                                                        }}
                                                    />
                                                </Show>
                                                <Show
                                                    when={
                                                        isSingleSelected() &&
                                                        !props.connectMode
                                                    }
                                                >
                                                    <For each={RESIZE_CORNERS}>
                                                        {(c) => {
                                                            const b = bounds()
                                                            const cx =
                                                                c.key ===
                                                                    "nw" ||
                                                                c.key === "sw"
                                                                    ? b.minX
                                                                    : b.maxX
                                                            const cy =
                                                                c.key ===
                                                                    "nw" ||
                                                                c.key === "ne"
                                                                    ? b.minY
                                                                    : b.maxY
                                                            return (
                                                                <rect
                                                                    x={cx - 4}
                                                                    y={cy - 4}
                                                                    width={8}
                                                                    height={8}
                                                                    rx={2}
                                                                    fill="#ffffff"
                                                                    stroke="#3b82f6"
                                                                    stroke-width={
                                                                        2
                                                                    }
                                                                    style={{
                                                                        cursor: c.cursor,
                                                                    }}
                                                                    onPointerDown={(
                                                                        e,
                                                                    ) =>
                                                                        props.onResizeCornerDown(
                                                                            e,
                                                                            shape,
                                                                            c.key,
                                                                        )
                                                                    }
                                                                />
                                                            )
                                                        }}
                                                    </For>
                                                </Show>
                                            </g>
                                        </Match>

                                        <Match when={shape.type === "diamond"}>
                                            <g opacity={shapeOpacity()}>
                                                <polygon
                                                    points={getDiamondPoints(
                                                        shape,
                                                    )}
                                                    fill={resolvedFill()}
                                                    filter={resolvedFilter()}
                                                    stroke={
                                                        hasBorder()
                                                            ? borderColor()
                                                            : "none"
                                                    }
                                                    stroke-width={
                                                        hasBorder()
                                                            ? isDoubleBorder()
                                                                ? doubleMetrics()
                                                                      .subStrokeWidth
                                                                : borderWidth()
                                                            : 0
                                                    }
                                                    stroke-dasharray={
                                                        hasBorder() &&
                                                        !isDoubleBorder()
                                                            ? borderDash()
                                                            : undefined
                                                    }
                                                    style={{
                                                        cursor: props.connectMode
                                                            ? "crosshair"
                                                            : "grab",
                                                    }}
                                                    onPointerDown={(e) =>
                                                        props.onShapePointerDown(
                                                            e,
                                                            shape,
                                                        )
                                                    }
                                                    onDblClick={(e) =>
                                                        props.onShapeDoubleClick(
                                                            e,
                                                            shape,
                                                        )
                                                    }
                                                />
                                                {renderNodeLabelOverlay(shape)}
                                                <Show when={isDoubleBorder()}>
                                                    <polygon
                                                        points={getDiamondPoints(
                                                            shape,
                                                            doubleMetrics()
                                                                .inset,
                                                        )}
                                                        fill="none"
                                                        stroke={borderColor()}
                                                        stroke-width={
                                                            doubleMetrics()
                                                                .subStrokeWidth
                                                        }
                                                        style={{
                                                            "pointer-events":
                                                                "none",
                                                        }}
                                                    />
                                                </Show>
                                                <Show
                                                    when={
                                                        isConnectSource() ||
                                                        isSelected()
                                                    }
                                                >
                                                    <polygon
                                                        points={getDiamondPoints(
                                                            shape,
                                                        )}
                                                        fill="none"
                                                        stroke={
                                                            isConnectSource()
                                                                ? "#16a34a"
                                                                : "#3b82f6"
                                                        }
                                                        stroke-width={2}
                                                        stroke-dasharray={
                                                            isConnectSource()
                                                                ? undefined
                                                                : "4 2"
                                                        }
                                                        style={{
                                                            "pointer-events":
                                                                "none",
                                                        }}
                                                    />
                                                </Show>
                                                <Show
                                                    when={
                                                        isSingleSelected() &&
                                                        !props.connectMode
                                                    }
                                                >
                                                    <For each={RESIZE_CORNERS}>
                                                        {(c) => {
                                                            const b = bounds()
                                                            const cx =
                                                                c.key ===
                                                                    "nw" ||
                                                                c.key === "sw"
                                                                    ? b.minX
                                                                    : b.maxX
                                                            const cy =
                                                                c.key ===
                                                                    "nw" ||
                                                                c.key === "ne"
                                                                    ? b.minY
                                                                    : b.maxY
                                                            return (
                                                                <rect
                                                                    x={cx - 4}
                                                                    y={cy - 4}
                                                                    width={8}
                                                                    height={8}
                                                                    rx={2}
                                                                    fill="#ffffff"
                                                                    stroke="#3b82f6"
                                                                    stroke-width={
                                                                        2
                                                                    }
                                                                    style={{
                                                                        cursor: c.cursor,
                                                                    }}
                                                                    onPointerDown={(
                                                                        e,
                                                                    ) =>
                                                                        props.onResizeCornerDown(
                                                                            e,
                                                                            shape,
                                                                            c.key,
                                                                        )
                                                                    }
                                                                />
                                                            )
                                                        }}
                                                    </For>
                                                </Show>
                                            </g>
                                        </Match>

                                        <Match when={shape.type === "line"}>
                                            <g opacity={shapeOpacity()}>
                                                <line
                                                    x1={shape.x}
                                                    y1={shape.y}
                                                    x2={
                                                        shape.x2 ??
                                                        shape.x + 100
                                                    }
                                                    y2={shape.y2 ?? shape.y}
                                                    stroke="transparent"
                                                    stroke-width={Math.max(
                                                        14,
                                                        (shape.strokeWidth ??
                                                            4) + 10,
                                                    )}
                                                    stroke-linecap="round"
                                                    style={{
                                                        cursor: props.connectMode
                                                            ? "crosshair"
                                                            : "grab",
                                                    }}
                                                    onPointerDown={(e) =>
                                                        props.onShapePointerDown(
                                                            e,
                                                            shape,
                                                        )
                                                    }
                                                />
                                                <line
                                                    x1={shape.x}
                                                    y1={shape.y}
                                                    x2={
                                                        shape.x2 ??
                                                        shape.x + 100
                                                    }
                                                    y2={shape.y2 ?? shape.y}
                                                    stroke={
                                                        isConnectSource()
                                                            ? "#16a34a"
                                                            : shape.fill
                                                    }
                                                    stroke-width={
                                                        shape.strokeWidth ?? 4
                                                    }
                                                    stroke-linecap="round"
                                                    filter={resolvedFilter()}
                                                    style={{
                                                        "pointer-events":
                                                            "none",
                                                    }}
                                                />
                                                <Show
                                                    when={
                                                        isSingleSelected() &&
                                                        !props.connectMode
                                                    }
                                                >
                                                    <circle
                                                        cx={shape.x}
                                                        cy={shape.y}
                                                        r={6}
                                                        fill="#ffffff"
                                                        stroke="#3b82f6"
                                                        stroke-width={2}
                                                        style={{
                                                            cursor: "move",
                                                        }}
                                                        onPointerDown={(e) =>
                                                            props.onEndpointDown(
                                                                e,
                                                                shape,
                                                                "endpoint1",
                                                            )
                                                        }
                                                    />
                                                    <circle
                                                        cx={
                                                            shape.x2 ??
                                                            shape.x + 100
                                                        }
                                                        cy={shape.y2 ?? shape.y}
                                                        r={6}
                                                        fill="#ffffff"
                                                        stroke="#3b82f6"
                                                        stroke-width={2}
                                                        style={{
                                                            cursor: "move",
                                                        }}
                                                        onPointerDown={(e) =>
                                                            props.onEndpointDown(
                                                                e,
                                                                shape,
                                                                "endpoint2",
                                                            )
                                                        }
                                                    />
                                                </Show>
                                            </g>
                                        </Match>

                                        <Match when={shape.type === "text"}>
                                            <text
                                                x={shape.x}
                                                y={shape.y}
                                                fill={shape.fill}
                                                opacity={shapeOpacity()}
                                                filter={resolvedFilter()}
                                                stroke={
                                                    hasBorder()
                                                        ? borderColor()
                                                        : "none"
                                                }
                                                stroke-width={
                                                    hasBorder()
                                                        ? Math.max(
                                                              0.5,
                                                              borderWidth() *
                                                                  0.4,
                                                          )
                                                        : 0
                                                }
                                                stroke-dasharray={
                                                    hasBorder() &&
                                                    !isDoubleBorder()
                                                        ? borderDash()
                                                        : undefined
                                                }
                                                font-size={shape.fontSize || 24}
                                                font-family={
                                                    shape.fontFamily ||
                                                    "sans-serif"
                                                }
                                                font-weight={
                                                    shape.fontWeight || "normal"
                                                }
                                                font-style={
                                                    shape.fontStyle || "normal"
                                                }
                                                text-anchor={
                                                    shape.textAlign || "start"
                                                }
                                                dominant-baseline="hanging"
                                                style={{
                                                    cursor: props.connectMode
                                                        ? "crosshair"
                                                        : "grab",
                                                    "user-select": "none",
                                                    "text-decoration":
                                                        isConnectSource()
                                                            ? "underline wavy #16a34a"
                                                            : isSelected()
                                                              ? "underline dashed #3b82f6"
                                                              : hasBorder()
                                                                ? isDoubleBorder()
                                                                    ? "underline double"
                                                                    : "underline"
                                                                : "none",
                                                }}
                                                onPointerDown={(e) =>
                                                    props.onShapePointerDown(
                                                        e,
                                                        shape,
                                                    )
                                                }
                                                onDblClick={(e) =>
                                                    props.onShapeDoubleClick(
                                                        e,
                                                        shape,
                                                    )
                                                }
                                            >
                                                {shape.text}
                                            </text>
                                        </Match>

                                        <Match when={shape.type === "group"}>
                                            <g
                                                opacity={shapeOpacity()}
                                                filter={resolvedFilter()}
                                                style={{
                                                    cursor: props.connectMode
                                                        ? "crosshair"
                                                        : "grab",
                                                }}
                                                onPointerDown={(e) =>
                                                    props.onShapePointerDown(
                                                        e,
                                                        shape,
                                                    )
                                                }
                                            >
                                                <rect
                                                    x={bounds().minX}
                                                    y={bounds().minY}
                                                    width={Math.max(
                                                        1,
                                                        bounds().maxX -
                                                            bounds().minX,
                                                    )}
                                                    height={Math.max(
                                                        1,
                                                        bounds().maxY -
                                                            bounds().minY,
                                                    )}
                                                    fill="transparent"
                                                />
                                                <For
                                                    each={shape.children || []}
                                                >
                                                    {(child) => {
                                                        const cHasBorder = () =>
                                                            Boolean(
                                                                child.borderEnabled,
                                                            )
                                                        const cIsDouble = () =>
                                                            cHasBorder() &&
                                                            child.borderStyle ===
                                                                "double"
                                                        const cBorderColor =
                                                            () =>
                                                                child.borderColor ||
                                                                DEFAULT_BORDER_COLOR
                                                        const cBorderWidth =
                                                            () =>
                                                                Math.max(
                                                                    1,
                                                                    child.borderWidth ??
                                                                        DEFAULT_BORDER_WIDTH,
                                                                )
                                                        const cDouble = () =>
                                                            getDoubleLineMetrics(
                                                                cBorderWidth(),
                                                            )
                                                        const cFill = () =>
                                                            resolveFillAttr(
                                                                child,
                                                            )
                                                        const cFilter = () =>
                                                            child.shadowEnabled
                                                                ? `url(#${getShadowDefId(child)})`
                                                                : undefined

                                                        return (
                                                            <Switch>
                                                                <Match
                                                                    when={
                                                                        child.type ===
                                                                        "rect"
                                                                    }
                                                                >
                                                                    <g
                                                                        opacity={
                                                                            child.opacity ??
                                                                            1
                                                                        }
                                                                    >
                                                                        <rect
                                                                            x={
                                                                                child.x
                                                                            }
                                                                            y={
                                                                                child.y
                                                                            }
                                                                            width={
                                                                                child.width
                                                                            }
                                                                            height={
                                                                                child.height
                                                                            }
                                                                            rx={Math.max(
                                                                                0,
                                                                                child.cornerRadius ??
                                                                                    0,
                                                                            )}
                                                                            ry={Math.max(
                                                                                0,
                                                                                child.cornerRadius ??
                                                                                    0,
                                                                            )}
                                                                            fill={cFill()}
                                                                            filter={cFilter()}
                                                                            stroke={
                                                                                cHasBorder()
                                                                                    ? cBorderColor()
                                                                                    : "none"
                                                                            }
                                                                            stroke-width={
                                                                                cHasBorder()
                                                                                    ? cIsDouble()
                                                                                        ? cDouble()
                                                                                              .subStrokeWidth
                                                                                        : cBorderWidth()
                                                                                    : 0
                                                                            }
                                                                            stroke-dasharray={
                                                                                cHasBorder() &&
                                                                                !cIsDouble()
                                                                                    ? getBorderDashArray(
                                                                                          child.borderStyle,
                                                                                          cBorderWidth(),
                                                                                      )
                                                                                    : undefined
                                                                            }
                                                                        />
                                                                        {renderNodeLabelOverlay(
                                                                            child,
                                                                        )}
                                                                        <Show
                                                                            when={cIsDouble()}
                                                                        >
                                                                            <rect
                                                                                x={
                                                                                    child.x +
                                                                                    cDouble()
                                                                                        .inset
                                                                                }
                                                                                y={
                                                                                    child.y +
                                                                                    cDouble()
                                                                                        .inset
                                                                                }
                                                                                width={Math.max(
                                                                                    1,
                                                                                    child.width -
                                                                                        cDouble()
                                                                                            .inset *
                                                                                            2,
                                                                                )}
                                                                                height={Math.max(
                                                                                    1,
                                                                                    child.height -
                                                                                        cDouble()
                                                                                            .inset *
                                                                                            2,
                                                                                )}
                                                                                rx={Math.max(
                                                                                    0,
                                                                                    (child.cornerRadius ??
                                                                                        0) -
                                                                                        cDouble()
                                                                                            .inset *
                                                                                            0.6,
                                                                                )}
                                                                                ry={Math.max(
                                                                                    0,
                                                                                    (child.cornerRadius ??
                                                                                        0) -
                                                                                        cDouble()
                                                                                            .inset *
                                                                                            0.6,
                                                                                )}
                                                                                fill="none"
                                                                                stroke={cBorderColor()}
                                                                                stroke-width={
                                                                                    cDouble()
                                                                                        .subStrokeWidth
                                                                                }
                                                                            />
                                                                        </Show>
                                                                    </g>
                                                                </Match>
                                                                <Match
                                                                    when={
                                                                        child.type ===
                                                                        "ellipse"
                                                                    }
                                                                >
                                                                    <g
                                                                        opacity={
                                                                            child.opacity ??
                                                                            1
                                                                        }
                                                                    >
                                                                        <ellipse
                                                                            cx={
                                                                                child.x +
                                                                                child.width /
                                                                                    2
                                                                            }
                                                                            cy={
                                                                                child.y +
                                                                                child.height /
                                                                                    2
                                                                            }
                                                                            rx={
                                                                                child.width /
                                                                                2
                                                                            }
                                                                            ry={
                                                                                child.height /
                                                                                2
                                                                            }
                                                                            fill={cFill()}
                                                                            filter={cFilter()}
                                                                            stroke={
                                                                                cHasBorder()
                                                                                    ? cBorderColor()
                                                                                    : "none"
                                                                            }
                                                                            stroke-width={
                                                                                cHasBorder()
                                                                                    ? cIsDouble()
                                                                                        ? cDouble()
                                                                                              .subStrokeWidth
                                                                                        : cBorderWidth()
                                                                                    : 0
                                                                            }
                                                                            stroke-dasharray={
                                                                                cHasBorder() &&
                                                                                !cIsDouble()
                                                                                    ? getBorderDashArray(
                                                                                          child.borderStyle,
                                                                                          cBorderWidth(),
                                                                                      )
                                                                                    : undefined
                                                                            }
                                                                        />
                                                                        {renderNodeLabelOverlay(
                                                                            child,
                                                                        )}
                                                                        <Show
                                                                            when={cIsDouble()}
                                                                        >
                                                                            <ellipse
                                                                                cx={
                                                                                    child.x +
                                                                                    child.width /
                                                                                        2
                                                                                }
                                                                                cy={
                                                                                    child.y +
                                                                                    child.height /
                                                                                        2
                                                                                }
                                                                                rx={Math.max(
                                                                                    1,
                                                                                    child.width /
                                                                                        2 -
                                                                                        cDouble()
                                                                                            .inset,
                                                                                )}
                                                                                ry={Math.max(
                                                                                    1,
                                                                                    child.height /
                                                                                        2 -
                                                                                        cDouble()
                                                                                            .inset,
                                                                                )}
                                                                                fill="none"
                                                                                stroke={cBorderColor()}
                                                                                stroke-width={
                                                                                    cDouble()
                                                                                        .subStrokeWidth
                                                                                }
                                                                            />
                                                                        </Show>
                                                                    </g>
                                                                </Match>
                                                                <Match
                                                                    when={
                                                                        child.type ===
                                                                        "diamond"
                                                                    }
                                                                >
                                                                    <g
                                                                        opacity={
                                                                            child.opacity ??
                                                                            1
                                                                        }
                                                                    >
                                                                        <polygon
                                                                            points={getDiamondPoints(
                                                                                child,
                                                                            )}
                                                                            fill={cFill()}
                                                                            filter={cFilter()}
                                                                            stroke={
                                                                                cHasBorder()
                                                                                    ? cBorderColor()
                                                                                    : "none"
                                                                            }
                                                                            stroke-width={
                                                                                cHasBorder()
                                                                                    ? cIsDouble()
                                                                                        ? cDouble()
                                                                                              .subStrokeWidth
                                                                                        : cBorderWidth()
                                                                                    : 0
                                                                            }
                                                                            stroke-dasharray={
                                                                                cHasBorder() &&
                                                                                !cIsDouble()
                                                                                    ? getBorderDashArray(
                                                                                          child.borderStyle,
                                                                                          cBorderWidth(),
                                                                                      )
                                                                                    : undefined
                                                                            }
                                                                        />
                                                                        {renderNodeLabelOverlay(
                                                                            child,
                                                                        )}
                                                                        <Show
                                                                            when={cIsDouble()}
                                                                        >
                                                                            <polygon
                                                                                points={getDiamondPoints(
                                                                                    child,
                                                                                    cDouble()
                                                                                        .inset,
                                                                                )}
                                                                                fill="none"
                                                                                stroke={cBorderColor()}
                                                                                stroke-width={
                                                                                    cDouble()
                                                                                        .subStrokeWidth
                                                                                }
                                                                            />
                                                                        </Show>
                                                                    </g>
                                                                </Match>
                                                                <Match
                                                                    when={
                                                                        child.type ===
                                                                        "line"
                                                                    }
                                                                >
                                                                    <line
                                                                        x1={
                                                                            child.x
                                                                        }
                                                                        y1={
                                                                            child.y
                                                                        }
                                                                        x2={
                                                                            child.x2 ??
                                                                            child.x +
                                                                                100
                                                                        }
                                                                        y2={
                                                                            child.y2 ??
                                                                            child.y
                                                                        }
                                                                        stroke={
                                                                            child.fill
                                                                        }
                                                                        opacity={
                                                                            child.opacity ??
                                                                            1
                                                                        }
                                                                        stroke-width={
                                                                            child.strokeWidth ??
                                                                            4
                                                                        }
                                                                        stroke-linecap="round"
                                                                    />
                                                                </Match>
                                                                <Match
                                                                    when={
                                                                        child.type ===
                                                                        "text"
                                                                    }
                                                                >
                                                                    <text
                                                                        x={
                                                                            child.x
                                                                        }
                                                                        y={
                                                                            child.y
                                                                        }
                                                                        fill={
                                                                            child.fill
                                                                        }
                                                                        opacity={
                                                                            child.opacity ??
                                                                            1
                                                                        }
                                                                        font-size={
                                                                            child.fontSize ||
                                                                            24
                                                                        }
                                                                        font-family={
                                                                            child.fontFamily ||
                                                                            "sans-serif"
                                                                        }
                                                                        font-weight={
                                                                            child.fontWeight ||
                                                                            "normal"
                                                                        }
                                                                        font-style={
                                                                            child.fontStyle ||
                                                                            "normal"
                                                                        }
                                                                        text-anchor={
                                                                            child.textAlign ||
                                                                            "start"
                                                                        }
                                                                        dominant-baseline="hanging"
                                                                    >
                                                                        {
                                                                            child.text
                                                                        }
                                                                    </text>
                                                                </Match>
                                                            </Switch>
                                                        )
                                                    }}
                                                </For>
                                                <Show when={hasBorder()}>
                                                    <g
                                                        style={{
                                                            "pointer-events":
                                                                "none",
                                                        }}
                                                    >
                                                        <rect
                                                            x={bounds().minX}
                                                            y={bounds().minY}
                                                            width={Math.max(
                                                                1,
                                                                bounds().maxX -
                                                                    bounds()
                                                                        .minX,
                                                            )}
                                                            height={Math.max(
                                                                1,
                                                                bounds().maxY -
                                                                    bounds()
                                                                        .minY,
                                                            )}
                                                            fill="none"
                                                            stroke={borderColor()}
                                                            stroke-width={
                                                                isDoubleBorder()
                                                                    ? doubleMetrics()
                                                                          .subStrokeWidth
                                                                    : borderWidth()
                                                            }
                                                            stroke-dasharray={
                                                                !isDoubleBorder()
                                                                    ? borderDash()
                                                                    : undefined
                                                            }
                                                        />
                                                        <Show
                                                            when={isDoubleBorder()}
                                                        >
                                                            <rect
                                                                x={
                                                                    bounds()
                                                                        .minX +
                                                                    doubleMetrics()
                                                                        .inset
                                                                }
                                                                y={
                                                                    bounds()
                                                                        .minY +
                                                                    doubleMetrics()
                                                                        .inset
                                                                }
                                                                width={Math.max(
                                                                    1,
                                                                    bounds()
                                                                        .maxX -
                                                                        bounds()
                                                                            .minX -
                                                                        doubleMetrics()
                                                                            .inset *
                                                                            2,
                                                                )}
                                                                height={Math.max(
                                                                    1,
                                                                    bounds()
                                                                        .maxY -
                                                                        bounds()
                                                                            .minY -
                                                                        doubleMetrics()
                                                                            .inset *
                                                                            2,
                                                                )}
                                                                fill="none"
                                                                stroke={borderColor()}
                                                                stroke-width={
                                                                    doubleMetrics()
                                                                        .subStrokeWidth
                                                                }
                                                            />
                                                        </Show>
                                                    </g>
                                                </Show>
                                                <Show
                                                    when={
                                                        isSelected() ||
                                                        isConnectSource()
                                                    }
                                                >
                                                    <rect
                                                        x={bounds().minX - 2}
                                                        y={bounds().minY - 2}
                                                        width={
                                                            bounds().maxX -
                                                            bounds().minX +
                                                            4
                                                        }
                                                        height={
                                                            bounds().maxY -
                                                            bounds().minY +
                                                            4
                                                        }
                                                        fill="none"
                                                        stroke={
                                                            isConnectSource()
                                                                ? "#16a34a"
                                                                : "#8b5cf6"
                                                        }
                                                        stroke-width={1.5}
                                                        stroke-dasharray="4 3"
                                                        style={{
                                                            "pointer-events":
                                                                "none",
                                                        }}
                                                    />
                                                </Show>
                                                <Show
                                                    when={
                                                        isSingleSelected() &&
                                                        !props.connectMode
                                                    }
                                                >
                                                    <For each={RESIZE_CORNERS}>
                                                        {(c) => {
                                                            const b = bounds()
                                                            const cx =
                                                                c.key ===
                                                                    "nw" ||
                                                                c.key === "sw"
                                                                    ? b.minX
                                                                    : b.maxX
                                                            const cy =
                                                                c.key ===
                                                                    "nw" ||
                                                                c.key === "ne"
                                                                    ? b.minY
                                                                    : b.maxY
                                                            return (
                                                                <rect
                                                                    x={cx - 4}
                                                                    y={cy - 4}
                                                                    width={8}
                                                                    height={8}
                                                                    rx={2}
                                                                    fill="#ffffff"
                                                                    stroke="#3b82f6"
                                                                    stroke-width={
                                                                        2
                                                                    }
                                                                    style={{
                                                                        cursor: c.cursor,
                                                                    }}
                                                                    onPointerDown={(
                                                                        e,
                                                                    ) =>
                                                                        props.onResizeCornerDown(
                                                                            e,
                                                                            shape,
                                                                            c.key,
                                                                        )
                                                                    }
                                                                />
                                                            )
                                                        }}
                                                    </For>
                                                </Show>
                                            </g>
                                        </Match>
                                    </Switch>
                                )
                            }}
                        </For>

                        {/* 3. 終端位置が「辺」のコネクタ（前面 + ウェイポイントハンドル + ラベルバッジ） */}
                        <For
                            each={props.connectors.filter(
                                (c) => c.anchorMode === "edge",
                            )}
                        >
                            {(conn) => {
                                const geom = () =>
                                    computeConnectorGeometry(
                                        conn,
                                        props.shapes,
                                        props.connectors,
                                    )
                                const isSelected = () =>
                                    props.selectedConnectorId === conn.id
                                const strokeColor = () =>
                                    isSelected() ? "#3b82f6" : conn.stroke
                                const tipSize = () =>
                                    Math.max(8, conn.strokeWidth * 4 + 4)

                                return (
                                    <Show when={geom()}>
                                        {(g) => (
                                            <g opacity={conn.opacity ?? 1}>
                                                <path
                                                    d={g().pathD}
                                                    fill="none"
                                                    stroke="transparent"
                                                    stroke-width={Math.max(
                                                        12,
                                                        conn.strokeWidth + 8,
                                                    )}
                                                    style={{
                                                        cursor: "pointer",
                                                    }}
                                                    onPointerDown={(e) => {
                                                        e.stopPropagation()
                                                        props.onSelectConnector(
                                                            conn.id,
                                                        )
                                                    }}
                                                />
                                                <path
                                                    d={g().pathD}
                                                    fill="none"
                                                    stroke={strokeColor()}
                                                    stroke-width={
                                                        isSelected()
                                                            ? conn.strokeWidth +
                                                              1
                                                            : conn.strokeWidth
                                                    }
                                                    stroke-dasharray={
                                                        isSelected()
                                                            ? "6 3"
                                                            : undefined
                                                    }
                                                    style={{
                                                        "pointer-events":
                                                            "none",
                                                    }}
                                                />

                                                {/* A端（始点）エッジ形状 */}
                                                {renderConnectorCap(
                                                    g().effectiveStartEndType,
                                                    g().startX,
                                                    g().startY,
                                                    g().startTipAngleDeg,
                                                    strokeColor(),
                                                    props.canvasBg,
                                                    conn.strokeWidth,
                                                )}

                                                {/* B端（終点）エッジ形状 */}
                                                {renderConnectorCap(
                                                    g().effectiveEndEdgeType,
                                                    g().endX,
                                                    g().endY,
                                                    g().endTipAngleDeg,
                                                    strokeColor(),
                                                    props.canvasBg,
                                                    conn.strokeWidth,
                                                )}

                                                {/* コネクタラベルバッジ */}
                                                <Show when={conn.label}>
                                                    {(() => {
                                                        const badgeW = () =>
                                                            Math.max(
                                                                28,
                                                                (conn.label
                                                                    ?.length ||
                                                                    1) *
                                                                    11 +
                                                                    14,
                                                            )
                                                        return (
                                                            <g
                                                                style={{
                                                                    cursor: "pointer",
                                                                }}
                                                                onPointerDown={(
                                                                    e,
                                                                ) => {
                                                                    e.stopPropagation()
                                                                    props.onSelectConnector(
                                                                        conn.id,
                                                                    )
                                                                }}
                                                            >
                                                                <rect
                                                                    x={
                                                                        g()
                                                                            .midX -
                                                                        badgeW() /
                                                                            2
                                                                    }
                                                                    y={
                                                                        g()
                                                                            .midY -
                                                                        11
                                                                    }
                                                                    width={badgeW()}
                                                                    height={22}
                                                                    rx={11}
                                                                    fill={
                                                                        props.canvasBg
                                                                    }
                                                                    stroke={strokeColor()}
                                                                    stroke-width={
                                                                        1.2
                                                                    }
                                                                />
                                                                <text
                                                                    x={g().midX}
                                                                    y={g().midY}
                                                                    fill={strokeColor()}
                                                                    font-size="11"
                                                                    font-weight="700"
                                                                    text-anchor="middle"
                                                                    dominant-baseline="central"
                                                                    style={{
                                                                        "user-select":
                                                                            "none",
                                                                    }}
                                                                >
                                                                    {conn.label}
                                                                </text>
                                                            </g>
                                                        )
                                                    })()}
                                                </Show>

                                                {/* 選択時の経由点（ウェイポイント）ドラッグハンドル */}
                                                <Show when={isSelected()}>
                                                    <circle
                                                        cx={g().midX}
                                                        cy={
                                                            g().midY -
                                                            (conn.label
                                                                ? 18
                                                                : 0)
                                                        }
                                                        r={6}
                                                        fill="#f59e0b"
                                                        stroke="#ffffff"
                                                        stroke-width={2}
                                                        style={{
                                                            cursor: "move",
                                                        }}
                                                        onPointerDown={(e) =>
                                                            props.onWaypointDown(
                                                                e,
                                                                conn.id,
                                                            )
                                                        }
                                                    />
                                                </Show>
                                            </g>
                                        )}
                                    </Show>
                                )
                            }}
                        </For>

                        <Show when={props.marquee}>
                            {(box) => {
                                const x = () =>
                                    Math.min(box().startX, box().currentX)
                                const y = () =>
                                    Math.min(box().startY, box().currentY)
                                const w = () =>
                                    Math.abs(box().currentX - box().startX)
                                const h = () =>
                                    Math.abs(box().currentY - box().startY)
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
                                        style={{ "pointer-events": "none" }}
                                    />
                                )
                            }}
                        </Show>

                        <Show when={props.editingConnector}>
                            {(ec) => {
                                const geom = () =>
                                    computeConnectorGeometry(
                                        ec(),
                                        props.shapes,
                                        props.connectors,
                                    )
                                return (
                                    <Show when={geom()}>
                                        {(g) => (
                                            <foreignObject
                                                x={g().labelX - 90}
                                                y={g().labelY - 16}
                                                width={180}
                                                height={32}
                                            >
                                                <input
                                                    ref={(el) =>
                                                        setTimeout(() => {
                                                            el.focus()
                                                            el.select()
                                                        }, 0)
                                                    }
                                                    type="text"
                                                    value={ec().label || ""}
                                                    placeholder="ラベルを入力..."
                                                    onInput={(e) =>
                                                        props.onConnectorInlineEditInput(
                                                            ec(),
                                                            e.currentTarget
                                                                .value,
                                                        )
                                                    }
                                                    onBlur={() =>
                                                        props.onConnectorInlineEditFinish()
                                                    }
                                                    onKeyDown={(e) => {
                                                        if (
                                                            e.key === "Enter" ||
                                                            e.key === "Escape"
                                                        ) {
                                                            e.preventDefault()
                                                            props.onConnectorInlineEditFinish()
                                                        }
                                                    }}
                                                    style={{
                                                        width: "100%",
                                                        height: "28px",
                                                        "border-radius": "14px",
                                                        border: "2px solid #3b82f6",
                                                        "background-color":
                                                            props.canvasBg,
                                                        color: ec().stroke,
                                                        "font-size": `${ec().labelFontSize ?? 11}px`,
                                                        "font-weight": "700",
                                                        "text-align": "center",
                                                        outline: "none",
                                                        padding: "0 10px",
                                                        "box-sizing":
                                                            "border-box",
                                                    }}
                                                />
                                            </foreignObject>
                                        )}
                                    </Show>
                                )
                            }}
                        </Show>
                    </svg>
                </div>
            </div>

            {/* 下部ステータスバー */}
            <div
                style={{
                    display: "flex",
                    "align-items": "center",
                    "justify-content": "space-between",
                    padding: "6px 16px",
                    "background-color": props.theme.surface,
                    "border-top": `1px solid ${props.theme.border}`,
                    "font-size": "11px",
                    color: props.theme.textMuted,
                }}
            >
                <div>
                    アートボード: {props.canvasWidth} × {props.canvasHeight}px ｜ 要素:{" "}
                    {props.shapes.length}個 ｜ コネクタ:{" "}
                    {props.connectors.length}本
                </div>
                <div>
                    ダブルクリックでラベル編集 ・ オレンジ点で線経由点調整 ・
                    Ctrl/Cmd+Z で元に戻す
                </div>
            </div>
        </div>
    )
}
