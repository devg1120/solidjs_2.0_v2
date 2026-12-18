import { Show } from "solid-js"
import type { EditorTheme } from "../types"
import { getToolBtnStyle } from "../styles"

export interface SvgCodeModalProps {
    open: boolean
    theme: EditorTheme
    svgCode: string
    onCopy: () => void
    onClose: () => void
}

export default function SvgCodeModal(props: SvgCodeModalProps) {
    return (
        <Show when={props.open}>
            <div
                onClick={props.onClose}
                style={{
                    position: "fixed",
                    inset: 0,
                    "background-color": "rgba(2, 6, 23, 0.65)",
                    display: "flex",
                    "align-items": "center",
                    "justify-content": "center",
                    padding: "24px",
                    "z-index": 50,
                }}
            >
                <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                        width: "100%",
                        "max-width": "720px",
                        "background-color": props.theme.surface,
                        border: `1px solid ${props.theme.border}`,
                        "border-radius": "12px",
                        "box-shadow": "0 20px 45px rgba(0, 0, 0, 0.45)",
                        padding: "18px",
                        display: "flex",
                        "flex-direction": "column",
                        gap: "12px",
                    }}
                >
                    <div
                        style={{
                            display: "flex",
                            "justify-content": "space-between",
                            "align-items": "center",
                        }}
                    >
                        <h3
                            style={{
                                margin: 0,
                                "font-size": "15px",
                                "font-weight": "700",
                                color: props.theme.text,
                            }}
                        >
                            生成された SVG コード
                        </h3>
                        <div style={{ display: "flex", gap: "8px" }}>
                            <button
                                style={getToolBtnStyle(props.theme, true)}
                                onClick={props.onCopy}
                            >
                                コードをコピー
                            </button>
                            <button
                                style={getToolBtnStyle(props.theme)}
                                onClick={props.onClose}
                            >
                                閉じる
                            </button>
                        </div>
                    </div>
                    <pre
                        style={{
                            margin: 0,
                            padding: "14px",
                            "background-color": "#0b1120",
                            color: "#e2e8f0",
                            "border-radius": "8px",
                            "font-size": "12px",
                            "line-height": "1.5",
                            "max-height": "420px",
                            overflow: "auto",
                            "font-family":
                                "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                        }}
                    >
                        {props.svgCode}
                    </pre>
                </div>
            </div>
        </Show>
    )
}
