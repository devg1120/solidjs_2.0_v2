import { createSignal, type JSX } from "solid-js";

type SplitPanelProps = {
  left: JSX.Element;
  right: JSX.Element;
  initialLeftPercent?: number;
  minPercent?: number;
  maxPercent?: number;
};

export function SplitPanel(props: SplitPanelProps) {
  const [leftWidth, setLeftWidth] = createSignal(props.initialLeftPercent ?? 50);
  const [isDragging, setIsDragging] = createSignal(false);
  let containerRef: HTMLDivElement | undefined;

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
    const rawPercent = ((e.clientX - rect.left) / rect.width) * 100;
    const clamped = Math.min(Math.max(rawPercent, min()), max());
    setLeftWidth(clamped);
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
        width: "100%",
        height: "100%",
        overflow: "hidden",
        "user-select": isDragging() ? "none" : "auto",
      }}
    >
      {/* 左パネル */}
      <div style={{ width: `${leftWidth()}%`, overflow: "auto" }}>
        {props.left}
      </div>

      {/* ドラッグハンドル（ガター） */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-valuenow={Math.round(leftWidth())}
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        style={{
          width: "6px",
          cursor: "col-resize",
          background: isDragging() ? "#3b82f6" : "#e5e7eb",
          transition: "background 0.15s",
          "flex-shrink": 0,
        }}
      />

      {/* 右パネル */}
      <div style={{ flex: 1, overflow: "auto" }}>
        {props.right}
      </div>
    </div>
  );
}
