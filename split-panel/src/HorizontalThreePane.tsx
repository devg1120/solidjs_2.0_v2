import { SplitPanel } from "./SplitPanel";

export function HorizontalThreePane() {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        overflow: "hidden",
      }}
    >
      {/* 外側：左ペイン(20%) と 残り(80%) に分割 */}
      <SplitPanel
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
            <h2 style={{ "margin-top": 0, "font-size": "1rem" }}>1. 左ペイン</h2>
            <p style={{ "font-size": "0.9rem", color: "#cbd5e1" }}>フォルダ一覧など</p>
          </aside>
        }
        second={
          /* 内側：残り80%を、中央ペイン(70% = 全体の56%) と 右ペイン(30% = 全体の24%) に分割 */
          <SplitPanel
            direction="horizontal"
            initialPercent={70}
            minPercent={25}
            maxPercent={85}
            first={
              <main
                style={{
                  padding: "16px",
                  background: "#ffffff",
                  height: "100%",
                  "box-sizing": "border-box",
                }}
              >
                <h2 style={{ "margin-top": 0, "font-size": "1rem" }}>2. 中央ペイン</h2>
                <p>メインの作業エリアやリスト詳細など</p>
              </main>
            }
            second={
              <section
                style={{
                  padding: "16px",
                  background: "#f8fafc",
                  height: "100%",
                  "box-sizing": "border-box",
                }}
              >
                <h2 style={{ "margin-top": 0, "font-size": "1rem" }}>3. 右ペイン</h2>
                <p style={{ "font-size": "0.9rem", color: "#475569" }}>プロパティ・詳細情報など</p>
              </section>
            }
          />
        }
      />
    </div>
  );
}
