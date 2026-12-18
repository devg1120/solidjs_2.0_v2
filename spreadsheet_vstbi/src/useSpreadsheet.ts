import { createSignal, createMemo } from "solid-js";

export type Coord = { row: number; col: number };
export type CellPatch = { id: string; oldVal: string; newVal: string };

export const toCellId = ({ row, col }: Coord) =>
  `${String.fromCharCode(65 + col)}${row + 1}`;

export function useSpreadsheet(rows: number, cols: number) {
  // 1. データモデル & リアクティブ計算エンジン
  const rawCells = new Map<string, ReturnType<typeof createSignal<string>>>();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      rawCells.set(toCellId({ row: r, col: c }), createSignal(""));
    }
  }

  const computedCells = new Map<string, () => string | number>();
  const evaluateFormula = (expr: string): string | number => {
    if (!expr.startsWith("=")) {
      const num = Number(expr);
      return expr !== "" && !isNaN(num) ? num : expr;
    }
    try {
      const parsed = expr.slice(1).replace(/\b([A-Z]+[0-9]+)\b/g, (_, ref) => {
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
      createMemo(() => evaluateFormula(getRaw()))
    );
  }

  // 2. Undo / Redo 履歴管理
  const [undoStack, setUndoStack] = createSignal<CellPatch[][]>([]);
  const [redoStack, setRedoStack] = createSignal<CellPatch[][]>([]);

  const applyChanges = (changes: { id: string; newVal: string }[]) => {
    const patches: CellPatch[] = [];
    for (const { id, newVal } of changes) {
      const [getRaw, setRaw] = rawCells.get(id)!;
      const oldVal = getRaw();
      if (oldVal !== newVal) {
        patches.push({ id, oldVal, newVal });
        setRaw(newVal);
      }
    }
    if (patches.length > 0) {
      setUndoStack((prev) => [...prev, patches]);
      setRedoStack([]);
    }
  };

  const undo = () => {
    const stack = undoStack();
    if (stack.length === 0) return;
    const last = stack[stack.length - 1];
    last.forEach(({ id, oldVal }) => rawCells.get(id)![1](oldVal));
    setUndoStack(stack.slice(0, -1));
    setRedoStack((prev) => [...prev, last]);
  };

  const redo = () => {
    const stack = redoStack();
    if (stack.length === 0) return;
    const next = stack[stack.length - 1];
    next.forEach(({ id, newVal }) => rawCells.get(id)![1](newVal));
    setRedoStack(stack.slice(0, -1));
    setUndoStack((prev) => [...prev, next]);
  };

  // 3. 範囲選択（Anchor & Focus）と編集状態
  const [anchor, setAnchor] = createSignal<Coord>({ row: 0, col: 0 });
  const [focus, setFocus] = createSignal<Coord>({ row: 0, col: 0 });
  const [isDragging, setIsDragging] = createSignal(false);
  const [isEditing, setIsEditing] = createSignal(false);
  const [editStartVal, setEditStartVal] = createSignal("");

  const selectionBounds = createMemo(() => {
    const a = anchor();
    const f = focus();
    return {
      minRow: Math.min(a.row, f.row),
      maxRow: Math.max(a.row, f.row),
      minCol: Math.min(a.col, f.col),
      maxCol: Math.max(a.col, f.col),
    };
  });

  const isInSelection = (r: number, c: number) => {
    const b = selectionBounds();
    return r >= b.minRow && r <= b.maxRow && c >= b.minCol && c <= b.maxCol;
  };

  const activeId = () => toCellId(anchor());

  // 4. クリップボード（TSV形式でExcel互換）
  const copySelection = async () => {
    const { minRow, maxRow, minCol, maxCol } = selectionBounds();
    const rowsText: string[] = [];
    for (let r = minRow; r <= maxRow; r++) {
      const colsText: string[] = [];
      for (let c = minCol; c <= maxCol; c++) {
        colsText.push(String(computedCells.get(toCellId({ row: r, col: c }))!()));
      }
      rowsText.push(colsText.join("\t"));
    }
    await navigator.clipboard.writeText(rowsText.join("\n"));
  };

  const pasteSelection = async () => {
    const text = await navigator.clipboard.readText().catch(() => "");
    if (!text) return;

    const lines = text.replace(/\r?\n$/, "").split(/\r?\n/);
    const start = anchor();
    const changes: { id: string; newVal: string }[] = [];

    lines.forEach((line, rIdx) => {
      line.split("\t").forEach((val, cIdx) => {
        const targetRow = start.row + rIdx;
        const targetCol = start.col + cIdx;
        if (targetRow < rows && targetCol < cols) {
          changes.push({ id: toCellId({ row: targetRow, col: targetCol }), newVal: val });
        }
      });
    });

    applyChanges(changes);
    setFocus({
      row: Math.min(rows - 1, start.row + lines.length - 1),
      col: Math.min(cols - 1, start.col + (lines[0]?.split("\t").length ?? 1) - 1),
    });
  };

  // 5. カーソル移動・編集・削除操作
  const moveCursor = (dRow: number, dCol: number, expandRange: boolean) => {
    const base = expandRange ? focus() : anchor();
    const next: Coord = {
      row: Math.max(0, Math.min(rows - 1, base.row + dRow)),
      col: Math.max(0, Math.min(cols - 1, base.col + dCol)),
    };
    setFocus(next);
    if (!expandRange) setAnchor(next);
  };

  const startEditing = (initialChar?: string) => {
    const [getRaw, setRaw] = rawCells.get(activeId())!;
    setEditStartVal(getRaw());
    if (initialChar !== undefined) setRaw(initialChar);
    setIsEditing(true);
  };

/*
  const finishEditing = (cancel = false) => {
    const id = activeId();
    const [getRaw, setRaw] = rawCells.get(id)!;
    if (cancel) {
      setRaw(editStartVal());
    } else {
      const finalVal = getRaw();
      setRaw(editStartVal());
      applyChanges([{ id, newVal: finalVal }]);
    }
    setIsEditing(false);
  };
*/

  const finishEditing = (cancel = false) => {
    if (!isEditing()) return; // ← このガードを追加（EnterとonBlurの二重実行を防止）
    setIsEditing(false);

    const id = activeId();
    const [getRaw, setRaw] = rawCells.get(id)!;
    if (cancel) {
      setRaw(editStartVal());
    } else {
      const finalVal = getRaw();
      setRaw(editStartVal());
      applyChanges([{ id, newVal: finalVal }]);
    }
  };


  const deleteSelection = () => {
    const { minRow, maxRow, minCol, maxCol } = selectionBounds();
    const changes: { id: string; newVal: string }[] = [];
    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        changes.push({ id: toCellId({ row: r, col: c }), newVal: "" });
      }
    }
    applyChanges(changes);
  };

  return {
    rawCells,
    computedCells,
    undoStack,
    redoStack,
    undo,
    redo,
    applyChanges,
    anchor,
    setAnchor,
    focus,
    setFocus,
    isDragging,
    setIsDragging,
    isEditing,
    editStartVal,
    setEditStartVal,
    activeId,
    isInSelection,
    copySelection,
    pasteSelection,
    moveCursor,
    startEditing,
    finishEditing,
    deleteSelection,
  };
}
