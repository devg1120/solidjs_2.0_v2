import { createSignal, type JSX } from "solid-js";

type SplitPanelProps = {
  direction?: "horizontal" | "vertical";
  first: JSX.Element;
  second: JSX.Element;
  initialPercent?: number;
  minPercent?: number;
  maxPercent?: number;
};

export function SplitPanel2(props: SplitPanelProps) {
  const [sizePercent, setSizePercent] = createSignal(props.initialPercent ?? 50);
  const [isDragging, setIsDragging] = createSignal(false);
  let containerRef: HTMLDivElement | undefined;

  // リアクティブに方向を判定（動的に切り替えても追従します）
  const isVertical = () => props.direction === "vertical";
  const min = () => props.minPercent ?? 15;
  const max = () => props.maxPercent ?? 85;

  const handlePointerDown = (e: PointerEvent) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setIsDragging(true);
  };

  const handlePointerMove = (e: PointerEvent) => {
    if (!isDragging() || !containerRef) return;
    const rect = containerRef.getBoundingClientRect();

    // 方向に応じて X座標/幅 と Y座標/高さ を切り替え
    const rawPercent = isVertical()
      ? ((e.clientY - rect.top) / rect.height) * 100
      : ((e.clientX - rect.left) / rect.width) * 100;

    const clamped = Math.min(Math.max(rawPercent, min()), max());
    setSizePercent(clamped);
  };

  const handlePointerUp = (e: PointerEvent) => {
    if (!isDragging()) return;
    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    setIsDragging(false);
  };

  return (
    <div
      ref={containerRef}
      style={{
        display: "flex",
        "flex-direction": isVertical() ? "column" : "row",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        "user-select": isDragging() ? "none" : "auto",
      }}
    >
      {/* 1つ目のパネル（左 または 上） */}
      <div
        style={{
          width: isVertical() ? "100%" : `${sizePercent()}%`,
          height: isVertical() ? `${sizePercent()}%` : "100%",
          overflow: "auto",
          "flex-shrink": 0,
        }}
      >
        {props.first}
      </div>

      {/* ドラッグハンドル（ガター） */}
      <div
        role="separator"
        aria-orientation={isVertical() ? "horizontal" : "vertical"}
        aria-valuenow={Math.round(sizePercent())}
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        style={{
          width: isVertical() ? "100%" : "6px",
          height: isVertical() ? "6px" : "100%",
          cursor: isVertical() ? "row-resize" : "col-resize",
          background: isDragging() ? "#3b82f6" : "#e5e7eb",
          transition: "background 0.15s",
          "flex-shrink": 0,
        }}
      />

      {/* 2つ目のパネル（右 または 下） */}
      <div style={{ flex: 1, overflow: "auto", "min-width": 0, "min-height": 0 }}>
        {props.second}
      </div>
    </div>
  );
}
