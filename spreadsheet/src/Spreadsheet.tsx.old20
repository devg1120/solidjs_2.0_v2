import { createSignal, createMemo, createEffect, For } from "solid-js";

type Coord = { row: number; col: number };

type BorderSide = {
  top: string;
  bottom: string;
  left: string;
  right: string;
};

type CellStyle = {
  align: "left" | "center" | "right";
  vAlign: "top" | "middle" | "bottom";
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  wrap: boolean;
  bg: string;
  color: string;
  fontSize: number;
  borders: BorderSide;
};

type SheetSnapshot = {
  cells: Record<string, string>;
  styles: Record<string, CellStyle>;
  colWidths: number[];
  rowHeights: number[];
  merges?: Record<string, MergeSpan>;
};

type MergeSpan = { rowspan: number; colspan: number };

// 数値座標 -> セルID (例: {row: 0, col: 0} -> "A1")
const toCellId = ({ row, col }: Coord) =>
  `${String.fromCharCode(65 + col)}${row + 1}`;

// "A1" -> { row: 0, col: 0 }
const fromCellId = (id: string): Coord => {
  const match = id.match(/^([A-Z]+)([0-9]+)$/);
  if (!match) return { row: 0, col: 0 };
  return {
    col: match[1].charCodeAt(0) - 65,
    row: Number(match[2]) - 1,
  };
};

// "A1", "B2" -> ["A1", "B1", "A2", "B2"]
const expandRange = (startId: string, endId: string): string[] => {
  const s = fromCellId(startId);
  const e = fromCellId(endId);
  const ids: string[] = [];
  for (let r = Math.min(s.row, e.row); r <= Math.max(s.row, e.row); r++) {
    for (let c = Math.min(s.col, e.col); c <= Math.max(s.col, e.col); c++) {
      ids.push(toCellId({ row: r, col: c }));
    }
  }
  return ids;
};

const getNumericValues = (
  argsStr: string,
  computedCells: Map<string, () => string | number>,
): number[] => {
  const nums: number[] = [];
  for (const part of argsStr.split(",")) {
    const token = part.trim();
    const rangeMatch = token.match(/^([A-Z]+[0-9]+):([A-Z]+[0-9]+)$/);
    const ids = rangeMatch
      ? expandRange(rangeMatch[1], rangeMatch[2])
      : [token];
    for (const id of ids) {
      const val = computedCells.get(id) ? computedCells.get(id)!() : Number(id);
      if (typeof val === "number" && !isNaN(val)) nums.push(val);
    }
  }
  return nums;
};

export function Spreadsheet() {
  const ROWS = 40;
  const COLS = 20;

  // グリッドコンテナの参照（フォーカス復帰用）
  let gridContainerRef!: HTMLDivElement;

  const cellRefs = new Map<string, HTMLTableCellElement>();
  // 1. セルデータと計算エンジン
  const rawCells = new Map<string, ReturnType<typeof createSignal<string>>>();
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      rawCells.set(toCellId({ row: r, col: c }), createSignal(""));
    }
  }

  const computedCells = new Map<string, () => string | number>();
  // 数式文字列から参照しているセルID一覧を抽出するヘルパー
  const extractRefs = (expr: string): string[] => {
    if (!expr.startsWith("=")) return [];
    const refs: string[] = [];
    const body = expr.slice(1);
    // 範囲指定 (A1:B2) の展開
    body.replace(/\b([A-Z]+[0-9]+):([A-Z]+[0-9]+)\b/g, (_, s, e) => {
      refs.push(...expandRange(s, e));
      return "";
    });
    // 単一セル (A1) の抽出
    body.replace(/\b([A-Z]+[0-9]+)\b/g, (_, ref) => {
      refs.push(ref);
      return "";
    });
    return refs;
  };

  // 生データ（rawCells）を辿って循環参照があるか事前に判定する
  const hasCycle = (startId: string): boolean => {
    const visited = new Set<string>();
    const stack = [startId];
    while (stack.length > 0) {
      const curr = stack.pop()!;
      const raw = rawCells.get(curr)?.[0]() ?? "";
      for (const next of extractRefs(raw)) {
        if (next === startId) return true;
        if (!visited.has(next)) {
          visited.add(next);
          stack.push(next);
        }
      }
    }
    return false;
  };

  // evaluateFormula の先頭に追加
  const evaluateFormula = (selfId: string, expr: string): string | number => {
    if (!expr.startsWith("=")) {
      const num = Number(expr);
      return expr !== "" && !isNaN(num) ? num : expr;
    }
    if (hasCycle(selfId)) {
      return "#CYCLE!";
    }

    try {
      let body = expr.slice(1).trim();

      // 1. 関数（SUM, AVERAGE, MAX, MIN, COUNT）を先に計算して数値に置換
      body = body.replace(
        /\b(SUM|AVERAGE|MAX|MIN|COUNT)\(([^()]+)\)/gi,
        (_, fnName: string, argsStr: string) => {
          const nums: number[] = [];
          for (const part of argsStr.split(",")) {
            const token = part.trim();
            const ids = token.includes(":")
              ? expandRange(
                  token.split(":")[0].trim(),
                  token.split(":")[1].trim(),
                )
              : [token];

            for (const id of ids) {
              const v = computedCells.get(id)?.();
              if (typeof v === "number" && !isNaN(v)) nums.push(v);
            }
          }

          const fn = fnName.toUpperCase();
          if (fn === "SUM") return String(nums.reduce((a, b) => a + b, 0));
          if (fn === "AVERAGE")
            return nums.length
              ? String(nums.reduce((a, b) => a + b, 0) / nums.length)
              : "0";
          if (fn === "MAX")
            return nums.length ? String(Math.max(...nums)) : "0";
          if (fn === "MIN")
            return nums.length ? String(Math.min(...nums)) : "0";
          if (fn === "COUNT") return String(nums.length);
          return "0";
        },
      );

      // 2. 残った単一セル参照（=SUM(A1:A3)+B1 の B1 など）を値に置換
      const parsed = body.replace(/\b([A-Z]+[0-9]+)\b/g, (_, ref) => {
        const val = computedCells.get(ref)?.();
        return typeof val === "number" ? String(val) : `"${val ?? ""}"`;
      });

      return new Function(`return (${parsed})`)();
    } catch {
      return "#ERROR!";
    }
  };

  for (const [id, [getRaw]] of rawCells.entries()) {
    computedCells.set(
      id,
      createMemo(() => evaluateFormula(id, getRaw())),
    );
  }

  // 2. 選択座標と編集状態の管理
  const [activeCoord, setActiveCoord] = createSignal<Coord>({ row: 0, col: 0 });
  const [focusCoord, setFocusCoord] = createSignal<Coord>({ row: 0, col: 0 });
  const [isDragging, setIsDragging] = createSignal(false);

  const [isEditing, setIsEditing] = createSignal(false);
  const [editBackup, setEditBackup] = createSignal(""); // Escapeキャンセル用

  // 結合情報のマップ（例: "A1" -> { rowspan: 2, colspan: 3 }）
  const [merges, setMerges] = createSignal<Record<string, MergeSpan>>({});

  // 選択範囲の正規化された境界（左上〜右下）
  const selectionBounds = createMemo(() => {
    const a = activeCoord();
    const f = focusCoord();
    return {
      minRow: Math.min(a.row, f.row),
      maxRow: Math.max(a.row, f.row),
      minCol: Math.min(a.col, f.col),
      maxCol: Math.max(a.col, f.col),
    };
  });

  const isInRange = (r: number, c: number) => {
    const b = selectionBounds();
    return r >= b.minRow && r <= b.maxRow && c >= b.minCol && c <= b.maxCol;
  };

  // 選択中の範囲をそのまま結合する関数
  const mergeSelection = () => {
    const { minRow, maxRow, minCol, maxCol } = selectionBounds();
    const rowspan = maxRow - minRow + 1;
    const colspan = maxCol - minCol + 1;
    if (rowspan <= 1 && colspan <= 1) return;

    const startId = toCellId({ row: minRow, col: minCol });
    const next = { ...merges() };

    // 範囲内に既存の結合が含まれていれば一旦解除して上書き
    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        delete next[toCellId({ row: r, col: c })];
      }
    }

    next[startId] = { rowspan, colspan };
    setMerges(next);
    setActiveCoord({ row: minRow, col: minCol });
    setFocusCoord({ row: minRow, col: minCol });
    gridContainerRef.focus();
  };

  const moveSelection = (dRow: number, dCol: number, expand = false) => {
    const base = expand ? focusCoord() : activeCoord();
    const next = {
      row: Math.max(0, Math.min(ROWS - 1, base.row + dRow)),
      col: Math.max(0, Math.min(COLS - 1, base.col + dCol)),
    };
    setFocusCoord(next);
    if (!expand) setActiveCoord(next);
  };

  // 結合によって隠れる（スキップすべき）セルIDのセットを自動計算
  const hiddenCells = createMemo(() => {
    const hidden = new Set<string>();
    for (const [startId, span] of Object.entries(merges())) {
      const start = fromCellId(startId);
      for (let r = 0; r < span.rowspan; r++) {
        for (let c = 0; c < span.colspan; c++) {
          if (r === 0 && c === 0) continue; // 左上の起点セルは表示する
          hidden.add(toCellId({ row: start.row + r, col: start.col + c }));
        }
      }
    }
    return hidden;
  });

  // 結合・解除の実行関数
  const mergeCells = (rowspan: number, colspan: number) => {
    const id = activeId();
    const next = { ...merges() };
    if (rowspan <= 1 && colspan <= 1) {
      delete next[id]; // 1x1 なら結合解除
    } else {
      next[id] = { rowspan, colspan };
    }
    setMerges(next);
    gridContainerRef.focus();
  };

  const activeId = () => toCellId(activeCoord());
  // 選択セルが変わったら画面内にスクロール追従
  createEffect(
    () => toCellId(activeCoord()),
    (id) => {
      cellRefs.get(id)?.scrollIntoView({ block: "nearest", inline: "nearest" });
    },
  );

  // 2.5 列幅の状態管理（初期値 100px）
  const colWidths = Array.from({ length: COLS }, () => createSignal(100));

  const startColResize = (colIdx: number, e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const [getWidth, setWidth] = colWidths[colIdx];
    const startWidth = getWidth();

    const onMouseMove = (moveEvent: MouseEvent) => {
      const nextWidth = Math.max(40, startWidth + (moveEvent.clientX - startX));
      setWidth(nextWidth);
    };

    const onMouseUp = () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  // 2.6 行の高さの状態管理（初期値 24px）
  const rowHeights = Array.from({ length: ROWS }, () => createSignal(24));

  const startRowResize = (rowIdx: number, e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startY = e.clientY;
    const [getHeight, setHeight] = rowHeights[rowIdx];
    const startHeight = getHeight();

    const onMouseMove = (moveEvent: MouseEvent) => {
      const nextHeight = Math.max(
        20,
        startHeight + (moveEvent.clientY - startY),
      );
      setHeight(nextHeight);
    };

    const onMouseUp = () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  // 1.5 セルごとの書式管理（独立したSignalで他セルの再描画を防ぐ）
  const cellStyles = new Map<
    string,
    ReturnType<typeof createSignal<CellStyle>>
  >();
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      cellStyles.set(
        toCellId({ row: r, col: c }),
        createSignal<CellStyle>({
          align: "left",
          vAlign: "middle",
          bold: false,
          italic: false,
          underline: false,
          strike: false,
          wrap: false,
          bg: "#ffffff",
          color: "#000000",
          fontSize: 14,
          borders: { top: "", bottom: "", left: "", right: "" },
        }),
      );
    }
  }

  // 選択中のセルの書式を取得・更新するヘルパー
  const currentStyle = () => cellStyles.get(activeId())![0]();

  const updateActiveStyle = (patch: Partial<CellStyle>) => {
    const [getStyle, setStyle] = cellStyles.get(activeId())!;
    setStyle({ ...getStyle(), ...patch });
    gridContainerRef.focus();
  };

  const [borderStyle, setBorderStyle] = createSignal("1px solid #000000");

  // 選択範囲に一括で罫線を適用する関数
  const applyBorders = (
    mode: "all" | "outer" | "top" | "bottom" | "left" | "right" | "none",
    line = "1px solid #000000",
  ) => {
    const { minRow, maxRow, minCol, maxCol } = selectionBounds();
    //const line = borderStyle();

    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        const id = toCellId({ row: r, col: c });
        const [getSt, setSt] = cellStyles.get(id)!;
        const b = { ...getSt().borders };

        if (mode === "none") {
          b.top = b.bottom = b.left = b.right = "";
        } else if (mode === "all") {
          b.top = b.bottom = b.left = b.right = line;
        } else if (mode === "outer") {
          if (r === minRow) b.top = line;
          if (r === maxRow) b.bottom = line;
          if (c === minCol) b.left = line;
          if (c === maxCol) b.right = line;
        } else {
          if (mode === "top" && r === minRow) b.top = line;
          if (mode === "bottom" && r === maxRow) b.bottom = line;
          if (mode === "left" && c === minCol) b.left = line;
          if (mode === "right" && c === maxCol) b.right = line;
        }

        setSt({ ...getSt(), borders: b });
      }
    }
    gridContainerRef.focus();
  };

  // JSONエクスポート関数
  const exportJson = () => {
    const cells: Record<string, string> = {};
    const styles: Record<string, CellStyle> = {};

    for (const [id, [getRaw]] of rawCells.entries()) {
      const val = getRaw();
      if (val !== "") cells[id] = val;
      styles[id] = cellStyles.get(id)![0]();
    }

    const data: SheetSnapshot = {
      cells,
      styles,
      colWidths: colWidths.map(([getW]) => getW()),
      rowHeights: rowHeights.map(([getH]) => getH()),
      merges: merges(), // ← 追加
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "spreadsheet.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  // デフォルト書式のヘルパー（リセット用）
  const defaultStyle = (): CellStyle => ({
    align: "left",
    vAlign: "middle",
    bold: false,
    italic: false,
    underline: false,
    strike: false,
    wrap: false,
    bg: "#ffffff",
    color: "#000000",
    fontSize: 14,
    borders: { top: "", bottom: "", left: "", right: "" },
  });

  // JSONインポート関数
  const importJson = (e: Event) => {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result)) as SheetSnapshot;

        // 1. セル値と書式を復元
        for (const [id, [, setRaw]] of rawCells.entries()) {
          setRaw(data.cells?.[id] ?? "");
          const [, setStyle] = cellStyles.get(id)!;
          setStyle({ ...defaultStyle(), ...(data.styles?.[id] ?? {}) });
        }

        // 2. 列幅と行高を復元
        data.colWidths?.forEach((w, i) => colWidths[i]?.[1](w));
        data.rowHeights?.forEach((h, i) => rowHeights[i]?.[1](h));
        setMerges(data.merges ?? {}); // ← 追加
      } catch {
        alert("JSONファイルの形式が正しくありません");
      }
    };
    reader.readAsText(file);
    (e.currentTarget as HTMLInputElement).value = "";
  };
  // 編集開始
  const startEditing = (initialValue?: string) => {
    const [getRaw, setRaw] = rawCells.get(activeId())!;
    setEditBackup(getRaw());
    if (initialValue !== undefined) {
      setRaw(initialValue);
    }
    setIsEditing(true);
  };

  // 編集終了（フォーカスをグリッドに戻す）
  const finishEditing = (cancel = false) => {
    if (cancel) {
      const [, setRaw] = rawCells.get(activeId())!;
      setRaw(editBackup());
    }
    setIsEditing(false);
    gridContainerRef.focus();
  };

  // 3. グリッド全体のキーボード操作（非編集時）
  const handleGridKeyDown = (e: KeyboardEvent) => {
    if (isEditing()) return;

    switch (e.key) {
      case "ArrowUp":
        e.preventDefault(); // 画面スクロール防止
        moveSelection(-1, 0, e.shiftKey);
        break;
      case "ArrowDown":
        e.preventDefault();
        moveSelection(1, 0, e.shiftKey);
        break;
      case "ArrowLeft":
        e.preventDefault();
        moveSelection(0, -1, e.shiftKey);
        break;
      case "ArrowRight":
        e.preventDefault();
        moveSelection(0, 1, e.shiftKey);
        break;
      case "Tab":
        e.preventDefault();
        moveSelection(0, e.shiftKey ? -1 : 1);
        break;
      case "Enter":
      case "F2":
        e.preventDefault();
        startEditing();
        break;
      case "Backspace":
      case "Delete":
        e.preventDefault();
        rawCells.get(activeId())![1]("");
        break;
      default:
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          startEditing(e.key);
        }
        break;
    }
  };

  return (
    <div
      onMouseUp={() => setIsDragging(false)}
      style={{ "font-family": "sans-serif", "user-select": "none" }}
    >
      {/* 数式バー */}
      <div style={{ "margin-bottom": "8px" }}>
        <strong>{activeId()}: </strong>
        <input
          style={{ width: "300px" }}
          value={rawCells.get(activeId())![0]()}
          onInput={(e) => rawCells.get(activeId())![1](e.currentTarget.value)}
        />
      </div>
      {/* 書式設定ツールバー */}
      <div
        style={{
          display: "flex",
          gap: "6px",
          "margin-bottom": "8px",
          "align-items": "center",
        }}
      >
        <button
          onClick={() => updateActiveStyle({ align: "left" })}
          style={{
            background: currentStyle().align === "left" ? "#d0e4ff" : "#f4f4f4",
          }}
        >
          左寄せ
        </button>
        <button
          onClick={() => updateActiveStyle({ align: "center" })}
          style={{
            background:
              currentStyle().align === "center" ? "#d0e4ff" : "#f4f4f4",
          }}
        >
          中央
        </button>
        <button
          onClick={() => updateActiveStyle({ align: "right" })}
          style={{
            background:
              currentStyle().align === "right" ? "#d0e4ff" : "#f4f4f4",
          }}
        >
          右寄せ
        </button>

        <span style={{ color: "#ccc" }}>|</span>

        {/* 垂直位置ボタン */}
        <button
          onClick={() => updateActiveStyle({ vAlign: "top" })}
          style={{
            background: currentStyle().vAlign === "top" ? "#d0e4ff" : "#f4f4f4",
          }}
        >
          上揃え
        </button>
        <button
          onClick={() => updateActiveStyle({ vAlign: "middle" })}
          style={{
            background:
              currentStyle().vAlign === "middle" ? "#d0e4ff" : "#f4f4f4",
          }}
        >
          上下中央
        </button>
        <button
          onClick={() => updateActiveStyle({ vAlign: "bottom" })}
          style={{
            background:
              currentStyle().vAlign === "bottom" ? "#d0e4ff" : "#f4f4f4",
          }}
        >
          下揃え
        </button>

        <span style={{ color: "#ccc" }}>|</span>

        {/* 折り返しボタン */}
        <button
          onClick={() => updateActiveStyle({ wrap: !currentStyle().wrap })}
          style={{
            background: currentStyle().wrap ? "#d0e4ff" : "#f4f4f4",
          }}
        >
          折り返し
        </button>
        <span style={{ color: "#ccc" }}>|</span>

        <button
          onClick={() => updateActiveStyle({ bold: !currentStyle().bold })}
          style={{
            "font-weight": "bold",
            background: currentStyle().bold ? "#d0e4ff" : "#f4f4f4",
          }}
        >
          B
        </button>

        {/* 太字ボタンの後ろに追加 */}
        <button
          onClick={() => updateActiveStyle({ italic: !currentStyle().italic })}
          style={{
            "font-style": "italic",
            background: currentStyle().italic ? "#d0e4ff" : "#f4f4f4",
          }}
        >
          I
        </button>
        <button
          onClick={() =>
            updateActiveStyle({ underline: !currentStyle().underline })
          }
          style={{
            "text-decoration": "underline",
            background: currentStyle().underline ? "#d0e4ff" : "#f4f4f4",
          }}
        >
          U
        </button>
        <button
          onClick={() => updateActiveStyle({ strike: !currentStyle().strike })}
          style={{
            "text-decoration": "line-through",
            background: currentStyle().strike ? "#d0e4ff" : "#f4f4f4",
          }}
        >
          S
        </button>

        <span style={{ color: "#ccc" }}>|</span>

        <span style={{ color: "#ccc" }}>|</span>

        {/* 文字色 */}
        <label
          style={{
            display: "flex",
            "align-items": "center",
            gap: "4px",
            "font-size": "13px",
          }}
        >
          文字色:
          <input
            type="color"
            value={currentStyle().color}
            onInput={(e) => updateActiveStyle({ color: e.currentTarget.value })}
            style={{
              width: "28px",
              height: "24px",
              padding: 0,
              border: "1px solid #ccc",
            }}
          />
        </label>

        {/* フォントサイズ */}
        <label
          style={{
            display: "flex",
            "align-items": "center",
            gap: "4px",
            "font-size": "13px",
          }}
        >
          サイズ:
          <select
            value={currentStyle().fontSize}
            onChange={(e) =>
              updateActiveStyle({ fontSize: Number(e.currentTarget.value) })
            }
            style={{ height: "24px" }}
          >
            <For each={[10, 12, 14, 16, 18, 20, 24, 28, 32]}>
              {(size) => <option value={size}>{size}px</option>}
            </For>
          </select>
        </label>

        <label
          style={{
            display: "flex",
            "align-items": "center",
            gap: "4px",
            "font-size": "13px",
          }}
        >
          背景色:
          <input
            type="color"
            value={currentStyle().bg}
            onInput={(e) => updateActiveStyle({ bg: e.currentTarget.value })}
            style={{
              width: "28px",
              height: "24px",
              padding: 0,
              border: "1px solid #ccc",
            }}
          />
        </label>
        <button onClick={() => updateActiveStyle({ bg: "#ffffff" })}>
          色クリア
        </button>

        <span style={{ color: "#ccc" }}>|</span>
      </div>
      <div
        style={{
          display: "flex",
          gap: "6px",
          "margin-bottom": "8px",
          "align-items": "center",
        }}
      >
        {/* 罫線ボタン */}

        {/* 罫線ボタン */}
        {/*
        <button onClick={() => { setBorderStyle("1px solid #000000"); applyBorders("all"); }}>格子</button>
        <button onClick={() => { setBorderStyle("2px solid #000000"); applyBorders("outer"); }}>太外枠</button>
        <button onClick={() => { setBorderStyle("1px solid #000000"); applyBorders("bottom"); }}>下線</button>
        <button onClick={() => { setBorderStyle("3px double #000000"); applyBorders("bottom"); }}>二重下線</button>
        <button onClick={() => applyBorders("none")}>枠クリア</button>
*/}

        {/* 罫線ボタン */}
        <button onClick={() => applyBorders("all", "1px solid #000000")}>
          格子
        </button>
        <button onClick={() => applyBorders("outer", "1px solid #000000")}>
          外枠
        </button>
        <button onClick={() => applyBorders("outer", "2px solid #000000")}>
          太外枠
        </button>
        <button onClick={() => applyBorders("bottom", "2px solid #000000")}>
          下線
        </button>
        <button onClick={() => applyBorders("bottom", "4px double #000000")}>
          二重下線
        </button>
        <button onClick={() => applyBorders("none")}>枠クリア</button>

        <span style={{ color: "#ccc" }}>|</span>
        <button onClick={() => mergeCells(1, 2)}>横2セル結合</button>
        <button onClick={() => mergeCells(2, 1)}>縦2セル結合</button>
        <button onClick={() => mergeCells(1, 1)}>結合解除</button>

        <span style={{ color: "#ccc" }}>|</span>
        <button onClick={mergeSelection}>選択範囲を結合</button>
        <button onClick={() => mergeCells(1, 1)}>結合解除</button>

        <span style={{ color: "#ccc" }}>|</span>

        {/* JSON保存・読込 */}
        <button onClick={exportJson}>JSON保存</button>
        <label
          style={{
            padding: "2px 8px",
            border: "1px solid #ccc",
            background: "#f4f4f4",
            cursor: "pointer",
            "font-size": "13px",
          }}
        >
          JSON読込
          <input
            type="file"
            accept=".json,application/json"
            onChange={importJson}
            style={{ display: "none" }}
          />
        </label>
      </div>

      {/* キーボード受付用のラッパー */}
      <div
        ref={gridContainerRef}
        tabIndex={0}
        onKeyDown={handleGridKeyDown}
        style={{
          width: "650px",
          height: "360px",
          overflow: "auto",
          border: "1px solid #999",
          outline: "none",
        }}
      >
        <table
          style={{
            "border-collapse": "collapse",
            //"border-collapse": "separate", // ← "collapse" から変更
            //"border-spacing": "0",          // ← 隙間をゼロにする（追加）
            "table-layout": "fixed",
            width: "max-content",
          }}
        >
          <thead>
            <tr>
              <th
                style={{
                  width: "40px",
                  border: "1px solid #ccc",
                  background: "#f4f4f4",
                  position: "sticky",
                  top: 0,
                  left: 0,
                  "z-index": 3,
                }}
              />
              <For each={Array.from({ length: COLS }, (_, c) => c)}>
                {(c) => (
                  <th
                    style={{
                      width: `${colWidths[c][0]()}px`,
                      border: "1px solid #ccc",
                      background: "#f4f4f4",
                      position: "sticky",
                      top: 0,
                      "z-index": 2,
                    }}
                  >
                    {String.fromCharCode(65 + c)}
                    {/* 右端のドラッグハンドル */}
                    <div
                      onMouseDown={(e) => startColResize(c, e)}
                      style={{
                        position: "absolute",
                        top: 0,
                        right: 0,
                        width: "5px",
                        height: "100%",
                        cursor: "col-resize",
                      }}
                    />
                  </th>
                )}
              </For>
            </tr>
          </thead>

          <tbody>
            <For each={Array.from({ length: ROWS }, (_, r) => r)}>
              {(r) => (
                <tr>
                  <td
                    style={{
                      "text-align": "center",
                      border: "1px solid #ccc",
                      background: "#f4f4f4",
                      position: "sticky",
                      left: 0,
                      "z-index": 1,
                    }}
                  >
                    {r + 1}

                    <div
                      onMouseDown={(e) => startRowResize(r, e)}
                      style={{
                        position: "absolute",
                        bottom: 0,
                        left: 0,
                        width: "100%",
                        height: "5px",
                        cursor: "row-resize",
                      }}
                    />
                  </td>

                  <For each={Array.from({ length: COLS }, (_, c) => c)}>
                    {(c) => {
                      const id = toCellId({ row: r, col: c });
                      const [getRaw, setRaw] = rawCells.get(id)!;
                      const [getStyle] = cellStyles.get(id)!;

                      const getComputed = computedCells.get(id)!;
                      const isSelected = () =>
                        activeCoord().row === r && activeCoord().col === c;
                      const isCellEditing = () => isSelected() && isEditing();
                      return (
                        <Show when={!hiddenCells().has(id)}>
                          <td
                            ref={(el) => cellRefs.set(id, el)}
                            rowSpan={merges()[id]?.rowspan ?? 1}
                            colSpan={merges()[id]?.colspan ?? 1}
                            /*
                onClick={() => {
                  if (isEditing() && !isSelected()) finishEditing();
                  setActiveCoord({ row: r, col: c });
                  gridContainerRef.focus();
                }}
		*/
                            onMouseDown={(e) => {
                              if (e.button !== 0) return;
                              if (isEditing() && !isSelected()) finishEditing();
                              const coord = { row: r, col: c };
                              if (e.shiftKey) {
                                setFocusCoord(coord);
                              } else {
                                setActiveCoord(coord);
                                setFocusCoord(coord);
                                setIsDragging(true);
                              }
                              gridContainerRef.focus();
                            }}
                            onMouseEnter={() => {
                              if (isDragging())
                                setFocusCoord({ row: r, col: c });
                            }}
                            onDblClick={() => {
                              setActiveCoord({ row: r, col: c });
                              startEditing();
                            }}
                            style={{
                              //border: isSelected()
                              //  ? "2px solid #0066cc"
                              //  : "1px solid #ccc",
                              // 790〜793行目付近を以下に置き換え
                              "border-top":
                                getStyle().borders.top || "1px solid #ccc",
                              //"border-bottom": getStyle().borders.bottom || "1px solid #ccc",
                              "border-bottom": getStyle().borders.bottom,
                              "border-left":
                                getStyle().borders.left || "1px solid #ccc",
                              //"border-right": getStyle().borders.right || "1px solid #ccc",
                              "border-right": getStyle().borders.right,
                              outline: isSelected()
                                ? "2px solid #0066cc"
                                : "none",
                              "outline-offset": "-2px",

                              background:
                                isInRange(r, c) && !isSelected()
                                  ? "#e8f2ff"
                                  : getStyle().bg,
                              padding: "4px",
                              height: `${rowHeights[r][0]()}px`, // ← "24px" から変更
                              width: `${colWidths[c][0]()}px`, // ← "100px" から変更
                              boxSizing: "border-box",
                              overflow: "hidden",
                              "white-space": "nowrap",
                              "scroll-margin-top": "28px",
                              "scroll-margin-left": "42px",
                              "text-align": getStyle().align,
                              "vertical-align": getStyle().vAlign,
                              "white-space": getStyle().wrap
                                ? "pre-wrap"
                                : "nowrap",
                              "word-break": getStyle().wrap
                                ? "break-word"
                                : "normal",
                              "font-weight": getStyle().bold
                                ? "bold"
                                : "normal",
                              "font-size": `${getStyle().fontSize}px`,
                              "font-style": getStyle().italic
                                ? "italic"
                                : "normal",
                              "text-decoration":
                                [
                                  getStyle().underline ? "underline" : "",
                                  getStyle().strike ? "line-through" : "",
                                ]
                                  .filter(Boolean)
                                  .join(" ") || "none",

                              color: getStyle().color,
                              //background: getStyle().bg,
                            }}
                          >
                            {isCellEditing() ? (
                              getStyle().wrap ? (
                                <textarea
                                  ref={(el) => setTimeout(() => el.focus(), 0)}
                                  value={getRaw()}
                                  onInput={(e) => setRaw(e.currentTarget.value)}
                                  onBlur={() => finishEditing()}
                                  onKeyDown={(e) => {
                                    e.stopPropagation();
                                    if (
                                      e.key === "Enter" &&
                                      !e.altKey &&
                                      !e.shiftKey
                                    ) {
                                      e.preventDefault();
                                      finishEditing();
                                      moveSelection(1, 0);
                                    } else if (e.key === "Enter" && e.altKey) {
                                      // Alt + Enter でセル内に改行を挿入
                                      e.preventDefault();
                                      const el = e.currentTarget;
                                      const pos = el.selectionStart;
                                      const val = getRaw();
                                      setRaw(
                                        val.slice(0, pos) +
                                          "\n" +
                                          val.slice(el.selectionEnd),
                                      );
                                      setTimeout(
                                        () =>
                                          el.setSelectionRange(
                                            pos + 1,
                                            pos + 1,
                                          ),
                                        0,
                                      );
                                    } else if (e.key === "Escape") {
                                      e.preventDefault();
                                      finishEditing(true);
                                    }
                                  }}
                                  style={{
                                    width: "100%",
                                    height: "100%",
                                    border: "none",
                                    outline: "none",
                                    resize: "none",
                                    padding: 0,
                                    "font-family": "inherit",
                                    "font-size": `${getStyle().fontSize}px`,
                                  }}
                                />
                              ) : (
                                <input
                                  ref={(el) => setTimeout(() => el.focus(), 0)}
                                  value={getRaw()}
                                  onInput={(e) => setRaw(e.currentTarget.value)}
                                  onBlur={() => finishEditing()}
                                  onKeyDown={(e) => {
                                    e.stopPropagation();
                                    if (e.key === "Enter") {
                                      e.preventDefault();
                                      finishEditing();
                                      moveSelection(1, 0);
                                    } else if (e.key === "Escape") {
                                      e.preventDefault();
                                      finishEditing(true);
                                    } else if (e.key === "Tab") {
                                      e.preventDefault();
                                      finishEditing();
                                      moveSelection(0, e.shiftKey ? -1 : 1);
                                    }
                                  }}
                                  style={{
                                    width: "100%",
                                    border: "none",
                                    outline: "none",
                                  }}
                                />
                              )
                            ) : (
                              <span>{getComputed()}</span>
                            )}
                          </td>
                        </Show>
                      );
                    }}
                  </For>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
    </div>
  );
}
