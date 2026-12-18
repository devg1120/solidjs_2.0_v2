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
            {/* 2段目（左寄り）：長方形〜テンプレ挿入ツール群 */}
            <div
                style={{
                    display: "flex",
                    "align-self": "flex-start",
                    "align-items": "center",
                    gap: "6px",
                    padding: "4px",
                    "background-color": props.theme.surfaceAlt,
                    border: `1px solid ${props.theme.border}`,
                    "border-radius": "9px",
                    "flex-wrap": "wrap",
                }}
            >
                <button
                    style={btn()}
                    onClick={() => props.onAddShape("rect")}
                    title="長方形を追加"
                >
                    <span style={{ color: "#10b981", "font-weight": "700" }}>
                        ▭
                    </span>{" "}
                    長方形
                </button>
                <button
                    style={btn()}
                    onClick={() => props.onAddShape("ellipse")}
                    title="楕円を追加"
                >
                    <span style={{ color: "#f59e0b", "font-weight": "700" }}>
                        ◯
                    </span>{" "}
                    楕円
                </button>
                <button
                    style={btn()}
                    onClick={() => props.onAddShape("diamond")}
                    title="ひし形を追加"
                >
                    <span style={{ color: "#8b5cf6", "font-weight": "700" }}>
                        ◇
                    </span>{" "}
                    ひし形
                </button>
                <button
                    style={btn()}
                    onClick={() => props.onAddShape("line")}
                    title="線分を追加"
                >
                    <span style={{ color: "#06b6d4", "font-weight": "700" }}>
                        ╱
                    </span>{" "}
                    線分
                </button>
                <button
                    style={btn()}
                    onClick={() => props.onAddShape("text")}
                    title="テキストを追加"
                >
                    <span style={{ "font-weight": "700" }}>T</span> テキスト
                </button>
                <button
                    style={btn()}
                    onClick={() => props.onAddShape("lane")}
                    title="スイムレーン領域を追加"
                >
                    <span style={{ color: "#3b82f6", "font-weight": "700" }}>
                        ▤
                    </span>{" "}
                    レーン
                </button>

                <div
                    style={{
                        width: "1px",
                        height: "20px",
                        "background-color": props.theme.borderStrong,
                        margin: "0 2px",
                    }}
                />

                <button
                    type="button"
                    onClick={props.onToggleConnectMode}
                    style={btn(props.connectMode)}
                >
                    <span>☍</span>{" "}
                    {props.connectMode ? "接続キャンセル" : "コネクタ接続"}
                </button>

                <Show when={props.selectedIdsCount === 2}>
                    <button
                        type="button"
                        onClick={props.onConnectSelectedTwo}
                        style={btn(true)}
                    >
                        2要素を接続
                    </button>
                </Show>

                <Show
                    when={
                        props.singleSelectedShape &&
                        props.singleSelectedShape.type !== "line" &&
                        props.singleSelectedShape.type !== "lane"
                    }
                >
                    <button
                        type="button"
                        onClick={() => props.onAddConnectedNode("right")}
                        style={btn()}
                        title="右側に接続済みノードを追加"
                    >
                        +右ノード
                    </button>
                    <button
                        type="button"
                        onClick={() => props.onAddConnectedNode("down")}
                        style={btn()}
                        title="下側に接続済みノードを追加"
                    >
                        +下ノード
                    </button>
                </Show>

                <div
                    style={{
                        width: "1px",
                        height: "20px",
                        "background-color": props.theme.borderStrong,
                        margin: "0 2px",
                    }}
                />

                {/* テンプレート選択＆挿入ボタン */}
                <div
                    style={{
                        display: "inline-flex",
                        "align-items": "center",
                        gap: "6px",
                        "flex-shrink": 0,
                    }}
                >
                    <select
                        value={props.presetType}
                        onChange={(e) =>
                            props.onChangePresetType(
                                e.currentTarget.value as DiagramPresetType,
                            )
                        }
                        style={{
                            ...getInputStyle(props.theme),
                            width: "108px",
                            "min-width": "108px",
                            "max-width": "108px",
                            "flex-shrink": 0,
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
                        onClick={() => props.onApplyPreset(props.presetType)}
                        style={btn()}
                        title="テンプレートをキャンバスに展開"
                    >
                        テンプレ挿入
                    </button>
                </div>
            </div>
        </header>
    )
}
