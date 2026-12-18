import {
  createSignal,
  createMemo,
  createEffect,
  createProjection,
  For,
  Show,
  onCleanup,
  getOwner,
  runWithOwner,
  untrack,
} from "solid-js";

type Coord = { row: number; col: number };

type BorderSide = {
  top: string;
  bottom: string;
  left: string;
  right: string;
};

type NumberFormatType =
  | "general"   // 標準
  | "number"    // 数値 (1,234)
  | "decimal2"  // 小数 (1,234.50)
  | "currency"  // 通貨 (¥1,234)
  | "usd"       // ドル ($1,234.50)
  | "percent"   // パーセント (12.3%)
  | "date_ymd"  // 日付 (2026/12/07)
  | "date_md";  // 日付 (12月7日)


type FontFamilyType =
  | "sans"
  | "gothic"
  | "mincho"
  | "mono";

const FONT_FAMILIES: {
  value: FontFamilyType;
  label: string;
  css: string;
}[] = [
  {
    value: "sans",
    label: "標準 (Sans-serif)",
    css: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  },
  {
    value: "gothic",
    label: "ゴシック体 (Noto Sans JP)",
    css: '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Meiryo", sans-serif',
  },
  {
    value: "mincho",
    label: "明朝体 (Mincho)",
    css: '"Hiragino Mincho ProN", "Yu Mincho", "MS PMincho", serif',
  },
  {
    value: "mono",
    label: "等幅フォント (Monospace)",
    css: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  },
];

const getFontFamilyCss = (font?: FontFamilyType): string =>
  FONT_FAMILIES.find((f) => f.value === (font ?? "sans"))?.css ??
  FONT_FAMILIES[0].css;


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
  fontFamily?: FontFamilyType;
  borders: BorderSide;
  numFormat?: NumberFormatType;
};

type MergeSpan = { rowspan: number; colspan: number };

type SheetSnapshot = {
  cells: Record<string, string>;
  styles: Record<string, CellStyle>;
  colWidths: number[];
  rowHeights: number[];
  merges?: Record<string, MergeSpan>;
};

// 0-based の列番号 -> 列記号 (例: 0 -> "A", 25 -> "Z", 26 -> "AA", 27 -> "AB")
const colToLetters = (col: number): string => {
  let letters = "";
  let n = col;
  while (n >= 0) {
    letters = String.fromCharCode((n % 26) + 65) + letters;
    n = Math.floor(n / 26) - 1;
  }
  return letters;
};

// 列記号 -> 0-based の列番号 (例: "A" -> 0, "Z" -> 25, "AA" -> 26, "AB" -> 27)
const lettersToCol = (letters: string): number => {
  let col = 0;
  for (let i = 0; i < letters.length; i++) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return col - 1;
};

// 数値座標 -> セルID (例: {row: 0, col: 26} -> "AA1")
const toCellId = ({ row, col }: Coord) => `${colToLetters(col)}${row + 1}`;

// "AA1" -> { row: 0, col: 26 }
const fromCellId = (id: string): Coord => {
  const match = id.match(/^([A-Z]+)([0-9]+)$/);
  if (!match) return { row: 0, col: 0 };
  return {
    col: lettersToCol(match[1]),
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
  fontSize: 12,
  fontFamily: "sans",
  borders: { top: "", bottom: "", left: "", right: "" },
  numFormat: "general",
});

// セル計算結果を表示形式に従って整形するヘルパー
const formatCellValue = (
  val: string | number | undefined,
  fmt: NumberFormatType = "general",
): string | number => {
  if (val === undefined || val === "" || fmt === "general") return val ?? "";
  if (typeof val === "string" && val.startsWith("#")) return val; // エラー値はそのまま

  // 日付フォーマット（"2026-12-07" などの文字列 または Excelシリアル値に対応）
  if (fmt === "date_ymd" || fmt === "date_md") {
    let d: Date | null = null;
    if (typeof val === "number" && val > 0 && val < 2958466) {
      d = new Date(Math.round((val - 25569) * 86400 * 1000));
    } else if (typeof val === "string") {
      const parsed = new Date(val);
      if (!isNaN(parsed.getTime())) d = parsed;
    }
    if (d && !isNaN(d.getTime())) {
      const y = d.getFullYear();
      const m = d.getMonth() + 1;
      const day = d.getDate();
      return fmt === "date_ymd"
        ? `${y}/${String(m).padStart(2, "0")}/${String(day).padStart(2, "0")}`
        : `${m}月${day}日`;
    }
    return val;
  }

  // 数値フォーマット
  const num = typeof val === "number" ? val : Number(val);
  if (isNaN(num)) return val;

  switch (fmt) {
    case "number":
      return Math.round(num).toLocaleString("ja-JP");
    case "decimal2":
      return num.toLocaleString("ja-JP", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    case "currency":
      return `¥${Math.round(num).toLocaleString("ja-JP")}`;
    case "usd":
      return `$${num.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
    case "percent":
      return `${(Math.round(num * 1000) / 10).toLocaleString("ja-JP")}%`;
    default:
      return val;
  }
};

const cloneStyle = (st: CellStyle): CellStyle => ({
  ...st,
  borders: { ...st.borders },
});

const indexSlice = (start: number, end: number) =>
  end < start
    ? []
    : Array.from({ length: end - start + 1 }, (_, i) => start + i);

// 15x15px 軽量SVGアイコン群
const svgProps = {
  width: "15",
  height: "15",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  "stroke-width": "2",
  "stroke-linecap": "round" as const,
  "stroke-linejoin": "round" as const,
};

const Icons = {
  AlignLeft: () => <svg {...svgProps}><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="15" y2="12" /><line x1="3" y1="18" x2="18" y2="18" /></svg>,
  AlignCenter: () => <svg {...svgProps}><line x1="3" y1="6" x2="21" y2="6" /><line x1="6" y1="12" x2="18" y2="12" /><line x1="4" y1="18" x2="20" y2="18" /></svg>,
  AlignRight: () => <svg {...svgProps}><line x1="3" y1="6" x2="21" y2="6" /><line x1="9" y1="12" x2="21" y2="12" /><line x1="6" y1="18" x2="21" y2="18" /></svg>,
  VAlignTop: () => <svg {...svgProps}><line x1="4" y1="4" x2="20" y2="4" /><polyline points="8 12 12 8 16 12" /><line x1="12" y1="8" x2="12" y2="20" /></svg>,
  VAlignMiddle: () => <svg {...svgProps}><line x1="4" y1="12" x2="20" y2="12" /><polyline points="9 6 12 9 15 6" /><polyline points="9 18 12 15 15 18" /></svg>,
  VAlignBottom: () => <svg {...svgProps}><line x1="4" y1="20" x2="20" y2="20" /><polyline points="8 12 12 16 16 12" /><line x1="12" y1="4" x2="12" y2="16" /></svg>,
  WrapText: () => <svg {...svgProps}><line x1="3" y1="6" x2="21" y2="6" /><path d="M3 12h15a3 3 0 1 1 0 6h-4" /><polyline points="16 16 14 18 16 20" /><line x1="3" y1="18" x2="10" y2="18" /></svg>,
  Bold: () => <svg {...svgProps}><path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z" /><path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z" /></svg>,
  Italic: () => <svg {...svgProps}><line x1="19" y1="4" x2="10" y2="4" /><line x1="14" y1="20" x2="5" y2="20" /><line x1="15" y1="4" x2="9" y2="20" /></svg>,
  Underline: () => <svg {...svgProps}><path d="M6 3v7a6 6 0 0 0 6 6 6 6 0 0 0 6-6V3" /><line x1="4" y1="21" x2="20" y2="21" /></svg>,
  Strike: () => <svg {...svgProps}><path d="M16 4H9a3 3 0 0 0-2.83 4" /><path d="M14 12a4 4 0 0 1 0 8H6" /><line x1="4" y1="12" x2="20" y2="12" /></svg>,
  Eraser: () => <svg {...svgProps}><path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21" /><path d="M22 21H7" /><path d="m5 11 9 9" /></svg>,
  BorderAll: () => <svg {...svgProps}><rect x="3" y="3" width="18" height="18" rx="1" /><line x1="12" y1="3" x2="12" y2="21" /><line x1="3" y1="12" x2="21" y2="12" /></svg>,
  BorderOuter: () => <svg {...svgProps}><rect x="3" y="3" width="18" height="18" rx="1" /><line x1="12" y1="7" x2="12" y2="17" stroke-dasharray="2 2" /><line x1="7" y1="12" x2="17" y2="12" stroke-dasharray="2 2" /></svg>,
  BorderTop: () => <svg {...svgProps}><rect x="3" y="3" width="18" height="18" rx="1" stroke-dasharray="2 2" /><line x1="3" y1="3" x2="21" y2="3" stroke-width="3" /></svg>,
  BorderBottom: () => <svg {...svgProps}><rect x="3" y="3" width="18" height="18" rx="1" stroke-dasharray="2 2" /><line x1="3" y1="21" x2="21" y2="21" stroke-width="3" /></svg>,
  BorderLeft: () => <svg {...svgProps}><rect x="3" y="3" width="18" height="18" rx="1" stroke-dasharray="2 2" /><line x1="3" y1="3" x2="3" y2="21" stroke-width="3" /></svg>,
  BorderRight: () => <svg {...svgProps}><rect x="3" y="3" width="18" height="18" rx="1" stroke-dasharray="2 2" /><line x1="21" y1="3" x2="21" y2="21" stroke-width="3" /></svg>,
  BorderNone: () => <svg {...svgProps}><rect x="3" y="3" width="18" height="18" rx="1" stroke-dasharray="2 2" /><line x1="7" y1="7" x2="17" y2="17" /><line x1="17" y1="7" x2="7" y2="17" /></svg>,
  Merge: () => <svg {...svgProps}><rect x="3" y="4" width="18" height="16" rx="1" /><polyline points="9 9 6 12 9 15" /><polyline points="15 9 18 12 15 15" /></svg>,
  Unmerge: () => <svg {...svgProps}><rect x="3" y="4" width="18" height="16" rx="1" /><line x1="12" y1="4" x2="12" y2="20" /><polyline points="7 9 10 12 7 15" /><polyline points="17 9 14 12 17 15" /></svg>,
  RowInsert: () => <svg {...svgProps}><rect x="3" y="11" width="18" height="9" rx="1" /><line x1="12" y1="3" x2="12" y2="8" /><line x1="9.5" y1="5.5" x2="14.5" y2="5.5" /></svg>,
  RowDelete: () => <svg {...svgProps}><rect x="3" y="7" width="18" height="10" rx="1" /><line x1="9" y1="12" x2="15" y2="12" stroke="#d93025" /></svg>,
  ColInsert: () => <svg {...svgProps}><rect x="11" y="3" width="9" height="18" rx="1" /><line x1="5.5" y1="9.5" x2="5.5" y2="14.5" /><line x1="3" y1="12" x2="8" y2="12" /></svg>,
  ColDelete: () => <svg {...svgProps}><rect x="7" y="3" width="10" height="18" rx="1" /><line x1="9.5" y1="12" x2="14.5" y2="12" stroke="#d93025" /></svg>,
  Split4: () => <svg {...svgProps}><rect x="3" y="3" width="18" height="18" rx="1" /><line x1="12" y1="3" x2="12" y2="21" /><line x1="3" y1="12" x2="21" y2="12" /></svg>,
  SplitX: () => <svg {...svgProps}><rect x="3" y="3" width="18" height="18" rx="1" /><line x1="12" y1="3" x2="12" y2="21" /></svg>,
  SplitY: () => <svg {...svgProps}><rect x="3" y="3" width="18" height="18" rx="1" /><line x1="3" y1="12" x2="21" y2="12" /></svg>,
  SplitActive: () => <svg {...svgProps}><rect x="3" y="3" width="18" height="18" rx="1" /><line x1="9" y1="3" x2="9" y2="21" /><line x1="3" y1="9" x2="21" y2="9" /><circle cx="9" cy="9" r="2" fill="currentColor" /></svg>,
  FreezeActive: () => <svg {...svgProps}><rect x="3" y="3" width="18" height="18" rx="1" /><path d="M3 9h18M9 3v18" stroke="#0066cc" stroke-width="2.5" /></svg>,
  FreezeRow: () => <svg {...svgProps}><rect x="3" y="3" width="18" height="18" rx="1" /><line x1="3" y1="9" x2="21" y2="9" stroke="#0066cc" stroke-width="2.5" /></svg>,
  FreezeCol: () => <svg {...svgProps}><rect x="3" y="3" width="18" height="18" rx="1" /><line x1="9" y1="3" x2="9" y2="21" stroke="#0066cc" stroke-width="2.5" /></svg>,
  Search: () => <svg {...svgProps}><circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>,
  Goto: () => <svg {...svgProps}><circle cx="12" cy="12" r="8" /><line x1="12" y1="2" x2="12" y2="6" /><line x1="12" y1="18" x2="12" y2="22" /><line x1="2" y1="12" x2="6" y2="12" /><line x1="18" y1="12" x2="22" y2="12" /></svg>,
  Undo: () => <svg {...svgProps}><path d="M3 7v6h6" /><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" /></svg>,
  Redo: () => <svg {...svgProps}><path d="M21 7v6h-6" /><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3L21 13" /></svg>,
  ExportFile: () => <svg {...svgProps}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>,
  ImportFile: () => <svg {...svgProps}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>,
  Maximize: () => <svg {...svgProps}><polyline points="15 3 21 3 21 9" /><polyline points="9 21 3 21 3 15" /><line x1="21" y1="3" x2="14" y2="10" /><line x1="3" y1="21" x2="10" y2="14" /></svg>,
  Minimize: () => <svg {...svgProps}><polyline points="4 14 10 14 10 20" /><polyline points="20 10 14 10 14 4" /><line x1="14" y1="10" x2="21" y2="3" /><line x1="3" y1="21" x2="10" y2="14" /></svg>,
};

// Tooltip付きアイコンボタンコンポーネント
const ToolBtn = (props: {
  tip: string;
  active?: boolean;
  disabled?: boolean;
  badge?: string | number;
  onClick?: (e: MouseEvent) => void;
  children: any;
}) => (
  <button
    type="button"
    class="ss-tool-btn"
    data-tip={props.tip}
    disabled={props.disabled}
    onClick={props.onClick}
    style={{
      background: props.active ? "#d0e4ff" : "#f4f4f4",
      "border-color": props.active ? "#84b6f4" : "#ccc",
    }}
  >
    {props.children}
    <Show when={props.badge !== undefined}>
      <span style={{ "font-size": "10px", "margin-left": "2px", color: "#555" }}>
        {props.badge}
      </span>
    </Show>
  </button>
);



export function Spreadsheet() {
  const ROWS = 1000;
  const COLS = 100;
  const VIEWPORT_W = 650;
  const VIEWPORT_H = 360;
  const ROW_HEADER_W = 40;
  const COL_HEADER_H = 24;

  // グリッドコンテナの参照
  let gridContainerRef!: HTMLDivElement;
  let colHeaderRef!: HTMLDivElement;
  let rowHeaderRef!: HTMLDivElement;
  let topFreezeRef!: HTMLDivElement;
  let leftFreezeRef!: HTMLDivElement;
  let cornerSplitRef!: HTMLDivElement;
  let topColHeaderRef!: HTMLDivElement;
  let leftRowHeaderRef!: HTMLDivElement;

  const cellRefs = new Map<string, HTMLTableCellElement>();

  // 1. セルデータ・書式・計算結果の遅延初期化ストレージ（10万セルでも起動一瞬）
  const rawCells = new Map<string, ReturnType<typeof createSignal<string>>>();
  const computedCells = new Map<string, () => string | number>();
  const cellStyles = new Map<
    string,
    ReturnType<typeof createSignal<CellStyle>>
  >();

  const getRawCell = (id: string) => {
    let sig = rawCells.get(id);
    if (!sig) {
      sig = createSignal("");
      rawCells.set(id, sig);
    }
    return sig;
  };

  const getCellStyle = (id: string) => {
    let sig = cellStyles.get(id);
    if (!sig) {
      sig = createSignal<CellStyle>(defaultStyle());
      cellStyles.set(id, sig);
    }
    return sig;
  };

  // 数式文字列から参照しているセルID一覧を抽出（$付き絶対参照対応）
  const extractRefs = (expr: string): string[] => {
    if (!expr.startsWith("=")) return [];
    const refs: string[] = [];
    const body = expr.slice(1);

    const withoutRanges = body.replace(
      /\$?([A-Z]+)\$?([0-9]+):\$?([A-Z]+)\$?([0-9]+)\b/g,
      (_, sCol, sRow, eCol, eRow) => {
        refs.push(...expandRange(`${sCol}${sRow}`, `${eCol}${eRow}`));
        return "";
      },
    );

    withoutRanges.replace(/\$?([A-Z]+)\$?([0-9]+)\b/g, (_, col, row) => {
      refs.push(`${col}${row}`);
      return "";
    });

    return refs;
  };

  // 数式内の参照グループ一覧を抽出（グループごとに色分けするため配列の配列で返す）
  const extractRefGroups = (expr: string): string[][] => {
    if (!expr.startsWith("=")) return [];
    const groups: string[][] = [];
    // 文字列リテラルを除外
    const body = expr.slice(1).replace(/"[^"]*"/g, "");

    // 1. 範囲参照 (A1:B5)
    const withoutRanges = body.replace(
      /\$?([A-Z]+)\$?([0-9]+):\$?([A-Z]+)\$?([0-9]+)\b/g,
      (_, sCol, sRow, eCol, eRow) => {
        groups.push(expandRange(`${sCol}${sRow}`, `${eCol}${eRow}`));
        return " ";
      },
    );

    // 2. 単一セル参照 (C5)
    withoutRanges.replace(/\$?([A-Z]+)\$?([0-9]+)\b/g, (_, col, row) => {
      groups.push([`${col}${row}`]);
      return " ";
    });

    return groups;
  };

  // 循環参照の事前検知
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

  // 引数分割ヘルパー
  const splitArgs = (argsStr: string): string[] => {
    const args: string[] = [];
    let current = "";
    let depth = 0;
    let inQuotes = false;

    for (let i = 0; i < argsStr.length; i++) {
      const ch = argsStr[i];
      if (ch === '"') inQuotes = !inQuotes;
      if (!inQuotes) {
        if (ch === "(") depth++;
        if (ch === ")") depth--;
        if (ch === "," && depth === 0) {
          args.push(current.trim());
          current = "";
          continue;
        }
      }
      current += ch;
    }
    if (current.trim() !== "" || args.length > 0) {
      args.push(current.trim());
    }
    return args;
  };

  // SUMIF / COUNTIF 条件判定ヘルパー
  const matchCriteria = (
    val: string | number | undefined,
    criteriaRaw: string,
  ): boolean => {
    const crit = criteriaRaw.replace(/^"|"$/g, "").trim();
    const target = val ?? "";
    const match = crit.match(/^(>=|<=|<>|>|<|=)(.*)$/);

    if (match) {
      const [, op, rhsRaw] = match;
      const rhsNum = Number(rhsRaw);
      const lhsNum = Number(target);
      const isNumeric =
        rhsRaw !== "" && target !== "" && !isNaN(rhsNum) && !isNaN(lhsNum);

      if (op === "=")
        return isNumeric ? lhsNum === rhsNum : String(target) === rhsRaw;
      if (op === "<>")
        return isNumeric ? lhsNum !== rhsNum : String(target) !== rhsRaw;
      if (op === ">")
        return isNumeric ? lhsNum > rhsNum : String(target) > rhsRaw;
      if (op === "<")
        return isNumeric ? lhsNum < rhsNum : String(target) < rhsRaw;
      if (op === ">=")
        return isNumeric ? lhsNum >= rhsNum : String(target) >= rhsRaw;
      if (op === "<=")
        return isNumeric ? lhsNum <= rhsNum : String(target) <= rhsRaw;
    }

    const critNum = Number(crit);
    if (
      crit !== "" &&
      target !== "" &&
      !isNaN(critNum) &&
      !isNaN(Number(target))
    ) {
      return Number(target) === critNum;
    }
    return String(target) === crit;
  };

  const rootOwner = getOwner();

  const getComputedCell = (id: string): (() => string | number) => {
    let memo = computedCells.get(id);
    if (!memo) {
      memo = runWithOwner(rootOwner, () =>
        createMemo(() => evaluateFormula(id, getRawCell(id)[0]())),
      )!;
      computedCells.set(id, memo);
    }
    return memo;
  };

  const evaluateFormula = (selfId: string, expr: string): string | number => {
    if (!expr.startsWith("=")) {
      const num = Number(expr);
      return expr !== "" && !isNaN(num) ? num : expr;
    }
    if (expr.includes("#REF!")) return "#REF!";
    if (hasCycle(selfId)) return "#CYCLE!";

    try {
      let body = expr.slice(1).trim();
      // 1. fnRegex の関数リストに TODAY を追加
      // 1. fnRegex の関数リストに DATE を追加
      const fnRegex =
        /\b(TODAY|DATE|SUM|AVERAGE|MAX|MIN|COUNT|COUNTA|SUMIF|COUNTIF|VLOOKUP|IF|IFERROR|AND|OR|NOT|ROUND|ROUNDUP|ROUNDDOWN|ABS|CONCAT)\(([^()]*)\)/i;


      const evalExprArg = (sub: string) => {
        const replaced = sub.replace(
          /"[^"]*"|\$?([A-Z]+)\$?([0-9]+)\b/g,
          (m, col, row) => {
            if (m.startsWith('"')) return m;
            const v = getComputedCell(`${col}${row}`)();
            return typeof v === "number" ? String(v) : `"${v ?? ""}"`;
          },
        );
        const jsCond = replaced
          .replace(/<>/g, "!==")
          .replace(/(?<![<>!=])=(?!=)/g, "===");
        return new Function(`return (${jsCond})`)();
      };

      while (fnRegex.test(body)) {
        body = body.replace(fnRegex, (_, rawFn: string, argsStr: string) => {
          const fn = rawFn.toUpperCase();
          const args = splitArgs(argsStr);

      // 2. while (fnRegex.test(body)) { ... } の先頭あたりに以下を追加
      if (fn === "TODAY") {
        if (argsStr.trim() !== "") return '"#VALUE!"'; // 引数がある場合はエラー
        const now = new Date();
        // タイムゾーン（日本時間など）のズレを防ぐためローカル年月日からUTCの0時を生成
        const localMidnight = Date.UTC(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
        );
        const serial = Math.floor(localMidnight / 86400000) + 25569;
        return String(serial);
      }

      // 2. while (fnRegex.test(body)) { ... } 内に以下を追加
      if (fn === "DATE") {
        if (args.length !== 3) return '"#VALUE!"';
        const year = Math.trunc(Number(evalExprArg(args[0])));
        const month = Math.trunc(Number(evalExprArg(args[1])));
        const day = Math.trunc(Number(evalExprArg(args[2])));
        if (isNaN(year) || isNaN(month) || isNaN(day) || year < 1900 || year > 9999) {
          return '"#NUM!"';
        }
        // Date.UTC は 0〜99年を1900年代に自動補正するため setUTCFullYear で正確に年を指定
        const d = new Date(Date.UTC(year, month - 1, day));
        d.setUTCFullYear(year);
        // 月・日の繰り上がり／繰り下げを再反映
        const normalized = Date.UTC(
          d.getUTCFullYear(),
          month - 1,
          day,
        );
        const serial = Math.floor(normalized / 86400000) + 25569;
        return String(serial);
      }


          if (fn === "AND" || fn === "OR") {
            const flags = args.map((a) => Boolean(evalExprArg(a)));
            const ok =
              fn === "AND" ? flags.every(Boolean) : flags.some(Boolean);
            return ok ? "true" : "false";
          }

          if (fn === "NOT") {
            return Boolean(evalExprArg(args[0] ?? "false")) ? "false" : "true";
          }

          if (fn === "IFERROR") {
            try {
              const v = evalExprArg(args[0] ?? "");
              if (typeof v === "string" && v.startsWith("#")) throw new Error();
              return typeof v === "number" ? String(v) : `"${v ?? ""}"`;
            } catch {
              const fb = evalExprArg(args[1] ?? '""');
              return typeof fb === "number" ? String(fb) : `"${fb ?? ""}"`;
            }
          }

          if (fn === "VLOOKUP") {
            const key = evalExprArg(args[0] ?? "");
            const rangeClean = (args[1] ?? "").replace(/\$/g, "").trim();
            const colIndex = Number(evalExprArg(args[2] ?? "1"));
            const exactMatch =
              args[3] !== undefined &&
              ["false", "0"].includes(
                String(evalExprArg(args[3])).toLowerCase(),
              );

            if (!rangeClean.includes(":") || colIndex < 1) return '"#VALUE!"';
            const [sId, eId] = rangeClean.split(":");
            const s = fromCellId(sId);
            const e = fromCellId(eId);
            const minR = Math.min(s.row, e.row);
            const maxR = Math.max(s.row, e.row);
            const minC = Math.min(s.col, e.col);
            const maxC = Math.max(s.col, e.col);

            if (minC + colIndex - 1 > maxC) return '"#REF!"';

            let matchedRow = -1;
            for (let r = minR; r <= maxR; r++) {
              const cellVal = getComputedCell(
                toCellId({ row: r, col: minC }),
              )();
              if (
                cellVal === key ||
                String(cellVal ?? "") === String(key ?? "")
              ) {
                matchedRow = r;
                break;
              }
              if (
                !exactMatch &&
                cellVal !== "" &&
                cellVal !== undefined &&
                cellVal <= key
              ) {
                matchedRow = r;
              }
            }

            if (matchedRow === -1) return '"#N/A"';
            const out = getComputedCell(
              toCellId({ row: matchedRow, col: minC + colIndex - 1 }),
            )();
            return typeof out === "number" ? String(out) : `"${out ?? ""}"`;
          }

          if (fn === "IF") {
            const cond = Boolean(evalExprArg(args[0] ?? "false"));
            const chosen = cond ? (args[1] ?? "TRUE") : (args[2] ?? "FALSE");
            const val = evalExprArg(chosen);
            return typeof val === "number" ? String(val) : `"${val ?? ""}"`;
          }

          if (fn === "ROUND" || fn === "ROUNDUP" || fn === "ROUNDDOWN") {
            const num = Number(evalExprArg(args[0] ?? "0"));
            const digits = Number(evalExprArg(args[1] ?? "0"));
            const factor = Math.pow(10, digits);
            const rVal =
              fn === "ROUND"
                ? Math.round(num * factor) / factor
                : fn === "ROUNDUP"
                  ? (num >= 0
                      ? Math.ceil(num * factor)
                      : Math.floor(num * factor)) / factor
                  : Math.trunc(num * factor) / factor;
            return String(rVal);
          }

          if (fn === "ABS") {
            return String(Math.abs(Number(evalExprArg(args[0] ?? "0"))));
          }

          if (fn === "CONCAT") {
            const joined = args
              .map((a) => String(evalExprArg(a) ?? ""))
              .join("");
            return `"${joined}"`;
          }

          if (fn === "SUMIF" || fn === "COUNTIF") {
            const parseIds = (s: string) => {
              const clean = s.replace(/\$/g, "").trim();
              return clean.includes(":")
                ? expandRange(clean.split(":")[0], clean.split(":")[1])
                : [clean];
            };
            const rangeIds = parseIds(args[0] ?? "");
            const criteria = args[1] ?? "";
            const sumIds = args[2] ? parseIds(args[2]) : rangeIds;

            let count = 0;
            let total = 0;
            rangeIds.forEach((id, i) => {
              if (matchCriteria(getComputedCell(id)(), criteria)) {
                count++;
                const v = getComputedCell(sumIds[i] ?? id)();
                if (typeof v === "number" && !isNaN(v)) total += v;
              }
            });
            return fn === "COUNTIF" ? String(count) : String(total);
          }

          const vals: (string | number)[] = [];
          for (const part of args) {
            const clean = part.replace(/\$/g, "").trim();
            const ids = clean.includes(":")
              ? expandRange(clean.split(":")[0], clean.split(":")[1])
              : [clean];
            for (const id of ids) {
              const v = getComputedCell(id)();
              if (v !== undefined && v !== "") vals.push(v);
            }
          }

          if (fn === "COUNTA") return String(vals.length);
          const nums = vals.filter(
            (v): v is number => typeof v === "number" && !isNaN(v),
          );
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
        });
      }

      let hasRefError: string | null = null;
      const parsed = body.replace(
        /"[^"]*"|\$?([A-Z]+)\$?([0-9]+)\b/g,
        (match, col, row) => {
          if (match.startsWith('"')) return match;
          const val = getComputedCell(`${col}${row}`)();
          if (typeof val === "string" && val.startsWith("#")) {
            hasRefError = val;
          }
          return typeof val === "number" ? String(val) : `"${val ?? ""}"`;
        },
      );
      if (hasRefError) return hasRefError;

      const withConcat = parsed.replace(/"[^"]*"|&/g, (m) =>
        m === "&" ? "+" : m,
      );

      const jsExpr = withConcat
        .replace(/<>/g, "!==")
        .replace(/(?<![<>!=])=(?!=)/g, "===");

      const res = new Function(`return (${jsExpr})`)();
      if (res === Infinity || res === -Infinity || Number.isNaN(res)) {
        return "#DIV/0!";
      }
      return typeof res === "boolean" ? (res ? "TRUE" : "FALSE") : res;
    } catch {
      return "#ERROR!";
    }
  };

  // 2. 選択座標と編集状態の管理
  const [activeCoord, setActiveCoord] = createSignal<Coord>({ row: 0, col: 0 });
  const [focusCoord, setFocusCoord] = createSignal<Coord>({ row: 0, col: 0 });
  const [isDragging, setIsDragging] = createSignal(false);

  const [headerDragMode, setHeaderDragMode] = createSignal<"row" | "col" | null>(null);

  const selectEntireCol = (c: number, extend = false) => {
    if (isEditing()) finishEditing();
    if (extend) {
      setActiveCoord((prev) => ({ row: 0, col: prev.col }));
      setFocusCoord({ row: ROWS - 1, col: c });
    } else {
      setActiveCoord({ row: 0, col: c });
      setFocusCoord({ row: ROWS - 1, col: c });
    }
    gridContainerRef.focus();
  };

  const selectEntireRow = (r: number, extend = false) => {
    if (isEditing()) finishEditing();
    if (extend) {
      setActiveCoord((prev) => ({ row: prev.row, col: 0 }));
      setFocusCoord({ row: r, col: COLS - 1 });
    } else {
      setActiveCoord({ row: r, col: 0 });
      setFocusCoord({ row: r, col: COLS - 1 });
    }
    gridContainerRef.focus();
  };

  const [isEditing, setIsEditing] = createSignal(false);
  const [isFormulaBarEditing, setIsFormulaBarEditing] = createSignal(false);
  const [formulaBarExpanded, setFormulaBarExpanded] = createSignal(false);

  const [editBackup, setEditBackup] = createSignal("");

  const [refDragStart, setRefDragStart] = createSignal<Coord | null>(null);
  const [refSpan, setRefSpan] = createSignal<{
    start: number;
    end: number;
  } | null>(null);

  const [refPreviewBounds, setRefPreviewBounds] = createSignal<{
    minRow: number;
    maxRow: number;
    minCol: number;
    maxCol: number;
  } | null>(null);

  let activeInputRef: HTMLInputElement | HTMLTextAreaElement | null = null;

  const [merges, setMerges] = createSignal<Record<string, MergeSpan>>({});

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


  // 選択範囲のリアルタイム集計（複数セル選択時のみ集計）
  const selectionStats = createMemo(() => {
    const { minRow, maxRow, minCol, maxCol } = selectionBounds();
    const totalCells = (maxRow - minRow + 1) * (maxCol - minCol + 1);
    const isMulti = totalCells > 1;
    const rangeLabel = !isMulti
      ? toCellId({ row: minRow, col: minCol })
      : `${toCellId({ row: minRow, col: minCol })}:${toCellId({ row: maxRow, col: maxCol })} (${maxRow - minRow + 1}行×${maxCol - minCol + 1}列)`;

    // 1セル選択時、または範囲が極端に広い場合（1万セル超）は集計をスキップ
    if (!isMulti || totalCells > 10000) {
      return {
        isMulti,
        rangeLabel,
        count: 0,
        numCount: 0,
        sum: 0,
        avg: 0,
        min: 0,
        max: 0,
        overflow: totalCells > 10000,
      };
    }

    let count = 0;
    let numCount = 0;
    let sum = 0;
    let min = Infinity;
    let max = -Infinity;

    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        const id = toCellId({ row: r, col: c });
        const raw = rawCells.get(id)?.[0]() ?? "";
        if (raw === "") continue;

        const val = getComputedCell(id)();
        if (val === "" || val === undefined) continue;

        count++;
        if (typeof val === "number" && !isNaN(val)) {
          numCount++;
          sum += val;
          if (val < min) min = val;
          if (val > max) max = val;
        }
      }
    }

    const round10 = (n: number) => Math.round(n * 1e10) / 1e10;

    return {
      isMulti,
      rangeLabel,
      count,
      numCount,
      sum: round10(sum),
      avg: numCount > 0 ? round10(sum / numCount) : 0,
      min: numCount > 0 ? round10(min) : 0,
      max: numCount > 0 ? round10(max) : 0,
      overflow: false,
    };
  });


  // Solid 2.0 createProjection によるピンポイント選択状態更新
  const activeCellMap = createProjection<Record<string, boolean>>((draft) => {
    for (const key of Object.keys(draft)) draft[key] = false;
    draft[toCellId(activeCoord())] = true;
  });

/*
  // 編集中数式の参照セルに色番号 (1〜5) を割り当てるプロジェクション
  const refHighlightMap = createProjection<Record<string, number>>((draft) => {
    for (const key of Object.keys(draft)) draft[key] = 0;

    // 編集中かつ数式であれば、式に含まれる全参照範囲を色分け登録
    if (isEditing()) {
      const raw = getRawCell(activeId())[0]();
      if (raw.startsWith("=")) {
        const groups = extractRefGroups(raw);
        groups.forEach((ids, idx) => {
          const colorIdx = (idx % 5) + 1; // 1〜5の色をローテーション
          for (const id of ids) {
            draft[id] = colorIdx;
          }
        });
      }
    }

    // マウスドラッグで範囲選択中のプレビューも上書き反映
    const b = refPreviewBounds();
    if (b) {
      for (let r = b.minRow; r <= b.maxRow; r++) {
        for (let c = b.minCol; c <= b.maxCol; c++) {
          draft[toCellId({ row: r, col: c })] = 1;
        }
      }
    }
  });
*/

  // 編集中数式の参照セルに色番号 (1〜5) を割り当てるプロジェクション
  const refHighlightMap = createProjection<Record<string, number>>((draft) => {
    for (const key of Object.keys(draft)) draft[key] = 0;

    // 編集中かつ数式であれば、式に含まれる全参照範囲を順番通りに色分け登録
    if (isEditing()) {
      const raw = getRawCell(activeId())[0]();
      if (raw.startsWith("=")) {
        const groups = extractRefGroups(raw);
        groups.forEach((ids, idx) => {
          const colorIdx = (idx % 5) + 1; // 1つ目=1, 2つ目=2, 3つ目=3... とリアルタイムに割り当て
          for (const id of ids) {
            draft[id] = colorIdx;
          }
        });
      }
    }
  });

  const mergeSelection = () => {
    pushHistory();
    const { minRow, maxRow, minCol, maxCol } = selectionBounds();
    const rowspan = maxRow - minRow + 1;
    const colspan = maxCol - minCol + 1;
    if (rowspan <= 1 && colspan <= 1) return;

    const startId = toCellId({ row: minRow, col: minCol });
    const next = { ...merges() };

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

  const hiddenCells = createMemo(() => {
    const hidden = new Set<string>();
    for (const [startId, span] of Object.entries(merges())) {
      const start = fromCellId(startId);
      for (let r = 0; r < span.rowspan; r++) {
        for (let c = 0; c < span.colspan; c++) {
          if (r === 0 && c === 0) continue;
          hidden.add(toCellId({ row: start.row + r, col: start.col + c }));
        }
      }
    }
    return hidden;
  });

  const getMergeOwner = (coord: Coord) => {
    for (const [startId, span] of Object.entries(merges())) {
      const start = fromCellId(startId);
      if (
        coord.row >= start.row &&
        coord.row < start.row + span.rowspan &&
        coord.col >= start.col &&
        coord.col < start.col + span.colspan
      ) {
        return { start, span };
      }
    }
    return null;
  };

  const moveSelection = (dRow: number, dCol: number, expand = false) => {
    const base = expand ? focusCoord() : activeCoord();
    let targetRow = base.row + dRow;
    let targetCol = base.col + dCol;

    const currentOwner = getMergeOwner(base);
    if (currentOwner) {
      const { start, span } = currentOwner;
      if (dRow > 0) targetRow = start.row + span.rowspan;
      if (dRow < 0) targetRow = start.row - 1;
      if (dCol > 0) targetCol = start.col + span.colspan;
      if (dCol < 0) targetCol = start.col - 1;
    }

    let next: Coord = {
      row: Math.max(0, Math.min(ROWS - 1, targetRow)),
      col: Math.max(0, Math.min(COLS - 1, targetCol)),
    };

    const nextOwner = getMergeOwner(next);
    if (nextOwner) {
      next = nextOwner.start;
    }

    setFocusCoord(next);
    if (!expand) setActiveCoord(next);
  };

  const mergeCells = (rowspan: number, colspan: number) => {
    pushHistory();
    const id = activeId();
    const next = { ...merges() };
    if (rowspan <= 1 && colspan <= 1) {
      delete next[id];
    } else {
      next[id] = { rowspan, colspan };
    }
    setMerges(next);
    gridContainerRef.focus();
  };

  const activeId = () => toCellId(activeCoord());

  // 2.5 列幅・行高と仮想スクロール用累積オフセット計算
  const colWidths = Array.from({ length: COLS }, () => createSignal(100));
  const renderedColWidths = Array.from({ length: COLS }, () =>
    createSignal(100),
  );

  const rowHeights = Array.from({ length: ROWS }, () => createSignal(27));
  const renderedRowHeights = Array.from({ length: ROWS }, () =>
    createSignal(27),
  );

  let isResizingAxis = false;
  const colObserver = new ResizeObserver((entries) => {
    if (isResizingAxis) return;
    for (const entry of entries) {
      const idx = Number((entry.target as HTMLElement).dataset.colIdx);
      if (!isNaN(idx) && renderedColWidths[idx]) {
        const rectWidth = Math.round(entry.target.getBoundingClientRect().width);
        if (rectWidth > 0 && Math.abs(renderedColWidths[idx][0]() - rectWidth) >= 1) {
          renderedColWidths[idx][1](rectWidth);
        }
      }
    }
  });

  const rowObserver = new ResizeObserver((entries) => {
    if (isResizingAxis) return;
    for (const entry of entries) {
      const idx = Number((entry.target as HTMLElement).dataset.rowIdx);
      if (!isNaN(idx) && renderedRowHeights[idx]) {
        const rectHeight = Math.round(entry.target.getBoundingClientRect().height);
        if (rectHeight > 0 && Math.abs(renderedRowHeights[idx][0]() - rectHeight) >= 1) {
          renderedRowHeights[idx][1](rectHeight);
        }
      }
    }
  });

  onCleanup(() => {
    colObserver.disconnect();
    rowObserver.disconnect();
  });

  // 累積座標配列（Prefix Sum）
  const rowOffsets = createMemo(() => {
    const arr = new Float64Array(ROWS + 1);
    for (let r = 0; r < ROWS; r++) {
      arr[r + 1] = arr[r] + renderedRowHeights[r][0]();
    }
    return arr;
  });

  const colOffsets = createMemo(() => {
    const arr = new Float64Array(COLS + 1);
    for (let c = 0; c < COLS; c++) {
      arr[c + 1] = arr[c] + renderedColWidths[c][0]();
    }
    return arr;
  });

  const findIndexAtOffset = (
    offsets: Float64Array,
    targetPx: number,
    maxIdx: number,
  ) => {
    let low = 0;
    let high = maxIdx;
    while (low < high) {
      const mid = (low + high + 1) >>> 1;
      if (offsets[mid] <= targetPx) low = mid;
      else high = mid - 1;
    }
    return low;
  };

  const getVisibleRange = (
    offsets: Float64Array,
    scrollPos: number,
    viewportSize: number,
    totalCount: number,
    overscan = 4,
  ) => {
    if (totalCount === 0) return { start: 0, end: -1 };
    const rawStart = findIndexAtOffset(
      offsets,
      Math.max(0, scrollPos),
      totalCount - 1,
    );
    const rawEnd = findIndexAtOffset(
      offsets,
      Math.max(0, scrollPos + viewportSize),
      totalCount - 1,
    );
    return {
      start: Math.max(0, rawStart - overscan),
      end: Math.min(totalCount - 1, rawEnd + overscan),
    };
  };


const [fontMenuOpen, setFontMenuOpen] = createSignal(false);
const [draftFont, setDraftFont] = createSignal<CellStyle>(defaultStyle());

const openFontMenu = () => {
  // 現在のアクティブセルのスタイルを初期値としてコピー
  setDraftFont(cloneStyle(currentStyle()));
  setFontMenuOpen((prev) => !prev);
};

const applyDraftFont = () => {
  const d = draftFont();
  updateActiveStyle({
    fontFamily: d.fontFamily ?? "sans",
    fontSize: d.fontSize,
    bold: d.bold,
    italic: d.italic,
    underline: d.underline,
    strike: d.strike,
    color: d.color,
    bg: d.bg,
  });
  setFontMenuOpen(false);
};

const resetDraftFont = () => {
  setDraftFont((prev) => ({
    ...prev,
    fontFamily: "sans",
    fontSize: 12,
    bold: false,
    italic: false,
    underline: false,
    strike: false,
    color: "#000000",
    bg: "#ffffff",
  }));
};


  //const VIEWPORT_W = 650;
  //const VIEWPORT_H = 360;
  const [isFullSize, setIsFullSize] = createSignal(false);

  const toggleFullSize = () => {
    const prevW = gridContainerRef.clientWidth;
    const prevH = gridContainerRef.clientHeight;
    const nextFull = !isFullSize();

    setIsFullSize(nextFull);

    // ウィンドウ分割中の場合、新しい画面サイズに合わせて分割位置の比率を維持する
    queueMicrotask(() => {
      if (splitX() > 0 && prevW > 0) {
        const ratioX = splitX() / prevW;
        setSplitX(Math.floor(gridContainerRef.clientWidth * ratioX));
      }
      if (splitY() > 0 && prevH > 0) {
        const ratioY = splitY() / prevH;
        setSplitY(Math.floor(gridContainerRef.clientHeight * ratioY));
      }
      syncScroll("body");
      gridContainerRef.focus();
    });
  };

  const [viewportSize, setViewportSize] = createSignal({
    w: VIEWPORT_W,
    h: VIEWPORT_H,
  });

  const viewportObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) {
        setViewportSize({ w: width, h: height });
      }
    }
  });

  onCleanup(() => {
    viewportObserver.disconnect();
  });



  // スクロール位置のSignal
  const [bodyScroll, setBodyScroll] = createSignal({ top: 0, left: 0 });
  const [topPaneScrollTop, setTopPaneScrollTop] = createSignal(0);
  const [leftPaneScrollLeft, setLeftPaneScrollLeft] = createSignal(0);


  // ウィンドウ枠固定・4分割状態
  const [freezeRows, setFreezeRows] = createSignal(0);
  const [freezeCols, setFreezeCols] = createSignal(0);
  const [splitX, setSplitX] = createSignal(0);
  const [splitY, setSplitY] = createSignal(0);
  const [activePane, setActivePane] = createSignal<
    "corner" | "top" | "left" | "body"
  >("body");

  const freezeHeight = createMemo(() => rowOffsets()[freezeRows()]);
  const freezeWidth = createMemo(() => colOffsets()[freezeCols()]);

  const activeTopHeight = () => (splitY() > 0 ? splitY() : freezeHeight());
  const activeLeftWidth = () => (splitX() > 0 ? splitX() : freezeWidth());

  // 各ペインの可視範囲（2D仮想スクロール）
  const visibleBodyRows = createMemo(() =>
    getVisibleRange(rowOffsets(), bodyScroll().top, viewportSize().h, ROWS, 10),
  );
  const visibleBodyCols = createMemo(() =>
    getVisibleRange(colOffsets(), bodyScroll().left, viewportSize().w, COLS, 3),
  );


  const visibleTopRows = createMemo(() =>
    splitY() > 0
      ? getVisibleRange(rowOffsets(), topPaneScrollTop(), splitY(), ROWS, 5)
      : { start: 0, end: freezeRows() - 1 },
  );
  const visibleLeftCols = createMemo(() =>
    splitX() > 0
      ? getVisibleRange(colOffsets(), leftPaneScrollLeft(), splitX(), COLS, 3)
      : { start: 0, end: freezeCols() - 1 },
  );


  const rangeCellMap = createProjection<Record<string, boolean>>((draft) => {
    for (const key of Object.keys(draft)) draft[key] = false;
    const b = selectionBounds();
    const rStart = Math.max(b.minRow, visibleBodyRows().start);
    const rEnd = Math.min(b.maxRow, visibleBodyRows().end);
    const cStart = Math.max(b.minCol, visibleBodyCols().start);
    const cEnd = Math.min(b.maxCol, visibleBodyCols().end);

    for (let r = rStart; r <= rEnd; r++) {
      for (let c = cStart; c <= cEnd; c++) {
        draft[toCellId({ row: r, col: c })] = true;
      }
    }
    if (freezeRows() > 0 || splitY() > 0) {
      const trStart = Math.max(b.minRow, visibleTopRows().start);
      const trEnd = Math.min(b.maxRow, visibleTopRows().end);
      for (let r = trStart; r <= trEnd; r++) {
        for (let c = cStart; c <= cEnd; c++) {
          draft[toCellId({ row: r, col: c })] = true;
        }
      }
    }
    if (freezeCols() > 0 || splitX() > 0) {
      const lcStart = Math.max(b.minCol, visibleLeftCols().start);
      const lcEnd = Math.min(b.maxCol, visibleLeftCols().end);
      for (let r = rStart; r <= rEnd; r++) {
        for (let c = lcStart; c <= lcEnd; c++) {
          draft[toCellId({ row: r, col: c })] = true;
        }
      }
    }
  });

  // キーボード移動時に画面外のセルへ自動スクロール追従
  /*
  createEffect(
    () => {
      const { row, col } = activeCoord();
      const rOff = rowOffsets();
      const cOff = colOffsets();
      return {
        top: rOff[row],
        bottom: rOff[row + 1],
        left: cOff[col],
        right: cOff[col + 1],
        fH: freezeHeight(),
        fW: freezeWidth(),
      };
    },
    ({ top, bottom, left, right, fH, fW }) => {
      if (!gridContainerRef) return;
      const { scrollTop, scrollLeft, clientHeight, clientWidth } =
        gridContainerRef;

      if (top < scrollTop + fH) {
        gridContainerRef.scrollTop = Math.max(0, top - fH);
      } else if (bottom > scrollTop + clientHeight) {
        gridContainerRef.scrollTop = bottom - clientHeight;
      }

      if (left < scrollLeft + fW) {
        gridContainerRef.scrollLeft = Math.max(0, left - fW);
      } else if (right > scrollLeft + clientWidth) {
        gridContainerRef.scrollLeft = right - clientWidth;
      }
    },
  );
*/
 createEffect(
    () => activeCoord(),
    ({ row, col }) => {
      if (!gridContainerRef) return;
      const { top, bottom, left, right, fH, fW } = untrack(() => {
        const rOff = rowOffsets();
        const cOff = colOffsets();
        return {
          top: rOff[row],
          bottom: rOff[row + 1],
          left: cOff[col],
          right: cOff[col + 1],
          fH: freezeHeight(),
          fW: freezeWidth(),
        };
      });

      const { scrollTop, scrollLeft, clientHeight, clientWidth } =
        gridContainerRef;

      if (top < scrollTop + fH) {
        gridContainerRef.scrollTop = Math.max(0, top - fH);
      } else if (bottom > scrollTop + clientHeight) {
        gridContainerRef.scrollTop = bottom - clientHeight;
      }

      if (left < scrollLeft + fW) {
        gridContainerRef.scrollLeft = Math.max(0, left - fW);
      } else if (right > scrollLeft + clientWidth) {
        gridContainerRef.scrollLeft = right - clientWidth;
      }
    },
  );

  const startColResize = (colIdx: number, e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    isResizingAxis = true;
    pushHistory();
    const startX = e.clientX;
    const [getWidth, setWidth] = colWidths[colIdx];
    const startWidth = getWidth();

    const onMouseMove = (moveEvent: MouseEvent) => {
      const nextWidth = Math.max(40, startWidth + (moveEvent.clientX - startX));
      setWidth(nextWidth);
      renderedColWidths[colIdx][1](nextWidth);
    };

    const onMouseUp = () => {
      isResizingAxis = false; 
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  const startRowResize = (rowIdx: number, e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    isResizingAxis = true;
    pushHistory();
    const startY = e.clientY;
    const [getHeight, setHeight] = rowHeights[rowIdx];
    const startHeight = getHeight();

    const onMouseMove = (moveEvent: MouseEvent) => {
      const nextHeight = Math.max(
        20,
        startHeight + (moveEvent.clientY - startY),
      );
      setHeight(nextHeight);
      renderedRowHeights[rowIdx][1](nextHeight);
    };

    const onMouseUp = () => {
      isResizingAxis = false; 
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  // 書式取得・更新
  const currentStyle = () => getCellStyle(activeId())[0]();

  const updateActiveStyle = (patch: Partial<CellStyle>, focusGrid = true) => {
    pushHistory();
    const { minRow, maxRow, minCol, maxCol } = selectionBounds();

    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        const id = toCellId({ row: r, col: c });
        const [getStyle, setStyle] = getCellStyle(id);
        setStyle({ ...getStyle(), ...patch });
      }
    }

    if (focusGrid) {
      gridContainerRef.focus();
    }
  };

  // 罫線設定 State
  const [borderStyle, setBorderStyle] = createSignal<
    "solid" | "dashed" | "dotted" | "double"
  >("solid");
  const [borderWidth, setBorderWidth] = createSignal<"1px" | "2px" | "3px">(
    "1px",
  );
  const [borderColor, setBorderColor] = createSignal("#000000");

  // 現在の選択オプションから CSS border 値を生成（二重線は最低 3px 確保）
  const buildBorderCss = () => {
    const style = borderStyle();
    const width =
      style === "double" && borderWidth() === "1px" ? "3px" : borderWidth();
    return `${width} ${style} ${borderColor()}`;
  };

  const applyBorders = (
    mode: "all" | "outer" | "top" | "bottom" | "left" | "right" | "none",
    line = "1px solid #000000",
  ) => {
    pushHistory();
    const { minRow, maxRow, minCol, maxCol } = selectionBounds();

    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        const id = toCellId({ row: r, col: c });
        const [getSt, setSt] = getCellStyle(id);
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

  // JSONエクスポート・インポート
  const exportJson = () => {
    const cells: Record<string, string> = {};
    const styles: Record<string, CellStyle> = {};

    for (const [id, [getRaw]] of rawCells.entries()) {
      const val = getRaw();
      if (val !== "") cells[id] = val;
    }
    for (const [id, [getSt]] of cellStyles.entries()) {
      styles[id] = getSt();
    }

    const data: SheetSnapshot = {
      cells,
      styles,
      colWidths: colWidths.map(([getW]) => getW()),
      rowHeights: rowHeights.map(([getH]) => getH()),
      merges: merges(),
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

  const importJson = (e: Event) => {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result)) as SheetSnapshot;

        for (const [, [, setRaw]] of rawCells.entries()) setRaw("");
        for (const [, [, setSt]] of cellStyles.entries()) setSt(defaultStyle());

        if (data.cells) {
          for (const [id, val] of Object.entries(data.cells)) {
            getRawCell(id)[1](val);
          }
        }
        if (data.styles) {
          for (const [id, st] of Object.entries(data.styles)) {
            getCellStyle(id)[1]({ ...defaultStyle(), ...st });
          }
        }

        data.colWidths?.forEach((w, i) => {
          colWidths[i]?.[1](w);
          renderedColWidths[i]?.[1](w);
        });
        data.rowHeights?.forEach((h, i) => {
          rowHeights[i]?.[1](h);
          renderedRowHeights[i]?.[1](h);
        });
        setMerges(data.merges ?? {});
      } catch {
        alert("JSONファイルの形式が正しくありません");
      }
    };
    reader.readAsText(file);
    (e.currentTarget as HTMLInputElement).value = "";
  };

  // CSV エクスポート（Excel文字化け防止のため UTF-8 BOM 付き）
  const exportCsv = () => {
    let maxRow = -1;
    let maxCol = -1;
    for (const [id, [getRaw]] of rawCells.entries()) {
      if (getRaw() !== "") {
        const c = fromCellId(id);
        if (c.row > maxRow) maxRow = c.row;
        if (c.col > maxCol) maxCol = c.col;
      }
    }

    const lines: string[] = [];
    for (let r = 0; r <= maxRow; r++) {
      const cols: string[] = [];
      for (let c = 0; c <= maxCol; c++) {
        const str = String(getComputedCell(toCellId({ row: r, col: c }))() ?? "");
        const escaped = /[",\r\n]/.test(str)
          ? `"${str.replace(/"/g, '""')}"`
          : str;
        cols.push(escaped);
      }
      lines.push(cols.join(","));
    }

    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "spreadsheet.csv";
    a.click();
    URL.revokeObjectURL(url);
  };
  // RFC 4180 準拠の CSV パーサー（ダブルクォート内の改行・カンマ対応）
  const parseCsvText = (text: string): string[][] => {
    const clean = text.replace(/^\uFEFF/, ""); // UTF-8 BOM 除去
    const rows: string[][] = [];
    let row: string[] = [];
    let field = "";
    let inQuotes = false;

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (inQuotes) {
        if (ch === '"' && clean[i + 1] === '"') {
          field += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          field += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ",") {
          row.push(field);
          field = "";
        } else if (ch === "\r" && clean[i + 1] === "\n") {
          row.push(field);
          rows.push(row);
          row = [];
          field = "";
          i++;
        } else if (ch === "\n" || ch === "\r") {
          row.push(field);
          rows.push(row);
          row = [];
          field = "";
        } else {
          field += ch;
        }
      }
    }
    if (field !== "" || row.length > 0) {
      row.push(field);
      rows.push(row);
    }
    return rows;
  };
  // CSV インポート（UTF-8 / Shift-JIS 自動判別・選択セル起点）
  const importCsv = (e: Event) => {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const buffer = reader.result as ArrayBuffer;
      let text = "";
      try {
        text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
      } catch {
        text = new TextDecoder("shift-jis").decode(buffer);
      }

      pushHistory();
      const rows = parseCsvText(text);
      const start = activeCoord();

      for (let r = 0; r < rows.length; r++) {
        const targetRow = start.row + r;
        if (targetRow >= ROWS) break;
        for (let c = 0; c < rows[r].length; c++) {
          const targetCol = start.col + c;
          if (targetCol >= COLS) break;
          getRawCell(toCellId({ row: targetRow, col: targetCol }))[1](
            rows[r][c],
          );
        }
      }
      if (searchOpen()) setSearchVersion((v) => v + 1);
      gridContainerRef.focus();
    };
    reader.readAsArrayBuffer(file);
    (e.currentTarget as HTMLInputElement).value = "";
  };

  /*
  const importCsv = (e: Event) => {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      pushHistory();
      const rows = parseCsvText(String(reader.result ?? ""));
      const start = activeCoord();

      for (let r = 0; r < rows.length; r++) {
        const targetRow = start.row + r;
        if (targetRow >= ROWS) break;
        for (let c = 0; c < rows[r].length; c++) {
          const targetCol = start.col + c;
          if (targetCol >= COLS) break;
          getRawCell(toCellId({ row: targetRow, col: targetCol }))[1](
            rows[r][c],
          );
        }
      }
      if (searchOpen()) setSearchVersion((v) => v + 1);
      gridContainerRef.focus();
    };
    reader.readAsText(file, "UTF-8");
    (e.currentTarget as HTMLInputElement).value = "";
  };
  */

  // Undo / Redo 履歴管理
  const [undoStack, setUndoStack] = createSignal<SheetSnapshot[]>([]);
  const [redoStack, setRedoStack] = createSignal<SheetSnapshot[]>([]);
  const MAX_HISTORY = 50;

  const takeSnapshot = (): SheetSnapshot => {
    const cells: Record<string, string> = {};
    const styles: Record<string, CellStyle> = {};
    for (const [id, [getRaw]] of rawCells.entries()) {
      const val = getRaw();
      if (val !== "") cells[id] = val;
    }
    for (const [id, [getSt]] of cellStyles.entries()) {
      styles[id] = cloneStyle(getSt());
    }
    return {
      cells,
      styles,
      colWidths: colWidths.map(([getW]) => getW()),
      rowHeights: rowHeights.map(([getH]) => getH()),
      merges: structuredClone(merges()),
    };
  };

  const applySnapshot = (snap: SheetSnapshot) => {
    for (const [id, [, setRaw]] of rawCells.entries()) {
      setRaw(snap.cells?.[id] ?? "");
    }
    if (snap.cells) {
      for (const [id, val] of Object.entries(snap.cells)) {
        getRawCell(id)[1](val);
      }
    }

    for (const [id, [, setSt]] of cellStyles.entries()) {
      setSt(snap.styles?.[id] ? cloneStyle(snap.styles[id]) : defaultStyle());
    }
    if (snap.styles) {
      for (const [id, st] of Object.entries(snap.styles)) {
        getCellStyle(id)[1](cloneStyle(st));
      }
    }

    snap.colWidths?.forEach((w, i) => {
      colWidths[i]?.[1](w);
      renderedColWidths[i]?.[1](w);
    });
    snap.rowHeights?.forEach((h, i) => {
      rowHeights[i]?.[1](h);
      renderedRowHeights[i]?.[1](h);
    });
    setMerges(snap.merges ? structuredClone(snap.merges) : {});
  };

  const pushHistory = () => {
    setUndoStack((prev) => [...prev.slice(-(MAX_HISTORY - 1)), takeSnapshot()]);
    setRedoStack([]);
  };

  const undo = () => {
    const stack = undoStack();
    if (stack.length === 0) return;
    const prev = stack[stack.length - 1];
    setRedoStack((r) => [...r, takeSnapshot()]);
    setUndoStack(stack.slice(0, -1));
    applySnapshot(prev);
  };

  const redo = () => {
    const stack = redoStack();
    if (stack.length === 0) return;
    const next = stack[stack.length - 1];
    setUndoStack((u) => [...u, takeSnapshot()]);
    setRedoStack(stack.slice(0, -1));
    applySnapshot(next);
  };

  // 検索・置換 State
  const [searchOpen, setSearchOpen] = createSignal(false);
  const [searchQuery, setSearchQuery] = createSignal("");
  const [replaceText, setReplaceText] = createSignal("");
  const [matchCase, setMatchCase] = createSignal(false);
  const [searchInFormulas, setSearchInFormulas] = createSignal(false);
  const [matchIndex, setMatchIndex] = createSignal(0);

  let searchInputRef!: HTMLInputElement;

  const [searchVersion, setSearchVersion] = createSignal(0);

  // 1. 検索判定（追跡対象は検索クエリ・オプション・トリガーの4つのみに限定）
  const searchMatches = createMemo(() => {
    const q = searchQuery();
    const isCase = matchCase();
    const inFormulas = searchInFormulas();
    searchVersion(); // 置換後などの明示的な再検索トリガー

    if (!q) return [];
    const needle = isCase ? q : q.toLowerCase();

    return untrack(() => {
      const hits: { id: string; coord: Coord }[] = [];

      for (const [id, [getRaw]] of rawCells.entries()) {
        const raw = getRaw();
        if (!raw) continue;
        const target = String(inFormulas ? raw : (getComputedCell(id)() ?? ""));
        const hay = isCase ? target : target.toLowerCase();
        if (hay.includes(needle)) {
          hits.push({ id, coord: fromCellId(id) });
        }
      }

      hits.sort((a, b) =>
        a.coord.row !== b.coord.row
          ? a.coord.row - b.coord.row
          : a.coord.col - b.coord.col,
      );
      return hits;
    });
  });
  const searchHighlightMap = createProjection<Record<string, boolean>>(
    (draft) => {
      for (const key of Object.keys(draft)) draft[key] = false;
      if (!searchOpen()) return;
      for (const hit of searchMatches()) {
        draft[hit.id] = true;
      }
    },
  );
  // 2. 検索ダイアログ操作・セルジャンプ・置換関数
  const openSearch = () => {
    setSearchOpen(true);
    setMatchIndex(0);
    setSearchVersion((v) => v + 1);
    queueMicrotask(() => {
      searchInputRef?.focus();
      searchInputRef?.select();
    });
  };

  const jumpToMatch = (delta: number) => {
    const matches = searchMatches();
    if (matches.length === 0) return;
    const nextIdx =
      (((matchIndex() + delta) % matches.length) + matches.length) %
      matches.length;
    setMatchIndex(nextIdx);
    const target = matches[nextIdx].coord;
    setActiveCoord(target);
    setFocusCoord(target);
  };

  const buildRegExp = (q: string) => {
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(escaped, matchCase() ? "g" : "gi");
  };

  const replaceCurrent = () => {
    const matches = searchMatches();
    const q = searchQuery();
    if (matches.length === 0 || !q) return;

    const idx = Math.min(matchIndex(), matches.length - 1);
    const targetId = matches[idx].id;
    const [getRaw, setRaw] = getRawCell(targetId);
    const currentVal = searchInFormulas()
      ? getRaw()
      : String(getComputedCell(targetId)() ?? "");

    const re = buildRegExp(q);
    if (!re.test(currentVal)) return;

    pushHistory();
    setRaw(currentVal.replace(re, () => replaceText()));
    jumpToMatch(0);
    setSearchVersion((v) => v + 1);
  };

  const replaceAll = () => {
    const matches = searchMatches();
    const q = searchQuery();
    if (matches.length === 0 || !q) return;

    pushHistory();
    const re = buildRegExp(q);
    const rep = replaceText();

    for (const hit of matches) {
      const [getRaw, setRaw] = getRawCell(hit.id);
      const currentVal = searchInFormulas()
        ? getRaw()
        : String(getComputedCell(hit.id)() ?? "");
      setRaw(currentVal.replace(re, () => rep));
    }
    setMatchIndex(0);
    setSearchVersion((v) => v + 1);
  };


  // GOTOジャンプ State & 関数
  const [gotoOpen, setGotoOpen] = createSignal(false);
  const [gotoTarget, setGotoTarget] = createSignal("");
  const [gotoError, setGotoError] = createSignal("");

  let gotoInputRef!: HTMLInputElement;

  const openGoto = () => {
    setGotoTarget(activeId());
    setGotoError("");
    setGotoOpen(true);
    queueMicrotask(() => {
      gotoInputRef?.focus();
      gotoInputRef?.select();
    });
  };
  const executeGoto = () => {
    const raw = gotoTarget().trim().toUpperCase().replace(/\$/g, "");
    if (!raw) return;

    const clampCoord = (r: number, c: number): Coord => ({
      row: Math.max(0, Math.min(ROWS - 1, r)),
      col: Math.max(0, Math.min(COLS - 1, c)),
    });

    // 1. 範囲指定 (例: A1:C10)
    const rangeMatch = raw.match(/^([A-Z]+)([1-9][0-9]*):([A-Z]+)([1-9][0-9]*)$/);
    if (rangeMatch) {
      const c1 = lettersToCol(rangeMatch[1]);
      const r1 = Number(rangeMatch[2]) - 1;
      const c2 = lettersToCol(rangeMatch[3]);
      const r2 = Number(rangeMatch[4]) - 1;
      if (c1 >= COLS || c2 >= COLS || r1 >= ROWS || r2 >= ROWS) {
        setGotoError(`範囲外です (A1 〜 ${colToLetters(COLS - 1)}${ROWS})`);
        return;
      }
      setActiveCoord(clampCoord(r1, c1));
      setFocusCoord(clampCoord(r2, c2));
      setGotoOpen(false);
      gridContainerRef.focus();
      return;
    }

    // 2. 単一セル指定 (例: AA500)
    const cellMatch = raw.match(/^([A-Z]+)([1-9][0-9]*)$/);
    if (cellMatch) {
      const c = lettersToCol(cellMatch[1]);
      const r = Number(cellMatch[2]) - 1;
      if (c >= COLS || r >= ROWS) {
        setGotoError(`範囲外です (A1 〜 ${colToLetters(COLS - 1)}${ROWS})`);
        return;
      }
      const next = clampCoord(r, c);
      setActiveCoord(next);
      setFocusCoord(next);
      setGotoOpen(false);
      gridContainerRef.focus();
      return;
    }

    // 3. 行番号のみ指定 (例: 500 -> 現在の列の500行目へ移動)
    if (/^[1-9][0-9]*$/.test(raw)) {
      const r = Number(raw) - 1;
      if (r >= ROWS) {
        setGotoError(`行番号は 1 〜 ${ROWS} で指定してください`);
        return;
      }
      const next = clampCoord(r, activeCoord().col);
      setActiveCoord(next);
      setFocusCoord(next);
      setGotoOpen(false);
      gridContainerRef.focus();
      return;
    }

    setGotoError("例: B10, A1:D20, 500 の形式で入力してください");
  };

  // 行・列の挿入/削除に伴う数式内参照の自動調整（二重置換防止版）
  const adjustFormulaForShift = (
    expr: string,
    axis: "row" | "col",
    atIndex: number,
    delta: number, // +1 = 挿入, -1 = 削除
  ): string => {
    if (!expr.startsWith("=")) return expr;

    return expr.replace(
      /"[^"]*"|\b(\$?)([A-Z]+)(\$?)([0-9]+)(?::(\$?)([A-Z]+)(\$?)([0-9]+))?\b/g,
      (match, c1, col1, r1, row1, c2, col2, r2, row2) => {
        if (match.startsWith('"')) return match;

        // 1. 範囲参照 (例: C9:F9) の場合
        if (col2 !== undefined) {
          const s = fromCellId(`${col1}${row1}`);
          const e = fromCellId(`${col2}${row2}`);
          let minR = Math.min(s.row, e.row);
          let maxR = Math.max(s.row, e.row);
          let minC = Math.min(s.col, e.col);
          let maxC = Math.max(s.col, e.col);

          if (axis === "row") {
            if (delta > 0) {
              if (minR >= atIndex) minR++;
              if (maxR >= atIndex) maxR++;
            } else {
              if (minR === atIndex && maxR === atIndex) return "#REF!";
              if (minR > atIndex) minR--;
              if (maxR >= atIndex) maxR--;
            }
          } else {
            if (delta > 0) {
              if (minC >= atIndex) minC++;
              if (maxC >= atIndex) maxC++;
            } else {
              if (minC === atIndex && maxC === atIndex) return "#REF!";
              if (minC > atIndex) minC--;
              if (maxC >= atIndex) maxC--;
            }
          }
          if (maxR >= ROWS || maxC >= COLS) return "#REF!";
          return `${c1}${colToLetters(minC)}${r1}${minR + 1}:${c2}${colToLetters(maxC)}${r2}${maxR + 1}`;
        }

        // 2. 単一セル参照 (例: B5) の場合
        const coord = fromCellId(`${col1}${row1}`);
        if (axis === "row") {
          if (delta < 0 && coord.row === atIndex) return "#REF!";
          if (coord.row >= atIndex) {
            const nextRow = coord.row + delta;
            if (nextRow < 0 || nextRow >= ROWS) return "#REF!";
            return `${c1}${col1}${r1}${nextRow + 1}`;
          }
        } else {
          if (delta < 0 && coord.col === atIndex) return "#REF!";
          if (coord.col >= atIndex) {
            const nextCol = coord.col + delta;
            if (nextCol < 0 || nextCol >= COLS) return "#REF!";
            return `${c1}${colToLetters(nextCol)}${r1}${row1}`;
          }
        }
        return match;
      },
    );
  };

  const adjustFormulaForShift__ = (
    expr: string,
    axis: "row" | "col",
    atIndex: number,
    delta: number, // +1 = 挿入, -1 = 削除
  ): string => {
    if (!expr.startsWith("=")) return expr;

    const shiftSingleRef = (
      colAbs: string,
      colStr: string,
      rowAbs: string,
      rowStr: string,
    ): string | null => {
      const coord = fromCellId(`${colStr}${rowStr}`);
      if (axis === "row") {
        if (delta < 0 && coord.row === atIndex) return null; // 削除された行を参照
        if (coord.row >= atIndex) {
          const nextRow = coord.row + delta;
          if (nextRow < 0 || nextRow >= ROWS) return null;
          return `${colAbs}${colStr}${rowAbs}${nextRow + 1}`;
        }
      } else {
        if (delta < 0 && coord.col === atIndex) return null; // 削除された列を参照
        if (coord.col >= atIndex) {
          const nextCol = coord.col + delta;
          if (nextCol < 0 || nextCol >= COLS) return null;
          return `${colAbs}${colToLetters(nextCol)}${rowAbs}${rowStr}`;
        }
      }
      return `${colAbs}${colStr}${rowAbs}${rowStr}`;
    };

    // 1. 範囲参照 (例: A1:B10) の調整
    const withRanges = expr.replace(
      /"[^"]*"|\b(\$?)([A-Z]+)(\$?)([0-9]+):(\$?)([A-Z]+)(\$?)([0-9]+)\b/g,
      (match, c1, col1, r1, row1, c2, col2, r2, row2) => {
        if (match.startsWith('"')) return match;
        const s = fromCellId(`${col1}${row1}`);
        const e = fromCellId(`${col2}${row2}`);
        let minR = Math.min(s.row, e.row);
        let maxR = Math.max(s.row, e.row);
        let minC = Math.min(s.col, e.col);
        let maxC = Math.max(s.col, e.col);

        if (axis === "row") {
          if (delta > 0) {
            if (minR >= atIndex) minR++;
            if (maxR >= atIndex) maxR++;
          } else {
            if (minR === atIndex && maxR === atIndex) return "#REF!";
            if (minR > atIndex) minR--;
            if (maxR >= atIndex) maxR--;
          }
        } else {
          if (delta > 0) {
            if (minC >= atIndex) minC++;
            if (maxC >= atIndex) maxC++;
          } else {
            if (minC === atIndex && maxC === atIndex) return "#REF!";
            if (minC > atIndex) minC--;
            if (maxC >= atIndex) maxC--;
          }
        }
        return `${c1}${colToLetters(minC)}${r1}${minR + 1}:${c2}${colToLetters(maxC)}${r2}${maxR + 1}`;
      },
    );

    // 2. 単一セル参照 (例: B5) の調整
    return withRanges.replace(
      /"[^"]*"|\b(\$?)([A-Z]+)(\$?)([0-9]+)\b/g,
      (match, colAbs, colStr, rowAbs, rowStr) => {
        if (match.startsWith('"')) return match;
        return shiftSingleRef(colAbs, colStr, rowAbs, rowStr) ?? "#REF!";
      },
    );
  };

  // 行・列の挿入(delta=+1) / 削除(delta=-1) 共通処理
  const shiftSheetAxis = (axis: "row" | "col", atIndex: number, delta: 1 | -1) => {
    pushHistory();

    // 1. 全セルの現在の値・書式を退避しつつリセット
    const savedCells: { coord: Coord; val: string }[] = [];
    for (const [id, [getRaw, setRaw]] of rawCells.entries()) {
      const val = getRaw();
      if (val !== "") {
        savedCells.push({ coord: fromCellId(id), val });
        setRaw("");
      }
    }

    const savedStyles: { coord: Coord; style: CellStyle }[] = [];
    for (const [id, [getSt, setSt]] of cellStyles.entries()) {
      savedStyles.push({ coord: fromCellId(id), style: cloneStyle(getSt()) });
      setSt(defaultStyle());
    }
    // 2. 値と書式を新しい座標へ再配置（数式内の参照も自動シフト）
    for (const item of savedCells) {
      const pos = axis === "row" ? item.coord.row : item.coord.col;
      if (delta < 0 && pos === atIndex) continue; // 削除対象は除外
      const nextPos = pos >= atIndex ? pos + delta : pos;
      if (nextPos < 0 || nextPos >= (axis === "row" ? ROWS : COLS)) continue;

      const nextCoord: Coord =
        axis === "row"
          ? { row: nextPos, col: item.coord.col }
          : { row: item.coord.row, col: nextPos };
      const nextVal = adjustFormulaForShift(item.val, axis, atIndex, delta);
      getRawCell(toCellId(nextCoord))[1](nextVal);
    }

    for (const item of savedStyles) {
      const pos = axis === "row" ? item.coord.row : item.coord.col;
      if (delta < 0 && pos === atIndex) continue;
      const nextPos = pos >= atIndex ? pos + delta : pos;
      if (nextPos < 0 || nextPos >= (axis === "row" ? ROWS : COLS)) continue;

      const nextCoord: Coord =
        axis === "row"
          ? { row: nextPos, col: item.coord.col }
          : { row: item.coord.row, col: nextPos };
      getCellStyle(toCellId(nextCoord))[1](item.style);
    }

    // 3. 結合セル（merges）の調整
    const nextMerges: Record<string, MergeSpan> = {};
    for (const [id, span] of Object.entries(merges())) {
      const s = fromCellId(id);
      const startPos = axis === "row" ? s.row : s.col;
      const len = axis === "row" ? span.rowspan : span.colspan;
      const endPos = startPos + len - 1;

      if (delta > 0) {
        const nextStart = startPos >= atIndex ? startPos + 1 : startPos;
        const nextLen =
          startPos < atIndex && endPos >= atIndex ? len + 1 : len;
        const coord =
          axis === "row"
            ? { row: nextStart, col: s.col }
            : { row: s.row, col: nextStart };
        nextMerges[toCellId(coord)] =
          axis === "row"
            ? { rowspan: nextLen, colspan: span.colspan }
            : { rowspan: span.rowspan, colspan: nextLen };
      } else {
        if (startPos === atIndex && len === 1) continue;
        const nextStart = startPos > atIndex ? startPos - 1 : startPos;
        const nextLen =
          startPos <= atIndex && endPos >= atIndex ? len - 1 : len;
        if (nextLen <= 1 && (axis === "row" ? span.colspan : span.rowspan) <= 1)
          continue;
        const coord =
          axis === "row"
            ? { row: nextStart, col: s.col }
            : { row: s.row, col: nextStart };
        nextMerges[toCellId(coord)] =
          axis === "row"
            ? { rowspan: nextLen, colspan: span.colspan }
            : { rowspan: span.rowspan, colspan: nextLen };
      }
    }
    setMerges(nextMerges);
    // 4. 行高・列幅のスライド
    if (axis === "row") {
      const heights = rowHeights.map(([g]) => g());
      if (delta > 0) {
        heights.splice(atIndex, 0, 27);
        heights.pop();
      } else {
        heights.splice(atIndex, 1);
        heights.push(27);
      }
      heights.forEach((h, i) => {
        rowHeights[i][1](h);
        renderedRowHeights[i][1](h);
      });
    } else {
      const widths = colWidths.map(([g]) => g());
      if (delta > 0) {
        widths.splice(atIndex, 0, 100);
        widths.pop();
      } else {
        widths.splice(atIndex, 1);
        widths.push(100);
      }
      widths.forEach((w, i) => {
        colWidths[i][1](w);
        renderedColWidths[i][1](w);
      });
    }

    if (searchOpen()) setSearchVersion((v) => v + 1);
    gridContainerRef.focus();
  };

  const insertRowAbove = () => shiftSheetAxis("row", activeCoord().row, 1);
  const deleteCurrentRow = () => shiftSheetAxis("row", activeCoord().row, -1);
  const insertColLeft = () => shiftSheetAxis("col", activeCoord().col, 1);
  const deleteCurrentCol = () => shiftSheetAxis("col", activeCoord().col, -1);

  // 行・列ヘッダー右クリックメニュー State
  const [headerMenu, setHeaderMenu] = createSignal<{
    type: "row" | "col";
    index: number;
    x: number;
    y: number;
  } | null>(null);

  const openHeaderContextMenu = (
    type: "row" | "col",
    index: number,
    e: MouseEvent,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = gridContainerRef.parentElement!.getBoundingClientRect();
    setHeaderMenu({
      type,
      index,
      //x: Math.min(VIEWPORT_W - 150, Math.max(4, e.clientX - rect.left)),
      x: Math.min(viewportSize().w - 150, Math.max(4, e.clientX - rect.left)),
      //y: Math.min(VIEWPORT_H - 110, Math.max(4, e.clientY - rect.top)),
      y: Math.min(viewportSize().h - 110, Math.max(4, e.clientY - rect.top)),
    });
  };


  // セル右クリックメニュー State & 操作関数
  const [cellMenu, setCellMenu] = createSignal<{ x: number; y: number } | null>(
    null,
  );

  const openCellContextMenu = (coord: Coord, e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setHeaderMenu(null);

    // 選択範囲外で右クリックした場合はそのセルを選択
    const b = selectionBounds();
    const inRange =
      coord.row >= b.minRow &&
      coord.row <= b.maxRow &&
      coord.col >= b.minCol &&
      coord.col <= b.maxCol;
    if (!inRange) {
      setActiveCoord(coord);
      setFocusCoord(coord);
    }

    const rect = gridContainerRef.parentElement!.getBoundingClientRect();
    setCellMenu({
      //x: Math.min(VIEWPORT_W - 170, Math.max(4, e.clientX - rect.left)),
      x: Math.min(viewportSize().w - 170, Math.max(4, e.clientX - rect.left)),
      //y: Math.min(VIEWPORT_H - 220, Math.max(4, e.clientY - rect.top)),
      y: Math.min(viewportSize().h - 220, Math.max(4, e.clientY - rect.top)),
    });
  };

  const cutSelection = () => {
    pushHistory();
    copySelection();
    const { minRow, maxRow, minCol, maxCol } = selectionBounds();
    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        getRawCell(toCellId({ row: r, col: c }))[1]("");
      }
    }
  };

  const clearSelectionValues = () => {
    pushHistory();
    const { minRow, maxRow, minCol, maxCol } = selectionBounds();
    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        getRawCell(toCellId({ row: r, col: c }))[1]("");
      }
    }
  };

  const clearSelectionStyles = () => {
    pushHistory();
    const { minRow, maxRow, minCol, maxCol } = selectionBounds();
    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        getCellStyle(toCellId({ row: r, col: c }))[1](defaultStyle());
      }
    }
  };

  // 編集開始・終了
  const startEditing = (initialValue?: string) => {
    pushHistory();
    const [getRaw, setRaw] = getRawCell(activeId());
    setEditBackup(getRaw());
    if (initialValue !== undefined) {
      setRaw(initialValue);
    }
    setIsEditing(true);
  };
/*
  const finishEditing = (cancel = false) => {
    setRefPreviewBounds(null);
    setRefSpan(null);
    if (cancel) {
      const [, setRaw] = getRawCell(activeId());
      setRaw(editBackup());
      setUndoStack((u) => u.slice(0, -1));
    }
    setIsEditing(false);
    gridContainerRef.focus();
  };
*/
  const finishEditing = (cancel = false) => {
    setRefPreviewBounds(null);
    setRefSpan(null);
    if (cancel) {
      const [, setRaw] = getRawCell(activeId());
      setRaw(editBackup());
      setUndoStack((u) => u.slice(0, -1));
    }
    setIsEditing(false);
    setIsFormulaBarEditing(false);
    gridContainerRef.focus();
  };

  const applyFormulaRef = (
    startCoord: Coord,
    endCoord: Coord,
    isInitialClick: boolean,
  ) => {
    const [getRaw, setRaw] = getRawCell(activeId());
    const val = getRaw();
    const minR = Math.min(startCoord.row, endCoord.row);
    const maxR = Math.max(startCoord.row, endCoord.row);
    const minC = Math.min(startCoord.col, endCoord.col);
    const maxC = Math.max(startCoord.col, endCoord.col);

    const refText =
      minR === maxR && minC === maxC
        ? toCellId({ row: minR, col: minC })
        : `${toCellId({ row: minR, col: minC })}:${toCellId({ row: maxR, col: maxC })}`;

    const span = refSpan();
    const insertStart = isInitialClick
      ? (activeInputRef?.selectionStart ?? val.length)
      : (span?.start ?? val.length);
    const insertEnd = isInitialClick
      ? (activeInputRef?.selectionEnd ?? val.length)
      : (span?.end ?? val.length);

    const nextVal = val.slice(0, insertStart) + refText + val.slice(insertEnd);
    const nextEnd = insertStart + refText.length;

    setRaw(nextVal);
    setRefSpan({ start: insertStart, end: nextEnd });
    setRefPreviewBounds({
      minRow: minR,
      maxRow: maxR,
      minCol: minC,
      maxCol: maxC,
    });

    setTimeout(() => {
      if (activeInputRef) {
        activeInputRef.focus();
        activeInputRef.setSelectionRange(nextEnd, nextEnd);
      }
    }, 0);
  };

  const toggleAbsoluteRef = (el: HTMLInputElement | HTMLTextAreaElement) => {
    const val = el.value;
    if (!val.startsWith("=")) return;

    const cursor = el.selectionStart ?? val.length;
    const refPattern =
      /(\$?)([A-Z]+)(\$?)([0-9]+)(?::(\$?)([A-Z]+)(\$?)([0-9]+))?/g;

    const cycleToken = (
      cAbs: string,
      col: string,
      rAbs: string,
      row: string,
    ) => {
      if (!cAbs && !rAbs) return `$${col}$${row}`;
      if (cAbs && rAbs) return `${col}$${row}`;
      if (!cAbs && rAbs) return `$${col}${row}`;
      return `${col}${row}`;
    };

    let match: RegExpExecArray | null;
    while ((match = refPattern.exec(val)) !== null) {
      const start = match.index;
      const end = start + match[0].length;

      if (cursor >= start && cursor <= end) {
        const [, c1, col1, r1, row1, c2, col2, r2, row2] = match;
        const nextRef = col2
          ? `${cycleToken(c1, col1, r1, row1)}:${cycleToken(c2, col2, r2, row2)}`
          : cycleToken(c1, col1, r1, row1);

        const nextVal = val.slice(0, start) + nextRef + val.slice(end);
        const nextEnd = start + nextRef.length;

        getRawCell(activeId())[1](nextVal);
        setRefSpan({ start, end: nextEnd });

        setTimeout(() => {
          el.focus();
          el.setSelectionRange(nextEnd, nextEnd);
        }, 0);
        return;
      }
    }
  };

  const shiftFormula = (expr: string, dRow: number, dCol: number): string => {
    if (!expr.startsWith("=") || (dRow === 0 && dCol === 0)) return expr;

    return expr.replace(
      /"[^"]*"|\b(\$?)([A-Z]+)(\$?)([0-9]+)\b/g,
      (match, colAbs, colStr, rowAbs, rowStr) => {
        if (match.startsWith('"')) return match;

        const coord = fromCellId(`${colStr}${rowStr}`);
        const nextCol = colAbs ? coord.col : coord.col + dCol;
        const nextRow = rowAbs ? coord.row : coord.row + dRow;

        if (nextRow < 0 || nextRow >= ROWS || nextCol < 0 || nextCol >= COLS) {
          return "#REF!";
        }

        const nextId = toCellId({ row: nextRow, col: nextCol });
        const parsed = nextId.match(/^([A-Z]+)([0-9]+)$/)!;
        return `${colAbs}${parsed[1]}${rowAbs}${parsed[2]}`;
      },
    );
  };

  // コピー・ペースト
  const [copiedGrid, setCopiedGrid] = createSignal<{
    tsv: string;
    rawRows: string[][];
    styleRows: CellStyle[][];
    origin: Coord;
  } | null>(null);

  const copySelection = async () => {
    const { minRow, maxRow, minCol, maxCol } = selectionBounds();
    const displayRows: string[] = [];
    const rawRows: string[][] = [];
    const styleRows: CellStyle[][] = [];

    for (let r = minRow; r <= maxRow; r++) {
      const displayCols: string[] = [];
      const rawCols: string[] = [];
      const styleCols: CellStyle[] = [];
      for (let c = minCol; c <= maxCol; c++) {
        const id = toCellId({ row: r, col: c });
        displayCols.push(String(getComputedCell(id)() ?? ""));
        rawCols.push(getRawCell(id)[0]());
        styleCols.push(cloneStyle(getCellStyle(id)[0]()));
      }
      displayRows.push(displayCols.join("\t"));
      rawRows.push(rawCols);
      styleRows.push(styleCols);
    }

    const tsv = displayRows.join("\n");
    setCopiedGrid({
      tsv,
      rawRows,
      styleRows,
      origin: { row: minRow, col: minCol },
    });

    try {
      await navigator.clipboard.writeText(tsv);
    } catch {
      // ignore
    }
  };

  const pasteSelection = async (withStyle = false) => {
    let text = "";
    try {
      text = await navigator.clipboard.readText();
    } catch {
      text = copiedGrid()?.tsv ?? "";
    }
    if (!text) return;

    pushHistory();

    const lines = text.replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n");
    const parsedRows = lines.map((line) => line.split("\t"));

    const cached = copiedGrid();
    const useRaw = cached && cached.tsv === lines.join("\n");
    const sourceRows = useRaw ? cached.rawRows : parsedRows;

    const start = activeCoord();
    const dRow = useRaw ? start.row - cached.origin.row : 0;
    const dCol = useRaw ? start.col - cached.origin.col : 0;

    const maxR = Math.min(ROWS - 1, start.row + sourceRows.length - 1);
    const maxC = Math.min(
      COLS - 1,
      start.col + (sourceRows[0]?.length ?? 1) - 1,
    );

    for (let r = 0; r < sourceRows.length; r++) {
      const targetRow = start.row + r;
      if (targetRow >= ROWS) break;
      for (let c = 0; c < sourceRows[r].length; c++) {
        const targetCol = start.col + c;
        if (targetCol >= COLS) break;
        const id = toCellId({ row: targetRow, col: targetCol });

        const val = useRaw
          ? shiftFormula(sourceRows[r][c], dRow, dCol)
          : sourceRows[r][c];
        getRawCell(id)[1](val);

        if (withStyle && useRaw && cached.styleRows[r]?.[c]) {
          getCellStyle(id)[1](cloneStyle(cached.styleRows[r][c]));
        }
      }
    }

    setFocusCoord({ row: maxR, col: maxC });
  };

  // グリッド全体のキーボード操作
  const handleGridKeyDown = (e: KeyboardEvent) => {
    if (isEditing()) return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
      e.preventDefault();
      redo();
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c") {
      e.preventDefault();
      copySelection();
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "v") {
      e.preventDefault();
      pasteSelection(e.shiftKey);
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "x") {
      e.preventDefault();
      pushHistory();
      copySelection();
      const { minRow, maxRow, minCol, maxCol } = selectionBounds();
      for (let r = minRow; r <= maxRow; r++) {
        for (let c = minCol; c <= maxCol; c++) {
          getRawCell(toCellId({ row: r, col: c }))[1]("");
        }
      }
      return;
    }

    if ((e.ctrlKey || e.metaKey) && ["f", "h"].includes(e.key.toLowerCase())) {
      e.preventDefault();
      openSearch();
      return;
    }

 if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "g") || e.key === "F5") {
   e.preventDefault();
   openGoto();
   return;
 }

    switch (e.key) {
      case "ArrowUp":
        e.preventDefault();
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
      case "Delete": {
        e.preventDefault();
        pushHistory();
        const { minRow, maxRow, minCol, maxCol } = selectionBounds();
        for (let r = minRow; r <= maxRow; r++) {
          for (let c = minCol; c <= maxCol; c++) {
            getRawCell(toCellId({ row: r, col: c }))[1]("");
          }
        }
        break;
      }
      default:
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          startEditing(e.key);
        }
        break;
    }
  };

  // 分割（Split）ドラッグ＆トグル群
  const startHorizontalSplitDrag = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setFreezeRows(0);
    setFreezeCols(0);
    const baseTop = gridContainerRef.getBoundingClientRect().top;
    const limitH = gridContainerRef.clientHeight - 40;

    const onMove = (ev: MouseEvent) => {
      const y = ev.clientY - baseTop;
      if (y < 15) {
        setSplitY(0);
        if (splitX() === 0) setActivePane("body");
      } else {
        setSplitY(Math.min(limitH, y));
      }
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      gridContainerRef.focus();
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const startVerticalSplitDrag = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setFreezeRows(0);
    setFreezeCols(0);
    const baseLeft = gridContainerRef.getBoundingClientRect().left;
    const limitW = gridContainerRef.clientWidth - 40;

    const onMove = (ev: MouseEvent) => {
      const x = ev.clientX - baseLeft;
      if (x < 15) {
        setSplitX(0);
        if (splitY() === 0) setActivePane("body");
      } else {
        setSplitX(Math.min(limitW, x));
      }
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      gridContainerRef.focus();
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const syncSplitPaneScroll = () => {
    queueMicrotask(() => {
      const { scrollLeft, scrollTop } = gridContainerRef;
      setTopPaneScrollTop(scrollTop);
      setLeftPaneScrollLeft(scrollLeft);
      if (topFreezeRef) {
        topFreezeRef.scrollLeft = scrollLeft;
        topFreezeRef.scrollTop = scrollTop;
      }
      if (leftFreezeRef) {
        leftFreezeRef.scrollLeft = scrollLeft;
        leftFreezeRef.scrollTop = scrollTop;
      }
      if (cornerSplitRef) {
        cornerSplitRef.scrollLeft = scrollLeft;
        cornerSplitRef.scrollTop = scrollTop;
      }
      if (topColHeaderRef) topColHeaderRef.scrollLeft = scrollLeft;
      if (leftRowHeaderRef) leftRowHeaderRef.scrollTop = scrollTop;
    });
  };

  // 4分割（50%）
  const toggleSplit = () => {
    if (splitX() > 0 && splitY() > 0) {
      setSplitX(0);
      setSplitY(0);
      setActivePane("body");
    } else {
      setFreezeRows(0);
      setFreezeCols(0);
      setSplitX(Math.floor(gridContainerRef.clientWidth / 2));
      setSplitY(Math.floor(gridContainerRef.clientHeight / 2));
      syncSplitPaneScroll();
    }
    gridContainerRef.focus();
  };

  // 縦分割（左右分割）
  const toggleSplitX = () => {
    if (splitX() > 0) {
      setSplitX(0);
      if (splitY() === 0) setActivePane("body");
    } else {
      setFreezeRows(0);
      setFreezeCols(0);
      setSplitX(Math.floor(gridContainerRef.clientWidth / 2));
      syncSplitPaneScroll();
    }
    gridContainerRef.focus();
  };

  // 横分割（上下分割）
  const toggleSplitY = () => {
    if (splitY() > 0) {
      setSplitY(0);
      if (splitX() === 0) setActivePane("body");
    } else {
      setFreezeRows(0);
      setFreezeCols(0);
      setSplitY(Math.floor(gridContainerRef.clientHeight / 2));
      syncSplitPaneScroll();
    }
    gridContainerRef.focus();
  };

  // アクティブセル基準の分割（Excel準拠）
  const toggleSplitAtActive = () => {
    if (splitX() > 0 || splitY() > 0) {
      setSplitX(0);
      setSplitY(0);
      setActivePane("body");
      gridContainerRef.focus();
      return;
    }

    setFreezeRows(0);
    setFreezeCols(0);

    const { row, col } = activeCoord();
    const { scrollLeft, scrollTop, clientWidth, clientHeight } =
      gridContainerRef;

    if (row === 0 && col === 0) {
      setSplitX(Math.floor(clientWidth / 2));
      setSplitY(Math.floor(clientHeight / 2));
    } else {
      const viewX = colOffsets()[col] - scrollLeft;
      const viewY = rowOffsets()[row] - scrollTop;

      const nextX =
        col > 0 && viewX >= 20 && viewX <= clientWidth - 20
          ? viewX
          : col > 0
            ? Math.floor(clientWidth / 2)
            : 0;

      const nextY =
        row > 0 && viewY >= 20 && viewY <= clientHeight - 20
          ? viewY
          : row > 0
            ? Math.floor(clientHeight / 2)
            : 0;

      setSplitX(nextX);
      setSplitY(nextY);
    }

    syncSplitPaneScroll();
    gridContainerRef.focus();
  };

  const syncScroll = (src: "body" | "top" | "left" | "corner") => {
    if (src === "body") {
      const { scrollLeft, scrollTop } = gridContainerRef;
      setBodyScroll({ top: scrollTop, left: scrollLeft });
      if (colHeaderRef) colHeaderRef.scrollLeft = scrollLeft;
      if (rowHeaderRef) rowHeaderRef.scrollTop = scrollTop;
      if (topFreezeRef) topFreezeRef.scrollLeft = scrollLeft;
      if (leftFreezeRef) leftFreezeRef.scrollTop = scrollTop;
    } else if (src === "top" && topFreezeRef) {
      const { scrollLeft, scrollTop } = topFreezeRef;
      setTopPaneScrollTop(scrollTop);
      setBodyScroll((prev) => ({ ...prev, left: scrollLeft }));
      if (gridContainerRef) gridContainerRef.scrollLeft = scrollLeft;
      if (colHeaderRef) colHeaderRef.scrollLeft = scrollLeft;
      if (cornerSplitRef) cornerSplitRef.scrollTop = scrollTop;
      if (leftRowHeaderRef) leftRowHeaderRef.scrollTop = scrollTop;
    } else if (src === "left" && leftFreezeRef) {
      const { scrollLeft, scrollTop } = leftFreezeRef;
      setLeftPaneScrollLeft(scrollLeft);
      setBodyScroll((prev) => ({ ...prev, top: scrollTop }));
      if (gridContainerRef) gridContainerRef.scrollTop = scrollTop;
      if (rowHeaderRef) rowHeaderRef.scrollTop = scrollTop;
      if (cornerSplitRef) cornerSplitRef.scrollLeft = scrollLeft;
      if (topColHeaderRef) topColHeaderRef.scrollLeft = scrollLeft;
    } else if (src === "corner" && cornerSplitRef) {
      const { scrollLeft, scrollTop } = cornerSplitRef;
      setTopPaneScrollTop(scrollTop);
      setLeftPaneScrollLeft(scrollLeft);
      if (topFreezeRef) topFreezeRef.scrollTop = scrollTop;
      if (leftFreezeRef) leftFreezeRef.scrollLeft = scrollLeft;
      if (topColHeaderRef) topColHeaderRef.scrollLeft = scrollLeft;
      if (leftRowHeaderRef) leftRowHeaderRef.scrollTop = scrollTop;
    }
  };

  const handlePaneWheel = (src: "corner" | "top" | "left", e: WheelEvent) => {
    const dx = e.shiftKey ? (e.deltaX !== 0 ? e.deltaX : e.deltaY) : e.deltaX;
    const dy = e.shiftKey ? 0 : e.deltaY;

    if (dy !== 0) {
      const vTarget =
        src === "left"
          ? gridContainerRef
          : splitY() > 0
            ? topFreezeRef
            : gridContainerRef;
      if (vTarget) vTarget.scrollTop += dy;
    }

    if (dx !== 0) {
      e.preventDefault();
      const hTarget =
        src === "top"
          ? gridContainerRef
          : splitX() > 0
            ? leftFreezeRef
            : gridContainerRef;
      if (hTarget) hTarget.scrollLeft += dx;
    }
  };
  // 単一セル描画
  const renderCell = (
    r: number,
    c: number,
    pane: "corner" | "top" | "left" | "body" = "body",
  ) => {
    const id = toCellId({ row: r, col: c });
    const [getRaw, setRaw] = getRawCell(id);
    const [getStyle] = getCellStyle(id);
    const getComputed = getComputedCell(id);

    const isSelected = () => Boolean(activeCellMap[id]);
    const isCellInRange = () => Boolean(rangeCellMap[id]);
    const isRefHighlighted = () => Boolean(refHighlightMap[id]);

    const isSearchMatch = () => Boolean(searchHighlightMap[id]);

    const isTopMostPane = () => {
      if (splitX() > 0 || splitY() > 0) {
        return pane === activePane();
      }
      const inFrozenRow = r < freezeRows();
      const inFrozenCol = c < freezeCols();
      if (inFrozenRow && inFrozenCol) return pane === "corner";
      if (inFrozenRow) return pane === "top";
      if (inFrozenCol) return pane === "left";
      return pane === "body";
    };

    //const isCellEditing = () => isSelected() && isEditing() && isTopMostPane();

    const isCellEditing = () =>
      isSelected() && isEditing() && !isFormulaBarEditing() && isTopMostPane();

    // renderCell 内の変数定義部分
    const refColorIdx = () => refHighlightMap[id] ?? 0;

    const REF_STYLES = [
      null,
      { border: "#e67e22", bg: "#fff4e6" }, // 2: オレンジ
      { border: "#2e7d32", bg: "#e8f5e9" }, // 3: 緑
      { border: "#8e24aa", bg: "#f3e5f5" }, // 4: 紫
      { border: "#d81b60", bg: "#fce4ec" }, // 5: ピンク
      { border: "#0066cc", bg: "#e8f2ff" }, // 1: 青
    ];

    return (
      <Show when={!hiddenCells().has(id)}>
        <td
          ref={(el) => {
            if (pane === "body") cellRefs.set(id, el);
          }}
          rowSpan={merges()[id]?.rowspan ?? 1}
          colSpan={merges()[id]?.colspan ?? 1}
          onMouseDown={(e) => {
            if (e.button !== 0) return;
            const coord = { row: r, col: c };
            setActivePane(pane);

            const isFormulaMode =
              isEditing() &&
              (getRawCell(activeId())[0]() ?? "").startsWith("=");

            if (isFormulaMode && !isSelected()) {
              e.preventDefault();
              setRefDragStart(coord);
              applyFormulaRef(coord, coord, true);
              return;
            }

            if (isEditing() && !isSelected()) finishEditing();
            if (e.shiftKey) {
              setFocusCoord(coord);
            } else {
              setActiveCoord(coord);
              setFocusCoord(coord);
              setIsDragging(true);
            }

            if (!isEditing()) {
              e.preventDefault();
              gridContainerRef.focus();
            }
          }}
          onMouseEnter={() => {
            const refStart = refDragStart();
            if (refStart) {
              applyFormulaRef(refStart, { row: r, col: c }, false);
              return;
            }
            if (isDragging()) setFocusCoord({ row: r, col: c });
          }}
          onDblClick={() => {
            setActivePane(pane);
            setActiveCoord({ row: r, col: c });
            startEditing();
          }}
	  onContextMenu={(e) => openCellContextMenu({ row: r, col: c }, e)}
          style={{
            "border-top": getStyle().borders.top || "1px solid #ccc",
            "border-bottom": getStyle().borders.bottom,
            "border-left": getStyle().borders.left || "1px solid #ccc",
            "border-right": getStyle().borders.right,

            outline: isSelected()
              ? "2px solid #0066cc"
              : refColorIdx() > 0
                //? `2px dashed ${REF_STYLES[refColorIdx()]!.border}`
                ? `1px dotted ${REF_STYLES[refColorIdx()]!.border}`
                : "none",
            "outline-offset": "-2px",

            background:
              refColorIdx() > 0 && !isSelected()
                ? REF_STYLES[refColorIdx()]!.bg
                : isSearchMatch() && !isSelected()
                  ? "#fff3bf"
                  : isCellInRange() && !isSelected()
                    ? "#e8f2ff"
                    : getStyle().bg,



            padding: "4px",
            height: `${rowHeights[r][0]()}px`,
            width: `${colWidths[c][0]()}px`,
            "box-sizing": "border-box",
            overflow: "hidden",
            "text-align": getStyle().align,
            "vertical-align": getStyle().vAlign,
            "white-space": getStyle().wrap ? "pre-wrap" : "nowrap",
            "word-break": getStyle().wrap ? "break-word" : "normal",
"font-family": getFontFamilyCss(getStyle().fontFamily),
            "font-weight": getStyle().bold ? "bold" : "normal",
            "font-size": `${getStyle().fontSize}px`,
            "font-style": getStyle().italic ? "italic" : "normal",
            "text-decoration":
              [
                getStyle().underline ? "underline" : "",
                getStyle().strike ? "line-through" : "",
              ]
                .filter(Boolean)
                .join(" ") || "none",
            color: getStyle().color,
          }}
        >
          {isCellEditing() ? (
            getStyle().wrap ? (
              <textarea
                ref={(el) => {
                  activeInputRef = el;
                  setTimeout(() => el.focus(), 0);
                }}
                value={getRaw()}
                onInput={(e) => {
                  setRefSpan(null);
                  setRefPreviewBounds(null);
                  setRaw(e.currentTarget.value);
                }}
                onBlur={() => {
                  if (!refDragStart()) finishEditing();
                }}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "F4") {
                    e.preventDefault();
                    toggleAbsoluteRef(e.currentTarget);
                  } else if (e.key === "Enter" && !e.altKey && !e.shiftKey) {
                    e.preventDefault();
                    finishEditing();
                    moveSelection(1, 0);
                  } else if (e.key === "Enter" && e.altKey) {
                    e.preventDefault();
                    const el = e.currentTarget;
                    const pos = el.selectionStart;
                    const val = getRaw();
                    setRaw(
                      val.slice(0, pos) + "\n" + val.slice(el.selectionEnd),
                    );
                    setTimeout(() => el.setSelectionRange(pos + 1, pos + 1), 0);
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
                ref={(el) => {
                  activeInputRef = el;
                  setTimeout(() => el.focus(), 0);
                }}
                value={getRaw()}
                onInput={(e) => {
                  setRefSpan(null);
                  setRefPreviewBounds(null);
                  setRaw(e.currentTarget.value);
                }}
                onBlur={() => {
                  if (!refDragStart()) finishEditing();
                }}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "F4") {
                    e.preventDefault();
                    toggleAbsoluteRef(e.currentTarget);
                  } else if (e.key === "Enter") {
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
	    <span>{formatCellValue(getComputed(), getStyle().numFormat)}</span>
          )}
        </td>
      </Show>
    );
  };

  // 2D仮想テーブル描画ヘルパー
  const renderVirtualTable = (
    rowRange: () => { start: number; end: number },
    colRange: () => { start: number; end: number },
    pane: "corner" | "top" | "left" | "body",
    observeResize = false,
  ) => {
    const topSpacer = () => rowOffsets()[rowRange().start];
    const bottomSpacer = () =>
      rowOffsets()[ROWS] - rowOffsets()[rowRange().end + 1];
    const leftSpacer = () => colOffsets()[colRange().start];
    const rightSpacer = () =>
      colOffsets()[COLS] - colOffsets()[colRange().end + 1];
    const visibleCols = () => indexSlice(colRange().start, colRange().end);
    const visibleRows = () => indexSlice(rowRange().start, rowRange().end);

    return (
      <table
        style={{
          "border-collapse": "collapse",
          "table-layout": "fixed",
          width: `${colOffsets()[COLS]}px`,
          "margin-top": "-1px",
          "margin-left": "-1px",
        }}
      >
        <colgroup>
          <Show when={leftSpacer() > 0}>
            <col style={{ width: `${leftSpacer()}px` }} />
          </Show>
          <For each={visibleCols()}>
            {(c) => (
              <col
                data-col-idx={c}
                ref={(el) => {
                  if (observeResize) colObserver.observe(el);
                }}
                style={{ width: `${colWidths[c][0]()}px` }}
              />
            )}
          </For>
          <Show when={rightSpacer() > 0}>
            <col style={{ width: `${rightSpacer()}px` }} />
          </Show>
        </colgroup>
        <tbody>
          <Show when={topSpacer() > 0}>
            <tr style={{ height: `${topSpacer()}px` }}>
              <td
                colSpan={
                  visibleCols().length +
                  (leftSpacer() > 0 ? 1 : 0) +
                  (rightSpacer() > 0 ? 1 : 0)
                }
              />
            </tr>
          </Show>
          <For each={visibleRows()}>
            {(r) => (
              <tr
                data-row-idx={r}
                ref={(el) => {
                  if (observeResize) rowObserver.observe(el);
                }}
                style={{ height: `${renderedRowHeights[r][0]()}px` }}
              >
                <Show when={leftSpacer() > 0}>
                  <td />
                </Show>
                <For each={visibleCols()}>{(c) => renderCell(r, c, pane)}</For>
                <Show when={rightSpacer() > 0}>
                  <td />
                </Show>
              </tr>
            )}
          </For>
          <Show when={bottomSpacer() > 0}>
            <tr style={{ height: `${bottomSpacer()}px` }}>
              <td
                colSpan={
                  visibleCols().length +
                  (leftSpacer() > 0 ? 1 : 0) +
                  (rightSpacer() > 0 ? 1 : 0)
                }
              />
            </tr>
          </Show>
        </tbody>
      </table>
    );
  };

  return (
    <div
      onMouseDown={() => {
	      setHeaderMenu(null);
	      setCellMenu(null);
      }}
      onMouseUp={() => {
        setIsDragging(false);
        setRefDragStart(null);
	setHeaderDragMode(null);
      }}
      style={
        isFullSize()
          ? {
              position: "fixed",
              inset: 0,
              "z-index": 1000,
              background: "#ffffff",
              padding: "12px",
              display: "flex",
              "flex-direction": "column",
              "box-sizing": "border-box",
              "font-family": "sans-serif",
              "user-select": "none",
	      "text-align": "left",
            }
          : {
              "font-family": "sans-serif",
              "user-select": "none",
	      "text-align": "left",
            }
      }
    >
      {/* 数式バー */}
      {/* 数式バー */}
      <div
        style={{
          display: "flex",
          "align-items": "flex-start",
          gap: "4px",
          "margin-bottom": "8px",
        }}
      >
        <button
          onClick={openGoto}
          title="指定セルへ移動 (Ctrl+G / F5)"
          style={{
            "font-weight": "bold",
            "min-width": "56px",
            height: "24px",
            cursor: "pointer",
          }}
        >
          {activeId()}
        </button>

        <textarea
          rows={formulaBarExpanded() ? 4 : 1}
          value={getRawCell(activeId())[0]()}
          onMouseDown={(e) => e.stopPropagation()}
          onFocus={(e) => {
            activeInputRef = e.currentTarget;
            if (!isEditing()) {
              setIsFormulaBarEditing(true);
              startEditing();
            }
          }}
          onInput={(e) => {
            if (!isEditing()) {
              setIsFormulaBarEditing(true);
              startEditing();
            }
            setRefSpan(null);
            setRefPreviewBounds(null);
            getRawCell(activeId())[1](e.currentTarget.value);
          }}
          onBlur={() => {
            if (!refDragStart()) finishEditing();
          }}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "F4") {
              e.preventDefault();
              toggleAbsoluteRef(e.currentTarget);
            } else if (e.key === "Enter" && !e.altKey) {
              e.preventDefault();
              finishEditing();
              moveSelection(1, 0);
            } else if (e.key === "Enter" && e.altKey) {
              e.preventDefault();
              const el = e.currentTarget;
              const pos = el.selectionStart ?? el.value.length;
              const end = el.selectionEnd ?? pos;
              const val = getRawCell(activeId())[0]();
              getRawCell(activeId())[1](
                val.slice(0, pos) + "\n" + val.slice(end),
              );
              setFormulaBarExpanded(true);
              queueMicrotask(() => el.setSelectionRange(pos + 1, pos + 1));
            } else if (e.key === "Escape") {
              e.preventDefault();
              finishEditing(true);
            }
          }}
          style={{
            width: "340px",
            height: formulaBarExpanded() ? "76px" : "24px",
            "line-height": "18px",
            padding: "2px 6px",
            "box-sizing": "border-box",
            "font-family": "monospace",
            "font-size": "13px",
            resize: "none",
            "white-space": formulaBarExpanded() ? "pre-wrap" : "nowrap",
            "overflow-x": formulaBarExpanded() ? "hidden" : "auto",
            "overflow-y": formulaBarExpanded() ? "auto" : "hidden",
          }}
        />

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setFormulaBarExpanded((prev) => !prev)}
          title={
            formulaBarExpanded()
              ? "数式バーを1行に戻す"
              : "数式バーを複数行に展開"
          }
          style={{
            width: "24px",
            height: "24px",
            padding: 0,
            cursor: "pointer",
            background: formulaBarExpanded() ? "#d0e4ff" : "#f4f4f4",
            border: "1px solid #ccc",
            "font-size": "11px",
          }}
        >
          {formulaBarExpanded() ? "▲" : "▼"}
        </button>

        <span
          style={{
            "margin-left": "8px",
            "font-size": "12px",
            color: "#666",
            "line-height": "24px",
          }}
        >
          ({ROWS}行 × {COLS}列 仮想スクロール対応)
        </span>
      </div>
      {/*----------------------------------------------------------------------------*/}

      {/* ツールバー用CSS（Tooltip・ボタンスタイル） */}
      <style>{`
        .ss-tool-btn {
          position: relative;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          height: 26px;
          min-width: 26px;
          padding: 0 5px;
          border: 1px solid #ccc;
          border-radius: 3px;
          cursor: pointer;
          color: #222;
          box-sizing: border-box;
        }
        /* filter ではなく border-color でホバー表現し、スタッキングコンテキスト生成を防ぐ */
        .ss-tool-btn:hover:not(:disabled) {
          border-color: #666;
          z-index: 200;
        }
        .ss-tool-btn:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }
        .ss-tool-btn[data-tip]:hover::after {
          content: attr(data-tip);
          position: absolute;
          top: calc(100% + 5px);
          left: 0; /* 左端ではみ出さないよう左基準に配置 */
          /*background: rgba(30, 30, 30, 0.94);*/
          background: rgba(70, 144, 255, 0.94);
          color: #fff;
          font-size: 11px;
          font-weight: normal;
          line-height: 1.3;
          padding: 4px 8px;
          border-radius: 4px;
          white-space: nowrap;
          pointer-events: none;
          z-index: 9999;
          box-shadow: 0 2px 6px rgba(0,0,0,0.25);
        }
        /* ツールバー右側のボタンは右端基準にして画面右外へのはみ出しを防ぐ */
        .ss-tool-btn[data-tip]:nth-last-child(-n+5):hover::after {
          left: auto;
          right: 0;
        }
      `}</style>

      {/* ツールバー1段目：書式設定・罫線 */}
      <div
        style={{
          display: "flex",
          gap: "4px",
          "margin-bottom": "6px",
          "align-items": "center",
          "flex-wrap": "wrap",
        }}
      >
        <ToolBtn tip="左寄せ" active={currentStyle().align === "left"} onClick={() => updateActiveStyle({ align: "left" })}>
          <Icons.AlignLeft />
        </ToolBtn>
        <ToolBtn tip="中央揃え" active={currentStyle().align === "center"} onClick={() => updateActiveStyle({ align: "center" })}>
          <Icons.AlignCenter />
        </ToolBtn>
        <ToolBtn tip="右寄せ" active={currentStyle().align === "right"} onClick={() => updateActiveStyle({ align: "right" })}>
          <Icons.AlignRight />
        </ToolBtn>

        <span style={{ color: "#ccc" }}>|</span>

        <ToolBtn tip="上揃え" active={currentStyle().vAlign === "top"} onClick={() => updateActiveStyle({ vAlign: "top" })}>
          <Icons.VAlignTop />
        </ToolBtn>
        <ToolBtn tip="上下中央" active={currentStyle().vAlign === "middle"} onClick={() => updateActiveStyle({ vAlign: "middle" })}>
          <Icons.VAlignMiddle />
        </ToolBtn>
        <ToolBtn tip="下揃え" active={currentStyle().vAlign === "bottom"} onClick={() => updateActiveStyle({ vAlign: "bottom" })}>
          <Icons.VAlignBottom />
        </ToolBtn>

        <span style={{ color: "#ccc" }}>|</span>

        <ToolBtn tip="テキストの折り返し" active={currentStyle().wrap} onClick={() => updateActiveStyle({ wrap: !currentStyle().wrap })}>
          <Icons.WrapText />
        </ToolBtn>

        <span style={{ color: "#ccc" }}>|</span>

        <ToolBtn tip="太字 (Bold)" active={currentStyle().bold} onClick={() => updateActiveStyle({ bold: !currentStyle().bold })}>
          <Icons.Bold />
        </ToolBtn>
        <ToolBtn tip="斜体 (Italic)" active={currentStyle().italic} onClick={() => updateActiveStyle({ italic: !currentStyle().italic })}>
          <Icons.Italic />
        </ToolBtn>
        <ToolBtn tip="下線 (Underline)" active={currentStyle().underline} onClick={() => updateActiveStyle({ underline: !currentStyle().underline })}>
          <Icons.Underline />
        </ToolBtn>
        <ToolBtn tip="取り消し線" active={currentStyle().strike} onClick={() => updateActiveStyle({ strike: !currentStyle().strike })}>
          <Icons.Strike />
        </ToolBtn>

        <span style={{ color: "#ccc" }}>|</span>
<div style={{ position: "relative", display: "inline-block" }} onMouseDown={(e) => e.stopPropagation()}>
  <button
    type="button"
    class="ss-tool-btn"
    data-tip="フォント設定メニュー"
    onClick={openFontMenu}
    style={{
      background: fontMenuOpen() ? "#d0e4ff" : "#f4f4f4",
      "border-color": fontMenuOpen() ? "#84b6f4" : "#ccc",
      gap: "4px",
      padding: "0 8px",
      "font-size": "12px",
    }}
  >
    <span style={{ "width" : "10px", "font-weight": "bold", "font-family": getFontFamilyCss(currentStyle().fontFamily) }}>Aa</span>
    <span style={{ "width" : "50px", "font-family": getFontFamilyCss(currentStyle().fontFamily) }}>フォント</span>
    <span style={{ "font-size": "10px" }}>{fontMenuOpen() ? "▲" : "▼"}</span>
    <span style={{ "width" : "50px" }}>{currentStyle().fontFamily }</span>
  </button>

  <Show when={fontMenuOpen()}>
    <div
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") {
          setFontMenuOpen(false);
          gridContainerRef?.focus();
        }
      }}
      style={{
        position: "absolute",
        top: "calc(100% + 4px)",
        left: 0,
        width: "280px",
        background: "#ffffff",
        border: "1px solid #999",
        "border-radius": "4px",
        "box-shadow": "0 6px 16px rgba(0, 0, 0, 0.2)",
        padding: "10px 12px",
        "z-index": 500,
        display: "flex",
        "flex-direction": "column",
        gap: "8px",
        "font-size": "12px",
        color: "#222",
      }}
    >
      <div style={{ display: "flex", "justify-content": "space-between", "align-items": "center", "font-weight": "bold" }}>
        <span>フォント設定 ({selectionStats().rangeLabel})</span>
        <button
          type="button"
          onClick={() => setFontMenuOpen(false)}
          style={{ border: "none", background: "transparent", cursor: "pointer", "font-size": "13px" }}
        >
          ✕
        </button>
      </div>

      {/* フォントファミリー */}
      <label style={{ display: "flex", "flex-direction": "column", gap: "3px" }}>
        <span style={{ color: "#555", "font-size": "11px" }}>フォントの種類</span>
        <select
          value={draftFont().fontFamily ?? "sans"}
          onChange={(e) =>
            setDraftFont((p) => ({
              ...p,
              fontFamily: e.currentTarget.value as FontFamilyType,
            }))
          }
          style={{ height: "26px", "font-size": "12px" }}
        >
          <For each={FONT_FAMILIES}>
            {(f) => <option value={f.value}>{f.label}</option>}
          </For>
        </select>
      </label>

      {/* フォントサイズ */}
      <label style={{ display: "flex", "flex-direction": "column", gap: "3px" }}>
        <span style={{ color: "#555", "font-size": "11px" }}>フォントサイズ (px)</span>
        <select
          value={draftFont().fontSize}
          onChange={(e) =>
            setDraftFont((p) => ({
              ...p,
              fontSize: Number(e.currentTarget.value),
            }))
          }
          style={{ height: "26px", "font-size": "12px" }}
        >
          <For each={[10, 11, 12, 14, 16, 18, 20, 24, 28, 32]}>
            {(size) => <option value={size}>{size}px</option>}
          </For>
        </select>
      </label>

      {/* スタイル装飾 */}
      <div style={{ display: "flex", gap: "4px" }}>
        <button
          type="button"
          onClick={() => setDraftFont((p) => ({ ...p, bold: !p.bold }))}
          style={{
            flex: 1,
            height: "26px",
            cursor: "pointer",
            "font-weight": "bold",
            background: draftFont().bold ? "#d0e4ff" : "#f4f4f4",
            border: "1px solid #ccc",
            "border-radius": "3px",
          }}
        >
          B
        </button>
        <button
          type="button"
          onClick={() => setDraftFont((p) => ({ ...p, italic: !p.italic }))}
          style={{
            flex: 1,
            height: "26px",
            cursor: "pointer",
            "font-style": "italic",
            background: draftFont().italic ? "#d0e4ff" : "#f4f4f4",
            border: "1px solid #ccc",
            "border-radius": "3px",
          }}
        >
          I
        </button>
        <button
          type="button"
          onClick={() => setDraftFont((p) => ({ ...p, underline: !p.underline }))}
          style={{
            flex: 1,
            height: "26px",
            cursor: "pointer",
            "text-decoration": "underline",
            background: draftFont().underline ? "#d0e4ff" : "#f4f4f4",
            border: "1px solid #ccc",
            "border-radius": "3px",
          }}
        >
          U
        </button>
        <button
          type="button"
          onClick={() => setDraftFont((p) => ({ ...p, strike: !p.strike }))}
          style={{
            flex: 1,
            height: "26px",
            cursor: "pointer",
            "text-decoration": "line-through",
            background: draftFont().strike ? "#d0e4ff" : "#f4f4f4",
            border: "1px solid #ccc",
            "border-radius": "3px",
          }}
        >
          S
        </button>
      </div>

      {/* 文字色・背景色 */}
      <div style={{ display: "flex", gap: "10px", "align-items": "center" }}>
        <label style={{ display: "flex", "align-items": "center", gap: "4px", flex: 1 }}>
          <span style={{ color: "#555", "font-size": "11px" }}>文字色</span>
          <input
            type="color"
            value={draftFont().color}
            onInput={(e) => {
              const color = e.currentTarget.value;
              setDraftFont((p) => ({ ...p, color }));
            }}
            style={{ width: "28px", height: "22px", padding: 0, border: "1px solid #ccc", cursor: "pointer" }}
          />
        </label>

        <label style={{ display: "flex", "align-items": "center", gap: "4px", flex: 1 }}>
          <span style={{ color: "#555", "font-size": "11px" }}>背景色</span>
          <input
            type="color"
            value={draftFont().bg}
            onInput={(e) => {
              const bg = e.currentTarget.value;
              setDraftFont((p) => ({ ...p, bg }));
            }}
            style={{ width: "28px", height: "22px", padding: 0, border: "1px solid #ccc", cursor: "pointer" }}
          />
        </label>
      </div>

      {/* プレビュー */}
      <div
        style={{
          border: "1px solid #ddd",
          "border-radius": "3px",
          padding: "8px",
          background: draftFont().bg,
          color: draftFont().color,
          "font-family": getFontFamilyCss(draftFont().fontFamily),
          "font-size": `${Math.min(draftFont().fontSize, 24)}px`,
          "font-weight": draftFont().bold ? "bold" : "normal",
          "font-style": draftFont().italic ? "italic" : "normal",
          "text-decoration":
            [
              draftFont().underline ? "underline" : "",
              draftFont().strike ? "line-through" : "",
            ]
              .filter(Boolean)
              .join(" ") || "none",
          overflow: "hidden",
          "white-space": "nowrap",
          "text-overflow": "ellipsis",
        }}
      >
        プレビュー 123 ABC あいう
      </div>

      {/* アクションボタン */}
      <div style={{ display: "flex", "justify-content": "space-between", gap: "6px", "margin-top": "2px" }}>
        <button
          type="button"
          onClick={resetDraftFont}
          style={{
            padding: "4px 8px",
            fontSize: "11px",
            background: "#f4f4f4",
            border: "1px solid #ccc",
            "border-radius": "3px",
            cursor: "pointer",
          }}
        >
          初期化
        </button>
        <div style={{ display: "flex", gap: "6px" }}>
          <button
            type="button"
            onClick={() => setFontMenuOpen(false)}
            style={{
              padding: "4px 10px",
              fontSize: "12px",
              background: "#f4f4f4",
              border: "1px solid #ccc",
              "border-radius": "3px",
              cursor: "pointer",
            }}
          >
            キャンセル
          </button>
          <button
            type="button"
            onClick={applyDraftFont}
            style={{
              padding: "4px 12px",
              fontSize: "12px",
              fontWeight: "bold",
              background: "#0066cc",
              color: "#fff",
              border: "1px solid #0055aa",
              "border-radius": "3px",
              cursor: "pointer",
            }}
          >
            適用
          </button>
        </div>
      </div>
    </div>
  </Show>
</div>

        <select
          aria-label="フォントサイズ"
          value={currentStyle().fontSize}
          onChange={(e) => updateActiveStyle({ fontSize: Number(e.currentTarget.value) })}
          style={{ height: "26px", "font-size": "12px" }}
        >
          <For each={[10, 12, 14, 16, 18, 20, 24, 28, 32]}>
            {(size) => <option value={size}>{size}px</option>}
          </For>
        </select>
        <select
          aria-label="表示形式"
          title="表示形式"
          value={currentStyle().numFormat ?? "general"}
          onChange={(e) => {
            const fmt = e.currentTarget.value as NumberFormatType;
            const autoRight = ["number", "decimal2", "currency", "usd", "percent"].includes(fmt);
            updateActiveStyle({
              numFormat: fmt,
              ...(autoRight && currentStyle().align === "left" ? { align: "right" } : {}),
            });
          }}
          style={{ height: "26px", "font-size": "12px" }}
        >
          <option value="general">標準</option>
          <option value="number">数値 (1,234)</option>
          <option value="decimal2">小数 (1,234.50)</option>
          <option value="currency">通貨 (¥1,234)</option>
          <option value="usd">ドル ($1,234.50)</option>
          <option value="percent">パーセント (%)</option>
          <option value="date_ymd">日付 (YYYY/MM/DD)</option>
          <option value="date_md">日付 (M月D日)</option>
        </select>

        <label class="ss-tool-btn" data-tip="文字色" style={{ background: "#f4f4f4", padding: "0 4px", gap: "2px" }}>
          <span style={{ "font-weight": "bold", "font-size": "12px", "border-bottom": `3px solid ${currentStyle().color}`, "line-height": "13px" }}>A</span>
          <input
            type="color"
            value={currentStyle().color}
            onInput={(e) => updateActiveStyle({ color: e.currentTarget.value })}
            style={{ width: "14px", height: "16px", padding: 0, border: "none", background: "transparent", cursor: "pointer" }}
          />
        </label>

        <label class="ss-tool-btn" data-tip="背景色 (塗りつぶし)" style={{ background: "#f4f4f4", padding: "0 4px", gap: "2px" }}>
          <span style={{ "font-size": "11px", background: currentStyle().bg, border: "1px solid #aaa", width: "12px", height: "12px", display: "inline-block" }} />
          <input
            type="color"
            value={currentStyle().bg}
            onInput={(e) => updateActiveStyle({ bg: e.currentTarget.value })}
            style={{ width: "14px", height: "16px", padding: 0, border: "none", background: "transparent", cursor: "pointer" }}
          />
        </label>

        <ToolBtn tip="背景色をクリア" onClick={() => updateActiveStyle({ bg: "#ffffff" })}>
          <Icons.Eraser />
        </ToolBtn>

        <span style={{ color: "#ccc" }}>|</span>

        <select
          aria-label="線種"
          value={borderStyle()}
          onChange={(e) => setBorderStyle(e.currentTarget.value as "solid" | "dashed" | "dotted" | "double")}
          style={{ height: "26px", "font-size": "12px" }}
        >
          <option value="solid">実線</option>
          <option value="dashed">破線</option>
          <option value="dotted">点線</option>
          <option value="double">二重線</option>
        </select>

        <select
          aria-label="線の太さ"
          value={borderWidth()}
          onChange={(e) => setBorderWidth(e.currentTarget.value as "1px" | "2px" | "3px")}
          style={{ height: "26px", "font-size": "12px" }}
        >
          <option value="1px">細</option>
          <option value="2px">中</option>
          <option value="3px">太</option>
        </select>

        <label class="ss-tool-btn" data-tip="罫線の色" style={{ background: "#f4f4f4", padding: "0 3px" }}>
          <input
            type="color"
            value={borderColor()}
            onInput={(e) => setBorderColor(e.currentTarget.value)}
            style={{ width: "18px", height: "18px", padding: 0, border: "none", background: "transparent", cursor: "pointer" }}
          />
        </label>

        <ToolBtn tip="格子" onClick={() => applyBorders("all", buildBorderCss())}><Icons.BorderAll /></ToolBtn>
        <ToolBtn tip="外枠" onClick={() => applyBorders("outer", buildBorderCss())}><Icons.BorderOuter /></ToolBtn>
        <ToolBtn tip="上罫線" onClick={() => applyBorders("top", buildBorderCss())}><Icons.BorderTop /></ToolBtn>
        <ToolBtn tip="下罫線" onClick={() => applyBorders("bottom", buildBorderCss())}><Icons.BorderBottom /></ToolBtn>
        <ToolBtn tip="左罫線" onClick={() => applyBorders("left", buildBorderCss())}><Icons.BorderLeft /></ToolBtn>
        <ToolBtn tip="右罫線" onClick={() => applyBorders("right", buildBorderCss())}><Icons.BorderRight /></ToolBtn>
        <ToolBtn tip="罫線クリア" onClick={() => applyBorders("none")}><Icons.BorderNone /></ToolBtn>
      </div>

      {/* ツールバー2段目：操作・分割・固定・検索・履歴・入出力 */}
      <div
        style={{
          display: "flex",
          gap: "4px",
          "margin-bottom": "8px",
          "align-items": "center",
          "flex-wrap": "wrap",
        }}
      >
        <ToolBtn tip="選択範囲を結合" onClick={mergeSelection}><Icons.Merge /></ToolBtn>
        <ToolBtn tip="結合解除" onClick={() => mergeCells(1, 1)}><Icons.Unmerge /></ToolBtn>

        <span style={{ color: "#ccc" }}>|</span>

        <ToolBtn tip="上に行を挿入" onClick={insertRowAbove}><Icons.RowInsert /></ToolBtn>
        <ToolBtn tip="現在の行を削除" onClick={deleteCurrentRow}><Icons.RowDelete /></ToolBtn>
        <ToolBtn tip="左に列を挿入" onClick={insertColLeft}><Icons.ColInsert /></ToolBtn>
        <ToolBtn tip="現在の列を削除" onClick={deleteCurrentCol}><Icons.ColDelete /></ToolBtn>

        <span style={{ color: "#ccc" }}>|</span>

        <ToolBtn tip={splitX() > 0 && splitY() > 0 ? "4分割解除" : "4分割"} active={splitX() > 0 && splitY() > 0} onClick={toggleSplit}>
          <Icons.Split4 />
        </ToolBtn>
        <ToolBtn tip={splitX() > 0 ? "縦分割解除" : "縦分割"} active={splitX() > 0} onClick={toggleSplitX}>
          <Icons.SplitX />
        </ToolBtn>
        <ToolBtn tip={splitY() > 0 ? "横分割解除" : "横分割"} active={splitY() > 0} onClick={toggleSplitY}>
          <Icons.SplitY />
        </ToolBtn>
        <ToolBtn tip={splitX() > 0 || splitY() > 0 ? "分割解除" : "選択位置で分割"} active={splitX() > 0 || splitY() > 0} onClick={toggleSplitAtActive}>
          <Icons.SplitActive />
        </ToolBtn>

        <span style={{ color: "#ccc" }}>|</span>

        <ToolBtn
          tip={freezeRows() > 0 || freezeCols() > 0 ? "ウィンドウ枠固定解除" : "選択位置で枠固定"}
          active={freezeRows() > 0 || freezeCols() > 0}
          onClick={() => {
            setSplitX(0);
            setSplitY(0);
            setActivePane("body");
            if (freezeRows() > 0 || freezeCols() > 0) {
              setFreezeRows(0);
              setFreezeCols(0);
            } else {
              const { row, col } = activeCoord();
              setFreezeRows(row === 0 && col === 0 ? 1 : row);
              setFreezeCols(row === 0 && col === 0 ? 1 : col);
            }
            gridContainerRef.focus();
          }}
        >
          <Icons.FreezeActive />
        </ToolBtn>
        <ToolBtn
          tip="先頭行を固定"
          active={freezeRows() === 1 && freezeCols() === 0}
          onClick={() => {
            setSplitX(0);
            setSplitY(0);
            setActivePane("body");
            setFreezeRows(freezeRows() === 1 && freezeCols() === 0 ? 0 : 1);
            setFreezeCols(0);
            gridContainerRef.focus();
          }}
        >
          <Icons.FreezeRow />
        </ToolBtn>
        <ToolBtn
          tip="先頭列を固定"
          active={freezeCols() === 1 && freezeRows() === 0}
          onClick={() => {
            setSplitX(0);
            setSplitY(0);
            setActivePane("body");
            setFreezeRows(0);
            setFreezeCols(freezeCols() === 1 && freezeRows() === 0 ? 0 : 1);
            gridContainerRef.focus();
          }}
        >
          <Icons.FreezeCol />
        </ToolBtn>

        <span style={{ color: "#ccc" }}>|</span>

        <ToolBtn tip="検索・置換 (Ctrl+F)" active={searchOpen()} onClick={openSearch}>
          <Icons.Search />
        </ToolBtn>
        <ToolBtn tip="指定セルへジャンプ (Ctrl+G)" active={gotoOpen()} onClick={openGoto}>
          <Icons.Goto />
        </ToolBtn>

        <span style={{ color: "#ccc" }}>|</span>

        <ToolBtn tip="元に戻す (Ctrl+Z)" disabled={undoStack().length === 0} badge={undoStack().length || undefined} onClick={undo}>
          <Icons.Undo />
        </ToolBtn>
        <ToolBtn tip="やり直し (Ctrl+Y)" disabled={redoStack().length === 0} badge={redoStack().length || undefined} onClick={redo}>
          <Icons.Redo />
        </ToolBtn>

        <span style={{ color: "#ccc" }}>|</span>

        <ToolBtn tip="JSON形式で保存" onClick={exportJson}>
          <Icons.ExportFile /><span style={{ "font-size": "10px", "margin-left": "2px" }}>JSON</span>
        </ToolBtn>
        <label class="ss-tool-btn" data-tip="JSONファイルを読込" style={{ background: "#f4f4f4" }}>
          <Icons.ImportFile /><span style={{ "font-size": "10px", "margin-left": "2px" }}>JSON</span>
          <input type="file" accept=".json,application/json" onChange={importJson} style={{ display: "none" }} />
        </label>

        <span style={{ color: "#ccc" }}>|</span>

        <ToolBtn tip="CSV形式で保存 (UTF-8 BOM付)" onClick={exportCsv}>
          <Icons.ExportFile /><span style={{ "font-size": "10px", "margin-left": "2px" }}>CSV</span>
        </ToolBtn>
        <label class="ss-tool-btn" data-tip="選択セルを起点にCSV読込" style={{ background: "#f4f4f4" }}>
          <Icons.ImportFile /><span style={{ "font-size": "10px", "margin-left": "2px" }}>CSV</span>
          <input type="file" accept=".csv,text/csv" onChange={importCsv} style={{ display: "none" }} />
        </label>

        <span style={{ color: "#ccc" }}>|</span>

        <ToolBtn
          tip={isFullSize() ? "通常サイズに戻す (650×360)" : "100%サイズ表示"}
          active={isFullSize()}
          onClick={toggleFullSize}
        >
          {isFullSize() ? <Icons.Minimize /> : <Icons.Maximize />}
        </ToolBtn>
      </div>

      {/*----------------------------------------------------------------------------*/}

      {/* 4分割オーバーレイ＋2D仮想スクロール スプレッドシート本体 */}
      <div
        style={{
          position: "relative",
          width: isFullSize() ? "100%" : `${VIEWPORT_W}px`,
          height: isFullSize() ? "auto" : `${VIEWPORT_H}px`,
          flex: isFullSize() ? 1 : "none",
          "min-height": 0,
          border: "1px solid #999",
          overflow: "hidden",
        }}

      >
        <style>{`
          .no-scrollbar::-webkit-scrollbar { display: none; }
          .no-x-scrollbar::-webkit-scrollbar:horizontal { height: 0px; display: none; }
        `}</style>

        <Show when={searchOpen()}>
          <div
            onMouseDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Escape") {
                setSearchOpen(false);
                gridContainerRef.focus();
              }
            }}
            style={{
              position: "absolute",
              top: "28px",
              right: "16px",
              "z-index": 30,
              background: "#fff",
              border: "1px solid #999",
              "box-shadow": "0 4px 12px rgba(0,0,0,0.18)",
              padding: "8px 10px",
              display: "flex",
              "flex-direction": "column",
              gap: "6px",
              "font-size": "12px",
              "border-radius": "4px",
            }}
          >
            {/* 1行目：検索入力・件数・前へ/次へ・閉じる */}
            <div style={{ display: "flex", "align-items": "center", gap: "4px" }}>
              <input
                ref={searchInputRef}
                type="text"
                placeholder="検索..."
                value={searchQuery()}
                onInput={(e) => {
                  setSearchQuery(e.currentTarget.value);
                  setMatchIndex(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    jumpToMatch(e.shiftKey ? -1 : 1);
                  }
                }}
                style={{ width: "140px", padding: "2px 4px" }}
              />
              <span style={{ "min-width": "52px", "text-align": "center", color: "#555" }}>
                {searchMatches().length === 0
                  ? "0 / 0"
                  : `${Math.min(matchIndex() + 1, searchMatches().length)} / ${searchMatches().length}`}
              </span>
              <button onClick={() => jumpToMatch(-1)} title="前へ (Shift+Enter)">
                ▲
              </button>
              <button onClick={() => jumpToMatch(1)} title="次へ (Enter)">
                ▼
              </button>
              <button
                onClick={() => {
                  setSearchOpen(false);
                  gridContainerRef.focus();
                }}
                title="閉じる (Esc)"
              >
                ✕
              </button>
            </div>
            {/* 2行目：置換入力・単一置換・すべて置換 */}
            <div style={{ display: "flex", "align-items": "center", gap: "4px" }}>
              <input
                type="text"
                placeholder="置換後の文字列..."
                value={replaceText()}
                onInput={(e) => setReplaceText(e.currentTarget.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    replaceCurrent();
                  }
                }}
                style={{ width: "140px", padding: "2px 4px" }}
              />
              <button onClick={replaceCurrent}>置換</button>
              <button onClick={replaceAll}>すべて置換</button>
            </div>

            {/* 3行目：検索オプション */}
            <div style={{ display: "flex", "align-items": "center", gap: "10px", color: "#444" }}>
              <label style={{ display: "flex", "align-items": "center", gap: "3px", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={matchCase()}
                  onChange={(e) => {
                    setMatchCase(e.currentTarget.checked);
                    setMatchIndex(0);
                  }}
                />
                大文字・小文字を区別
              </label>
              <label style={{ display: "flex", "align-items": "center", gap: "3px", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={searchInFormulas()}
                  onChange={(e) => {
                    setSearchInFormulas(e.currentTarget.checked);
                    setMatchIndex(0);
                  }}
                />
                数式内も検索
              </label>
            </div>
          </div>
        </Show>

        {/* セル内右クリックメニュー */}
        <Show when={cellMenu()}>
          {(menu) => {
            const itemStyle = {
              "text-align": "left" as const,
              padding: "5px 12px",
              border: "none",
              background: "transparent",
              cursor: "pointer",
              "font-size": "12px",
            };
            return (
              <div
                onMouseDown={(e) => e.stopPropagation()}
                style={{
                  position: "absolute",
                  top: `${menu().y}px`,
                  left: `${menu().x}px`,
                  "z-index": 40,
                  background: "#fff",
                  border: "1px solid #999",
                  "box-shadow": "0 4px 12px rgba(0,0,0,0.2)",
                  "border-radius": "4px",
                  padding: "4px 0",
                  "min-width": "165px",
                  display: "flex",
                  "flex-direction": "column",
                }}
              >
                <button
                  style={itemStyle}
                  onClick={() => {
                    cutSelection();
                    setCellMenu(null);
                    gridContainerRef.focus();
                  }}
                >
                  切り取り (Ctrl+X)
                </button>
                <button
                  style={itemStyle}
                  onClick={() => {
                    copySelection();
                    setCellMenu(null);
                    gridContainerRef.focus();
                  }}
                >
                  コピー (Ctrl+C)
                </button>
                <button
                  style={itemStyle}
                  onClick={() => {
                    pasteSelection(false);
                    setCellMenu(null);
                    gridContainerRef.focus();
                  }}
                >
                  貼り付け (Ctrl+V)
                </button>
                <button
                  style={itemStyle}
                  onClick={() => {
                    pasteSelection(true);
                    setCellMenu(null);
                    gridContainerRef.focus();
                  }}
                >
                  書式も含めて貼り付け
                </button>
                <hr style={{ margin: "4px 0", border: "none", "border-top": "1px solid #eee" }} />

                <button
                  style={itemStyle}
                  onClick={() => {
                    clearSelectionValues();
                    setCellMenu(null);
                    gridContainerRef.focus();
                  }}
                >
                  値をクリア (Delete)
                </button>
                <button
                  style={itemStyle}
                  onClick={() => {
                    clearSelectionStyles();
                    setCellMenu(null);
                    gridContainerRef.focus();
                  }}
                >
                  書式をクリア
                </button>

                <hr style={{ margin: "4px 0", border: "none", "border-top": "1px solid #eee" }} />

                <button
                  style={itemStyle}
                  onClick={() => {
                    insertRowAbove();
                    setCellMenu(null);
                  }}
                >
                  上に行を挿入
                </button>
                <button
                  style={itemStyle}
                  onClick={() => {
                    insertColLeft();
                    setCellMenu(null);
                  }}
                >
                  左に列を挿入
                </button>
                <button
                  style={{ ...itemStyle, color: "#d93025" }}
                  onClick={() => {
                    deleteCurrentRow();
                    setCellMenu(null);
                  }}
                >
                  行を削除
                </button>
                <button
                  style={{ ...itemStyle, color: "#d93025" }}
                  onClick={() => {
                    deleteCurrentCol();
                    setCellMenu(null);
                  }}
                >
                  列を削除
                </button>
              </div>
            );
          }}
        </Show>

        <Show when={gotoOpen()}>
          <div
            onMouseDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Escape") {
                setGotoOpen(false);
                gridContainerRef.focus();
              }
            }}
            style={{
              position: "absolute",
              top: "28px",
              left: "52px",
              "z-index": 30,
              background: "#fff",
              border: "1px solid #999",
              "box-shadow": "0 4px 12px rgba(0,0,0,0.18)",
              padding: "10px 12px",
              display: "flex",
              "flex-direction": "column",
              gap: "6px",
              "font-size": "12px",
              "border-radius": "4px",
            }}
          >
            <div style={{ "font-weight": "bold", color: "#333" }}>
              指定セルへジャンプ (Ctrl+G / F5)
            </div>

            <div style={{ display: "flex", "align-items": "center", gap: "6px" }}>
              <input
                ref={gotoInputRef}
                type="text"
                placeholder="例: AA500 または A1:C10"
                value={gotoTarget()}
                onInput={(e) => {
                  setGotoTarget(e.currentTarget.value);
                  setGotoError("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    executeGoto();
                  }
                }}
                style={{ width: "170px", padding: "3px 6px" }}
              />
              <button onClick={executeGoto}>移動</button>
              <button
                onClick={() => {
                  setGotoOpen(false);
                  gridContainerRef.focus();
                }}
                title="閉じる (Esc)"
              >
                ✕
              </button>
            </div>

            <Show when={gotoError()}>
              <div style={{ color: "#d93025", "font-size": "11px" }}>
                {gotoError()}
              </div>
            </Show>
          </div>
        </Show>

        {/* 行番号・列ヘッダー右クリックメニュー */}
        <Show when={headerMenu()}>
          {(menu) => (
            <div
              onMouseDown={(e) => e.stopPropagation()}
              style={{
                position: "absolute",
                top: `${menu().y}px`,
                left: `${menu().x}px`,
                "z-index": 40,
                background: "#fff",
                border: "1px solid #999",
                "box-shadow": "0 4px 12px rgba(0,0,0,0.2)",
                "border-radius": "4px",
                padding: "4px 0",
                "min-width": "140px",
                "font-size": "12px",
                display: "flex",
                "flex-direction": "column",
              }}
            >
              <div
                style={{
                  padding: "4px 12px",
                  color: "#666",
                  "border-bottom": "1px solid #eee",
                  "font-weight": "bold",
                }}
              >
                {menu().type === "row"
                  ? `${menu().index + 1} 行目`
                  : `${colToLetters(menu().index)} 列`}
              </div>

              <button
                onClick={() => {
                  shiftSheetAxis(menu().type, menu().index, 1);
                  setHeaderMenu(null);
                }}
                style={{
                  "text-align": "left",
                  padding: "6px 12px",
                  border: "none",
                  background: "transparent",
                  cursor: "pointer",
                }}
              >
                {menu().type === "row" ? "上に1行挿入" : "左に1列挿入"}
              </button>

              <button
                onClick={() => {
                  shiftSheetAxis(menu().type, menu().index + 1, 1);
                  setHeaderMenu(null);
                }}
                style={{
                  "text-align": "left",
                  padding: "6px 12px",
                  border: "none",
                  background: "transparent",
                  cursor: "pointer",
                }}
              >
                {menu().type === "row" ? "下に1行挿入" : "右に1列挿入"}
              </button>

              <button
                onClick={() => {
                  shiftSheetAxis(menu().type, menu().index, -1);
                  setHeaderMenu(null);
                }}
                style={{
                  "text-align": "left",
                  padding: "6px 12px",
                  border: "none",
                  background: "transparent",
                  color: "#d93025",
                  cursor: "pointer",
                }}
              >
                {menu().type === "row" ? "この行を削除" : "この列を削除"}
              </button>
            </div>
          )}
        </Show>

	
        {/* 水平スプリットノブ（右上端） */}
        <Show when={splitY() > 0}>
          <div
            title="ドラッグして上下に分割（ダブルクリックで解除）"
            onMouseDown={startHorizontalSplitDrag}
            onDblClick={() => {
              setSplitY(0);
              if (splitX() === 0) setActivePane("body");
            }}
            style={{
              position: "absolute",
              top: `${COL_HEADER_H + splitY()}px`,
              right: "0px",
              width: "18px",
              height: "2px",
              background: "#ccc",
              "border-top": "2px solid #aaa",
              "border-bottom": "2px solid #aaa",
              cursor: "row-resize",
              "z-index": 20,
              transform: "translateY(-50%)",
            }}
          />
        </Show>

        {/* 垂直スプリットノブ（左下端） */}
        <Show when={splitX() > 0}>
          <div
            title="ドラッグして左右に分割（ダブルクリックで解除）"
            onMouseDown={startVerticalSplitDrag}
            onDblClick={() => {
              setSplitX(0);
              if (splitY() === 0) setActivePane("body");
            }}
            style={{
              position: "absolute",
              left: `${ROW_HEADER_W + splitX()}px`,
              bottom: "0px",
              width: "2px",
              height: "18px",
              background: "#ccc",
              "border-left": "2px solid #aaa",
              "border-right": "2px solid #aaa",
              cursor: "col-resize",
              "z-index": 20,
              transform: "translateX(-50%)",
            }}
          />
        </Show>

        {/* 水平スプリットバー */}
        <Show when={splitY() > 0}>
          <div
            onMouseDown={startHorizontalSplitDrag}
            onDblClick={() => {
              setSplitY(0);
              if (splitX() === 0) setActivePane("body");
            }}
            style={{
              position: "absolute",
              top: `${COL_HEADER_H + splitY()}px`,
              left: 0,
              right: 0,
              height: "2px",
              background: "#ccc",
              "border-top": "1px solid #aaa",
              "border-bottom": "1px solid #aaa",
              cursor: "row-resize",
              "z-index": 15,
              transform: "translateY(-50%)",
            }}
          />
        </Show>

        {/* 垂直スプリットバー */}
        <Show when={splitX() > 0}>
          <div
            onMouseDown={startVerticalSplitDrag}
            onDblClick={() => {
              setSplitX(0);
              if (splitY() === 0) setActivePane("body");
            }}
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: `${ROW_HEADER_W + splitX()}px`,
              width: "2px",
              background: "#ccc",
              "border-left": "1px solid #aaa",
              "border-right": "1px solid #aaa",
              cursor: "col-resize",
              "z-index": 15,
              transform: "translateX(-50%)",
            }}
          />
        </Show>

        {/* 1. 左上の固定コーナー */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: `${ROW_HEADER_W}px`,
            height: `${COL_HEADER_H}px`,
            background: "#f4f4f4",
            "border-right": "1px solid #ccc",
            "border-bottom": "1px solid #ccc",
            "box-sizing": "border-box",
            "z-index": 6,
          }}
        />

        {/* 2-A. 固定・分割の左列ヘッダーオーバーレイ */}
        <Show when={freezeCols() > 0 || splitX() > 0}>
          <div
            ref={topColHeaderRef}
            style={{
              position: "absolute",
              top: 0,
              left: `${ROW_HEADER_W}px`,
              width: `${activeLeftWidth()}px`,
              height: `${COL_HEADER_H}px`,
              overflow: "hidden",
              background: "#e8ecf2",
              "border-bottom": "1px solid #ccc",
              "box-sizing": "border-box",
              "z-index": 6,
            }}
          >
            <div
              style={{
                display: "flex",
                width: `${colOffsets()[splitX() > 0 ? COLS : freezeCols()]}px`,
                height: "100%",
              }}
            >
              <div
                style={{
                  width: `${colOffsets()[visibleLeftCols().start]}px`,
                  "flex-shrink": 0,
                }}
              />
              <For
                each={indexSlice(
                  visibleLeftCols().start,
                  visibleLeftCols().end,
                )}
              >
                {(c) => (

                  <div
                    onMouseDown={(e) => {
                      if (e.button !== 0) return;
                      e.preventDefault();
                      selectEntireCol(c, e.shiftKey);
                      if (!e.shiftKey) setHeaderDragMode("col");
                    }}
                    onMouseEnter={() => {
                      if (headerDragMode() === "col") {
                        setFocusCoord({ row: ROWS - 1, col: c });
                      }
                    }}
                    onContextMenu={(e) => openHeaderContextMenu("col", c, e)}
                    style={{
                      position: "relative",
                      width: `${renderedColWidths[c][0]()}px`,
                      height: "100%",
                      "border-right":
                        splitX() === 0 && c === freezeCols() - 1
                          ? "2px solid #888"
                          : "1px solid #ccc",
                      background:
                        c >= selectionBounds().minCol && c <= selectionBounds().maxCol
                          ? "#d0e4ff"
                          : splitX() === 0 && c < freezeCols()
                            ? "#e8ecf2"
                            : "transparent",
                      "box-sizing": "border-box",
                      display: "flex",
                      "align-items": "center",
                      "justify-content": "center",
                      "font-weight": "bold",
                      "font-size": "13px",
                      "flex-shrink": 0,
                      cursor: "pointer",
                    }}
                  >


                    {colToLetters(c)}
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
                  </div>
                )}
              </For>
            </div>
          </div>
        </Show>

        {/* 2. 上部のメイン列ヘッダー（A, B, ..., AA...） */}
        <div
          ref={colHeaderRef}
          style={{
            position: "absolute",
            top: 0,
            left: `${ROW_HEADER_W}px`,
            right: 0,
            height: `${COL_HEADER_H}px`,
            overflow: "hidden",
            background: "#f4f4f4",
            "border-bottom": "1px solid #ccc",
            "box-sizing": "border-box",
            "z-index": 5,
          }}
        >
          <div
            style={{
              display: "flex",
              width: `${colOffsets()[COLS] + 20}px`,
              height: "100%",
            }}
          >
            <div
              style={{
                width: `${colOffsets()[visibleBodyCols().start]}px`,
                "flex-shrink": 0,
              }}
            />


            <For
              each={indexSlice(visibleBodyCols().start, visibleBodyCols().end)}
            >
              {(c) => (
                <div
                  onMouseDown={(e) => {
                    if (e.button !== 0) return;
                    e.preventDefault();
                    selectEntireCol(c, e.shiftKey);
                    if (!e.shiftKey) setHeaderDragMode("col");
                  }}
                  onMouseEnter={() => {
                    if (headerDragMode() === "col") {
                      setFocusCoord({ row: ROWS - 1, col: c });
                    }
                  }}
                  onContextMenu={(e) => openHeaderContextMenu("col", c, e)}
                  style={{
                    position: "relative",
                    width: `${renderedColWidths[c][0]()}px`,
                    height: "100%",
                    "border-right":
                      splitX() === 0 && c === freezeCols() - 1
                        ? "2px solid #888"
                        : "1px solid #ccc",
                    background:
                      c >= selectionBounds().minCol && c <= selectionBounds().maxCol
                        ? "#d0e4ff"
                        : splitX() === 0 && c < freezeCols()
                          ? "#e8ecf2"
                          : "transparent",
                    "box-sizing": "border-box",
                    display: "flex",
                    "align-items": "center",
                    "justify-content": "center",
                    "font-weight": "bold",
                    "font-size": "13px",
                    "flex-shrink": 0,
                    cursor: "pointer",
                  }}
                >
                  {colToLetters(c)}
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
                </div>
              )}
            </For>

          </div>
        </div>

        {/* 3-A. 固定・分割の上行ヘッダーオーバーレイ */}
        <Show when={freezeRows() > 0 || splitY() > 0}>
          <div
            ref={leftRowHeaderRef}
            style={{
              position: "absolute",
              top: `${COL_HEADER_H}px`,
              left: 0,
              width: `${ROW_HEADER_W}px`,
              height: `${activeTopHeight()}px`,
              overflow: "hidden",
              background: "#e8ecf2",
              "border-right": "1px solid #ccc",
              "box-sizing": "border-box",
              "z-index": 6,
            }}
          >
            <div
              style={{
                width: "100%",
                height: `${rowOffsets()[splitY() > 0 ? ROWS : freezeRows()]}px`,
              }}
            >
              <div
                style={{ height: `${rowOffsets()[visibleTopRows().start]}px` }}
              />
              <For
                each={indexSlice(visibleTopRows().start, visibleTopRows().end)}
              >
                {(r) => (

                  <div
                    onMouseDown={(e) => {
                      if (e.button !== 0) return;
                      e.preventDefault();
                      selectEntireRow(r, e.shiftKey);
                      if (!e.shiftKey) setHeaderDragMode("row");
                    }}
                    onMouseEnter={() => {
                      if (headerDragMode() === "row") {
                        setFocusCoord({ row: r, col: COLS - 1 });
                      }
                    }}
                    onContextMenu={(e) => openHeaderContextMenu("row", r, e)}
                    style={{
                      position: "relative",
                      width: "100%",
                      height: `${renderedRowHeights[r][0]()}px`,
                      "border-bottom":
                        splitY() === 0 && r === freezeRows() - 1
                          ? "2px solid #888"
                          : "1px solid #ccc",
                      background:
                        r >= selectionBounds().minRow && r <= selectionBounds().maxRow
                          ? "#d0e4ff"
                          : splitY() === 0 && r < freezeRows()
                            ? "#e8ecf2"
                            : "transparent",
                      "box-sizing": "border-box",
                      display: "flex",
                      "align-items": "center",
                      "justify-content": "center",
                      "font-size": "13px",
                      cursor: "pointer",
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
                  </div>
                )}
              </For>
            </div>
          </div>
        </Show>

        {/* 3. 左部のメイン行番号オーバーレイ（1, 2, 3...） */}
        <div
          ref={rowHeaderRef}
          style={{
            position: "absolute",
            top: `${COL_HEADER_H}px`,
            left: 0,
            bottom: 0,
            width: `${ROW_HEADER_W}px`,
            overflow: "hidden",
            background: "#f4f4f4",
            "border-right": "1px solid #ccc",
            "box-sizing": "border-box",
            "z-index": 5,
          }}
        >
          <div
            style={{
              width: "100%",
              height: `${rowOffsets()[ROWS] + 20}px`,
            }}
          >
            <div
              style={{ height: `${rowOffsets()[visibleBodyRows().start]}px` }}
            />
            <For
              each={indexSlice(visibleBodyRows().start, visibleBodyRows().end)}
            >
              {(r) => (
                <div
                  onMouseDown={(e) => {
                    if (e.button !== 0) return;
                    e.preventDefault();
                    selectEntireRow(r, e.shiftKey);
                    if (!e.shiftKey) setHeaderDragMode("row");
                  }}
                  onMouseEnter={() => {
                    if (headerDragMode() === "row") {
                      setFocusCoord({ row: r, col: COLS - 1 });
                    }
                  }}
                  onContextMenu={(e) => openHeaderContextMenu("row", r, e)}
                  style={{
                    position: "relative",
                    width: "100%",
                    height: `${renderedRowHeights[r][0]()}px`,
                    "border-bottom":
                      splitY() === 0 && r === freezeRows() - 1
                        ? "2px solid #888"
                        : "1px solid #ccc",
                    background:
                      r >= selectionBounds().minRow && r <= selectionBounds().maxRow
                        ? "#d0e4ff"
                        : splitY() === 0 && r < freezeRows()
                          ? "#e8ecf2"
                          : "transparent",
                    "box-sizing": "border-box",
                    display: "flex",
                    "align-items": "center",
                    "justify-content": "center",
                    "font-size": "13px",
                    cursor: "pointer",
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
                </div>
              )}
            </For>

          </div>
        </div>

        {/* 4-A. 左上コーナーオーバーレイ（行・列ともに固定またはスプリット） */}
        <Show
          when={
            (freezeRows() > 0 || splitY() > 0) &&
            (freezeCols() > 0 || splitX() > 0)
          }
        >
          <div
            class="no-scrollbar"
            ref={cornerSplitRef}
            onKeyDown={handleGridKeyDown}
            onScroll={() => syncScroll("corner")}
            onWheel={(e) => handlePaneWheel("corner", e)}
            style={{
              position: "absolute",
              top: `${COL_HEADER_H}px`,
              left: `${ROW_HEADER_W}px`,
              width: `${activeLeftWidth()}px`,
              height: `${activeTopHeight()}px`,
              overflow: "hidden",
	      "overflow-anchor": "none",
              "border-right": splitX() > 0 ? "none" : "2px solid #888",
              "border-bottom": splitY() > 0 ? "none" : "2px solid #888",
              "box-sizing": "border-box",
              "z-index": 4,
              background: "#fff",
            }}
          >
            {renderVirtualTable(visibleTopRows, visibleLeftCols, "corner")}
          </div>
        </Show>

        {/* 4-B. 上部オーバーレイ（固定行または水平スプリット上側） */}
        <Show when={freezeRows() > 0 || splitY() > 0}>
          <div
            class="no-x-scrollbar"
            ref={topFreezeRef}
            onKeyDown={handleGridKeyDown}
            onScroll={() => syncScroll("top")}
            onWheel={(e) => handlePaneWheel("top", e)}
            style={{
              position: "absolute",
              top: `${COL_HEADER_H}px`,
              left: `${ROW_HEADER_W}px`,
              right: 0,
              height: `${activeTopHeight()}px`,
              "overflow-x": "hidden",
              "overflow-y": splitY() > 0 ? "auto" : "hidden",
	       "overflow-anchor": "none",
              "border-bottom": splitY() > 0 ? "none" : "2px solid #888",
              "box-sizing": "border-box",
              "z-index": 3,
              background: "#fff",
            }}
          >
            {renderVirtualTable(visibleTopRows, visibleBodyCols, "top")}
          </div>
        </Show>

        {/* 4-C. 左部オーバーレイ（固定列または垂直スプリット左側） */}
        <Show when={freezeCols() > 0 || splitX() > 0}>
          <div
            ref={leftFreezeRef}
            onKeyDown={handleGridKeyDown}
            onScroll={() => syncScroll("left")}
            onWheel={(e) => handlePaneWheel("left", e)}
            style={{
              position: "absolute",
              top: `${COL_HEADER_H}px`,
              left: `${ROW_HEADER_W}px`,
              bottom: 0,
              width: `${activeLeftWidth()}px`,
              "overflow-x": splitX() > 0 ? "auto" : "hidden",
              "overflow-y": "hidden",
                "overflow-anchor": "none",
              "border-right": splitX() > 0 ? "none" : "2px solid #888",
              "box-sizing": "border-box",
              "z-index": 3,
              background: "#fff",
            }}
          >
            {renderVirtualTable(visibleBodyRows, visibleLeftCols, "left")}
          </div>
        </Show>

        {/* 4. データグリッド本体（スクロール領域・キーボード受付） */}
        <div
         ref={(el) => {
            gridContainerRef = el;
            viewportObserver.observe(el);
          }}
          tabIndex={0}
          onKeyDown={handleGridKeyDown}
          onScroll={() => syncScroll("body")}
          style={{
            position: "absolute",
            top: `${COL_HEADER_H}px`,
            left: `${ROW_HEADER_W}px`,
            right: 0,
            bottom: 0,
            overflow: "auto",
	    "overflow-anchor": "none",
            outline: "none",
          }}
        >
          {renderVirtualTable(visibleBodyRows, visibleBodyCols, "body", true)}
        </div>
      </div>


      {/* ステータスバー */}
      <div
        style={{
          display: "flex",
          "justify-content": "space-between",
          "align-items": "center",
          width: isFullSize() ? "100%" : `${VIEWPORT_W}px`,
          height: "24px",
          padding: "0 10px",
          background: "#f4f4f4",
          border: "1px solid #999",
          "border-top": "none",
          "box-sizing": "border-box",
          "font-size": "11px",
          color: "#333",
          "flex-shrink": 0,
        }}
      >
        {/* 左側：選択範囲と状態 */}
        <div style={{ display: "flex", gap: "12px", "align-items": "center" }}>
          <span>選択: <strong>{selectionStats().rangeLabel}</strong></span>
	  {/*
          <Show when={isEditing()}>
            <span style={{ color: "#0066cc", "font-weight": "bold" }}>● 編集中</span>
          </Show>
	  */}
        </div>

        {/* 右側：集計結果（数値が1つ以上ある場合のみ合計・平均などを表示） */}
	<Show when={selectionStats().isMulti}>
        <div style={{ display: "flex", gap: "12px", "align-items": "center" }}>
          <Show when={selectionStats().overflow}>
            <span style={{ color: "#888" }}>範囲が大きすぎます</span>
          </Show>
          <Show when={!selectionStats().overflow && selectionStats().count > 0}>
            <span>データの個数: <strong>{selectionStats().count}</strong></span>
          </Show>
          <Show when={!selectionStats().overflow && selectionStats().numCount > 0}>
            <span>数値の個数: <strong>{selectionStats().numCount}</strong></span>
	    {/*
            <span>平均: <strong>{selectionStats().avg.toLocaleString()}</strong></span>
            <span>最小: <strong>{selectionStats().min.toLocaleString()}</strong></span>
            <span>最大: <strong>{selectionStats().max.toLocaleString()}</strong></span>
	    */}
            <span>合計: <strong>{selectionStats().sum.toLocaleString()}</strong></span>
          </Show>
        </div>
	</Show>
      </div>

    </div>
  );
}
