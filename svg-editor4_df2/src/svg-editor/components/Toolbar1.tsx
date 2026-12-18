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

export default function ToolbarHeader(props: ToolbarHeaderProps) {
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
                    <button style={btn()} onClick={props.onExportSvg}>
                        SVG保存
                    </button>
                    <button style={btn()} onClick={props.onExportPng}>
                        PNG保存
                    </button>
                    <button style={btn()} onClick={props.onExportJson}>
                        JSON保存
                    </button>
                    <button style={btn()} onClick={() => fileInputRef?.click()}>
                        読込
                    </button>
                    <button
                        style={{
                            ...btn(props.showSvgModal),
                            ...(props.showSvgModal
                                ? {
                                      "background-color": "#3b82f6",
                                      color: "#ffffff",
                                      border: "1px solid #3b82f6",
                                  }
                                : {}),
                        }}
                        onClick={props.onToggleSvgModal}
                    >
                        {"</>"} SVGコード
                    </button>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".svg,.json,image/svg+xml,application/json"
                        style={{ display: "none" }}
                        onChange={props.onFileChange}
                    />
                </div>
            </div>
        </header>
    )
}
