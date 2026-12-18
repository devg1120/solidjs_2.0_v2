import { SplitPanel } from "./SplitPanel";

export function HorizontalTwoPane() {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        overflow: "hidden",
      }}
    >
      <SplitPanel
        direction="horizontal"
        initialPercent={30}
        minPercent={15}
        maxPercent={70}
        first={
          <aside
            style={{
              padding: "16px",
              background: "#f1f5f9",
              height: "100%",
              "box-sizing": "border-box",
            }}
          >
            <h2 style={{ "margin-top": 0, "font-size": "1.1rem" }}>左ペイン（30%）</h2>
            <p>ナビゲーションやメニューなどを配置します。</p>
          </aside>
        }
        second={
          <main
            style={{
              padding: "16px",
              background: "#ffffff",
              height: "100%",
              "box-sizing": "border-box",
            }}
          >
            <h2 style={{ "margin-top": 0, "font-size": "1.1rem" }}>右ペイン（70%）</h2>
            <p>メインコンテンツを表示します。</p>
          </main>
        }
      />
    </div>
  );
}
