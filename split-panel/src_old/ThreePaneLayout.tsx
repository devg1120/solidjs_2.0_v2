import { SplitPanel } from "./SplitPanel";

export function ThreePaneLayout() {
  return (
    <div style={{ width: "100vw", height: "100vh" }}>
      <SplitPanel
        initialLeftPercent={20}
        minPercent={10}
        maxPercent={35}
        left={
          <aside style={{ padding: "16px", background: "#1e293b", color: "white", height: "100%" }}>
            <strong>ファイル一覧</strong>
            <ul style={{ "padding-left": "16px", "margin-top": "12px" }}>
              <li>index.tsx</li>
              <li>SplitPanel.tsx</li>
              <li>App.tsx</li>
            </ul>
          </aside>
        }
        right={
          <SplitPanel
            initialLeftPercent={70}
            minPercent={30}
            maxPercent={85}
            left={<main style={{ padding: "16px" }}>メインコンテンツ領域</main>}
            right={<section style={{ padding: "16px", background: "#f1f5f9", height: "100%" }}>インスペクター</section>}
          />
        }
      />
    </div>
  );
}
