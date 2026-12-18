import { For, Match, Show, Switch } from "solid-js"
import type {
    AlignType,
    Connector,
    ConnectorAnchorMode,
    ConnectorEdgeEndType,
    ConnectorLineType,
    EditorTheme,
    Shape,
    ShapeBorderStyle,
    TextAlignType,
} from "../types"
import {
    COLOR_SWATCHES,
    DEFAULT_BORDER_COLOR,
    DEFAULT_BORDER_STYLE,
    DEFAULT_BORDER_WIDTH,
    DEFAULT_GRADIENT_ANGLE,
    DEFAULT_GRADIENT_END,
    DEFAULT_SHADOW_BLUR,
    DEFAULT_SHADOW_COLOR,
    DEFAULT_SHADOW_OFFSET_X,
    DEFAULT_SHADOW_OFFSET_Y,
    FONT_OPTIONS,
} from "../constants"
import {
    getInputStyle,
    getSectionCardStyle,
    getSectionTitleStyle,
    getToolBtnStyle,
} from "../styles"

export interface InspectorPanelProps {
    theme: EditorTheme
    darkMode: boolean
    totalShapesCount: number
    selectedIds: string[]
    singleSelectedShape: Shape | null
    singleSelectedIndex: number
    selectedConnector: Connector | null
    hasSelectedGroup: boolean
    onUpdateShape: (
        id: string,
        updates: Partial<Shape>,
        recordHistory?: boolean,
    ) => void
    onUpdateShapesBulk: (updates: Partial<Shape>) => void
    onToggleLaneCollapse: (laneId: string) => void
    onUpdateConnector: (
        id: string,
        updates: Partial<Connector>,
        recordHistory?: boolean,
    ) => void
    onRemoveConnector: (id: string) => void
    onAlignShapes: (mode: AlignType) => void
    onConnectSelectedTwo: () => void
    onGroupSelected: () => void
    onUngroupSelected: () => void
}

export default function InspectorPanel(props: InspectorPanelProps) {
    const cardStyle = () => getSectionCardStyle(props.theme)
    const titleStyle = () => getSectionTitleStyle(props.theme)
    const inputStyle = () => getInputStyle(props.theme)
    const btnStyle = (active = false) => getToolBtnStyle(props.theme, active)

    const renderColorPalette = (
        currentColor: string,
        onSelect: (hex: string) => void,
    ) => (
        <div
            style={{
                display: "flex",
                "flex-wrap": "wrap",
                gap: "5px",
                "align-items": "center",
            }}
        >
            <For each={COLOR_SWATCHES}>
                {(hex) => {
                    const isMatch = () =>
                        currentColor.toLowerCase() === hex.toLowerCase()
                    return (
                        <button
                            type="button"
                            onClick={() => onSelect(hex)}
                            title={hex}
                            style={{
                                width: "20px",
                                height: "20px",
                                "border-radius": "5px",
                                "background-color": hex,
                                border: isMatch()
                                    ? "2px solid #3b82f6"
                                    : hex === "#ffffff"
                                      ? "1px solid #cbd5e1"
                                      : "1px solid rgba(148,163,184,0.35)",
                                cursor: "pointer",
                                padding: "0",
                                "box-shadow": isMatch()
                                    ? "0 0 0 2px rgba(59,130,246,0.35)"
                                    : "none",
                            }}
                        />
                    )
                }}
            </For>
            <label
                title="カスタムカラー"
                style={{
                    display: "inline-flex",
                    "align-items": "center",
                    gap: "4px",
                    "margin-left": "auto",
                    "font-size": "11px",
                    color: props.theme.textMuted,
                    cursor: "pointer",
                }}
            >
                <input
                    type="color"
                    value={currentColor}
                    onInput={(e) => onSelect(e.currentTarget.value)}
                    style={{
                        width: "24px",
                        height: "22px",
                        border: `1px solid ${props.theme.inputBorder}`,
                        "border-radius": "5px",
                        padding: "0",
                        cursor: "pointer",
                        background: "none",
                    }}
                />
            </label>
        </div>
    )

    const renderNodeLabelControls = (shape: Shape) => {
        if (
            shape.type !== "rect" &&
            shape.type !== "ellipse" &&
            shape.type !== "diamond" &&
            shape.type !== "lane"
        ) {
            return null
        }
        return (
            <div style={cardStyle()}>
                <div
                    style={{
                        display: "flex",
                        "justify-content": "space-between",
                        "align-items": "center",
                    }}
                >
                    <span style={titleStyle()}>
                        {shape.type === "lane"
                            ? "レーンタイトル"
                            : "図形ラベル (Node Text)"}
                    </span>
                    <Show when={shape.type !== "lane"}>
                        <label
                            style={{
                                display: "inline-flex",
                                "align-items": "center",
                                gap: "4px",
                                "font-size": "11px",
                                color: shape.autoFitLabel
                                    ? "#3b82f6"
                                    : props.theme.textMuted,
                                cursor: "pointer",
                            }}
                        >
                            <input
                                type="checkbox"
                                checked={Boolean(shape.autoFitLabel)}
                                onChange={(e) =>
                                    props.onUpdateShape(
                                        shape.id,
                                        {
                                            autoFitLabel:
                                                e.currentTarget.checked,
                                        },
                                        true,
                                    )
                                }
                            />
                            自動フィット
                        </label>
                    </Show>
                </div>

                <input
                    type="text"
                    style={inputStyle()}
                    placeholder="ラベルを入力"
                    value={shape.label || ""}
                    onInput={(e) =>
                        props.onUpdateShape(shape.id, {
                            label: e.currentTarget.value,
                        })
                    }
                />

                <div
                    style={{
                        display: "grid",
                        "grid-template-columns": "1fr 1fr",
                        gap: "8px",
                        "align-items": "center",
                    }}
                >
                    <label
                        style={{
                            display: "flex",
                            "align-items": "center",
                            "justify-content": "space-between",
                            "font-size": "12px",
                            color: props.theme.textMuted,
                        }}
                    >
                        <span>文字色</span>
                        <input
                            type="color"
                            value={shape.labelColor || "#ffffff"}
                            onInput={(e) =>
                                props.onUpdateShape(shape.id, {
                                    labelColor: e.currentTarget.value,
                                })
                            }
                            style={{
                                width: "28px",
                                height: "22px",
                                border: `1px solid ${props.theme.inputBorder}`,
                                "border-radius": "4px",
                                padding: 0,
                            }}
                        />
                    </label>
                    <label
                        style={{
                            display: "flex",
                            "align-items": "center",
                            gap: "6px",
                            "font-size": "12px",
                            color: props.theme.textMuted,
                        }}
                    >
                        <span>サイズ</span>
                        <input
                            type="number"
                            min="8"
                            max="64"
                            style={inputStyle()}
                            value={shape.labelFontSize ?? 14}
                            onInput={(e) =>
                                props.onUpdateShape(shape.id, {
                                    labelFontSize: Math.max(
                                        8,
                                        Number(e.currentTarget.value) || 14,
                                    ),
                                })
                            }
                        />
                    </label>
                </div>

                <Show when={shape.type === "lane"}>
                    <button
                        type="button"
                        onClick={() => props.onToggleLaneCollapse(shape.id)}
                        style={{
                            ...btnStyle(Boolean(shape.collapsed)),
                            "justify-content": "center",
                        }}
                    >
                        {shape.collapsed
                            ? "▸ レーンを展開する"
                            : "▾ レーンを折りたたむ"}
                    </button>
                </Show>
            </div>
        )
    }

    const renderShapeFillControls = (shape: Shape) => {
        const isGradient = () => shape.fillType === "gradient"
        const endColor = () => shape.gradientEndColor || DEFAULT_GRADIENT_END
        const angle = () => shape.gradientAngle ?? DEFAULT_GRADIENT_ANGLE

        return (
            <div style={cardStyle()}>
                <div
                    style={{
                        display: "flex",
                        "justify-content": "space-between",
                        "align-items": "center",
                    }}
                >
                    <span style={titleStyle()}>
                        {shape.type === "line"
                            ? "ストロークカラー"
                            : shape.type === "lane"
                              ? "レーンテーマ色"
                              : "塗りつぶし (Fill)"}
                    </span>
                    <Show
                        when={
                            shape.type !== "line" &&
                            shape.type !== "text" &&
                            shape.type !== "lane"
                        }
                    >
                        <div
                            style={{
                                display: "inline-flex",
                                "background-color": props.theme.surfaceAlt,
                                padding: "2px",
                                "border-radius": "6px",
                                border: `1px solid ${props.theme.border}`,
                            }}
                        >
                            <button
                                type="button"
                                onClick={() =>
                                    props.onUpdateShape(
                                        shape.id,
                                        { fillType: "solid" },
                                        true,
                                    )
                                }
                                style={{
                                    padding: "2px 8px",
                                    "font-size": "11px",
                                    "font-weight": "600",
                                    border: "none",
                                    "border-radius": "5px",
                                    "background-color": !isGradient()
                                        ? props.theme.surface
                                        : "transparent",
                                    color: !isGradient()
                                        ? props.theme.text
                                        : props.theme.textMuted,
                                    "box-shadow": !isGradient()
                                        ? "0 1px 2px rgba(0,0,0,0.12)"
                                        : "none",
                                    cursor: "pointer",
                                }}
                            >
                                単色
                            </button>
                            <button
                                type="button"
                                onClick={() =>
                                    props.onUpdateShape(
                                        shape.id,
                                        {
                                            fillType: "gradient",
                                            gradientEndColor: endColor(),
                                            gradientAngle: angle(),
                                        },
                                        true,
                                    )
                                }
                                style={{
                                    padding: "2px 8px",
                                    "font-size": "11px",
                                    "font-weight": "600",
                                    border: "none",
                                    "border-radius": "5px",
                                    "background-color": isGradient()
                                        ? props.theme.surface
                                        : "transparent",
                                    color: isGradient()
                                        ? props.theme.text
                                        : props.theme.textMuted,
                                    "box-shadow": isGradient()
                                        ? "0 1px 2px rgba(0,0,0,0.12)"
                                        : "none",
                                    cursor: "pointer",
                                }}
                            >
                                グラデーション
                            </button>
                        </div>
                    </Show>
                </div>

                <div>
                    <div
                        style={{
                            "font-size": "11px",
                            color: props.theme.textMuted,
                            "margin-bottom": "4px",
                        }}
                    >
                        {isGradient() ? "開始色" : "カラー"}
                    </div>
                    {renderColorPalette(shape.fill, (hex) =>
                        props.onUpdateShape(
                            shape.id,
                            shape.type === "lane"
                                ? { fill: hex, borderColor: hex }
                                : { fill: hex },
                        ),
                    )}
                </div>

                <Show
                    when={
                        isGradient() &&
                        shape.type !== "line" &&
                        shape.type !== "text" &&
                        shape.type !== "lane"
                    }
                >
                    <div>
                        <div
                            style={{
                                "font-size": "11px",
                                color: props.theme.textMuted,
                                "margin-bottom": "4px",
                            }}
                        >
                            終了色
                        </div>
                        {renderColorPalette(endColor(), (hex) =>
                            props.onUpdateShape(shape.id, {
                                gradientEndColor: hex,
                            }),
                        )}
                    </div>
                    <label
                        style={{
                            display: "flex",
                            "align-items": "center",
                            gap: "8px",
                            "font-size": "12px",
                            color: props.theme.textSubtle,
                        }}
                    >
                        <span>角度</span>
                        <input
                            type="range"
                            min="0"
                            max="360"
                            step="15"
                            value={angle()}
                            onInput={(e) =>
                                props.onUpdateShape(shape.id, {
                                    gradientAngle: Number(
                                        e.currentTarget.value,
                                    ),
                                })
                            }
                            style={{ flex: 1 }}
                        />
                        <span
                            style={{
                                "min-width": "34px",
                                "text-align": "right",
                                "font-variant-numeric": "tabular-nums",
                                color: props.theme.text,
                            }}
                        >
                            {angle()}°
                        </span>
                    </label>
                </Show>
            </div>
        )
    }

    const renderShapeBorderControls = (shape: Shape) => {
        const enabled = () => Boolean(shape.borderEnabled)
        const styleVal = () => shape.borderStyle || DEFAULT_BORDER_STYLE
        const colorVal = () => shape.borderColor || DEFAULT_BORDER_COLOR
        const widthVal = () => shape.borderWidth ?? DEFAULT_BORDER_WIDTH

        const styleChoices: { value: ShapeBorderStyle; label: string }[] = [
            { value: "solid", label: "実線" },
            { value: "dashed", label: "破線" },
            { value: "dotted", label: "点線" },
            { value: "double", label: "二重線" },
        ]

        return (
            <div style={cardStyle()}>
                <div
                    style={{
                        display: "flex",
                        "justify-content": "space-between",
                        "align-items": "center",
                    }}
                >
                    <span style={titleStyle()}>枠線 (Border)</span>
                    <label
                        style={{
                            display: "inline-flex",
                            "align-items": "center",
                            gap: "6px",
                            "font-size": "12px",
                            "font-weight": "600",
                            color: enabled()
                                ? "#3b82f6"
                                : props.theme.textMuted,
                            cursor: "pointer",
                        }}
                    >
                        <input
                            type="checkbox"
                            checked={enabled()}
                            onChange={(e) => {
                                const isOn = e.currentTarget.checked
                                props.onUpdateShape(
                                    shape.id,
                                    {
                                        borderEnabled: isOn,
                                        borderStyle: styleVal(),
                                        borderColor: colorVal(),
                                        borderWidth: widthVal(),
                                    },
                                    true,
                                )
                            }}
                        />
                        {enabled() ? "あり" : "なし"}
                    </label>
                </div>

                <Show when={enabled()}>
                    <div>
                        <div
                            style={{
                                "font-size": "11px",
                                color: props.theme.textMuted,
                                "margin-bottom": "4px",
                            }}
                        >
                            線種
                        </div>
                        <div
                            style={{
                                display: "grid",
                                "grid-template-columns": "repeat(4, 1fr)",
                                gap: "4px",
                                "background-color": props.theme.surfaceAlt,
                                padding: "3px",
                                "border-radius": "7px",
                                border: `1px solid ${props.theme.border}`,
                            }}
                        >
                            <For each={styleChoices}>
                                {(item) => {
                                    const active = () =>
                                        styleVal() === item.value
                                    return (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                props.onUpdateShape(
                                                    shape.id,
                                                    { borderStyle: item.value },
                                                    true,
                                                )
                                            }
                                            style={{
                                                padding: "4px 2px",
                                                "font-size": "11px",
                                                "font-weight": active()
                                                    ? "700"
                                                    : "500",
                                                border: "none",
                                                "border-radius": "5px",
                                                "background-color": active()
                                                    ? props.theme.surface
                                                    : "transparent",
                                                color: active()
                                                    ? props.theme.activeText
                                                    : props.theme.textMuted,
                                                "box-shadow": active()
                                                    ? "0 1px 2px rgba(0,0,0,0.12)"
                                                    : "none",
                                                cursor: "pointer",
                                            }}
                                        >
                                            {item.label}
                                        </button>
                                    )
                                }}
                            </For>
                        </div>
                    </div>

                    <div>
                        <div
                            style={{
                                "font-size": "11px",
                                color: props.theme.textMuted,
                                "margin-bottom": "4px",
                            }}
                        >
                            枠線カラー
                        </div>
                        {renderColorPalette(colorVal(), (hex) =>
                            props.onUpdateShape(shape.id, { borderColor: hex }),
                        )}
                    </div>

                    <label
                        style={{
                            display: "flex",
                            "align-items": "center",
                            gap: "8px",
                            "font-size": "12px",
                            color: props.theme.textSubtle,
                        }}
                    >
                        <span>太さ</span>
                        <input
                            type="range"
                            min="1"
                            max="16"
                            value={widthVal()}
                            onInput={(e) =>
                                props.onUpdateShape(shape.id, {
                                    borderWidth: Math.max(
                                        1,
                                        Number(e.currentTarget.value) ||
                                            DEFAULT_BORDER_WIDTH,
                                    ),
                                })
                            }
                            style={{ flex: 1 }}
                        />
                        <span
                            style={{
                                "min-width": "34px",
                                "text-align": "right",
                                "font-variant-numeric": "tabular-nums",
                                color: props.theme.text,
                            }}
                        >
                            {widthVal()}px
                        </span>
                    </label>
                </Show>
            </div>
        )
    }

    const renderShapeEffectsControls = (shape: Shape) => {
        const opacityPct = () => Math.round((shape.opacity ?? 1) * 100)
        const hasShadow = () => Boolean(shape.shadowEnabled)
        const shadowBlur = () => shape.shadowBlur ?? DEFAULT_SHADOW_BLUR
        const shadowOffsetY = () =>
            shape.shadowOffsetY ?? DEFAULT_SHADOW_OFFSET_Y
        const shadowColor = () => shape.shadowColor || DEFAULT_SHADOW_COLOR

        return (
            <div style={cardStyle()}>
                <span style={titleStyle()}>スタイル・エフェクト</span>

                <label
                    style={{
                        display: "flex",
                        "align-items": "center",
                        gap: "8px",
                        "font-size": "12px",
                        color: props.theme.textSubtle,
                    }}
                >
                    <span>不透明度</span>
                    <input
                        type="range"
                        min="10"
                        max="100"
                        step="5"
                        value={opacityPct()}
                        onInput={(e) =>
                            props.onUpdateShape(shape.id, {
                                opacity: Number(e.currentTarget.value) / 100,
                            })
                        }
                        style={{ flex: 1 }}
                    />
                    <span
                        style={{
                            "min-width": "36px",
                            "text-align": "right",
                            "font-variant-numeric": "tabular-nums",
                            color: props.theme.text,
                        }}
                    >
                        {opacityPct()}%
                    </span>
                </label>

                <Show when={shape.type === "rect" || shape.type === "lane"}>
                    <label
                        style={{
                            display: "flex",
                            "align-items": "center",
                            gap: "8px",
                            "font-size": "12px",
                            color: props.theme.textSubtle,
                        }}
                    >
                        <span>角丸</span>
                        <input
                            type="range"
                            min="0"
                            max="60"
                            value={shape.cornerRadius ?? 0}
                            onInput={(e) =>
                                props.onUpdateShape(shape.id, {
                                    cornerRadius: Math.max(
                                        0,
                                        Number(e.currentTarget.value) || 0,
                                    ),
                                })
                            }
                            style={{ flex: 1 }}
                        />
                        <span
                            style={{
                                "min-width": "36px",
                                "text-align": "right",
                                "font-variant-numeric": "tabular-nums",
                                color: props.theme.text,
                            }}
                        >
                            {shape.cornerRadius ?? 0}px
                        </span>
                    </label>
                </Show>

                <div
                    style={{
                        "border-top": `1px solid ${props.theme.border}`,
                        "padding-top": "8px",
                    }}
                >
                    <div
                        style={{
                            display: "flex",
                            "justify-content": "space-between",
                            "align-items": "center",
                        }}
                    >
                        <span
                            style={{
                                "font-size": "12px",
                                "font-weight": "600",
                                color: props.theme.text,
                            }}
                        >
                            ドロップシャドウ
                        </span>
                        <label
                            style={{
                                display: "inline-flex",
                                "align-items": "center",
                                gap: "5px",
                                "font-size": "12px",
                                color: hasShadow()
                                    ? "#3b82f6"
                                    : props.theme.textMuted,
                                cursor: "pointer",
                            }}
                        >
                            <input
                                type="checkbox"
                                checked={hasShadow()}
                                onChange={(e) =>
                                    props.onUpdateShape(
                                        shape.id,
                                        {
                                            shadowEnabled:
                                                e.currentTarget.checked,
                                            shadowColor: shadowColor(),
                                            shadowBlur: shadowBlur(),
                                            shadowOffsetX:
                                                shape.shadowOffsetX ??
                                                DEFAULT_SHADOW_OFFSET_X,
                                            shadowOffsetY: shadowOffsetY(),
                                        },
                                        true,
                                    )
                                }
                            />
                            {hasShadow() ? "ON" : "OFF"}
                        </label>
                    </div>

                    <Show when={hasShadow()}>
                        <div
                            style={{
                                display: "flex",
                                "flex-direction": "column",
                                gap: "6px",
                                "margin-top": "8px",
                            }}
                        >
                            <label
                                style={{
                                    display: "flex",
                                    "align-items": "center",
                                    gap: "8px",
                                    "font-size": "12px",
                                    color: props.theme.textMuted,
                                }}
                            >
                                <span>ぼかし</span>
                                <input
                                    type="range"
                                    min="0"
                                    max="24"
                                    value={shadowBlur()}
                                    onInput={(e) =>
                                        props.onUpdateShape(shape.id, {
                                            shadowBlur: Number(
                                                e.currentTarget.value,
                                            ),
                                        })
                                    }
                                    style={{ flex: 1 }}
                                />
                                <span
                                    style={{
                                        "min-width": "34px",
                                        "text-align": "right",
                                        color: props.theme.text,
                                    }}
                                >
                                    {shadowBlur()}px
                                </span>
                            </label>

                            <label
                                style={{
                                    display: "flex",
                                    "align-items": "center",
                                    gap: "8px",
                                    "font-size": "12px",
                                    color: props.theme.textMuted,
                                }}
                            >
                                <span>縦ずれ</span>
                                <input
                                    type="range"
                                    min="-16"
                                    max="24"
                                    value={shadowOffsetY()}
                                    onInput={(e) =>
                                        props.onUpdateShape(shape.id, {
                                            shadowOffsetY: Number(
                                                e.currentTarget.value,
                                            ),
                                        })
                                    }
                                    style={{ flex: 1 }}
                                />
                                <span
                                    style={{
                                        "min-width": "34px",
                                        "text-align": "right",
                                        color: props.theme.text,
                                    }}
                                >
                                    {shadowOffsetY()}px
                                </span>
                            </label>

                            <div
                                style={{
                                    display: "flex",
                                    "align-items": "center",
                                    "justify-content": "space-between",
                                    "font-size": "12px",
                                    color: props.theme.textMuted,
                                }}
                            >
                                <span>影の色</span>
                                <input
                                    type="color"
                                    value={shadowColor()}
                                    onInput={(e) =>
                                        props.onUpdateShape(shape.id, {
                                            shadowColor: e.currentTarget.value,
                                        })
                                    }
                                    style={{
                                        width: "28px",
                                        height: "22px",
                                        border: `1px solid ${props.theme.inputBorder}`,
                                        "border-radius": "4px",
                                        padding: 0,
                                    }}
                                />
                            </div>
                        </div>
                    </Show>
                </div>
            </div>
        )
    }

    return (
        <aside
            style={{
                width: "320px",
                "background-color": props.theme.surfaceAlt,
                "border-left": `1px solid ${props.theme.border}`,
                padding: "14px",
                "overflow-y": "auto",
                display: "flex",
                "flex-direction": "column",
                gap: "12px",
            }}
        >
            <div
                style={{
                    display: "flex",
                    "align-items": "center",
                    "justify-content": "space-between",
                }}
            >
                <h2
                    style={{
                        margin: 0,
                        "font-size": "14px",
                        "font-weight": "700",
                        color: props.theme.text,
                    }}
                >
                    インスペクター
                </h2>
                <span
                    style={{
                        "font-size": "11px",
                        color: props.theme.textMuted,
                    }}
                >
                    {props.selectedConnector
                        ? "コネクタ"
                        : props.selectedIds.length > 1
                          ? `${props.selectedIds.length}個選択`
                          : props.singleSelectedShape
                            ? props.singleSelectedShape.type.toUpperCase()
                            : "未選択"}
                </span>
            </div>

            <Switch
                fallback={
                    <div
                        style={{
                            ...cardStyle(),
                            "align-items": "center",
                            "text-align": "center",
                            padding: "28px 16px",
                            color: props.theme.textMuted,
                            "font-size": "12px",
                        }}
                    >
                        <div
                            style={{
                                "font-size": "22px",
                                "margin-bottom": "6px",
                                color: props.theme.textSubtle,
                            }}
                        >
                            ✦
                        </div>
                        <div>
                            キャンバス上の図形またはコネクタをクリックしてスタイルを編集できます（ダブルクリックでラベル編集）
                        </div>
                    </div>
                }
            >
                {/* コネクタ選択時 */}
                <Match when={props.selectedConnector}>
                    {(conn) => (
                        <div
                            style={{
                                display: "flex",
                                "flex-direction": "column",
                                gap: "12px",
                            }}
                        >
                            <div style={cardStyle()}>
                                <span style={titleStyle()}>
                                    コネクタ形状・ラベル
                                </span>

                                <label
                                    style={{
                                        display: "flex",
                                        "flex-direction": "column",
                                        gap: "4px",
                                        "font-size": "12px",
                                    }}
                                >
                                    <span>線ラベル（バッジ表示）</span>
                                    <input
                                        type="text"
                                        style={inputStyle()}
                                        placeholder="例: Yes / No / 送信"
                                        value={conn().label || ""}
                                        onInput={(e) =>
                                            props.onUpdateConnector(conn().id, {
                                                label: e.currentTarget.value,
                                            })
                                        }
                                    />
                                </label>
                                <Show when={conn().label}>
                                    <div
                                        style={{
                                            display: "grid",
                                            "grid-template-columns":
                                                "1fr 1fr 1fr",
                                            gap: "6px",
                                        }}
                                    >
                                        <label
                                            style={{
                                                display: "flex",
                                                "flex-direction": "column",
                                                gap: "3px",
                                                "font-size": "11px",
                                            }}
                                        >
                                            <span>文字サイズ</span>
                                            <input
                                                type="number"
                                                min="9"
                                                max="24"
                                                style={inputStyle()}
                                                value={
                                                    conn().labelFontSize ?? 11
                                                }
                                                onInput={(e) =>
                                                    props.onUpdateConnector(
                                                        conn().id,
                                                        {
                                                            labelFontSize:
                                                                Math.max(
                                                                    9,
                                                                    Math.min(
                                                                        24,
                                                                        Number(
                                                                            e
                                                                                .currentTarget
                                                                                .value,
                                                                        ) || 11,
                                                                    ),
                                                                ),
                                                        },
                                                    )
                                                }
                                            />
                                        </label>
                                        <label
                                            style={{
                                                display: "flex",
                                                "flex-direction": "column",
                                                gap: "3px",
                                                "font-size": "11px",
                                            }}
                                        >
                                            <span>位置 X</span>
                                            <input
                                                type="number"
                                                step="5"
                                                style={inputStyle()}
                                                value={conn().labelOffsetX ?? 0}
                                                onInput={(e) =>
                                                    props.onUpdateConnector(
                                                        conn().id,
                                                        {
                                                            labelOffsetX:
                                                                Number(
                                                                    e
                                                                        .currentTarget
                                                                        .value,
                                                                ) || 0,
                                                        },
                                                    )
                                                }
                                            />
                                        </label>
                                        <label
                                            style={{
                                                display: "flex",
                                                "flex-direction": "column",
                                                gap: "3px",
                                                "font-size": "11px",
                                            }}
                                        >
                                            <span>位置 Y</span>
                                            <input
                                                type="number"
                                                step="5"
                                                style={inputStyle()}
                                                value={conn().labelOffsetY ?? 0}
                                                onInput={(e) =>
                                                    props.onUpdateConnector(
                                                        conn().id,
                                                        {
                                                            labelOffsetY:
                                                                Number(
                                                                    e
                                                                        .currentTarget
                                                                        .value,
                                                                ) || 0,
                                                        },
                                                    )
                                                }
                                            />
                                        </label>
                                    </div>
                                </Show>
                                <label
                                    style={{
                                        display: "flex",
                                        "flex-direction": "column",
                                        gap: "4px",
                                        "font-size": "12px",
                                    }}
                                >
                                    <span>線タイプ</span>
                                    <select
                                        value={conn().lineType}
                                        style={inputStyle()}
                                        onChange={(e) =>
                                            props.onUpdateConnector(
                                                conn().id,
                                                {
                                                    lineType: e.currentTarget
                                                        .value as ConnectorLineType,
                                                },
                                                true,
                                            )
                                        }
                                    >
                                        <option value="curve">
                                            曲線 (Bezier)
                                        </option>
                                        <option value="orthogonal">
                                            カギ型 (Orthogonal)
                                        </option>
                                        <option value="straight">
                                            直線 (Straight)
                                        </option>
                                    </select>
                                </label>

                                <label
                                    style={{
                                        display: "flex",
                                        "flex-direction": "column",
                                        gap: "4px",
                                        "font-size": "12px",
                                    }}
                                >
                                    <span>終端アンカー位置</span>
                                    <select
                                        value={conn().anchorMode}
                                        style={inputStyle()}
                                        onChange={(e) =>
                                            props.onUpdateConnector(
                                                conn().id,
                                                {
                                                    anchorMode: e.currentTarget
                                                        .value as ConnectorAnchorMode,
                                                },
                                                true,
                                            )
                                        }
                                    >
                                        <option value="edge">
                                            辺（前面表示）
                                        </option>
                                        <option value="center">
                                            中心（背面表示）
                                        </option>
                                    </select>
                                    <Show when={conn().anchorMode === "edge"}>
                                        <div
                                            style={{
                                                display: "grid",
                                                "grid-template-columns":
                                                    "1fr 1fr",
                                                gap: "8px",
                                            }}
                                        >
                                            <label
                                                style={{
                                                    display: "flex",
                                                    "flex-direction": "column",
                                                    gap: "4px",
                                                    "font-size": "12px",
                                                    "min-width": "0",
                                                }}
                                            >
                                                <span>A端ポート</span>
                                                <select
                                                    style={inputStyle()}
                                                    value={
                                                        conn().fromPort ??
                                                        "auto"
                                                    }
                                                    onChange={(e) =>
                                                        props.onUpdateConnector(
                                                            conn().id,
                                                            {
                                                                fromPort: e
                                                                    .currentTarget
                                                                    .value as ConnectorPort,
                                                            },
                                                            true,
                                                        )
                                                    }
                                                >
                                                    <option value="auto">
                                                        自動
                                                    </option>
                                                    <option value="top">
                                                        上 (Top)
                                                    </option>
                                                    <option value="right">
                                                        右 (Right)
                                                    </option>
                                                    <option value="bottom">
                                                        下 (Bottom)
                                                    </option>
                                                    <option value="left">
                                                        左 (Left)
                                                    </option>
                                                </select>
                                            </label>

                                            <label
                                                style={{
                                                    display: "flex",
                                                    "flex-direction": "column",
                                                    gap: "4px",
                                                    "font-size": "12px",
                                                    "min-width": "0",
                                                }}
                                            >
                                                <span>B端ポート</span>
                                                <select
                                                    style={inputStyle()}
                                                    value={
                                                        conn().toPort ?? "auto"
                                                    }
                                                    onChange={(e) =>
                                                        props.onUpdateConnector(
                                                            conn().id,
                                                            {
                                                                toPort: e
                                                                    .currentTarget
                                                                    .value as ConnectorPort,
                                                            },
                                                            true,
                                                        )
                                                    }
                                                >
                                                    <option value="auto">
                                                        自動
                                                    </option>
                                                    <option value="top">
                                                        上 (Top)
                                                    </option>
                                                    <option value="right">
                                                        右 (Right)
                                                    </option>
                                                    <option value="bottom">
                                                        下 (Bottom)
                                                    </option>
                                                    <option value="left">
                                                        左 (Left)
                                                    </option>
                                                </select>
                                            </label>
                                        </div>
                                    </Show>
                                </label>

                                <div
                                    style={{
                                        display: "grid",
                                        "grid-template-columns": "1fr 1fr",
                                        gap: "8px",
                                    }}
                                >
                                    <label
                                        style={{
                                            display: "flex",
                                            "flex-direction": "column",
                                            gap: "4px",
                                            "font-size": "12px",
                                            "min-width": "0",
                                        }}
                                    >
                                        <span>A端（始点）</span>
                                        <select
                                            disabled={
                                                conn().anchorMode !== "edge"
                                            }
                                            style={inputStyle()}
                                            value={
                                                conn().anchorMode === "edge"
                                                    ? conn().startEdgeEndType
                                                    : "none"
                                            }
                                            onChange={(e) =>
                                                props.onUpdateConnector(
                                                    conn().id,
                                                    {
                                                        startEdgeEndType: e
                                                            .currentTarget
                                                            .value as ConnectorEdgeEndType,
                                                    },
                                                    true,
                                                )
                                            }
                                        >
                                            <option value="none">なし</option>
                                            <option value="arrow">
                                                矢印 (開)
                                            </option>
                                            <option value="triangle">
                                                三角 (塗り)
                                            </option>
                                            <option value="hollow-triangle">
                                                白抜き三角 (継承)
                                            </option>
                                            <option value="diamond">
                                                ひし形 (塗り)
                                            </option>
                                            <option value="hollow-diamond">
                                                白抜きひし形 (集約)
                                            </option>
                                            <option value="circle">
                                                丸 (Circle)
                                            </option>
                                        </select>
                                    </label>

                                    <label
                                        style={{
                                            display: "flex",
                                            "flex-direction": "column",
                                            gap: "4px",
                                            "font-size": "12px",
                                            "min-width": "0",
                                        }}
                                    >
                                        <span>B端（終点）</span>
                                        <select
                                            disabled={
                                                conn().anchorMode !== "edge"
                                            }
                                            style={inputStyle()}
                                            value={
                                                conn().anchorMode === "edge"
                                                    ? conn().endEdgeEndType
                                                    : "none"
                                            }
                                            onChange={(e) =>
                                                props.onUpdateConnector(
                                                    conn().id,
                                                    {
                                                        endEdgeEndType: e
                                                            .currentTarget
                                                            .value as ConnectorEdgeEndType,
                                                    },
                                                    true,
                                                )
                                            }
                                        >
                                            <option value="none">なし</option>
                                            <option value="arrow">
                                                矢印 (開)
                                            </option>
                                            <option value="triangle">
                                                三角 (塗り)
                                            </option>
                                            <option value="hollow-triangle">
                                                白抜き三角 (継承)
                                            </option>
                                            <option value="diamond">
                                                ひし形 (塗り)
                                            </option>
                                            <option value="hollow-diamond">
                                                白抜きひし形 (集約)
                                            </option>
                                            <option value="circle">
                                                丸 (Circle)
                                            </option>
                                        </select>
                                    </label>
                                </div>

                                <Show when={conn().waypoint}>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            props.onUpdateConnector(
                                                conn().id,
                                                { waypoint: null },
                                                true,
                                            )
                                        }
                                        style={{
                                            ...btnStyle(),
                                            "justify-content": "center",
                                        }}
                                    >
                                        経由点 (Waypoint) をリセット
                                    </button>
                                </Show>
                            </div>

                            <div style={cardStyle()}>
                                <span style={titleStyle()}>
                                    コネクタスタイル
                                </span>

                                <div
                                    style={{
                                        display: "grid",
                                        "grid-template-columns": "1fr 1fr",
                                        gap: "8px",
                                    }}
                                >
                                    <label
                                        style={{
                                            display: "flex",
                                            "flex-direction": "column",
                                            gap: "4px",
                                            "font-size": "12px",
                                        }}
                                    >
                                        <span>線種</span>
                                        <select
                                            style={inputStyle()}
                                            value={
                                                conn().strokeStyle ?? "solid"
                                            }
                                            onChange={(e) =>
                                                props.onUpdateConnector(
                                                    conn().id,
                                                    {
                                                        strokeStyle: e
                                                            .currentTarget
                                                            .value as ConnectorStrokeStyle,
                                                    },
                                                    true,
                                                )
                                            }
                                        >
                                            <option value="solid">実線</option>
                                            <option value="dashed">破線</option>
                                            <option value="dotted">点線</option>
                                        </select>
                                    </label>

                                    <Show
                                        when={conn().lineType === "orthogonal"}
                                    >
                                        <label
                                            style={{
                                                display: "flex",
                                                "flex-direction": "column",
                                                gap: "4px",
                                                "font-size": "12px",
                                            }}
                                        >
                                            <span>角丸半径</span>
                                            <input
                                                type="number"
                                                min="0"
                                                max="32"
                                                step="2"
                                                style={inputStyle()}
                                                value={conn().cornerRadius ?? 0}
                                                onInput={(e) =>
                                                    props.onUpdateConnector(
                                                        conn().id,
                                                        {
                                                            cornerRadius:
                                                                Math.max(
                                                                    0,
                                                                    Math.min(
                                                                        32,
                                                                        Number(
                                                                            e
                                                                                .currentTarget
                                                                                .value,
                                                                        ) || 0,
                                                                    ),
                                                                ),
                                                        },
                                                    )
                                                }
                                            />
                                        </label>
                                    </Show>
                                </div>

                                <Show when={conn().lineType !== "curve"}>
                                    <label
                                        style={{
                                            display: "flex",
                                            "align-items": "center",
                                            gap: "6px",
                                            "font-size": "12px",
                                            cursor: "pointer",
                                        }}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={Boolean(
                                                conn().bridgeCrossings,
                                            )}
                                            onChange={(e) =>
                                                props.onUpdateConnector(
                                                    conn().id,
                                                    {
                                                        bridgeCrossings:
                                                            e.currentTarget
                                                                .checked,
                                                    },
                                                    true,
                                                )
                                            }
                                        />
                                        <span>
                                            交差箇所にブリッジ（飛び越し）を表示
                                        </span>
                                    </label>
                                </Show>
                                {renderColorPalette(conn().stroke, (hex) =>
                                    props.onUpdateConnector(conn().id, {
                                        stroke: hex,
                                    }),
                                )}

                                <label
                                    style={{
                                        display: "flex",
                                        "align-items": "center",
                                        gap: "8px",
                                        "font-size": "12px",
                                    }}
                                >
                                    <span>太さ</span>
                                    <input
                                        type="range"
                                        min="1"
                                        max="12"
                                        value={conn().strokeWidth}
                                        onInput={(e) =>
                                            props.onUpdateConnector(conn().id, {
                                                strokeWidth: Math.max(
                                                    1,
                                                    Number(
                                                        e.currentTarget.value,
                                                    ) || 2,
                                                ),
                                            })
                                        }
                                        style={{ flex: 1 }}
                                    />
                                    <span
                                        style={{
                                            "min-width": "34px",
                                            "text-align": "right",
                                        }}
                                    >
                                        {conn().strokeWidth}px
                                    </span>
                                </label>

                                <label
                                    style={{
                                        display: "flex",
                                        "align-items": "center",
                                        gap: "8px",
                                        "font-size": "12px",
                                    }}
                                >
                                    <span>不透明度</span>
                                    <input
                                        type="range"
                                        min="10"
                                        max="100"
                                        step="5"
                                        value={Math.round(
                                            (conn().opacity ?? 1) * 100,
                                        )}
                                        onInput={(e) =>
                                            props.onUpdateConnector(conn().id, {
                                                opacity:
                                                    Number(
                                                        e.currentTarget.value,
                                                    ) / 100,
                                            })
                                        }
                                        style={{ flex: 1 }}
                                    />
                                    <span
                                        style={{
                                            "min-width": "36px",
                                            "text-align": "right",
                                        }}
                                    >
                                        {Math.round(
                                            (conn().opacity ?? 1) * 100,
                                        )}
                                        %
                                    </span>
                                </label>
                            </div>

                            <button
                                type="button"
                                onClick={() =>
                                    props.onRemoveConnector(conn().id)
                                }
                                style={{
                                    ...btnStyle(),
                                    "justify-content": "center",
                                    color: "#ef4444",
                                    "border-color": props.darkMode
                                        ? "#7f1d1d"
                                        : "#fecaca",
                                    "background-color": props.darkMode
                                        ? "rgba(127, 29, 29, 0.25)"
                                        : "#fef2f2",
                                }}
                            >
                                このコネクタを削除
                            </button>
                        </div>
                    )}
                </Match>

                {/* 複数選択時 */}
                <Match when={props.selectedIds.length > 1}>
                    <div
                        style={{
                            display: "flex",
                            "flex-direction": "column",
                            gap: "12px",
                        }}
                    >
                        <div style={cardStyle()}>
                            <span style={titleStyle()}>整列・等間隔配置</span>
                            <div
                                style={{
                                    display: "grid",
                                    "grid-template-columns": "repeat(3, 1fr)",
                                    gap: "5px",
                                }}
                            >
                                <button
                                    style={{
                                        ...btnStyle(),
                                        "justify-content": "center",
                                        padding: "5px 4px",
                                    }}
                                    onClick={() => props.onAlignShapes("left")}
                                >
                                    左揃え
                                </button>
                                <button
                                    style={{
                                        ...btnStyle(),
                                        "justify-content": "center",
                                        padding: "5px 4px",
                                    }}
                                    onClick={() =>
                                        props.onAlignShapes("centerX")
                                    }
                                >
                                    左右中央
                                </button>
                                <button
                                    style={{
                                        ...btnStyle(),
                                        "justify-content": "center",
                                        padding: "5px 4px",
                                    }}
                                    onClick={() => props.onAlignShapes("right")}
                                >
                                    右揃え
                                </button>
                                <button
                                    style={{
                                        ...btnStyle(),
                                        "justify-content": "center",
                                        padding: "5px 4px",
                                    }}
                                    onClick={() => props.onAlignShapes("top")}
                                >
                                    上揃え
                                </button>
                                <button
                                    style={{
                                        ...btnStyle(),
                                        "justify-content": "center",
                                        padding: "5px 4px",
                                    }}
                                    onClick={() =>
                                        props.onAlignShapes("centerY")
                                    }
                                >
                                    上下中央
                                </button>
                                <button
                                    style={{
                                        ...btnStyle(),
                                        "justify-content": "center",
                                        padding: "5px 4px",
                                    }}
                                    onClick={() =>
                                        props.onAlignShapes("bottom")
                                    }
                                >
                                    下揃え
                                </button>
                            </div>
                            <Show when={props.selectedIds.length >= 3}>
                                <div
                                    style={{
                                        display: "grid",
                                        "grid-template-columns": "1fr 1fr",
                                        gap: "5px",
                                    }}
                                >
                                    <button
                                        style={{
                                            ...btnStyle(),
                                            "justify-content": "center",
                                        }}
                                        onClick={() =>
                                            props.onAlignShapes("distH")
                                        }
                                    >
                                        水平等間隔
                                    </button>
                                    <button
                                        style={{
                                            ...btnStyle(),
                                            "justify-content": "center",
                                        }}
                                        onClick={() =>
                                            props.onAlignShapes("distV")
                                        }
                                    >
                                        垂直等間隔
                                    </button>
                                </div>
                            </Show>
                        </div>

                        <div style={cardStyle()}>
                            <span style={titleStyle()}>複数選択アクション</span>
                            <div
                                style={{
                                    "font-size": "13px",
                                    "font-weight": "600",
                                    color: props.theme.activeText,
                                }}
                            >
                                {props.selectedIds.length} 個の要素を選択中
                            </div>
                            <Show when={props.selectedIds.length === 2}>
                                <button
                                    type="button"
                                    onClick={props.onConnectSelectedTwo}
                                    style={{
                                        ...btnStyle(true),
                                        "justify-content": "center",
                                    }}
                                >
                                    選択2要素をコネクタ接続
                                </button>
                            </Show>
                            <div style={{ display: "flex", gap: "8px" }}>
                                <button
                                    onClick={props.onGroupSelected}
                                    style={{
                                        ...btnStyle(),
                                        flex: 1,
                                        "justify-content": "center",
                                    }}
                                >
                                    グループ化
                                </button>
                                <Show when={props.hasSelectedGroup}>
                                    <button
                                        onClick={props.onUngroupSelected}
                                        style={{
                                            ...btnStyle(),
                                            flex: 1,
                                            "justify-content": "center",
                                        }}
                                    >
                                        解除
                                    </button>
                                </Show>
                            </div>
                        </div>

                        <div style={cardStyle()}>
                            <span style={titleStyle()}>一括スタイル変更</span>
                            <div>
                                <div
                                    style={{
                                        "font-size": "11px",
                                        color: props.theme.textMuted,
                                        "margin-bottom": "4px",
                                    }}
                                >
                                    一括塗りつぶし / 線色
                                </div>
                                {renderColorPalette("#3b82f6", (hex) =>
                                    props.onUpdateShapesBulk({
                                        fill: hex,
                                        fillType: "solid",
                                    }),
                                )}
                            </div>
                            <div>
                                <div
                                    style={{
                                        "font-size": "11px",
                                        color: props.theme.textMuted,
                                        "margin-bottom": "4px",
                                    }}
                                >
                                    一括枠線色
                                </div>
                                {renderColorPalette(
                                    DEFAULT_BORDER_COLOR,
                                    (hex) =>
                                        props.onUpdateShapesBulk({
                                            borderEnabled: true,
                                            borderColor: hex,
                                        }),
                                )}
                            </div>
                        </div>
                    </div>
                </Match>

                {/* 単一図形選択時 */}
                <Match when={props.singleSelectedShape}>
                    {(shape) => (
                        <div
                            style={{
                                display: "flex",
                                "flex-direction": "column",
                                gap: "12px",
                            }}
                        >
                            <div style={cardStyle()}>
                                <div
                                    style={{
                                        display: "flex",
                                        "justify-content": "space-between",
                                        "align-items": "center",
                                    }}
                                >
                                    <span style={titleStyle()}>
                                        配置・サイズ
                                    </span>
                                    <span
                                        style={{
                                            "font-size": "11px",
                                            color: props.theme.textMuted,
                                        }}
                                    >
                                        レイヤー {props.singleSelectedIndex + 1}{" "}
                                        / {props.totalShapesCount}
                                    </span>
                                </div>

                                <Show when={shape().type !== "line"}>
                                    <div
                                        style={{
                                            display: "grid",
                                            "grid-template-columns": "1fr 1fr",
                                            gap: "8px",
                                            "font-size": "12px",
                                        }}
                                    >
                                        <label
                                            style={{
                                                display: "flex",
                                                "flex-direction": "column",
                                                gap: "3px",
                                                "min-width": "0",
                                            }}
                                        >
                                            <span
                                                style={{
                                                    "font-size": "11px",
                                                    color: props.theme
                                                        .textMuted,
                                                }}
                                            >
                                                X 座標
                                            </span>
                                            <input
                                                type="number"
                                                style={inputStyle()}
                                                value={Math.round(shape().x)}
                                                onInput={(e) =>
                                                    props.onUpdateShape(
                                                        shape().id,
                                                        {
                                                            x:
                                                                Number(
                                                                    e
                                                                        .currentTarget
                                                                        .value,
                                                                ) || 0,
                                                        },
                                                    )
                                                }
                                            />
                                        </label>
                                        <label
                                            style={{
                                                display: "flex",
                                                "flex-direction": "column",
                                                gap: "3px",
                                                "min-width": "0",
                                            }}
                                        >
                                            <span
                                                style={{
                                                    "font-size": "11px",
                                                    color: props.theme
                                                        .textMuted,
                                                }}
                                            >
                                                Y 座標
                                            </span>
                                            <input
                                                type="number"
                                                style={inputStyle()}
                                                value={Math.round(shape().y)}
                                                onInput={(e) =>
                                                    props.onUpdateShape(
                                                        shape().id,
                                                        {
                                                            y:
                                                                Number(
                                                                    e
                                                                        .currentTarget
                                                                        .value,
                                                                ) || 0,
                                                        },
                                                    )
                                                }
                                            />
                                        </label>
                                    </div>
                                </Show>

                                <Show
                                    when={
                                        shape().type === "rect" ||
                                        shape().type === "ellipse" ||
                                        shape().type === "diamond" ||
                                        shape().type === "lane"
                                    }
                                >
                                    <div
                                        style={{
                                            display: "grid",
                                            "grid-template-columns": "1fr 1fr",
                                            gap: "8px",
                                            "font-size": "12px",
                                        }}
                                    >
                                        <label
                                            style={{
                                                display: "flex",
                                                "flex-direction": "column",
                                                gap: "3px",
                                                "min-width": "0",
                                            }}
                                        >
                                            <span
                                                style={{
                                                    "font-size": "11px",
                                                    color: props.theme
                                                        .textMuted,
                                                }}
                                            >
                                                幅 (W)
                                            </span>
                                            <input
                                                type="number"
                                                min="10"
                                                max="680"
                                                style={inputStyle()}
                                                value={Math.round(
                                                    shape().width,
                                                )}
                                                onInput={(e) =>
                                                    props.onUpdateShape(
                                                        shape().id,
                                                        {
                                                            width: Math.max(
                                                                10,
                                                                Number(
                                                                    e
                                                                        .currentTarget
                                                                        .value,
                                                                ) || 10,
                                                            ),
                                                        },
                                                    )
                                                }
                                            />
                                        </label>
                                        <label
                                            style={{
                                                display: "flex",
                                                "flex-direction": "column",
                                                gap: "3px",
                                                "min-width": "0",
                                            }}
                                        >
                                            <span
                                                style={{
                                                    "font-size": "11px",
                                                    color: props.theme
                                                        .textMuted,
                                                }}
                                            >
                                                高さ (H)
                                            </span>
                                            <input
                                                type="number"
                                                min="10"
                                                max="460"
                                                disabled={Boolean(
                                                    shape().collapsed,
                                                )}
                                                style={inputStyle()}
                                                value={Math.round(
                                                    shape().height,
                                                )}
                                                onInput={(e) => {
                                                    const nextH = Math.max(
                                                        10,
                                                        Number(
                                                            e.currentTarget
                                                                .value,
                                                        ) || 10,
                                                    )
                                                    props.onUpdateShape(
                                                        shape().id,
                                                        {
                                                            height: nextH,
                                                            expandedHeight:
                                                                shape().type ===
                                                                "lane"
                                                                    ? nextH
                                                                    : shape()
                                                                          .expandedHeight,
                                                        },
                                                    )
                                                }}
                                            />
                                        </label>
                                    </div>
                                </Show>

                                <Show when={shape().type === "line"}>
                                    <label
                                        style={{
                                            display: "flex",
                                            "align-items": "center",
                                            gap: "8px",
                                            "font-size": "12px",
                                        }}
                                    >
                                        <span>線の太さ</span>
                                        <input
                                            type="range"
                                            min="1"
                                            max="30"
                                            value={shape().strokeWidth ?? 4}
                                            onInput={(e) =>
                                                props.onUpdateShape(
                                                    shape().id,
                                                    {
                                                        strokeWidth: Math.max(
                                                            1,
                                                            Number(
                                                                e.currentTarget
                                                                    .value,
                                                            ) || 1,
                                                        ),
                                                    },
                                                )
                                            }
                                            style={{ flex: 1 }}
                                        />
                                        <span
                                            style={{
                                                "min-width": "34px",
                                                "text-align": "right",
                                            }}
                                        >
                                            {shape().strokeWidth ?? 4}px
                                        </span>
                                    </label>
                                    <div
                                        style={{
                                            display: "grid",
                                            "grid-template-columns": "1fr 1fr",
                                            gap: "8px",
                                            "font-size": "12px",
                                        }}
                                    >
                                        <label
                                            style={{
                                                display: "flex",
                                                "flex-direction": "column",
                                                gap: "3px",
                                                "min-width": "0",
                                            }}
                                        >
                                            <span
                                                style={{
                                                    "font-size": "11px",
                                                    color: props.theme
                                                        .textMuted,
                                                }}
                                            >
                                                始点 X1
                                            </span>
                                            <input
                                                type="number"
                                                style={inputStyle()}
                                                value={Math.round(shape().x)}
                                                onInput={(e) =>
                                                    props.onUpdateShape(
                                                        shape().id,
                                                        {
                                                            x:
                                                                Number(
                                                                    e
                                                                        .currentTarget
                                                                        .value,
                                                                ) || 0,
                                                        },
                                                    )
                                                }
                                            />
                                        </label>
                                        <label
                                            style={{
                                                display: "flex",
                                                "flex-direction": "column",
                                                gap: "3px",
                                                "min-width": "0",
                                            }}
                                        >
                                            <span
                                                style={{
                                                    "font-size": "11px",
                                                    color: props.theme
                                                        .textMuted,
                                                }}
                                            >
                                                始点 Y1
                                            </span>
                                            <input
                                                type="number"
                                                style={inputStyle()}
                                                value={Math.round(shape().y)}
                                                onInput={(e) =>
                                                    props.onUpdateShape(
                                                        shape().id,
                                                        {
                                                            y:
                                                                Number(
                                                                    e
                                                                        .currentTarget
                                                                        .value,
                                                                ) || 0,
                                                        },
                                                    )
                                                }
                                            />
                                        </label>
                                        <label
                                            style={{
                                                display: "flex",
                                                "flex-direction": "column",
                                                gap: "3px",
                                                "min-width": "0",
                                            }}
                                        >
                                            <span
                                                style={{
                                                    "font-size": "11px",
                                                    color: props.theme
                                                        .textMuted,
                                                }}
                                            >
                                                終点 X2
                                            </span>
                                            <input
                                                type="number"
                                                style={inputStyle()}
                                                value={Math.round(
                                                    shape().x2 ??
                                                        shape().x + 100,
                                                )}
                                                onInput={(e) =>
                                                    props.onUpdateShape(
                                                        shape().id,
                                                        {
                                                            x2:
                                                                Number(
                                                                    e
                                                                        .currentTarget
                                                                        .value,
                                                                ) || 0,
                                                        },
                                                    )
                                                }
                                            />
                                        </label>
                                        <label
                                            style={{
                                                display: "flex",
                                                "flex-direction": "column",
                                                gap: "3px",
                                                "min-width": "0",
                                            }}
                                        >
                                            <span
                                                style={{
                                                    "font-size": "11px",
                                                    color: props.theme
                                                        .textMuted,
                                                }}
                                            >
                                                終点 Y2
                                            </span>
                                            <input
                                                type="number"
                                                style={inputStyle()}
                                                value={Math.round(
                                                    shape().y2 ?? shape().y,
                                                )}
                                                onInput={(e) =>
                                                    props.onUpdateShape(
                                                        shape().id,
                                                        {
                                                            y2:
                                                                Number(
                                                                    e
                                                                        .currentTarget
                                                                        .value,
                                                                ) || 0,
                                                        },
                                                    )
                                                }
                                            />
                                        </label>
                                    </div>
                                </Show>
                            </div>

                            {renderNodeLabelControls(shape())}

                            {/* テキスト専用プロパティ */}
                            <Show when={shape().type === "text"}>
                                <div style={cardStyle()}>
                                    <span style={titleStyle()}>
                                        タイポグラフィ
                                    </span>
                                    <label
                                        style={{
                                            display: "flex",
                                            "flex-direction": "column",
                                            gap: "4px",
                                            "font-size": "12px",
                                        }}
                                    >
                                        <span
                                            style={{
                                                "font-size": "11px",
                                                color: props.theme.textMuted,
                                            }}
                                        >
                                            テキスト内容
                                        </span>
                                        <input
                                            type="text"
                                            style={inputStyle()}
                                            value={shape().text || ""}
                                            onInput={(e) =>
                                                props.onUpdateShape(
                                                    shape().id,
                                                    {
                                                        text: e.currentTarget
                                                            .value,
                                                    },
                                                )
                                            }
                                        />
                                    </label>

                                    <div
                                        style={{
                                            display: "grid",
                                            "grid-template-columns":
                                                "1.4fr 1fr",
                                            gap: "8px",
                                        }}
                                    >
                                        <label
                                            style={{
                                                display: "flex",
                                                "flex-direction": "column",
                                                gap: "3px",
                                                "min-width": "0",
                                            }}
                                        >
                                            <span
                                                style={{
                                                    "font-size": "11px",
                                                    color: props.theme
                                                        .textMuted,
                                                }}
                                            >
                                                フォント
                                            </span>
                                            <select
                                                style={inputStyle()}
                                                value={
                                                    shape().fontFamily ||
                                                    "sans-serif"
                                                }
                                                onChange={(e) =>
                                                    props.onUpdateShape(
                                                        shape().id,
                                                        {
                                                            fontFamily:
                                                                e.currentTarget
                                                                    .value,
                                                        },
                                                        true,
                                                    )
                                                }
                                            >
                                                <For each={FONT_OPTIONS}>
                                                    {(opt) => (
                                                        <option
                                                            value={opt.value}
                                                        >
                                                            {opt.label}
                                                        </option>
                                                    )}
                                                </For>
                                            </select>
                                        </label>

                                        <label
                                            style={{
                                                display: "flex",
                                                "flex-direction": "column",
                                                gap: "3px",
                                                "min-width": "0",
                                            }}
                                        >
                                            <span
                                                style={{
                                                    "font-size": "11px",
                                                    color: props.theme
                                                        .textMuted,
                                                }}
                                            >
                                                サイズ (px)
                                            </span>
                                            <input
                                                type="number"
                                                min="8"
                                                max="200"
                                                style={inputStyle()}
                                                value={Math.round(
                                                    shape().fontSize || 24,
                                                )}
                                                onInput={(e) =>
                                                    props.onUpdateShape(
                                                        shape().id,
                                                        {
                                                            fontSize:
                                                                Number(
                                                                    e
                                                                        .currentTarget
                                                                        .value,
                                                                ) || 12,
                                                        },
                                                    )
                                                }
                                            />
                                        </label>
                                    </div>

                                    <div
                                        style={{
                                            display: "flex",
                                            gap: "6px",
                                            "align-items": "center",
                                        }}
                                    >
                                        <button
                                            type="button"
                                            onClick={() =>
                                                props.onUpdateShape(
                                                    shape().id,
                                                    {
                                                        fontWeight:
                                                            shape()
                                                                .fontWeight ===
                                                            "bold"
                                                                ? "normal"
                                                                : "bold",
                                                    },
                                                    true,
                                                )
                                            }
                                            style={{
                                                ...btnStyle(
                                                    shape().fontWeight ===
                                                        "bold",
                                                ),
                                                "font-weight": "800",
                                                padding: "4px 10px",
                                            }}
                                            title="太字"
                                        >
                                            B
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                props.onUpdateShape(
                                                    shape().id,
                                                    {
                                                        fontStyle:
                                                            shape()
                                                                .fontStyle ===
                                                            "italic"
                                                                ? "normal"
                                                                : "italic",
                                                    },
                                                    true,
                                                )
                                            }
                                            style={{
                                                ...btnStyle(
                                                    shape().fontStyle ===
                                                        "italic",
                                                ),
                                                "font-style": "italic",
                                                padding: "4px 10px",
                                            }}
                                            title="斜体"
                                        >
                                            I
                                        </button>

                                        <div
                                            style={{
                                                display: "inline-flex",
                                                "margin-left": "auto",
                                                "background-color":
                                                    props.theme.surfaceAlt,
                                                padding: "2px",
                                                "border-radius": "6px",
                                                border: `1px solid ${props.theme.border}`,
                                            }}
                                        >
                                            {(
                                                [
                                                    {
                                                        value: "start",
                                                        label: "左",
                                                    },
                                                    {
                                                        value: "middle",
                                                        label: "中央",
                                                    },
                                                    {
                                                        value: "end",
                                                        label: "右",
                                                    },
                                                ] as {
                                                    value: TextAlignType
                                                    label: string
                                                }[]
                                            ).map((al) => {
                                                const isAct = () =>
                                                    (shape().textAlign ||
                                                        "start") === al.value
                                                return (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            props.onUpdateShape(
                                                                shape().id,
                                                                {
                                                                    textAlign:
                                                                        al.value,
                                                                },
                                                                true,
                                                            )
                                                        }
                                                        style={{
                                                            padding: "3px 8px",
                                                            "font-size": "11px",
                                                            border: "none",
                                                            "border-radius":
                                                                "5px",
                                                            "background-color":
                                                                isAct()
                                                                    ? props
                                                                          .theme
                                                                          .surface
                                                                    : "transparent",
                                                            color: isAct()
                                                                ? props.theme
                                                                      .text
                                                                : props.theme
                                                                      .textMuted,
                                                            cursor: "pointer",
                                                        }}
                                                    >
                                                        {al.label}
                                                    </button>
                                                )
                                            })}
                                        </div>
                                    </div>
                                </div>
                            </Show>

                            <Show
                                when={shape().type !== "group"}
                                fallback={
                                    <div style={cardStyle()}>
                                        <span style={titleStyle()}>
                                            グループ操作
                                        </span>
                                        <div
                                            style={{
                                                "font-size": "12px",
                                                color: props.darkMode
                                                    ? "#c4b5fd"
                                                    : "#5b21b6",
                                            }}
                                        >
                                            内包要素数:{" "}
                                            <strong>
                                                {shape().children?.length ?? 0}
                                            </strong>{" "}
                                            個
                                        </div>
                                        <button
                                            onClick={props.onUngroupSelected}
                                            style={{
                                                ...btnStyle(true),
                                                "justify-content": "center",
                                            }}
                                        >
                                            グループを解除する
                                        </button>
                                    </div>
                                }
                            >
                                {renderShapeFillControls(shape())}
                            </Show>

                            <Show
                                when={
                                    shape().type !== "line" &&
                                    shape().type !== "lane"
                                }
                            >
                                {renderShapeBorderControls(shape())}
                            </Show>

                            {renderShapeEffectsControls(shape())}
                        </div>
                    )}
                </Match>
            </Switch>
        </aside>
    )
}
