

//import { createSignal } from "solid-js";
//import { SplitPanel } from "./SplitPanel";

//import { HorizontalTwoPane} from "./HorizontalTwoPane";
//import { HorizontalThreePane} from "./HorizontalThreePane";
//import { IdeLayout } from "./IdeLayout";
import { Spreadsheet } from "./SpreadSheet";

/*  reset css

*, *::before, *::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

img, picture, svg {
  display: block;
  max-width: 100%;
  height: auto;
}

*/
export default function App() {
//  const [markdown, setMarkdown] = createSignal("# Hello SolidJS 2.0\n\n左側を編集して境界線をドラッグしてください。");

  /*
  return (
     <HorizontalTwoPane/>
  )
*/
  /*
  return (
     <HorizontalThreePane/>
  )
*/
  return (
     <Spreadsheet/>
  )


/*
  return (
     <ThreePaneLayout/>
  )
*/

/*
  return (
    <div style={{ width: "100vw", height: "100vh" }}>
      <SplitPanel
        initialLeftPercent={40}
        minPercent={20}
        maxPercent={80}
        left={
          <div style={{ padding: "16px", height: "100%", "box-sizing": "border-box" }}>
            <h2 style={{ "margin-top": 0, "font-size": "1rem" }}>エディタ</h2>
            <textarea
              value={markdown()}
              onInput={(e) => setMarkdown(e.currentTarget.value)}
              style={{
                width: "100%",
                height: "calc(100% - 40px)",
                resize: "none",
                "font-family": "monospace",
                padding: "8px",
                "box-sizing": "border-box",
              }}
            />
          </div>
        }
        right={
          <div style={{ padding: "16px", background: "#f9fafb", height: "100%", "box-sizing": "border-box" }}>
            <h2 style={{ "margin-top": 0, "font-size": "1rem" }}>プレビュー</h2>
            <pre style={{ "white-space": "pre-wrap", "font-family": "sans-serif" }}>
              {markdown()}
            </pre>
          </div>
        }
      />
    </div>
  );
  */
}

