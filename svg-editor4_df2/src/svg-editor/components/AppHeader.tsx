import { Show } from "solid-js"
import type { DiagramPresetType, EditorTheme, Shape, ShapeType } from "../types"
import { getInputStyle, getToolBtnStyle } from "../styles"

export interface ToolbarHeaderProps {
    theme: EditorTheme
    darkMode: boolean
    connectMode: boolean
    selectedIdsCount: number
    singleSelectedShape: Shape | null
    presetType: DiagramPresetType
    showSvgModal: boolean
    onAddShape: (type: Exclude<ShapeType, "group">) => void
    onToggleConnectMode: () => void
    onConnectSelectedTwo: () => void
    onAddConnectedNode: (direction: "right" | "down") => void
    onChangePresetType: (type: DiagramPresetType) => void
    onApplyPreset: (type: DiagramPresetType) => void
    onToggleDarkMode: () => void
    onExportSvg: () => void
    onExportPng: () => void
    onExportJson: () => void
    onFileChange: (e: Event) => void
    onToggleSvgModal: () => void
}

export default function AppHeader(props: ToolbarHeaderProps) {
    let fileInputRef: HTMLInputElement | undefined

    const btn = (active = false, disabled = false) => ({
        ...getToolBtnStyle(props.theme, active, disabled),
        "white-space": "nowrap" as const,
        "flex-shrink": 0,
    })

    return (
        <header
            style={{
                display: "flex",
                "flex-direction": "column",
                "align-items": "stretch",
                gap: "8px",
                padding: "10px 16px",
                "background-color": props.theme.surface,
                "border-bottom": `1px solid ${props.theme.border}`,
                "box-shadow": "0 1px 3px rgba(0, 0, 0, 0.08)",
                "z-index": 10,
            }}
        >
            {/* 1段目：タイトル＆入出力・テーマ・コード表示アクション */}
            <div
                style={{
                    display: "flex",
                    "align-items": "center",
                    "justify-content": "space-between",
                    gap: "10px",
                    "flex-wrap": "wrap",
                }}
            >
                <div
                    style={{
                        display: "flex",
                        "align-items": "center",
                        gap: "10px",
                        "flex-shrink": 0,
                    }}
                >
                    <div
                        style={{
                            width: "30px",
                            height: "30px",
                            "border-radius": "8px",
                            background:
                                "linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)",
                            display: "flex",
                            "align-items": "center",
                            "justify-content": "center",
                            color: "#ffffff",
                            "font-weight": "800",
                            "font-size": "14px",
                            "box-shadow": "0 2px 6px rgba(59, 130, 246, 0.35)",
                        }}
                    >
                        D
                    </div>
                    <div>
                        <div
                            style={{
                                "font-size": "14px",
                                "font-weight": "700",
                                "line-height": "1.2",
                            }}
                        >
                            SVG &amp; Diagram Studio
                        </div>
                        <div
                            style={{
                                "font-size": "11px",
                                color: props.theme.textMuted,
                            }}
                        >
                            図形・スイムレーン・フローチャート作図エディタ
                        </div>
                    </div>
                </div>

                {/* 入出力・テーマ・コード表示アクション */}
                <div
                    style={{
                        display: "flex",
                        "align-items": "center",
                        gap: "6px",
                        "flex-wrap": "wrap",
                        "flex-shrink": 0,
                    }}
                >
                    <button
                        type="button"
                        style={btn(props.darkMode)}
                        onClick={props.onToggleDarkMode}
                        title="ライト/ダークモード切り替え"
                    >
                        <span>{props.darkMode ? "☀" : "☾"}</span>
                        {props.darkMode ? "ライト" : "ダーク"}
                    </button>
                </div>
            </div>
        </header>
    )
}
