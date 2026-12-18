import { createSignal } from "solid-js";
import { SplitPanel2 } from "./SplitPanel2";

export function IdeLayout() {
  const [editorDir, setEditorDir] = createSignal<"horizontal" | "vertical">("vertical");

  return (
    <div
      style={{
        position: "fixed",
        inset: 0, // top: 0, right: 0, bottom: 0, left: 0 と同じ（100vw/100vhのはみ出し防止）
        display: "flex",
        "flex-direction": "column",
        overflow: "hidden",
      }}
    >
      {/* 上部ツールバー */}
      <header
        style={{
          padding: "8px 16px",
          background: "#0f172a",
          color: "white",
          display: "flex",
          gap: "12px",
          "align-items": "center",
          "flex-shrink": 0, // ヘッダーが潰れないように固定
        }}
      >
        <span>SolidJS 2.0 IDE</span>
        <button
          onClick={() => setEditorDir((d) => (d === "vertical" ? "horizontal" : "vertical"))}
          style={{ padding: "4px 10px", cursor: "pointer" }}
        >
          分割方向を切り替え（現在: {editorDir()}）
        </button>
      </header>

      {/* メイン分割エリア（残りの高さをすべて使う） */}
      <div style={{ flex: 1, "min-height": 0, overflow: "hidden" }}>
        <SplitPanel2
          direction="horizontal"
          initialPercent={20}
          minPercent={10}
          maxPercent={40}
          first={
            <aside
              style={{
                padding: "16px",
                background: "#1e293b",
                color: "white",
                height: "100%",
                "box-sizing": "border-box",
              }}
            >
              エクスプローラー
            </aside>
          }
          second={
            <SplitPanel2
              direction={editorDir()}
              initialPercent={70}
              minPercent={20}
              maxPercent={85}
              first={
                <main style={{ padding: "16px", height: "100%", "box-sizing": "border-box" }}>
                  コードエディタ領域
                </main>
              }
              second={
                <section
                  style={{
                    padding: "16px",
                    background: "#18181b",
                    color: "#4ade80",
                    height: "100%",
                    "box-sizing": "border-box",
                    "font-family": "monospace",
                  }}
                >
                  $ npm run dev
                  <br />
                  &gt; Solid 2.0 server running...
                </section>
              }
            />
          }
        />
      </div>
    </div>
  );
}
