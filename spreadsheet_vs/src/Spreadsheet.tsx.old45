//import { createSignal, createMemo, createEffect, For, Show } from "solid-js";
import { createSignal, createMemo, createEffect, createProjection, For, Show } from "solid-js";
import { onCleanup } from "solid-js";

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

/*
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
*/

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
const toCellId = ({ row, col }: Coord) =>
  `${colToLetters(col)}${row + 1}`;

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
  //const COLS = 20;
  const COLS = 50;

  // グリッドコンテナの参照（フォーカス復帰・スクロール同期用）
  let gridContainerRef!: HTMLDivElement;
  let colHeaderRef!: HTMLDivElement;
  let rowHeaderRef!: HTMLDivElement;
  /*
  const handleGridScroll = () => {
    if (colHeaderRef) colHeaderRef.scrollLeft = gridContainerRef.scrollLeft;
    if (rowHeaderRef) rowHeaderRef.scrollTop = gridContainerRef.scrollTop;
  };
*/
  const cellRefs = new Map<string, HTMLTableCellElement>();
  // 1. セルデータと計算エンジン
  const rawCells = new Map<string, ReturnType<typeof createSignal<string>>>();
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      rawCells.set(toCellId({ row: r, col: c }), createSignal(""));
    }
  }

  const computedCells = new Map<string, () => string | number>();

  // 数式文字列から参照しているセルID一覧を抽出するヘルパー（$付き絶対参照対応）
  const extractRefs = (expr: string): string[] => {
    if (!expr.startsWith("=")) return [];
    const refs: string[] = [];
    const body = expr.slice(1);

    // 1. 範囲指定 ($A$1:$B$2 など) の展開
    const withoutRanges = body.replace(
      /\$?([A-Z]+)\$?([0-9]+):\$?([A-Z]+)\$?([0-9]+)\b/g,
      (_, sCol, sRow, eCol, eRow) => {
        refs.push(...expandRange(`${sCol}${sRow}`, `${eCol}${eRow}`));
        return "";
      },
    );

    // 2. 単一セル ($A$1, $A1, A$1, A1) の抽出
    withoutRanges.replace(/\$?([A-Z]+)\$?([0-9]+)\b/g, (_, col, row) => {
      refs.push(`${col}${row}`);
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

  // 括弧やダブルクォーテーションの内側を無視してカンマで引数を分割するヘルパー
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

  // SUMIF / COUNTIF の検索条件（">10", "<=50", "<>0", "完了" など）を判定するヘルパー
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

    // 演算子がない場合は完全一致（数値同士なら数値比較）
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

  const evaluateFormula = (selfId: string, expr: string): string | number => {
    if (!expr.startsWith("=")) {
      const num = Number(expr);
      return expr !== "" && !isNaN(num) ? num : expr;
    }
    if (expr.includes("#REF!")) return "#REF!";
    if (hasCycle(selfId)) return "#CYCLE!";

    try {
      let body = expr.slice(1).trim();
      //const fnRegex =
      //  /\b(SUM|AVERAGE|MAX|MIN|COUNT|COUNTA|SUMIF|COUNTIF|IF|ROUND|ROUNDUP|ROUNDDOWN|ABS|CONCAT)\(([^()]*)\)/i;

      const fnRegex =
        /\b(SUM|AVERAGE|MAX|MIN|COUNT|COUNTA|SUMIF|COUNTIF|VLOOKUP|IF|IFERROR|AND|OR|NOT|ROUND|ROUNDUP|ROUNDDOWN|ABS|CONCAT)\(([^()]*)\)/i;

          const evalExprArg = (sub: string) => {
            const replaced = sub.replace(
              /"[^"]*"|\$?([A-Z]+)\$?([0-9]+)\b/g,
              (m, col, row) => {
                if (m.startsWith('"')) return m;
                const v = computedCells.get(`${col}${row}`)?.();
                return typeof v === "number" ? String(v) : `"${v ?? ""}"`;
              },
            );
            // スプレッドシートの比較演算子 "=" と "<>" をJS用に変換
            const jsCond = replaced
              .replace(/<>/g, "!==")
              .replace(/(?<![<>!=])=(?!=)/g, "===");
            return new Function(`return (${jsCond})`)();
          };
      while (fnRegex.test(body)) {
        body = body.replace(fnRegex, (_, rawFn: string, argsStr: string) => {
          const fn = rawFn.toUpperCase();
          const args = splitArgs(argsStr);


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
              const cellVal = computedCells.get(
                toCellId({ row: r, col: minC }),
              )?.();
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
            const out = computedCells.get(
              toCellId({ row: matchedRow, col: minC + colIndex - 1 }),
            )?.();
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
              if (matchCriteria(computedCells.get(id)?.(), criteria)) {
                count++;
                const v = computedCells.get(sumIds[i] ?? id)?.();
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
              const v = computedCells.get(id)?.();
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

      // 1. 参照セルにエラー値（#N/A, #REF! 等）が含まれていたらそのままエラーを伝播
      let hasRefError: string | null = null;
      const parsed = body.replace(
        /"[^"]*"|\$?([A-Z]+)\$?([0-9]+)\b/g,
        (match, col, row) => {
          if (match.startsWith('"')) return match;
          const val = computedCells.get(`${col}${row}`)?.();
          if (typeof val === "string" && val.startsWith("#")) {
            hasRefError = val;
          }
          return typeof val === "number" ? String(val) : `"${val ?? ""}"`;
        },
      );
      if (hasRefError) return hasRefError;

      // 2. Excel互換の文字列連結 "&" を JS の "+" に変換（文字列外の "&" のみ）
      const withConcat = parsed.replace(/"[^"]*"|&/g, (m) =>
        m === "&" ? "+" : m,
      );

      // 3. 比較演算子 "=" と "<>" をJS評価用に変換して計算実行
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

  // 数式編集中のマウス参照選択用
  const [refDragStart, setRefDragStart] = createSignal<Coord | null>(null);
  const [refSpan, setRefSpan] = createSignal<{
    start: number;
    end: number;
  } | null>(null);

  // マウスポイント・ドラッグ中の参照範囲ハイライト用
  const [refPreviewBounds, setRefPreviewBounds] = createSignal<{
    minRow: number;
    maxRow: number;
    minCol: number;
    maxCol: number;
  } | null>(null);

  let activeInputRef: HTMLInputElement | HTMLTextAreaElement | null = null;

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

  // アクティブセル（青枠）のマップ
  const activeCellMap = createProjection<Record<string, boolean>>((draft) => {
    for (const key of Object.keys(draft)) {
      draft[key] = false;
    }
    draft[toCellId(activeCoord())] = true;
  });

  // 範囲選択（水色背景）のマップ
  const rangeCellMap = createProjection<Record<string, boolean>>((draft) => {
    for (const key of Object.keys(draft)) {
      draft[key] = false;
    }
    const b = selectionBounds();
    for (let r = b.minRow; r <= b.maxRow; r++) {
      for (let c = b.minCol; c <= b.maxCol; c++) {
        draft[toCellId({ row: r, col: c })] = true;
      }
    }
  });

  const isInRange = (r: number, c: number) => {
    const b = selectionBounds();
    return r >= b.minRow && r <= b.maxRow && c >= b.minCol && c <= b.maxCol;
  };

  // 選択中の範囲をそのまま結合する関数
  const mergeSelection = () => {
    pushHistory();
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

  // 指定座標が結合セル（起点または隠れセル）に属していれば、その起点情報とサイズを返す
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

    // 1. 現在位置が結合セル内の場合、その結合範囲の外側へ一気にスキップさせる
    const currentOwner = getMergeOwner(base);
    if (currentOwner) {
      const { start, span } = currentOwner;
      if (dRow > 0) targetRow = start.row + span.rowspan; // 下へ抜ける
      if (dRow < 0) targetRow = start.row - 1; // 上へ抜ける
      if (dCol > 0) targetCol = start.col + span.colspan; // 右へ抜ける
      if (dCol < 0) targetCol = start.col - 1; // 左へ抜ける
    }

    // グリッドの範囲内に収める
    let next: Coord = {
      row: Math.max(0, Math.min(ROWS - 1, targetRow)),
      col: Math.max(0, Math.min(COLS - 1, targetCol)),
    };

    // 2. 移動先が別の結合セルの「隠れセル」だった場合、その結合セルの起点（左上）へ移動させる
    const nextOwner = getMergeOwner(next);
    if (nextOwner) {
      next = nextOwner.start;
    }

    setFocusCoord(next);
    if (!expand) setActiveCoord(next);
  };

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

onCleanup(() => {
  colObserver.disconnect();
  rowObserver.disconnect();
});

  // 2.5 列幅の状態管理（初期値 100px）
  const colWidths = Array.from({ length: COLS }, () => createSignal(100));
  // 実際の <col> の描画幅を同期
  const renderedColWidths = Array.from({ length: COLS }, () =>
    createSignal(100),
  );

  const colObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const idx = Number((entry.target as HTMLElement).dataset.colIdx);
      if (!isNaN(idx) && renderedColWidths[idx]) {
        const rectWidth = entry.target.getBoundingClientRect().width;
        if (rectWidth > 0) {
          renderedColWidths[idx][1](rectWidth);
        }
      }
    }
  });

  const startColResize = (colIdx: number, e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    pushHistory();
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
  const rowHeights = Array.from({ length: ROWS }, () => createSignal(27));
  // 実際の <tr> の描画高さ（フォントサイズやinput編集で膨らんだ分を同期）
  const renderedRowHeights = Array.from({ length: ROWS }, () =>
    createSignal(27),
  );

  const rowObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const idx = Number((entry.target as HTMLElement).dataset.rowIdx);
      if (!isNaN(idx) && renderedRowHeights[idx]) {
        // border-collapse: collapse 時の境界線分を含めた実際の高さを取得
        const rectHeight = entry.target.getBoundingClientRect().height;
        if (rectHeight > 0) {
          renderedRowHeights[idx][1](rectHeight);
        }
      }
    }
  });

  const startRowResize = (rowIdx: number, e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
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
          //fontSize: 14,
          fontSize: 12,
          borders: { top: "", bottom: "", left: "", right: "" },
        }),
      );
    }
  }

  // 選択中のセルの書式を取得・更新するヘルパー
  const currentStyle = () => cellStyles.get(activeId())![0]();
  /*
  const updateActiveStyle = (patch: Partial<CellStyle>) => {
    const [getStyle, setStyle] = cellStyles.get(activeId())!;
    setStyle({ ...getStyle(), ...patch });
    gridContainerRef.focus();
  };
*/
  // 選択範囲内の全セルに書式を一括適用するヘルパー
  const updateActiveStyle = (patch: Partial<CellStyle>, focusGrid = true) => {
    pushHistory();
    const { minRow, maxRow, minCol, maxCol } = selectionBounds();

    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        const id = toCellId({ row: r, col: c });
        const [getStyle, setStyle] = cellStyles.get(id)!;
        setStyle({ ...getStyle(), ...patch });
      }
    }

    if (focusGrid) {
      gridContainerRef.focus();
    }
  };

  const [borderStyle, setBorderStyle] = createSignal("1px solid #000000");

  // 選択範囲に一括で罫線を適用する関数
  const applyBorders = (
    mode: "all" | "outer" | "top" | "bottom" | "left" | "right" | "none",
    line = "1px solid #000000",
  ) => {
    pushHistory();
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
    //fontSize: 14,
    fontSize: 12,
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

  // 2.8 Undo / Redo 履歴管理
  const [undoStack, setUndoStack] = createSignal<SheetSnapshot[]>([]);
  const [redoStack, setRedoStack] = createSignal<SheetSnapshot[]>([]);
  const MAX_HISTORY = 50;

  // 現在のシート全体のスナップショットを作成
  const takeSnapshot = (): SheetSnapshot => {
    const cells: Record<string, string> = {};
    const styles: Record<string, CellStyle> = {};
    for (const [id, [getRaw]] of rawCells.entries()) {
      const val = getRaw();
      if (val !== "") cells[id] = val;
      styles[id] = cloneStyle(cellStyles.get(id)![0]());
    }
    return {
      cells,
      styles,
      colWidths: colWidths.map(([getW]) => getW()),
      rowHeights: rowHeights.map(([getH]) => getH()),
      merges: structuredClone(merges()),
    };
  };

  // スナップショットをシートに適用
  const applySnapshot = (snap: SheetSnapshot) => {
    for (const [id, [, setRaw]] of rawCells.entries()) {
      setRaw(snap.cells?.[id] ?? "");
      const [, setStyle] = cellStyles.get(id)!;
      setStyle(
        snap.styles?.[id] ? cloneStyle(snap.styles[id]) : defaultStyle(),
      );
    }
    snap.colWidths?.forEach((w, i) => colWidths[i]?.[1](w));
    snap.rowHeights?.forEach((h, i) => rowHeights[i]?.[1](h));
    setMerges(snap.merges ? structuredClone(snap.merges) : {});
  };

  // 変更を加える「直前」に呼び出して履歴を積む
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

  // 編集開始
  const startEditing = (initialValue?: string) => {
    pushHistory();
    const [getRaw, setRaw] = rawCells.get(activeId())!;
    setEditBackup(getRaw());
    if (initialValue !== undefined) {
      setRaw(initialValue);
    }
    setIsEditing(true);
  };

  // 編集終了（フォーカスをグリッドに戻す）
  const finishEditing = (cancel = false) => {
    setRefPreviewBounds(null);
    setRefSpan(null);
    if (cancel) {
      const [, setRaw] = rawCells.get(activeId())!;
      setRaw(editBackup());
      setUndoStack((u) => u.slice(0, -1));
    }
    setIsEditing(false);
    gridContainerRef.focus();
  };

  // 数式内のカーソル位置（またはドラッグ中の参照範囲）に "A1" や "A1:B3" を書き込む
  const applyFormulaRef = (
    startCoord: Coord,
    endCoord: Coord,
    isInitialClick: boolean,
  ) => {
    const [getRaw, setRaw] = rawCells.get(activeId())!;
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

    // 入力欄のフォーカスとカーソル位置を維持
    setTimeout(() => {
      if (activeInputRef) {
        activeInputRef.focus();
        activeInputRef.setSelectionRange(nextEnd, nextEnd);
      }
    }, 0);
  };

  // カーソル位置にあるセル参照（または範囲参照）の $ を循環切り替えする（F4キー用）
  const toggleAbsoluteRef = (el: HTMLInputElement | HTMLTextAreaElement) => {
    const val = el.value;
    if (!val.startsWith("=")) return;

    const cursor = el.selectionStart ?? val.length;
    // 範囲指定 ($A$1:$B$2) または単一セル ($A$1) にマッチする正規表現
    const refPattern =
      /(\$?)([A-Z]+)(\$?)([0-9]+)(?::(\$?)([A-Z]+)(\$?)([0-9]+))?/g;

    const cycleToken = (
      cAbs: string,
      col: string,
      rAbs: string,
      row: string,
    ) => {
      if (!cAbs && !rAbs) return `$${col}$${row}`; // A1  -> $A$1
      if (cAbs && rAbs) return `${col}$${row}`; // $A$1 -> A$1
      if (!cAbs && rAbs) return `$${col}${row}`; // A$1 -> $A1
      return `${col}${row}`; // $A1 -> A1
    };

    let match: RegExpExecArray | null;
    while ((match = refPattern.exec(val)) !== null) {
      const start = match.index;
      const end = start + match[0].length;

      // カーソルが参照の開始〜終了の間（境界含む）にあれば切り替え実行
      if (cursor >= start && cursor <= end) {
        const [full, c1, col1, r1, row1, c2, col2, r2, row2] = match;
        const nextRef = col2
          ? `${cycleToken(c1, col1, r1, row1)}:${cycleToken(c2, col2, r2, row2)}`
          : cycleToken(c1, col1, r1, row1);

        const nextVal = val.slice(0, start) + nextRef + val.slice(end);
        const nextEnd = start + nextRef.length;

        rawCells.get(activeId())![1](nextVal);
        setRefSpan({ start, end: nextEnd });

        setTimeout(() => {
          el.focus();
          el.setSelectionRange(nextEnd, nextEnd);
        }, 0);
        return;
      }
    }
  };

  // 数式内のセル参照を (dRow, dCol) だけシフトさせる（$付きの絶対参照は維持）
  const shiftFormula = (expr: string, dRow: number, dCol: number): string => {
    if (!expr.startsWith("=") || (dRow === 0 && dCol === 0)) return expr;

    // 文字列リテラル("...")は除外しつつ、セル参照(($?)([A-Z]+)($?)([0-9]+))を置換
    return expr.replace(
      /"[^"]*"|\b(\$?)([A-Z]+)(\$?)([0-9]+)\b/g,
      (match, colAbs, colStr, rowAbs, rowStr) => {
        if (match.startsWith('"')) return match; // 文字列内は変換しない

        const coord = fromCellId(`${colStr}${rowStr}`);
        const nextCol = colAbs ? coord.col : coord.col + dCol;
        const nextRow = rowAbs ? coord.row : coord.row + dRow;

        // シートの範囲外にはみ出た場合は #REF! にする
        if (nextRow < 0 || nextRow >= ROWS || nextCol < 0 || nextCol >= COLS) {
          return "#REF!";
        }

        const nextId = toCellId({ row: nextRow, col: nextCol });
        const parsed = nextId.match(/^([A-Z]+)([0-9]+)$/)!;
        return `${colAbs}${parsed[1]}${rowAbs}${parsed[2]}`;
      },
    );
  };

  // 内部コピー用の保持データ（数式・起点座標・書式も保持）
  const [copiedGrid, setCopiedGrid] = createSignal<{
    tsv: string;
    rawRows: string[][];
    styleRows: CellStyle[][];
    origin: Coord;
  } | null>(null);

  // 書式オブジェクトを安全に複製するヘルパー（bordersの参照共有を防ぐ）
  const cloneStyle = (st: CellStyle): CellStyle => ({
    ...st,
    borders: { ...st.borders },
  });

  // 範囲コピー（Ctrl+C / Ctrl+Shift+C）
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
        displayCols.push(String(computedCells.get(id)?.() ?? ""));
        rawCols.push(rawCells.get(id)?.[0]() ?? "");
        styleCols.push(cloneStyle(cellStyles.get(id)![0]()));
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
      // クリップボード権限がない環境でも内部コピーは維持
    }
  };

  // 範囲ペースト（withStyle = true の場合は書式も貼り付け）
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

        // 1. 値・数式の貼り付け
        const val = useRaw
          ? shiftFormula(sourceRows[r][c], dRow, dCol)
          : sourceRows[r][c];
        rawCells.get(id)?.[1](val);

        // 2. Shift併用時かつ内部コピーデータがある場合は書式も貼り付け
        if (withStyle && useRaw && cached.styleRows[r]?.[c]) {
          cellStyles.get(id)?.[1](cloneStyle(cached.styleRows[r][c]));
        }
      }
    }

    setFocusCoord({ row: maxR, col: maxC });
  };

  /*
// 内部コピー用の保持データ（コピー元の起点座標も保持）
const [copiedGrid, setCopiedGrid] = createSignal<{
  tsv: string;
  rawRows: string[][];
  origin: Coord;
} | null>(null);

// 範囲コピー（Ctrl+C / Cmd+C）
const copySelection = async () => {
  const { minRow, maxRow, minCol, maxCol } = selectionBounds();
  const displayRows: string[] = [];
  const rawRows: string[][] = [];

  for (let r = minRow; r <= maxRow; r++) {
    const displayCols: string[] = [];
    const rawCols: string[] = [];
    for (let c = minCol; c <= maxCol; c++) {
      const id = toCellId({ row: r, col: c });
      displayCols.push(String(computedCells.get(id)?.() ?? ""));
      rawCols.push(rawCells.get(id)?.[0]() ?? "");
    }
    displayRows.push(displayCols.join("\t"));
    rawRows.push(rawCols);
  }

  const tsv = displayRows.join("\n");
  // コピー元の左上座標を保存
  setCopiedGrid({ tsv, rawRows, origin: { row: minRow, col: minCol } });

  try {
    await navigator.clipboard.writeText(tsv);
  } catch {
    // クリップボード権限がない環境でも内部コピーは維持
  }
};

// 範囲ペースト（Ctrl+V / Cmd+V）
const pasteSelection = async () => {
  let text = "";
  try {
    text = await navigator.clipboard.readText();
  } catch {
    text = copiedGrid()?.tsv ?? "";
  }
  if (!text) return;

  const lines = text.replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n");
  const parsedRows = lines.map((line) => line.split("\t"));

  const cached = copiedGrid();
  const useRaw = cached && cached.tsv === lines.join("\n");
  const sourceRows = useRaw ? cached.rawRows : parsedRows;

  const start = activeCoord();
  // コピー元から貼り付け先への移動量を計算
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

      // 内部コピー時は数式の相対参照をシフトしてセット
      const val = useRaw
        ? shiftFormula(sourceRows[r][c], dRow, dCol)
        : sourceRows[r][c];
      rawCells.get(id)?.[1](val);
    }
  }

  setFocusCoord({ row: maxR, col: maxC });
};
*/

  // 3. グリッド全体のキーボード操作（非編集時）
  const handleGridKeyDown = (e: KeyboardEvent) => {
    if (isEditing()) return;

    /*
  // Ctrl+C / Cmd+C（コピー）
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c") {
    e.preventDefault();
    copySelection();
    return;
  }

  // Ctrl+V / Cmd+V（ペースト）
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "v") {
    e.preventDefault();
    pasteSelection();
    return;
  }
*/

    // Ctrl+Z / Cmd+Z（Undo：元に戻す） / Ctrl+Shift+Z（Redo：やり直し）
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      if (e.shiftKey) {
        redo();
      } else {
        undo();
      }
      return;
    }

    // Ctrl+Y / Cmd+Y（Redo：やり直し）
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
      e.preventDefault();
      redo();
      return;
    }

    // Ctrl+C / Ctrl+Shift+C（コピー）
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c") {
      e.preventDefault();
      copySelection();
      return;
    }

    // Ctrl+V（値・数式のみペースト） / Ctrl+Shift+V（書式も含めてペースト）
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "v") {
      e.preventDefault();
      pasteSelection(e.shiftKey);
      return;
    }

    // Ctrl+X / Cmd+X（切り取り）
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "x") {
      e.preventDefault();
      pushHistory();
      copySelection();
      const { minRow, maxRow, minCol, maxCol } = selectionBounds();
      for (let r = minRow; r <= maxRow; r++) {
        for (let c = minCol; c <= maxCol; c++) {
          rawCells.get(toCellId({ row: r, col: c }))?.[1]("");
        }
      }
      return;
    }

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
      case "Delete": {
        e.preventDefault();
        pushHistory();
        const { minRow, maxRow, minCol, maxCol } = selectionBounds();
        for (let r = minRow; r <= maxRow; r++) {
          for (let c = minCol; c <= maxCol; c++) {
            rawCells.get(toCellId({ row: r, col: c }))![1]("");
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

  const [freezeRows, setFreezeRows] = createSignal(0);
  const [freezeCols, setFreezeCols] = createSignal(0);
  const [splitX, setSplitX] = createSignal(0);
  const [splitY, setSplitY] = createSignal(0);
  const [activePane, setActivePane] = createSignal<"corner" | "top" | "left" | "body">("body");

  const freezeHeight = createMemo(() => {
    let h = 0;
    for (let r = 0; r < freezeRows(); r++) h += renderedRowHeights[r][0]();
    return h;
  });

  const freezeWidth = createMemo(() => {
    let w = 0;
    for (let c = 0; c < freezeCols(); c++) w += renderedColWidths[c][0]();
    return w;
  });

  const activeTopHeight = () => (splitY() > 0 ? splitY() : freezeHeight());
  const activeLeftWidth = () => (splitX() > 0 ? splitX() : freezeWidth());

  const startHorizontalSplitDrag = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setFreezeRows(0);
    setFreezeCols(0);
    const baseTop = gridContainerRef.getBoundingClientRect().top;
    const limitH = gridContainerRef.clientHeight - 40;

    const onMove = (ev: MouseEvent) => {
      const y = ev.clientY - baseTop;
      setSplitY(y < 15 ? 0 : Math.min(limitH, y));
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
      setSplitX(x < 15 ? 0 : Math.min(limitW, x));
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      gridContainerRef.focus();
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };


  // 分割（Split）の ON / OFF 切り替え（ON時は中央 50% / 50% で分割）
  const toggleSplit = () => {
    if (splitX() > 0 || splitY() > 0) {
      // すでに分割中なら解除（OFF）
      setSplitX(0);
      setSplitY(0);
      setActivePane("body");
    } else {
      // 未分割なら Freeze を解除して中央（50% / 50%）で分割（ON）
      setFreezeRows(0);
      setFreezeCols(0);
      const halfW = Math.floor(gridContainerRef.clientWidth / 2);
      const halfH = Math.floor(gridContainerRef.clientHeight / 2);
      setSplitX(halfW);
      setSplitY(halfH);

      // 新規マウントされた各ペイン・ヘッダーに現在のスクロール位置を即座に同期
      queueMicrotask(() => {
        const { scrollLeft, scrollTop } = gridContainerRef;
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
    }
    gridContainerRef.focus();
  };

  // 縦分割（左右分割）の ON / OFF
  const toggleSplitX = () => {
    if (splitX() > 0) {
      setSplitX(0);
      if (splitY() === 0) setActivePane("body");
    } else {
      setFreezeRows(0);
      setFreezeCols(0);
      const halfW = Math.floor(gridContainerRef.clientWidth / 2);
      setSplitX(halfW);

      queueMicrotask(() => {
        const { scrollLeft, scrollTop } = gridContainerRef;
        if (leftFreezeRef) {
          leftFreezeRef.scrollLeft = scrollLeft;
          leftFreezeRef.scrollTop = scrollTop;
        }
        if (cornerSplitRef) {
          cornerSplitRef.scrollLeft = scrollLeft;
          cornerSplitRef.scrollTop = scrollTop;
        }
        if (topColHeaderRef) topColHeaderRef.scrollLeft = scrollLeft;
      });
    }
    gridContainerRef.focus();
  };

  // 横分割（上下分割）の ON / OFF
  const toggleSplitY = () => {
    if (splitY() > 0) {
      setSplitY(0);
      if (splitX() === 0) setActivePane("body");
    } else {
      setFreezeRows(0);
      setFreezeCols(0);
      const halfH = Math.floor(gridContainerRef.clientHeight / 2);
      setSplitY(halfH);

      queueMicrotask(() => {
        const { scrollLeft, scrollTop } = gridContainerRef;
        if (topFreezeRef) {
          topFreezeRef.scrollLeft = scrollLeft;
          topFreezeRef.scrollTop = scrollTop;
        }
        if (cornerSplitRef) {
          cornerSplitRef.scrollLeft = scrollLeft;
          cornerSplitRef.scrollTop = scrollTop;
        }
        if (leftRowHeaderRef) leftRowHeaderRef.scrollTop = scrollTop;
      });
    }
    gridContainerRef.focus();
  };

  // アクティブセル基準の分割（Excel準拠：セルの左上境界で分割。A1選択時は50%分割）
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
    const { scrollLeft, scrollTop, clientWidth, clientHeight } = gridContainerRef;

    // A1セル選択時は中央（50% / 50%）で4分割
    if (row === 0 && col === 0) {
      setSplitX(Math.floor(clientWidth / 2));
      setSplitY(Math.floor(clientHeight / 2));
    } else {
      // 選択セルの左端・上端のコンテンツ座標を計算し、現在のスクロール位置を引いてビューポート上の境界位置を算出
      let cellLeft = 0;
      for (let c = 0; c < col; c++) cellLeft += renderedColWidths[c][0]();

      let cellTop = 0;
      for (let r = 0; r < row; r++) cellTop += renderedRowHeights[r][0]();

      const viewX = cellLeft - scrollLeft;
      const viewY = cellTop - scrollTop;

      // 画面内に収まっている場合のみその位置で分割（1列目なら横分割のみ、1行目なら縦分割のみ）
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

    // 新規マウントされた分割ペイン・ヘッダーに現在のスクロール位置を同期
    queueMicrotask(() => {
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

    gridContainerRef.focus();
  };


  let topFreezeRef!: HTMLDivElement;
  let leftFreezeRef!: HTMLDivElement;
  let cornerSplitRef!: HTMLDivElement;
  let topColHeaderRef!: HTMLDivElement;
  let leftRowHeaderRef!: HTMLDivElement;

  const syncScroll = (src: "body" | "top" | "left" | "corner") => {
    if (src === "body") {
      const { scrollLeft, scrollTop } = gridContainerRef;
      if (colHeaderRef) colHeaderRef.scrollLeft = scrollLeft;
      if (rowHeaderRef) rowHeaderRef.scrollTop = scrollTop;
      if (topFreezeRef) topFreezeRef.scrollLeft = scrollLeft;
      if (leftFreezeRef) leftFreezeRef.scrollTop = scrollTop;
    } else if (src === "top" && topFreezeRef) {
      const { scrollLeft, scrollTop } = topFreezeRef;
      if (gridContainerRef) gridContainerRef.scrollLeft = scrollLeft;
      if (colHeaderRef) colHeaderRef.scrollLeft = scrollLeft;
      if (cornerSplitRef) cornerSplitRef.scrollTop = scrollTop;
      if (leftRowHeaderRef) leftRowHeaderRef.scrollTop = scrollTop;
    } else if (src === "left" && leftFreezeRef) {
      const { scrollLeft, scrollTop } = leftFreezeRef;
      if (gridContainerRef) gridContainerRef.scrollTop = scrollTop;
      if (rowHeaderRef) rowHeaderRef.scrollTop = scrollTop;
      if (cornerSplitRef) cornerSplitRef.scrollLeft = scrollLeft;
      if (topColHeaderRef) topColHeaderRef.scrollLeft = scrollLeft;
    } else if (src === "corner" && cornerSplitRef) {
      const { scrollLeft, scrollTop } = cornerSplitRef;
      if (topFreezeRef) topFreezeRef.scrollTop = scrollTop;
      if (leftFreezeRef) leftFreezeRef.scrollLeft = scrollLeft;
      if (topColHeaderRef) topColHeaderRef.scrollLeft = scrollLeft;
      if (leftRowHeaderRef) leftRowHeaderRef.scrollTop = scrollTop;
    }
  };

  const handlePaneWheel = (
    src: "corner" | "top" | "left",
    e: WheelEvent,
  ) => {
    // Shift押下中は deltaX と deltaY のどちらか値が入っている方を横移動量として使う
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

  const renderCell = (
    r: number,
    c: number,
    pane: "corner" | "top" | "left" | "body" = "body",
  ) => {
    const id = toCellId({ row: r, col: c });
    const [getRaw, setRaw] = rawCells.get(id)!;
    const [getStyle] = cellStyles.get(id)!;
    const getComputed = computedCells.get(id)!;
    // ❌ 変更前
    //const isSelected = () => activeCoord().row === r && activeCoord().col === c;

    // ✅ 変更後（自分のセルIDのキーだけを購読する）
    //const isSelected = () => Boolean(cellSelectionMap[id]?.active);
    //const isCellInRange = () => Boolean(cellSelectionMap[id]?.inRange);

    const isSelected = () => Boolean(activeCellMap[id]);
    const isCellInRange = () => Boolean(rangeCellMap[id]);


    const isFrozenCell = () => r < freezeRows() || c < freezeCols();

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


    const isCellEditing = () => isSelected() && isEditing() && isTopMostPane();

    const isRefHighlighted = () => {
      const b = refPreviewBounds();
      return b
        ? r >= b.minRow && r <= b.maxRow && c >= b.minCol && c <= b.maxCol
        : false;
    };

    return (
      <Show when={!hiddenCells().has(id)}>
        <td
          ref={(el) => {
            if (pane === "body") cellRefs.set(id, el);
          }}
          rowSpan={merges()[id]?.rowspan ?? 1}
          colSpan={merges()[id]?.colspan ?? 1}
	  /*
          onMouseDown={(e) => {
            if (e.button !== 0) return;
            const coord = { row: r, col: c };

            const isFormulaMode =
              isEditing() &&
              (rawCells.get(activeId())?.[0]() ?? "").startsWith("=");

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
            gridContainerRef.focus();
          }}
*/


          onMouseDown={(e) => {
            if (e.button !== 0) return;
            const coord = { row: r, col: c };
            setActivePane(pane); 
            const isFormulaMode =
              isEditing() &&
              (rawCells.get(activeId())?.[0]() ?? "").startsWith("=");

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
            
            // ▼ 編集中でなければブラウザのデフォルト選択・フォーカス解除を防止して確実にグリッドへフォーカスを戻す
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
            setActiveCoord({ row: r, col: c });
            startEditing();
          }}
          style={{
            "border-top": getStyle().borders.top || "1px solid #ccc",
            "border-bottom": getStyle().borders.bottom,
            "border-left": getStyle().borders.left || "1px solid #ccc",
            "border-right": getStyle().borders.right,
            outline: isSelected()
              ? "2px solid #0066cc"
              : isRefHighlighted()
                ? "2px dashed #e67e22"
                : "none",
            "outline-offset": "-2px",
	    /*
            background:
              isRefHighlighted() && !isSelected()
                ? "#fff4e6"
                : isInRange(r, c) && !isSelected()
                  ? "#e8f2ff"
                  : getStyle().bg,
*/
            background:
              isRefHighlighted() && !isSelected()
                ? "#fff4e6"
                : isCellInRange() && !isSelected()
                  ? "#e8f2ff"
                  : getStyle().bg,

            padding: "4px",
            height: `${rowHeights[r][0]()}px`,
            width: `${colWidths[c][0]()}px`,
            "box-sizing": "border-box",
            overflow: "hidden",
            //"scroll-margin-top": `${freezeHeight() + 4}px`,
            //"scroll-margin-left": `${freezeWidth() + 4}px`,

            "scroll-margin-top": "var(--freeze-top, 4px)",
            "scroll-margin-left": "var(--freeze-left, 4px)",

            "text-align": getStyle().align,
            "vertical-align": getStyle().vAlign,
            "white-space": getStyle().wrap ? "pre-wrap" : "nowrap",
            "word-break": getStyle().wrap ? "break-word" : "normal",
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
            <span>{getComputed()}</span>
          )}
        </td>
      </Show>
    );
  };

  return (
    <div
      onMouseUp={() => {
        setIsDragging(false);
        setRefDragStart(null);
      }}
      style={{ "font-family": "sans-serif", "user-select": "none" }}
    >
      {/* 数式バー */}
      <div style={{ "margin-bottom": "8px" }}>
        <strong>{activeId()}: </strong>
        <input
          style={{ width: "300px" }}
          value={rawCells.get(activeId())![0]()}
          onFocus={(e) => {
            activeInputRef = e.currentTarget;
            if (!isEditing()) {
              startEditing();
            }
          }}
          onInput={(e) => {
            if (!isEditing()) {
              startEditing();
            }
            setRefSpan(null);
            setRefPreviewBounds(null);
            rawCells.get(activeId())![1](e.currentTarget.value);
          }}
          onBlur={() => {
            if (!refDragStart()) {
              finishEditing();
            }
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
            }
          }}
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

        <button
          onClick={toggleSplit}
          style={{
            background:
              splitX() > 0 && splitY() > 0 ? "#d0e4ff" : "#f4f4f4",
          }}
        >
          {splitX() > 0 && splitY() > 0 ? "4分割解除" : "4分割"}
        </button>

        <button
          onClick={toggleSplitX}
          style={{
            background: splitX() > 0 ? "#d0e4ff" : "#f4f4f4",
          }}
        >
          {splitX() > 0 ? "縦分割解除" : "縦分割"}
        </button>

        <button
          onClick={toggleSplitY}
          style={{
            background: splitY() > 0 ? "#d0e4ff" : "#f4f4f4",
          }}
        >
          {splitY() > 0 ? "横分割解除" : "横分割"}
        </button>

        <button
          onClick={toggleSplitAtActive}
          style={{
            background:
              splitX() > 0 || splitY() > 0 ? "#d0e4ff" : "#f4f4f4",
          }}
        >
          {splitX() > 0 || splitY() > 0 ? "分割解除" : "選択位置で分割"}
        </button>


        <span style={{ color: "#ccc" }}>|</span>

        {/* ウィンドウ枠の固定UI */}



        <button
          onClick={() => {

            setSplitX(0);
            setSplitY(0);
            setActivePane("body");

            if (freezeRows() > 0 || freezeCols() > 0) {
              setFreezeRows(0);
              setFreezeCols(0);
            } else {
              // A1セル選択時はデフォルトで1行目・1列目を固定、それ以外は選択セルの左上を固定
              const { row, col } = activeCoord();
              setFreezeRows(row === 0 && col === 0 ? 1 : row);
              setFreezeCols(row === 0 && col === 0 ? 1 : col);
            }
            gridContainerRef.focus();
          }}
          style={{
            background:
              freezeRows() > 0 || freezeCols() > 0 ? "#d0e4ff" : "#f4f4f4",
          }}
        >
          {freezeRows() > 0 || freezeCols() > 0 ? "固定解除" : "選択位置で固定"}
        </button>

        <button
          onClick={() => {

            setSplitX(0);
            setSplitY(0);
            setActivePane("body");

            setFreezeRows(freezeRows() === 1 && freezeCols() === 0 ? 0 : 1);
            setFreezeCols(0);
            gridContainerRef.focus();
          }}
          style={{
            background:
              freezeRows() === 1 && freezeCols() === 0 ? "#d0e4ff" : "#f4f4f4",
          }}
        >
          先頭行固定
        </button>

        <button
          onClick={() => {

            setSplitX(0);
            setSplitY(0);
            setActivePane("body");

            setFreezeRows(0);
            setFreezeCols(freezeCols() === 1 && freezeRows() === 0 ? 0 : 1);
            gridContainerRef.focus();
          }}
          style={{
            background:
              freezeCols() === 1 && freezeRows() === 0 ? "#d0e4ff" : "#f4f4f4",
          }}
        >
          先頭列固定
        </button>






        <span style={{ color: "#ccc" }}>|</span>
        <button onClick={undo} disabled={undoStack().length === 0}>
          元に戻す ({undoStack().length})
        </button>
        <button onClick={redo} disabled={redoStack().length === 0}>
          やり直し ({redoStack().length})
        </button>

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


      {/* 4分割オーバーレイ構造のスプレッドシート本体 */}
      <div
        style={{
          position: "relative",
          width: "650px",
          height: "360px",
          border: "1px solid #999",
          overflow: "hidden",
        }}
      >

      <style>{`
        .no-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .no-x-scrollbar::-webkit-scrollbar:horizontal {
          height: 0px;
          display: none;
        }
      `}</style>

        {/* Freeze解除中のみスプリットノブを表示 */}

        <Show when={splitY() > 0}>
        {/* 水平スプリットノブ（右上端） */}
        <div
          title="ドラッグして上下に分割（ダブルクリックで解除）"
          onMouseDown={startHorizontalSplitDrag}
          //onDblClick={() => setSplitY(0)}
onDblClick={() => {
  setSplitY(0);
  if (splitX() === 0) setActivePane("body");
}}
          style={{
            position: "absolute",
            top: `${24 + splitY()}px`,
            right: "0px",
            width: "18px",  //16
            height: "2px",  //8
            background: "#ccc",
            "border-top": "2px solid #aaa",
            "border-bottom": "2px solid #aaa",
            cursor: "row-resize",
            "z-index": 20,
            transform: "translateY(-50%)",
          }}
        />
        </Show>
      <Show when={splitX() > 0}>
        {/* 垂直スプリットノブ（左下端） */}
        <div
          title="ドラッグして左右に分割（ダブルクリックで解除）"
          onMouseDown={startVerticalSplitDrag}
          //onDblClick={() => setSplitX(0)}
onDblClick={() => {
  setSplitX(0);
  if (splitY() === 0) setActivePane("body");
}}
          style={{
            position: "absolute",
            left: `${40 + splitX()}px`,
            bottom: "0px",
            width: "2px",  //8
            height: "18px", //16
            //background: "#666",
            //border: "2px solid #fff",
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
            onDblClick={() => setSplitY(0)}
            style={{
              position: "absolute",
              top: `${24 + splitY()}px`,
              left: 0,
              right: 0,
              height: "2px",//5
              //background: "#999",
              //"border-top": "1px solid #666",
              //"border-bottom": "1px solid #666",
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
            onDblClick={() => setSplitX(0)}
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: `${40 + splitX()}px`,
              width: "2px",//5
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
            width: "40px",
            height: "24px",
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
              left: "40px",
              width: `${activeLeftWidth()}px`,
              height: "24px",
              overflow: "hidden",
              background: "#e8ecf2",
              "border-bottom": "1px solid #ccc",
              "box-sizing": "border-box",
              "z-index": 6,
            }}
          >
            <div style={{ display: "flex", width: "max-content", height: "100%" }}>
              <For each={Array.from({ length: splitX() > 0 ? COLS : freezeCols() }, (_, c) => c)}>
                {(c) => (
                  <div
                    style={{
                      position: "relative",
                      width: `${renderedColWidths[c][0]()}px`,
                      height: "100%",
                      "border-right":
                        splitX() === 0 && c === freezeCols() - 1
                          ? "2px solid #888"
                          : "1px solid #ccc",
                      "box-sizing": "border-box",
                      display: "flex",
                      "align-items": "center",
                      "justify-content": "center",
                      "font-weight": "bold",
                      "font-size": "13px",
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

        {/* 2. 上部のメイン列ヘッダー（A, B, C...） */}
        <div
          ref={colHeaderRef}
          style={{
            position: "absolute",
            top: 0,
            left: "40px",
            right: 0,
            height: "24px",
            overflow: "hidden",
            background: "#f4f4f4",
            "border-bottom": "1px solid #ccc",
            "box-sizing": "border-box",
            "z-index": 5,
          }}
        >
          <div style={{ display: "flex", width: "max-content", height: "100%" }}>
            <For each={Array.from({ length: COLS }, (_, c) => c)}>
              {(c) => (
                <div
                  style={{
                    position: "relative",
                    width: `${renderedColWidths[c][0]()}px`,
                    height: "100%",
                    "border-right":
                      splitX() === 0 && c === freezeCols() - 1
                        ? "2px solid #888"
                        : "1px solid #ccc",
                    background:
                      splitX() === 0 && c < freezeCols() ? "#e8ecf2" : "transparent",
                    "box-sizing": "border-box",
                    display: "flex",
                    "align-items": "center",
                    "justify-content": "center",
                    "font-weight": "bold",
                    "font-size": "13px",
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
            <div style={{ width: "20px" }} />
          </div>
        </div>
        {/* 3-A. 固定・分割の上行ヘッダーオーバーレイ */}
        <Show when={freezeRows() > 0 || splitY() > 0}>
          <div
            ref={leftRowHeaderRef}
            style={{
              position: "absolute",
              top: "24px",
              left: 0,
              width: "40px",
              height: `${activeTopHeight()}px`,
              overflow: "hidden",
              background: "#e8ecf2",
              "border-right": "1px solid #ccc",
              "box-sizing": "border-box",
              "z-index": 6,
            }}
          >
            <div style={{ width: "100%", height: "max-content" }}>
              <For each={Array.from({ length: splitY() > 0 ? ROWS : freezeRows() }, (_, r) => r)}>
                {(r) => (
                  <div
                    style={{
                      position: "relative",
                      width: "100%",
                      height: `${renderedRowHeights[r][0]()}px`,
                      "border-bottom":
                        splitY() === 0 && r === freezeRows() - 1
                          ? "2px solid #888"
                          : "1px solid #ccc",
                      "box-sizing": "border-box",
                      display: "flex",
                      "align-items": "center",
                      "justify-content": "center",
                      "font-size": "13px",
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
            top: "24px",
            left: 0,
            bottom: 0,
            width: "40px",
            overflow: "hidden",
            background: "#f4f4f4",
            "border-right": "1px solid #ccc",
            "box-sizing": "border-box",
            "z-index": 5,
          }}
        >
          <div style={{ width: "100%", height: "max-content" }}>
            <For each={Array.from({ length: ROWS }, (_, r) => r)}>
              {(r) => (
                <div
                  style={{
                    position: "relative",
                    width: "100%",
                    height: `${renderedRowHeights[r][0]()}px`,
                    "border-bottom":
                      splitY() === 0 && r === freezeRows() - 1
                        ? "2px solid #888"
                        : "1px solid #ccc",
                    background:
                      splitY() === 0 && r < freezeRows() ? "#e8ecf2" : "transparent",
                    "box-sizing": "border-box",
                    display: "flex",
                    "align-items": "center",
                    "justify-content": "center",
                    "font-size": "13px",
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
            <div style={{ height: "20px" }} />
          </div>
        </div>


        {/* 4-A. 左上コーナーオーバーレイ（行・列ともに固定またはスプリット） */}
        <Show when={(freezeRows() > 0 || splitY() > 0) && (freezeCols() > 0 || splitX() > 0)}>
          <div
	      class="no-scrollbar"
            ref={cornerSplitRef}
            onKeyDown={handleGridKeyDown}
            onScroll={() => syncScroll("corner")}
	    onWheel={(e) => handlePaneWheel("corner", e)}

            style={{
              position: "absolute",
              top: "24px",
              left: "40px",
              width: `${activeLeftWidth()}px`,
              height: `${activeTopHeight()}px`,
	        overflow: "hidden", // ← 両方のスクロールバーを非表示
		    //overflow: splitX() > 0 || splitY() > 0 ? "auto" : "hidden",

              "border-right": splitX() > 0 ? "none" : "2px solid #888",
              "border-bottom": splitY() > 0 ? "none" : "2px solid #888",
              "box-sizing": "border-box",
              "z-index": 4,
              background: "#fff",
            }}
          >
            <table
              style={{
                "border-collapse": "collapse",
                "table-layout": "fixed",
                width: "max-content",
                "margin-top": "-1px",
                "margin-left": "-1px",
              }}
            >
              <colgroup>
                <For each={Array.from({ length: splitX() > 0 ? COLS : freezeCols() }, (_, c) => c)}>
                  {(c) => <col style={{ width: `${renderedColWidths[c][0]()}px` }} />}
                </For>
              </colgroup>
              <tbody>
                <For each={Array.from({ length: splitY() > 0 ? ROWS : freezeRows() }, (_, r) => r)}>
                  {(r) => (
                    <tr style={{ height: `${renderedRowHeights[r][0]()}px` }}>
                      <For each={Array.from({ length: splitX() > 0 ? COLS : freezeCols() }, (_, c) => c)}>
                        {(c) => renderCell(r, c, "corner")}
                      </For>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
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
              top: "24px",
              left: "40px",
              right: 0,
              height: `${activeTopHeight()}px`,
              //"overflow-x": "auto",
              //"overflow-y": splitY() > 0 ? "auto" : "hidden",
"overflow-x": "hidden",
"overflow-y": splitY() > 0 ? "auto" : "hidden",

              "border-bottom": splitY() > 0 ? "none" : "2px solid #888",
              "box-sizing": "border-box",
              "z-index": 3,
              background: "#fff",
            }}
          >
            <table
              style={{
                "border-collapse": "collapse",
                "table-layout": "fixed",
                width: "max-content",
                "margin-top": "-1px",
                "margin-left": "-1px",
              }}
            >
              <colgroup>
                <For each={Array.from({ length: COLS }, (_, c) => c)}>
                  {(c) => <col style={{ width: `${renderedColWidths[c][0]()}px` }} />}
                </For>
              </colgroup>
              <tbody>
                <For each={Array.from({ length: splitY() > 0 ? ROWS : freezeRows() }, (_, r) => r)}>
                  {(r) => (
                    <tr style={{ height: `${renderedRowHeights[r][0]()}px` }}>
                      <For each={Array.from({ length: COLS }, (_, c) => c)}>
                        {(c) => renderCell(r, c, "top")}
                      </For>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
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
              top: "24px",
              left: "40px",
              bottom: 0,
              width: `${activeLeftWidth()}px`,
              "overflow-x": splitX() > 0 ? "auto" : "hidden", // ← 横のみスクロール可
              "overflow-y": "hidden", // ← 縦スクロールバーを非表示
              "border-right": splitX() > 0 ? "none" : "2px solid #888",
              "box-sizing": "border-box",
              "z-index": 3,
              background: "#fff",
            }}
          >
            <table
              style={{
                "border-collapse": "collapse",
                "table-layout": "fixed",
                width: "max-content",
                "margin-top": "-1px",
                "margin-left": "-1px",
              }}
            >
              <colgroup>
                <For each={Array.from({ length: splitX() > 0 ? COLS : freezeCols() }, (_, c) => c)}>
                  {(c) => <col style={{ width: `${renderedColWidths[c][0]()}px` }} />}
                </For>
              </colgroup>
              <tbody>
                <For each={Array.from({ length: ROWS }, (_, r) => r)}>
                  {(r) => (
                    <tr style={{ height: `${renderedRowHeights[r][0]()}px` }}>
                      <For each={Array.from({ length: splitX() > 0 ? COLS : freezeCols() }, (_, c) => c)}>
                        {(c) => renderCell(r, c, "left")}
                      </For>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
          </div>
        </Show>


        {/* ▼ ここに後半（4. データグリッド本体）を貼り付け */}
        {/* 4. データグリッド本体（スクロール領域・キーボード受付） */}
        {/* 4. データグリッド本体 */}

        {/* 4. データグリッド本体（スクロール領域・キーボード受付） */}
        <div
          ref={gridContainerRef}
          tabIndex={0}
          onKeyDown={handleGridKeyDown}
          onScroll={() => syncScroll("body")}
          style={{
            position: "absolute",
            top: "24px",
            left: "40px",
            right: 0,
            bottom: 0,
            overflow: "auto",
            outline: "none",
            "--freeze-top": `${freezeHeight() + 4}px`,
            "--freeze-left": `${freezeWidth() + 4}px`,
          }}
        >
          <table
            style={{
              "border-collapse": "collapse",
              "table-layout": "fixed",
              width: "max-content",
              "margin-top": "-1px",
              "margin-left": "-1px",
            }}
          >
            <colgroup>
              <For each={Array.from({ length: COLS }, (_, c) => c)}>
                {(c) => (
                  <col
                    data-col-idx={c}
                    ref={(el) => colObserver.observe(el)}
                    style={{ width: `${colWidths[c][0]()}px` }}
                  />
                )}
              </For>
            </colgroup>
            <tbody>
              <For each={Array.from({ length: ROWS }, (_, r) => r)}>
                {(r) => (
                  <tr data-row-idx={r} ref={(el) => rowObserver.observe(el)}>
                    <For each={Array.from({ length: COLS }, (_, c) => c)}>
                      {(c) => renderCell(r, c, "body")}
                    </For>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}


