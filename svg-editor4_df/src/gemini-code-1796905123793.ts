import { For, Match, Show, Switch } from 'solid-js';
import type {
  Connector,
  EditorTheme,
  MarqueeBox,
  ResizeCorner,
  Shape,
} from '../types';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  DEFAULT_BORDER_COLOR,
  DEFAULT_BORDER_WIDTH,
  DEFAULT_GRADIENT_ANGLE,
  DEFAULT_GRADIENT_END,
  DEFAULT_SHADOW_BLUR,
  DEFAULT_SHADOW_COLOR,
  DEFAULT_SHADOW_OFFSET_X,
  DEFAULT_SHADOW_OFFSET_Y,
  LANE_HEADER_HEIGHT,
  RESIZE_CORNERS,
} from '../constants';
import {
  angleToGradientCoords,
  computeConnectorGeometry,
  fmtNum,
  getBorderDashArray,
  getDiamondPoints,
  getDoubleLineMetrics,
  getEffectiveLabelFontSize,
  getHiddenShapeIdsByCollapsedLanes,
  getShapeBounds,
} from '../geometry';
import {
  collectShapesWithEffects,
  getGradientDefId,
  getShadowDefId,
  resolveFillAttr,
} from '../serializer';
import { getInputStyle, getToolBtnStyle } from '../styles';

export interface CanvasStageProps {
  theme: EditorTheme;
  darkMode: boolean;
  shapes: Shape[];
  connectors: Connector[];
  selectedIds: string[];
  selectedConnectorId: string | null;
  editingShape: Shape | null;
  connectMode: boolean;
  connectSourceId: string | null;
  canvasBg: string;
  snapEnabled: boolean;
  gridSize: number;
  zoom: number;
  marquee: MarqueeBox | null;
  statusMessage: string;
  onRegisterSvgRef: (el: SVGSVGElement) => void;
  onCanvasPointerDown: (e: PointerEvent) => void;
  onCanvasPointerMove: (e: PointerEvent) => void;
  onCanvasPointerUp: () => void;
  onShapePointerDown: (e: PointerEvent, shape: Shape) => void;
  onShapeDoubleClick: (e: MouseEvent, shape: Shape) => void;
  onResizeCornerDown: (e: PointerEvent, shape: Shape, corner: ResizeCorner) => void;
  onEndpointDown: (e: PointerEvent, shape: Shape, mode: 'endpoint1' | 'endpoint2') => void;
  onWaypointDown: (e: PointerEvent, connId: string) => void;
  onSelectConnector: (connId: string) => void;
  onToggleLaneCollapse: (laneId: string) => void;
  onInlineEditInput: (shape: Shape, value: string) => void;
  onInlineEditFinish: () => void;
}

export default function CanvasStage(props: CanvasStageProps) {
  const hiddenShapeIds = () => getHiddenShapeIdsByCollapsedLanes(props.shapes);

  const renderNodeLabelOverlay = (shape: Shape) => {
    if (
      !shape.label ||
      (shape.type !== 'rect' && shape.type !== 'ellipse' && shape.type !== 'diamond')
    ) {
      return null;
    }
    const cx = shape.x + shape.width / 2;
    const cy = shape.y + shape.height / 2;
    const fs = getEffectiveLabelFontSize(shape);
    return (
      <text
        x={cx}
        y={cy}
        fill={shape.labelColor || '#ffffff'}
        font-size={fs}
        font-weight={shape.labelFontWeight || 'bold'}
        text-anchor="middle"
        dominant-baseline="central"
        style={{ 'pointer-events': 'none', 'user-select': 'none' }}
      >
        {shape.label}
      </text>
    );
  };

  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        'flex-direction': 'column',
        'background-color': props.theme.workspaceBg,
        'background-image': `radial-gradient(${props.theme.workspaceDot} 1px, transparent 1px)`,
        'background-size': '16px 16px',
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      <Show when={props.statusMessage}>
        <div
          style={{
            position: 'absolute',
            top: '14px',
            left: '50%',
            transform: 'translateX(-50%)',
            'background-color': props.darkMode ? '#3b82f6' : '#0f172a',
            color: '#ffffff',
            padding: '6px 14px',
            'border-radius': '999px',
            'font-size': '12px',
            'font-weight': '500',
            'box-shadow': '0 4px 12px rgba(0, 0, 0, 0.28)',
            'z-index': 20,
          }}
        >
          {props.statusMessage}
        </div>
      </Show>

      {/* インラインラベル／テキスト編集バー */}
      <Show when={props.editingShape}>
        {(es) => (
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              top: '50px',
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'flex',
              'align-items': 'center',
              gap: '8px',
              padding: '8px 12px',
              'border-radius': '10px',
              'background-color': props.theme.surface,
              border: `1px solid ${props.theme.activeBorder}`,
              'box-shadow': '0 10px 24px rgba(0, 0, 0, 0.25)',
              'z-index': 25,
            }}
          >
            <span style={{ 'font-size': '11px', 'font-weight': '700', color: props.theme.activeText }}>
              {es().type === 'text' ? 'テキスト編集' : 'ラベル編集'}
            </span>
            <input
              type="text"
              autofocus
              value={es().type === 'text' ? es().text || '' : es().label || ''}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'Escape') {
                  props.onInlineEditFinish();
                }
              }}
              onInput={(e) => props.onInlineEditInput(es(), e.currentTarget.value)}
              style={{ ...getInputStyle(props.theme), width: '220px' }}
            />
            <button
              type="button"
              style={getToolBtnStyle(props.theme, true)}
              onClick={props.onInlineEditFinish}
            >
              完了
            </button>
          </div>
        )}
      </Show>

      <div
        style={{
          flex: 1,
          overflow: 'auto',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          padding: '28px',
        }}
      >
        <div
          style={{
            width: `${CANVAS_WIDTH * props.zoom}px`,
            height: `${CANVAS_HEIGHT * props.zoom}px`,
            'box-shadow': props.darkMode
              ? '0 16px 36px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(148, 163, 184, 0.14)'
              : '0 12px 32px rgba(15, 23, 42, 0.14), 0 2px 6px rgba(15, 23, 42, 0.08)',
            'border-radius': '4px',
            'background-color': props.canvasBg,
            flex: 'none',
          }}
        >
          <svg
            ref={props.onRegisterSvgRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            style={{
              'background-color': props.canvasBg,
              'touch-action': 'none',
              'user-select': 'none',
              transform: `scale(${props.zoom})`,
              'transform-origin': 'top left',
              display: 'block',
            }}
            onPointerDown={props.onCanvasPointerDown}
            onPointerMove={props.onCanvasPointerMove}
            onPointerUp={props.onCanvasPointerUp}
          >
            <defs>
              <Show when={props.snapEnabled}>
                <pattern
                  id="editor-grid-pattern"
                  width={props.gridSize}
                  height={props.gridSize}
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d={`M ${props.gridSize} 0 L 0 0 0 ${props.gridSize}`}
                    fill="none"
                    stroke={props.canvasBg.toLowerCase() === '#0f172a' ? '#1e293b' : '#e2e8f0'}
                    stroke-width={1}
                  />
                </pattern>
              </Show>

              <For each={collectShapesWithEffects(props.shapes)}>
                {(s) => {
                  const coords = () => angleToGradientCoords(s.gradientAngle ?? DEFAULT_GRADIENT_ANGLE);
                  return (
                    <>
                      <Show when={s.fillType === 'gradient'}>
                        <linearGradient
                          id={getGradientDefId(s)}
                          x1={coords().x1}
                          y1={coords().y1}
                          x2={coords().x2}
                          y2={coords().y2}
                        >
                          <stop offset="0%" stop-color={s.fill} />
                          <stop
                            offset="100%"
                            stop-color={s.gradientEndColor || DEFAULT_GRADIENT_END}
                          />
                        </linearGradient>
                      </Show>
                      <Show when={s.shadowEnabled}>
                        <filter id={getShadowDefId(s)} x="-30%" y="-30%" width="160%" height="160%">
                          <feDropShadow
                            dx={s.shadowOffsetX ?? DEFAULT_SHADOW_OFFSET_X}
                            dy={s.shadowOffsetY ?? DEFAULT_SHADOW_OFFSET_Y}
                            stdDeviation={(s.shadowBlur ?? DEFAULT_SHADOW_BLUR) / 2}
                            flood-color={s.shadowColor || DEFAULT_SHADOW_COLOR}
                            flood-opacity="0.32"
                          />
                        </filter>
                      </Show>
                    </>
                  );
                }}
              </For>
            </defs>

            <Show when={props.snapEnabled}>
              <rect
                x={0}
                y={0}
                width={CANVAS_WIDTH}
                height={CANVAS_HEIGHT}
                fill="url(#editor-grid-pattern)"
                style={{ 'pointer-events': 'none' }}
              />
            </Show>

            {/* 1. 終端位置が「中心」のコネクタ（要素の背面） */}
            <For each={props.connectors.filter((c) => c.anchorMode === 'center')}>
              {(conn) => {
                const geom = () => computeConnectorGeometry(conn, props.shapes, props.connectors);
                const isSelected = () => props.selectedConnectorId === conn.id;
                const strokeColor = () => (isSelected() ? '#3b82f6' : conn.stroke);
                return (
                  <Show when={geom()}>
                    {(g) => (
                      <g opacity={conn.opacity ?? 1}>
                        <path
                          d={g().pathD}
                          fill="none"
                          stroke="transparent"
                          stroke-width={Math.max(12, conn.strokeWidth + 8)}
                          style={{ cursor: 'pointer' }}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            props.onSelectConnector(conn.id);
                          }}
                        />
                        <path
                          d={g().pathD}
                          fill="none"
                          stroke={strokeColor()}
                          stroke-width={isSelected() ? conn.strokeWidth + 1 : conn.strokeWidth}
                          stroke-dasharray={isSelected() ? '6 3' : undefined}
                          style={{ 'pointer-events': 'none' }}
                        />
                        <Show when={isSelected()}>
                          <circle
                            cx={g().midX}
                            cy={g().midY}
                            r={6}
                            fill="#f59e0b"
                            stroke="#ffffff"
                            stroke-width={2}
                            style={{ cursor: 'move' }}
                            onPointerDown={(e) => props.onWaypointDown(e, conn.id)}
                          />
                        </Show>
                      </g>
                    )}
                  </Show>
                );
              }}
            </For>

            {/* 2. 図形要素（折りたたみレーン内の要素は非表示） */}
            <For each={props.shapes.filter((s) => !hiddenShapeIds().has(s.id))}>
              {(shape) => {
                const isSelected = () => props.selectedIds.includes(shape.id);
                const isSingleSelected = () =>
                  props.selectedIds.length === 1 && props.selectedIds[0] === shape.id;
                const isConnectSource = () => props.connectSourceId === shape.id;
                const bounds = () => getShapeBounds(shape);
                const hasBorder = () => Boolean(shape.borderEnabled);
                const isDoubleBorder = () => hasBorder() && shape.borderStyle === 'double';
                const borderColor = () => shape.borderColor || DEFAULT_BORDER_COLOR;
                const borderWidth = () => Math.max(1, shape.borderWidth ?? DEFAULT_BORDER_WIDTH);
                const borderDash = () => getBorderDashArray(shape.borderStyle, borderWidth());
                const doubleMetrics = () => getDoubleLineMetrics(borderWidth());
                const resolvedFill = () => resolveFillAttr(shape);
                const resolvedFilter = () =>
                  shape.shadowEnabled ? `url(#${getShadowDefId(shape)})` : undefined;
                const shapeOpacity = () => shape.opacity ?? 1;

                return (
                  <Switch>
                    <Match when={shape.type === 'lane'}>
                      {(() => {
                        const h = () => (shape.collapsed ? LANE_HEADER_HEIGHT : shape.height);
                        const rx = () => Math.max(0, shape.cornerRadius ?? 8);
                        return (
                          <g opacity={shapeOpacity()}>
                            <rect
                              x={shape.x}
                              y={shape.y}
                              width={shape.width}
                              height={h()}
                              rx={rx()}
                              ry={rx()}
                              fill={shape.fill}
                              fill-opacity={0.08}
                              stroke={shape.borderColor || shape.fill}
                              stroke-width={shape.borderWidth ?? 1.5}
                              style={{ cursor: 'grab' }}
                              onPointerDown={(e) => props.onShapePointerDown(e, shape)}
                              onDblClick={(e) => props.onShapeDoubleClick(e, shape)}
                            />
                            <rect
                              x={shape.x}
                              y={shape.y}
                              width={shape.width}
                              height={LANE_HEADER_HEIGHT}
                              rx={rx()}
                              ry={rx()}
                              fill={shape.fill}
                              style={{ cursor: 'grab' }}
                              onPointerDown={(e) => props.onShapePointerDown(e, shape)}
                              onDblClick={(e) => props.onShapeDoubleClick(e, shape)}
                            />
                            <text
                              x={shape.x + 14}
                              y={shape.y + LANE_HEADER_HEIGHT / 2}
                              fill={shape.labelColor || '#ffffff'}
                              font-size={shape.labelFontSize ?? 13}
                              font-weight="bold"
                              dominant-baseline="central"
                              style={{ 'pointer-events': 'none', 'user-select': 'none' }}
                            >
                              {shape.label || 'スイムレーン'}
                            </text>
                            <g
                              style={{ cursor: 'pointer' }}
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                props.onToggleLaneCollapse(shape.id);
                              }}
                            >
                              <rect
                                x={shape.x + shape.width - 28}
                                y={shape.y + 6}
                                width={20}
                                height={20}
                                rx={4}
                                fill="rgba(255,255,255,0.22)"
                              />
                              <text
                                x={shape.x + shape.width - 18}
                                y={shape.y + 16}
                                fill="#ffffff"
                                font-size="11"
                                font-weight="bold"
                                text-anchor="middle"
                                dominant-baseline="central"
                              >
                                {shape.collapsed ? '▸' : '▾'}
                              </text>
                            </g>
                            <Show when={isSelected()}>
                              <rect
                                x={shape.x - 2}
                                y={shape.y - 2}
                                width={shape.width + 4}
                                height={h() + 4}
                                rx={rx() + 2}
                                ry={rx() + 2}
                                fill="none"
                                stroke="#3b82f6"
                                stroke-width={2}
                                stroke-dasharray="4 2"
                                style={{ 'pointer-events': 'none' }}
                              />
                            </Show>
                            <Show when={isSingleSelected() && !shape.collapsed}>
                              <For each={RESIZE_CORNERS}>
                                {(c) => {
                                  const b = bounds();
                                  const cx = c.key === 'nw' || c.key === 'sw' ? b.minX : b.maxX;
                                  const cy = c.key === 'nw' || c.key === 'ne' ? b.minY : b.maxY;
                                  return (
                                    <rect
                                      x={cx - 4}
                                      y={cy - 4}
                                      width={8}
                                      height={8}
                                      rx={2}
                                      fill="#ffffff"
                                      stroke="#3b82f6"
                                      stroke-width={2}
                                      style={{ cursor: c.cursor }}
                                      onPointerDown={(e) => props.onResizeCornerDown(e, shape, c.key)}
                                    />
                                  );
                                }}
                              </For>
                            </Show>
                          </g>
                        );
                      })()}
                    </Match>

                    <Match when={shape.type === 'rect'}>
                      <g opacity={shapeOpacity()}>
                        <rect
                          x={shape.x}
                          y={shape.y}
                          width={shape.width}
                          height={shape.height}
                          rx={Math.max(0, shape.cornerRadius ?? 0)}
                          ry={Math.max(0, shape.cornerRadius ?? 0)}
                          fill={resolvedFill()}
                          filter={resolvedFilter()}
                          stroke={hasBorder() ? borderColor() : 'none'}
                          stroke-width={
                            hasBorder()
                              ? isDoubleBorder()
                                ? doubleMetrics().subStrokeWidth
                                : borderWidth()
                              : 0
                          }
                          stroke-dasharray={
                            hasBorder() && !isDoubleBorder() ? borderDash() : undefined
                          }
                          style={{ cursor: props.connectMode ? 'crosshair' : 'grab' }}
                          onPointerDown={(e) => props.onShapePointerDown(e, shape)}
                          onDblClick={(e) => props.onShapeDoubleClick(e, shape)}
                        />
                        {renderNodeLabelOverlay(shape)}
                        <Show when={isDoubleBorder()}>
                          <rect
                            x={shape.x + doubleMetrics().inset}
                            y={shape.y + doubleMetrics().inset}
                            width={Math.max(1, shape.width - doubleMetrics().inset * 2)}
                            height={Math.max(1, shape.height - doubleMetrics().inset * 2)}
                            rx={Math.max(0, (shape.cornerRadius ?? 0) - doubleMetrics().inset * 0.6)}
                            ry={Math.max(0, (shape.cornerRadius ?? 0) - doubleMetrics().inset * 0.6)}
                            fill="none"
                            stroke={borderColor()}
                            stroke-width={doubleMetrics().subStrokeWidth}
                            style={{ 'pointer-events': 'none' }}
                          />
                        </Show>
                        <Show when={isConnectSource() || isSelected()}>
                          <rect
                            x={shape.x - 2}
                            y={shape.y - 2}
                            width={shape.width + 4}
                            height={shape.height + 4}
                            rx={Math.max(0, (shape.cornerRadius ?? 0) + 2)}
                            ry={Math.max(0, (shape.cornerRadius ?? 0) + 2)}
                            fill="none"
                            stroke={isConnectSource() ? '#16a34a' : '#3b82f6'}
                            stroke-width={2}
                            stroke-dasharray={isConnectSource() ? undefined : '4 2'}
                            style={{ 'pointer-events': 'none' }}
                          />
                        </Show>
                        <Show when={isSingleSelected() && !props.connectMode}>
                          <For each={RESIZE_CORNERS}>
                            {(c) => {
                              const b = bounds();
                              const cx = c.key === 'nw' || c.key === 'sw' ? b.minX : b.maxX;
                              const cy = c.key === 'nw' || c.key === 'ne' ? b.minY : b.maxY;
                              return (
                                <rect
                                  x={cx - 4}
                                  y={cy - 4}
                                  width={8}
                                  height={8}
                                  rx={2}
                                  fill="#ffffff"
                                  stroke="#3b82f6"
                                  stroke-width={2}
                                  style={{ cursor: c.cursor }}
                                  onPointerDown={(e) => props.onResizeCornerDown(e, shape, c.key)}
                                />
                              );
                            }}
                          </For>
                        </Show>
                      </g>
                    </Match>

                    <Match when={shape.type === 'ellipse'}>
                      <g opacity={shapeOpacity()}>
                        <ellipse
                          cx={shape.x + shape.width / 2}
                          cy={shape.y + shape.height / 2}
                          rx={shape.width / 2}
                          ry={shape.height / 2}
                          fill={resolvedFill()}
                          filter={resolvedFilter()}
                          stroke={hasBorder() ? borderColor() : 'none'}
                          stroke-width={
                            hasBorder()
                              ? isDoubleBorder()
                                ? doubleMetrics().subStrokeWidth
                                : borderWidth()
                              : 0
                          }
                          stroke-dasharray={
                            hasBorder() && !isDoubleBorder() ? borderDash() : undefined
                          }
                          style={{ cursor: props.connectMode ? 'crosshair' : 'grab' }}
                          onPointerDown={(e) => props.onShapePointerDown(e, shape)}
                          onDblClick={(e) => props.onShapeDoubleClick(e, shape)}
                        />
                        {renderNodeLabelOverlay(shape)}
                        <Show when={isDoubleBorder()}>
                          <ellipse
                            cx={shape.x + shape.width / 2}
                            cy={shape.y + shape.height / 2}
                            rx={Math.max(1, shape.width / 2 - doubleMetrics().inset)}
                            ry={Math.max(1, shape.height / 2 - doubleMetrics().inset)}
                            fill="none"
                            stroke={borderColor()}
                            stroke-width={doubleMetrics().subStrokeWidth}
                            style={{ 'pointer-events': 'none' }}
                          />
                        </Show>
                        <Show when={isConnectSource() || isSelected()}>
                          <ellipse
                            cx={shape.x + shape.width / 2}
                            cy={shape.y + shape.height / 2}
                            rx={shape.width / 2 + 2}
                            ry={shape.height / 2 + 2}
                            fill="none"
                            stroke={isConnectSource() ? '#16a34a' : '#3b82f6'}
                            stroke-width={2}
                            stroke-dasharray={isConnectSource() ? undefined : '4 2'}
                            style={{ 'pointer-events': 'none' }}
                          />
                        </Show>
                        <Show when={isSingleSelected() && !props.connectMode}>
                          <For each={RESIZE_CORNERS}>
                            {(c) => {
                              const b = bounds();
                              const cx = c.key === 'nw' || c.key === 'sw' ? b.minX : b.maxX;
                              const cy = c.key === 'nw' || c.key === 'ne' ? b.minY : b.maxY;
                              return (
                                <rect
                                  x={cx - 4}
                                  y={cy - 4}
                                  width={8}
                                  height={8}
                                  rx={2}
                                  fill="#ffffff"
                                  stroke="#3b82f6"
                                  stroke-width={2}
                                  style={{ cursor: c.cursor }}
                                  onPointerDown={(e) => props.onResizeCornerDown(e, shape, c.key)}
                                />
                              );
                            }}
                          </For>
                        </Show>
                      </g>
                    </Match>

                    <Match when={shape.type === 'diamond'}>
                      <g opacity={shapeOpacity()}>
                        <polygon
                          points={getDiamondPoints(shape)}
                          fill={resolvedFill()}
                          filter={resolvedFilter()}
                          stroke={hasBorder() ? borderColor() : 'none'}
                          stroke-width={
                            hasBorder()
                              ? isDoubleBorder()
                                ? doubleMetrics().subStrokeWidth
                                : borderWidth()
                              : 0
                          }
                          stroke-dasharray={
                            hasBorder() && !isDoubleBorder() ? borderDash() : undefined
                          }
                          style={{ cursor: props.connectMode ? 'crosshair' : 'grab' }}
                          onPointerDown={(e) => props.onShapePointerDown(e, shape)}
                          onDblClick={(e) => props.onShapeDoubleClick(e, shape)}
                        />
                        {renderNodeLabelOverlay(shape)}
                        <Show when={isDoubleBorder()}>
                          <polygon
                            points={getDiamondPoints(shape, doubleMetrics().inset)}
                            fill="none"
                            stroke={borderColor()}
                            stroke-width={doubleMetrics().subStrokeWidth}
                            style={{ 'pointer-events': 'none' }}
                          />
                        </Show>
                        <Show when={isConnectSource() || isSelected()}>
                          <polygon
                            points={getDiamondPoints(shape)}
                            fill="none"
                            stroke={isConnectSource() ? '#16a34a' : '#3b82f6'}
                            stroke-width={2}
                            stroke-dasharray={isConnectSource() ? undefined : '4 2'}
                            style={{ 'pointer-events': 'none' }}
                          />
                        </Show>
                        <Show when={isSingleSelected() && !props.connectMode}>
                          <For each={RESIZE_CORNERS}>
                            {(c) => {
                              const b = bounds();
                              const cx = c.key === 'nw' || c.key === 'sw' ? b.minX : b.maxX;
                              const cy = c.key === 'nw' || c.key === 'ne' ? b.minY : b.maxY;
                              return (
                                <rect
                                  x={cx - 4}
                                  y={cy - 4}
                                  width={8}
                                  height={8}
                                  rx={2}
                                  fill="#ffffff"
                                  stroke="#3b82f6"
                                  stroke-width={2}
                                  style={{ cursor: c.cursor }}
                                  onPointerDown={(e) => props.onResizeCornerDown(e, shape, c.key)}
                                />
                              );
                            }}
                          </For>
                        </Show>
                      </g>
                    </Match>

                    <Match when={shape.type === 'line'}>
                      <g opacity={shapeOpacity()}>
                        <line
                          x1={shape.x}
                          y1={shape.y}
                          x2={shape.x2 ?? shape.x + 100}
                          y2={shape.y2 ?? shape.y}
                          stroke="transparent"
                          stroke-width={Math.max(14, (shape.strokeWidth ?? 4) + 10)}
                          stroke-linecap="round"
                          style={{ cursor: props.connectMode ? 'crosshair' : 'grab' }}
                          onPointerDown={(e) => props.onShapePointerDown(e, shape)}
                        />
                        <line
                          x1={shape.x}
                          y1={shape.y}
                          x2={shape.x2 ?? shape.x + 100}
                          y2={shape.y2 ?? shape.y}
                          stroke={isConnectSource() ? '#16a34a' : shape.fill}
                          stroke-width={shape.strokeWidth ?? 4}
                          stroke-linecap="round"
                          filter={resolvedFilter()}
                          style={{ 'pointer-events': 'none' }}
                        />
                        <Show when={isSingleSelected() && !props.connectMode}>
                          <circle
                            cx={shape.x}
                            cy={shape.y}
                            r={6}
                            fill="#ffffff"
                            stroke="#3b82f6"
                            stroke-width={2}
                            style={{ cursor: 'move' }}
                            onPointerDown={(e) => props.onEndpointDown(e, shape, 'endpoint1')}
                          />
                          <circle
                            cx={shape.x2 ?? shape.x + 100}
                            cy={shape.y2 ?? shape.y}
                            r={6}
                            fill="#ffffff"
                            stroke="#3b82f6"
                            stroke-width={2}
                            style={{ cursor: 'move' }}
                            onPointerDown={(e) => props.onEndpointDown(e, shape, 'endpoint2')}
                          />
                        </Show>
                      </g>
                    </Match>

                    <Match when={shape.type === 'text'}>
                      <text
                        x={shape.x}
                        y={shape.y}
                        fill={shape.fill}
                        opacity={shapeOpacity()}
                        filter={resolvedFilter()}
                        stroke={hasBorder() ? borderColor() : 'none'}
                        stroke-width={hasBorder() ? Math.max(0.5, borderWidth() * 0.4) : 0}
                        stroke-dasharray={
                          hasBorder() && !isDoubleBorder() ? borderDash() : undefined
                        }
                        font-size={shape.fontSize || 24}
                        font-family={shape.fontFamily || 'sans-serif'}
                        font-weight={shape.fontWeight || 'normal'}
                        font-style={shape.fontStyle || 'normal'}
                        text-anchor={shape.textAlign || 'start'}
                        dominant-baseline="hanging"
                        style={{
                          cursor: props.connectMode ? 'crosshair' : 'grab',
                          'user-select': 'none',
                          'text-decoration': isConnectSource()
                            ? 'underline wavy #16a34a'
                            : isSelected()
                              ? 'underline dashed #3b82f6'
                              : hasBorder()
                                ? isDoubleBorder()
                                  ? 'underline double'
                                  : 'underline'
                                : 'none',
                        }}
                        onPointerDown={(e) => props.onShapePointerDown(e, shape)}
                        onDblClick={(e) => props.onShapeDoubleClick(e, shape)}
                      >
                        {shape.text}
                      </text>
                    </Match>

                    <Match when={shape.type === 'group'}>
                      <g
                        opacity={shapeOpacity()}
                        filter={resolvedFilter()}
                        style={{ cursor: props.connectMode ? 'crosshair' : 'grab' }}
                        onPointerDown={(e) => props.onShapePointerDown(e, shape)}
                      >
                        <rect
                          x={bounds().minX}
                          y={bounds().minY}
                          width={Math.max(1, bounds().maxX - bounds().minX)}
                          height={Math.max(1, bounds().maxY - bounds().minY)}
                          fill="transparent"
                        />
                        <For each={shape.children || []}>
                          {(child) => {
                            const cHasBorder = () => Boolean(child.borderEnabled);
                            const cIsDouble = () => cHasBorder() && child.borderStyle === 'double';
                            const cBorderColor = () => child.borderColor || DEFAULT_BORDER_COLOR;
                            const cBorderWidth = () =>
                              Math.max(1, child.borderWidth ?? DEFAULT_BORDER_WIDTH);
                            const cDouble = () => getDoubleLineMetrics(cBorderWidth());
                            const cFill = () => resolveFillAttr(child);
                            const cFilter = () =>
                              child.shadowEnabled ? `url(#${getShadowDefId(child)})` : undefined;

                            return (
                              <Switch>
                                <Match when={child.type === 'rect'}>
                                  <g opacity={child.opacity ?? 1}>
                                    <rect
                                      x={child.x}
                                      y={child.y}
                                      width={child.width}
                                      height={child.height}
                                      rx={Math.max(0, child.cornerRadius ?? 0)}
                                      ry={Math.max(0, child.cornerRadius ?? 0)}
                                      fill={cFill()}
                                      filter={cFilter()}
                                      stroke={cHasBorder() ? cBorderColor() : 'none'}
                                      stroke-width={
                                        cHasBorder()
                                          ? cIsDouble()
                                            ? cDouble().subStrokeWidth
                                            : cBorderWidth()
                                          : 0
                                      }
                                      stroke-dasharray={
                                        cHasBorder() && !cIsDouble()
                                          ? getBorderDashArray(child.borderStyle, cBorderWidth())
                                          : undefined
                                      }
                                    />
                                    {renderNodeLabelOverlay(child)}
                                    <Show when={cIsDouble()}>
                                      <rect
                                        x={child.x + cDouble().inset}
                                        y={child.y + cDouble().inset}
                                        width={Math.max(1, child.width - cDouble().inset * 2)}
                                        height={Math.max(1, child.height - cDouble().inset * 2)}
                                        rx={Math.max(
                                          0,
                                          (child.cornerRadius ?? 0) - cDouble().inset * 0.6
                                        )}
                                        ry={Math.max(
                                          0,
                                          (child.cornerRadius ?? 0) - cDouble().inset * 0.6
                                        )}
                                        fill="none"
                                        stroke={cBorderColor()}
                                        stroke-width={cDouble().subStrokeWidth}
                                      />
                                    </Show>
                                  </g>
                                </Match>
                                <Match when={child.type === 'ellipse'}>
                                  <g opacity={child.opacity ?? 1}>
                                    <ellipse
                                      cx={child.x + child.width / 2}
                                      cy={child.y + child.height / 2}
                                      rx={child.width / 2}
                                      ry={child.height / 2}
                                      fill={cFill()}
                                      filter={cFilter()}
                                      stroke={cHasBorder() ? cBorderColor() : 'none'}
                                      stroke-width={
                                        cHasBorder()
                                          ? cIsDouble()
                                            ? cDouble().subStrokeWidth
                                            : cBorderWidth()
                                          : 0
                                      }
                                      stroke-dasharray={
                                        cHasBorder() && !cIsDouble()
                                          ? getBorderDashArray(child.borderStyle, cBorderWidth())
                                          : undefined
                                      }
                                    />
                                    {renderNodeLabelOverlay(child)}
                                    <Show when={cIsDouble()}>
                                      <ellipse
                                        cx={child.x + child.width / 2}
                                        cy={child.y + child.height / 2}
                                        rx={Math.max(1, child.width / 2 - cDouble().inset)}
                                        ry={Math.max(1, child.height / 2 - cDouble().inset)}
                                        fill="none"
                                        stroke={cBorderColor()}
                                        stroke-width={cDouble().subStrokeWidth}
                                      />
                                    </Show>
                                  </g>
                                </Match>
                                <Match when={child.type === 'diamond'}>
                                  <g opacity={child.opacity ?? 1}>
                                    <polygon
                                      points={getDiamondPoints(child)}
                                      fill={cFill()}
                                      filter={cFilter()}
                                      stroke={cHasBorder() ? cBorderColor() : 'none'}
                                      stroke-width={
                                        cHasBorder()
                                          ? cIsDouble()
                                            ? cDouble().subStrokeWidth
                                            : cBorderWidth()
                                          : 0
                                      }
                                      stroke-dasharray={
                                        cHasBorder() && !cIsDouble()
                                          ? getBorderDashArray(child.borderStyle, cBorderWidth())
                                          : undefined
                                      }
                                    />
                                    {renderNodeLabelOverlay(child)}
                                    <Show when={cIsDouble()}>
                                      <polygon
                                        points={getDiamondPoints(child, cDouble().inset)}
                                        fill="none"
                                        stroke={cBorderColor()}
                                        stroke-width={cDouble().subStrokeWidth}
                                      />
                                    </Show>
                                  </g>
                                </Match>
                                <Match when={child.type === 'line'}>
                                  <line
                                    x1={child.x}
                                    y1={child.y}
                                    x2={child.x2 ?? child.x + 100}
                                    y2={child.y2 ?? child.y}
                                    stroke={child.fill}
                                    opacity={child.opacity ?? 1}
                                    stroke-width={child.strokeWidth ?? 4}
                                    stroke-linecap="round"
                                  />
                                </Match>
                                <Match when={child.type === 'text'}>
                                  <text
                                    x={child.x}
                                    y={child.y}
                                    fill={child.fill}
                                    opacity={child.opacity ?? 1}
                                    font-size={child.fontSize || 24}
                                    font-family={child.fontFamily || 'sans-serif'}
                                    font-weight={child.fontWeight || 'normal'}
                                    font-style={child.fontStyle || 'normal'}
                                    text-anchor={child.textAlign || 'start'}
                                    dominant-baseline="hanging"
                                  >
                                    {child.text}
                                  </text>
                                </Match>
                              </Switch>
                            );
                          }}
                        </For>
                        <Show when={hasBorder()}>
                          <g style={{ 'pointer-events': 'none' }}>
                            <rect
                              x={bounds().minX}
                              y={bounds().minY}
                              width={Math.max(1, bounds().maxX - bounds().minX)}
                              height={Math.max(1, bounds().maxY - bounds().minY)}
                              fill="none"
                              stroke={borderColor()}
                              stroke-width={
                                isDoubleBorder() ? doubleMetrics().subStrokeWidth : borderWidth()
                              }
                              stroke-dasharray={!isDoubleBorder() ? borderDash() : undefined}
                            />
                            <Show when={isDoubleBorder()}>
                              <rect
                                x={bounds().minX + doubleMetrics().inset}
                                y={bounds().minY + doubleMetrics().inset}
                                width={Math.max(
                                  1,
                                  bounds().maxX - bounds().minX - doubleMetrics().inset * 2
                                )}
                                height={Math.max(
                                  1,
                                  bounds().maxY - bounds().minY - doubleMetrics().inset * 2
                                )}
                                fill="none"
                                stroke={borderColor()}
                                stroke-width={doubleMetrics().subStrokeWidth}
                              />
                            </Show>
                          </g>
                        </Show>
                        <Show when={isSelected() || isConnectSource()}>
                          <rect
                            x={bounds().minX - 2}
                            y={bounds().minY - 2}
                            width={bounds().maxX - bounds().minX + 4}
                            height={bounds().maxY - bounds().minY + 4}
                            fill="none"
                            stroke={isConnectSource() ? '#16a34a' : '#8b5cf6'}
                            stroke-width={1.5}
                            stroke-dasharray="4 3"
                            style={{ 'pointer-events': 'none' }}
                          />
                        </Show>
                        <Show when={isSingleSelected() && !props.connectMode}>
                          <For each={RESIZE_CORNERS}>
                            {(c) => {
                              const b = bounds();
                              const cx = c.key === 'nw' || c.key === 'sw' ? b.minX : b.maxX;
                              const cy = c.key === 'nw' || c.key === 'ne' ? b.minY : b.maxY;
                              return (
                                <rect
                                  x={cx - 4}
                                  y={cy - 4}
                                  width={8}
                                  height={8}
                                  rx={2}
                                  fill="#ffffff"
                                  stroke="#3b82f6"
                                  stroke-width={2}
                                  style={{ cursor: c.cursor }}
                                  onPointerDown={(e) => props.onResizeCornerDown(e, shape, c.key)}
                                />
                              );
                            }}
                          </For>
                        </Show>
                      </g>
                    </Match>
                  </Switch>
                );
              }}
            </For>

            {/* 3. 終端位置が「辺」のコネクタ（前面 + ウェイポイントハンドル + ラベルバッジ） */}
            <For each={props.connectors.filter((c) => c.anchorMode === 'edge')}>
              {(conn) => {
                const geom = () => computeConnectorGeometry(conn, props.shapes, props.connectors);
                const isSelected = () => props.selectedConnectorId === conn.id;
                const strokeColor = () => (isSelected() ? '#3b82f6' : conn.stroke);
                const tipSize = () => Math.max(8, conn.strokeWidth * 4 + 4);

                return (
                  <Show when={geom()}>
                    {(g) => (
                      <g opacity={conn.opacity ?? 1}>
                        <path
                          d={g().pathD}
                          fill="none"
                          stroke="transparent"
                          stroke-width={Math.max(12, conn.strokeWidth + 8)}
                          style={{ cursor: 'pointer' }}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            props.onSelectConnector(conn.id);
                          }}
                        />
                        <path
                          d={g().pathD}
                          fill="none"
                          stroke={strokeColor()}
                          stroke-width={isSelected() ? conn.strokeWidth + 1 : conn.strokeWidth}
                          stroke-dasharray={isSelected() ? '6 3' : undefined}
                          style={{ 'pointer-events': 'none' }}
                        />

                        {/* A端（始点）エッジ形状 */}
                        <Show when={g().effectiveStartEndType === 'arrow'}>
                          <g
                            transform={`translate(${fmtNum(g().startX)}, ${fmtNum(g().startY)}) rotate(${fmtNum(g().startTipAngleDeg)})`}
                            style={{ 'pointer-events': 'none' }}
                          >
                            <path
                              d={`M ${fmtNum(-tipSize())} ${fmtNum(-tipSize() * 0.65)} L 0 0 L ${fmtNum(-tipSize())} ${fmtNum(tipSize() * 0.65)}`}
                              fill="none"
                              stroke={strokeColor()}
                              stroke-width={Math.max(2, conn.strokeWidth)}
                              stroke-linecap="round"
                              stroke-linejoin="round"
                            />
                          </g>
                        </Show>
                        <Show when={g().effectiveStartEndType === 'triangle'}>
                          <g
                            transform={`translate(${fmtNum(g().startX)}, ${fmtNum(g().startY)}) rotate(${fmtNum(g().startTipAngleDeg)})`}
                            style={{ 'pointer-events': 'none' }}
                          >
                            <polygon
                              points={`0,0 ${fmtNum(-tipSize() * 1.15)},${fmtNum(-tipSize() * 0.65)} ${fmtNum(-tipSize() * 1.15)},${fmtNum(tipSize() * 0.65)}`}
                              fill={strokeColor()}
                            />
                          </g>
                        </Show>

                        {/* B端（終点）エッジ形状 */}
                        <Show when={g().effectiveEndEdgeType === 'arrow'}>
                          <g
                            transform={`translate(${fmtNum(g().endX)}, ${fmtNum(g().endY)}) rotate(${fmtNum(g().endTipAngleDeg)})`}
                            style={{ 'pointer-events': 'none' }}
                          >
                            <path
                              d={`M ${fmtNum(-tipSize())} ${fmtNum(-tipSize() * 0.65)} L 0 0 L ${fmtNum(-tipSize())} ${fmtNum(tipSize() * 0.65)}`}
                              fill="none"
                              stroke={strokeColor()}
                              stroke-width={Math.max(2, conn.strokeWidth)}
                              stroke-linecap="round"
                              stroke-linejoin="round"
                            />
                          </g>
                        </Show>
                        <Show when={g().effectiveEndEdgeType === 'triangle'}>
                          <g
                            transform={`translate(${fmtNum(g().endX)}, ${fmtNum(g().endY)}) rotate(${fmtNum(g().endTipAngleDeg)})`}
                            style={{ 'pointer-events': 'none' }}
                          >
                            <polygon
                              points={`0,0 ${fmtNum(-tipSize() * 1.15)},${fmtNum(-tipSize() * 0.65)} ${fmtNum(-tipSize() * 1.15)},${fmtNum(tipSize() * 0.65)}`}
                              fill={strokeColor()}
                            />
                          </g>
                        </Show>

                        {/* コネクタラベルバッジ */}
                        <Show when={conn.label}>
                          {(() => {
                            const badgeW = () => Math.max(28, (conn.label?.length || 1) * 11 + 14);
                            return (
                              <g
                                style={{ cursor: 'pointer' }}
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  props.onSelectConnector(conn.id);
                                }}
                              >
                                <rect
                                  x={g().midX - badgeW() / 2}
                                  y={g().midY - 11}
                                  width={badgeW()}
                                  height={22}
                                  rx={11}
                                  fill={props.canvasBg}
                                  stroke={strokeColor()}
                                  stroke-width={1.2}
                                />
                                <text
                                  x={g().midX}
                                  y={g().midY}
                                  fill={strokeColor()}
                                  font-size="11"
                                  font-weight="700"
                                  text-anchor="middle"
                                  dominant-baseline="central"
                                  style={{ 'user-select': 'none' }}
                                >
                                  {conn.label}
                                </text>
                              </g>
                            );
                          })()}
                        </Show>

                        {/* 選択時の経由点（ウェイポイント）ドラッグハンドル */}
                        <Show when={isSelected()}>
                          <circle
                            cx={g().midX}
                            cy={g().midY - (conn.label ? 18 : 0)}
                            r={6}
                            fill="#f59e0b"
                            stroke="#ffffff"
                            stroke-width={2}
                            style={{ cursor: 'move' }}
                            onPointerDown={(e) => props.onWaypointDown(e, conn.id)}
                          />
                        </Show>
                      </g>
                    )}
                  </Show>
                );
              }}
            </For>

            <Show when={props.marquee}>
              {(box) => {
                const x = () => Math.min(box().startX, box().currentX);
                const y = () => Math.min(box().startY, box().currentY);
                const w = () => Math.abs(box().currentX - box().startX);
                const h = () => Math.abs(box().currentY - box().startY);
                return (
                  <rect
                    x={x()}
                    y={y()}
                    width={w()}
                    height={h()}
                    fill="rgba(59, 130, 246, 0.12)"
                    stroke="#3b82f6"
                    stroke-width={1}
                    stroke-dasharray="4 2"
                    style={{ 'pointer-events': 'none' }}
                  />
                );
              }}
            </Show>
          </svg>
        </div>
      </div>

      {/* 下部ステータスバー */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
          padding: '6px 16px',
          'background-color': props.theme.surface,
          'border-top': `1px solid ${props.theme.border}`,
          'font-size': '11px',
          color: props.theme.textMuted,
        }}
      >
        <div>
          アートボード: {CANVAS_WIDTH} × {CANVAS_HEIGHT}px ｜ 要素: {props.shapes.length}個 ｜ コネクタ:{' '}
          {props.connectors.length}本
        </div>
        <div>
          ダブルクリックでラベル編集 ・ オレンジ点で線経由点調整 ・ Ctrl/Cmd+Z で元に戻す
        </div>
      </div>
    </div>
  );
}
```[cite: 1]

---

### 12. `SvgEditor.tsx`（統合メインファイル）

```tsx
import { createSignal, onCleanup } from 'solid-js';
import type {
  AlignType,
  Bounds,
  Connector,
  DiagramPresetType,
  DragMode,
  HistorySnapshot,
  MarqueeBox,
  OrderDirection,
  ResizeCorner,
  ResizeSession,
  Shape,
  ShapeType,
} from './types';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  DEFAULT_BORDER_COLOR,
  DEFAULT_BORDER_STYLE,
  DEFAULT_BORDER_WIDTH,
  DEFAULT_DARK_CANVAS_BG,
  DEFAULT_GRADIENT_ANGLE,
  DEFAULT_GRADIENT_END,
  DEFAULT_LIGHT_CANVAS_BG,
  LANE_HEADER_HEIGHT,
  MAX_HISTORY,
  MAX_ZOOM,
  MIN_SIZE,
  MIN_ZOOM,
  PASTE_STEP,
  ZOOM_STEP,
} from './constants';
import {
  cloneShapeWithNewIds,
  getHiddenShapeIdsByCollapsedLanes,
  getShapeArea,
  getShapeBounds,
  isIntersecting,
  scaleShapeToBounds,
  translateShape,
} from './geometry';
import { createDiagramPreset } from './presets';
import { generateSvgCode, parseJsonToShapes, parseSvgToShapes } from './serializer';
import { getEditorTheme } from './styles';
import ToolbarHeader from './components/ToolbarHeader';
import SubToolbar from './components/SubToolbar';
import CanvasStage from './components/CanvasStage';
import InspectorPanel from './components/InspectorPanel';
import SvgCodeModal from './components/SvgCodeModal';

const INITIAL_SHAPES: Shape[] = [
  {
    id: '1',
    type: 'rect',
    x: 60,
    y: 60,
    width: 160,
    height: 90,
    fill: '#3b82f6',
    fillType: 'gradient',
    gradientEndColor: '#6366f1',
    gradientAngle: 135,
    cornerRadius: 14,
    opacity: 1,
    shadowEnabled: true,
    shadowColor: '#1e3a8a',
    shadowBlur: 8,
    shadowOffsetX: 0,
    shadowOffsetY: 4,
    label: '開始 / 入力',
    labelColor: '#ffffff',
    labelFontSize: 15,
    labelFontWeight: 'bold',
    labelTextAlign: 'middle',
    autoFitLabel: true,
  },
  {
    id: '2',
    type: 'ellipse',
    x: 300,
    y: 70,
    width: 150,
    height: 90,
    fill: '#ec4899',
    fillType: 'gradient',
    gradientEndColor: '#f59e0b',
    gradientAngle: 120,
    opacity: 1,
    shadowEnabled: true,
    shadowColor: '#831843',
    shadowBlur: 8,
    shadowOffsetX: 0,
    shadowOffsetY: 4,
    label: '処理ステップ',
    labelColor: '#ffffff',
    labelFontSize: 14,
    labelFontWeight: 'bold',
    labelTextAlign: 'middle',
    autoFitLabel: true,
  },
  {
    id: '3',
    type: 'diamond',
    x: 420,
    y: 240,
    width: 130,
    height: 100,
    fill: '#8b5cf6',
    fillType: 'solid',
    opacity: 0.95,
    borderEnabled: true,
    borderStyle: 'double',
    borderColor: '#4c1d95',
    borderWidth: 3,
    shadowEnabled: true,
    shadowColor: '#3b0764',
    shadowBlur: 6,
    shadowOffsetX: 0,
    shadowOffsetY: 3,
    label: '分岐判定?',
    labelColor: '#ffffff',
    labelFontSize: 14,
    labelFontWeight: 'bold',
    labelTextAlign: 'middle',
    autoFitLabel: true,
  },
  {
    id: '4',
    type: 'text',
    x: 70,
    y: 260,
    width: 0,
    height: 0,
    fill: '#3b82f6',
    text: 'Modern SVG Studio',
    fontSize: 28,
    fontFamily: 'sans-serif',
    fontWeight: 'bold',
    fontStyle: 'normal',
    textAlign: 'start',
    opacity: 1,
  },
  {
    id: '5',
    type: 'line',
    x: 480,
    y: 50,
    x2: 610,
    y2: 140,
    width: 0,
    height: 0,
    fill: '#06b6d4',
    strokeWidth: 4,
    opacity: 1,
  },
];

const INITIAL_CONNECTORS: Connector[] = [
  {
    id: 'conn-1',
    fromId: '1',
    toId: '2',
    lineType: 'curve',
    anchorMode: 'edge',
    startEdgeEndType: 'none',
    endEdgeEndType: 'triangle',
    stroke: '#64748b',
    strokeWidth: 2,
    opacity: 1,
    label: '次へ',
    waypoint: null,
  },
];

export default function SvgEditor() {
  const [darkMode, setDarkMode] = createSignal<boolean>(false);
  const [shapes, setShapes] = createSignal<Shape[]>(INITIAL_SHAPES);
  const [connectors, setConnectors] = createSignal<Connector[]>(INITIAL_CONNECTORS);

  const [undoStack, setUndoStack] = createSignal<HistorySnapshot[]>([]);
  const [redoStack, setRedoStack] = createSignal<HistorySnapshot[]>([]);

  const [selectedIds, setSelectedIds] = createSignal<string[]>(['1']);
  const [selectedConnectorId, setSelectedConnectorId] = createSignal<string | null>(null);
  const [editingShapeId, setEditingShapeId] = createSignal<string | null>(null);
  const [connectMode, setConnectMode] = createSignal<boolean>(false);
  const [connectSourceId, setConnectSourceId] = createSignal<string | null>(null);

  const [canvasBg, setCanvasBg] = createSignal<string>(DEFAULT_LIGHT_CANVAS_BG);
  const [clipboardShapes, setClipboardShapes] = createSignal<Shape[]>([]);
  const [pasteCount, setPasteCount] = createSignal<number>(0);

  const [snapEnabled, setSnapEnabled] = createSignal<boolean>(true);
  const [gridSize, setGridSize] = createSignal<number>(20);
  const [zoom, setZoom] = createSignal<number>(1);

  const [dragMode, setDragMode] = createSignal<DragMode>(null);
  const [activeEndpointId, setActiveEndpointId] = createSignal<string | null>(null);
  const [activeWaypointConnId, setActiveWaypointConnId] = createSignal<string | null>(null);
  const [resizeSession, setResizeSession] = createSignal<ResizeSession | null>(null);
  const [lastPointer, setLastPointer] = createSignal({ x: 0, y: 0 });
  const [marquee, setMarquee] = createSignal<MarqueeBox | null>(null);
  const [didMutateInDrag, setDidMutateInDrag] = createSignal<boolean>(false);

  const [replaceOnImport, setReplaceOnImport] = createSignal(true);
  const [statusMessage, setStatusMessage] = createSignal<string>('');
  const [showSvgModal, setShowSvgModal] = createSignal<boolean>(false);
  const [presetType, setPresetType] = createSignal<DiagramPresetType>('flowchart');

  let svgRef: SVGSVGElement | undefined;

  const theme = () => getEditorTheme(darkMode());

  const notify = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => {
      setStatusMessage((curr) => (curr === msg ? '' : curr));
    }, 3500);
  };

  const cloneShapesDeep = (list: Shape[]): Shape[] =>
    list.map((s) => ({
      ...s,
      children: s.children ? cloneShapesDeep(s.children) : undefined,
    }));

  const cloneConnectorsDeep = (list: Connector[]): Connector[] =>
    list.map((c) => ({
      ...c,
      waypoint: c.waypoint ? { ...c.waypoint } : null,
    }));

  const pushHistory = () => {
    const snap: HistorySnapshot = {
      shapes: cloneShapesDeep(shapes()),
      connectors: cloneConnectorsDeep(connectors()),
      canvasBg: canvasBg(),
    };
    setUndoStack((prev) => [...prev.slice(-(MAX_HISTORY - 1)), snap]);
    setRedoStack([]);
  };

  const undo = () => {
    const stack = undoStack();
    if (stack.length === 0) return;
    const prevSnap = stack[stack.length - 1];
    const currentSnap: HistorySnapshot = {
      shapes: cloneShapesDeep(shapes()),
      connectors: cloneConnectorsDeep(connectors()),
      canvasBg: canvasBg(),
    };
    setUndoStack(stack.slice(0, -1));
    setRedoStack((r) => [...r, currentSnap]);
    setShapes(cloneShapesDeep(prevSnap.shapes));
    setConnectors(cloneConnectorsDeep(prevSnap.connectors));
    setCanvasBg(prevSnap.canvasBg);
    setSelectedIds([]);
    setSelectedConnectorId(null);
    setEditingShapeId(null);
    notify('操作を元に戻しました');
  };

  const redo = () => {
    const stack = redoStack();
    if (stack.length === 0) return;
    const nextSnap = stack[stack.length - 1];
    const currentSnap: HistorySnapshot = {
      shapes: cloneShapesDeep(shapes()),
      connectors: cloneConnectorsDeep(connectors()),
      canvasBg: canvasBg(),
    };
    setRedoStack(stack.slice(0, -1));
    setUndoStack((u) => [...u, currentSnap]);
    setShapes(cloneShapesDeep(nextSnap.shapes));
    setConnectors(cloneConnectorsDeep(nextSnap.connectors));
    setCanvasBg(nextSnap.canvasBg);
    setSelectedIds([]);
    setSelectedConnectorId(null);
    setEditingShapeId(null);
    notify('操作をやり直しました');
  };

  const toggleDarkMode = () => {
    const next = !darkMode();
    setDarkMode(next);
    const currentBg = canvasBg().toLowerCase();
    if (next && currentBg === DEFAULT_LIGHT_CANVAS_BG.toLowerCase()) {
      setCanvasBg(DEFAULT_DARK_CANVAS_BG);
    } else if (!next && currentBg === DEFAULT_DARK_CANVAS_BG.toLowerCase()) {
      setCanvasBg(DEFAULT_LIGHT_CANVAS_BG);
    }
    notify(next ? 'ダークモードに切り替えました' : 'ライトモードに切り替えました');
  };

  const zoomIn = () => setZoom((z) => Math.min(MAX_ZOOM, Math.round((z + ZOOM_STEP) * 100) / 100));
  const zoomOut = () => setZoom((z) => Math.max(MIN_ZOOM, Math.round((z - ZOOM_STEP) * 100) / 100));
  const resetZoom = () => setZoom(1);

  const snapVal = (val: number) => {
    if (!snapEnabled()) return val;
    const g = gridSize();
    return Math.round(val / g) * g;
  };

  const singleSelectedShape = () => {
    const ids = selectedIds();
    if (ids.length !== 1) return null;
    return shapes().find((s) => s.id === ids[0]) || null;
  };

  const singleSelectedIndex = () => {
    const ids = selectedIds();
    if (ids.length !== 1) return -1;
    return shapes().findIndex((s) => s.id === ids[0]);
  };

  const selectedConnector = () => {
    const cid = selectedConnectorId();
    if (!cid) return null;
    return connectors().find((c) => c.id === cid) || null;
  };

  const editingShape = () => {
    const eid = editingShapeId();
    if (!eid) return null;
    return shapes().find((s) => s.id === eid) || null;
  };

  const hasSelectedGroup = () =>
    shapes().some((s) => selectedIds().includes(s.id) && s.type === 'group');

  const toSvgCoords = (clientX: number, clientY: number) => {
    if (!svgRef) return { x: clientX, y: clientY };
    const rect = svgRef.getBoundingClientRect();
    const scaleX = rect.width > 0 ? rect.width / CANVAS_WIDTH : zoom();
    const scaleY = rect.height > 0 ? rect.height / CANVAS_HEIGHT : zoom();
    return {
      x: (clientX - rect.left) / (scaleX || 1),
      y: (clientY - rect.top) / (scaleY || 1),
    };
  };

  const bringSmallShapesToFront = () => {
    if (shapes().length < 2) return;
    pushHistory();
    setShapes((prev) =>
      [...prev].sort((a, b) => {
        if (a.type === 'lane' && b.type !== 'lane') return -1;
        if (b.type === 'lane' && a.type !== 'lane') return 1;
        return getShapeArea(b) - getShapeArea(a);
      })
    );
    notify('スイムレーンを背面に、小さい図形を前面に整理しました');
  };

  const alignSelectedShapes = (mode: AlignType) => {
    const ids = selectedIds();
    if (ids.length < 2) return;
    const targetShapes = shapes().filter((s) => ids.includes(s.id));
    if (targetShapes.length < 2) return;

    pushHistory();
    const entries = targetShapes.map((s) => ({ shape: s, bounds: getShapeBounds(s) }));
    const groupMinX = Math.min(...entries.map((e) => e.bounds.minX));
    const groupMaxX = Math.max(...entries.map((e) => e.bounds.maxX));
    const groupMinY = Math.min(...entries.map((e) => e.bounds.minY));
    const groupMaxY = Math.max(...entries.map((e) => e.bounds.maxY));
    const groupCenterX = (groupMinX + groupMaxX) / 2;
    const groupCenterY = (groupMinY + groupMaxY) / 2;

    const deltaMap = new Map<string, { dx: number; dy: number }>();

    if (mode === 'distH' && entries.length >= 3) {
      const sorted = [...entries].sort((a, b) => a.bounds.minX - b.bounds.minX);
      const totalWidth = sorted.reduce((acc, e) => acc + (e.bounds.maxX - e.bounds.minX), 0);
      const gap = (groupMaxX - groupMinX - totalWidth) / (sorted.length - 1);
      let cursor = groupMinX;
      for (const item of sorted) {
        deltaMap.set(item.shape.id, { dx: cursor - item.bounds.minX, dy: 0 });
        cursor += item.bounds.maxX - item.bounds.minX + gap;
      }
    } else if (mode === 'distV' && entries.length >= 3) {
      const sorted = [...entries].sort((a, b) => a.bounds.minY - b.bounds.minY);
      const totalHeight = sorted.reduce((acc, e) => acc + (e.bounds.maxY - e.bounds.minY), 0);
      const gap = (groupMaxY - groupMinY - totalHeight) / (sorted.length - 1);
      let cursor = groupMinY;
      for (const item of sorted) {
        deltaMap.set(item.shape.id, { dx: 0, dy: cursor - item.bounds.minY });
        cursor += item.bounds.maxY - item.bounds.minY + gap;
      }
    } else {
      for (const { shape, bounds } of entries) {
        const w = bounds.maxX - bounds.minX;
        const h = bounds.maxY - bounds.minY;
        let dx = 0;
        let dy = 0;
        if (mode === 'left') dx = groupMinX - bounds.minX;
        if (mode === 'centerX') dx = groupCenterX - (bounds.minX + w / 2);
        if (mode === 'right') dx = groupMaxX - bounds.maxX;
        if (mode === 'top') dy = groupMinY - bounds.minY;
        if (mode === 'centerY') dy = groupCenterY - (bounds.minY + h / 2);
        if (mode === 'bottom') dy = groupMaxY - bounds.maxY;
        deltaMap.set(shape.id, { dx, dy });
      }
    }

    setShapes((prev) =>
      prev.map((s) => {
        const d = deltaMap.get(s.id);
        return d ? translateShape(s, d.dx, d.dy) : s;
      })
    );
    notify('選択要素を整列・配置しました');
  };

  const createConnector = (fromId: string, toId: string, label = '') => {
    if (fromId === toId) {
      notify('同じ要素同士は接続できません');
      return;
    }
    pushHistory();
    const newConn: Connector = {
      id: crypto.randomUUID(),
      fromId,
      toId,
      lineType: 'curve',
      anchorMode: 'edge',
      startEdgeEndType: 'none',
      endEdgeEndType: 'arrow',
      stroke: '#64748b',
      strokeWidth: 2,
      opacity: 1,
      label,
      waypoint: null,
    };
    setConnectors((prev) => [...prev, newConn]);
    setSelectedConnectorId(newConn.id);
    setSelectedIds([]);
    notify('コネクタを作成しました');
  };

  const connectSelectedTwoShapes = () => {
    const ids = selectedIds();
    if (ids.length === 2) createConnector(ids[0], ids[1]);
  };

  const updateConnector = (id: string, updates: Partial<Connector>, recordHistory = false) => {
    if (recordHistory) pushHistory();
    setConnectors((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const next = { ...c, ...updates };
        if (next.anchorMode === 'center') {
          next.startEdgeEndType = 'none';
          next.endEdgeEndType = 'none';
        }
        return next;
      })
    );
  };

  const removeConnector = (id: string) => {
    pushHistory();
    setConnectors((prev) => prev.filter((c) => c.id !== id));
    if (selectedConnectorId() === id) setSelectedConnectorId(null);
    notify('コネクタを削除しました');
  };

  const computeNextBoundsFromCorner = (
    corner: ResizeCorner,
    initial: Bounds,
    ptX: number,
    ptY: number
  ): Bounds => {
    let { minX, minY, maxX, maxY } = initial;
    const sx = snapVal(ptX);
    const sy = snapVal(ptY);

    if (corner === 'nw') {
      minX = Math.min(sx, maxX - MIN_SIZE);
      minY = Math.min(sy, maxY - MIN_SIZE);
    } else if (corner === 'ne') {
      maxX = Math.max(sx, minX + MIN_SIZE);
      minY = Math.min(sy, maxY - MIN_SIZE);
    } else if (corner === 'se') {
      maxX = Math.max(sx, minX + MIN_SIZE);
      maxY = Math.max(sy, minY + MIN_SIZE);
    } else if (corner === 'sw') {
      minX = Math.min(sx, maxX - MIN_SIZE);
      maxY = Math.max(sy, minY + MIN_SIZE);
    }
    return { minX, minY, maxX, maxY };
  };

  const copySelected = () => {
    const ids = selectedIds();
    if (ids.length === 0) return;
    const selectedSet = new Set(ids);
    const copied = shapes()
      .filter((s) => selectedSet.has(s.id))
      .map(cloneShapeWithNewIds);
    if (copied.length === 0) return;
    setClipboardShapes(copied);
    setPasteCount(0);
    notify(`${copied.length} 件の要素をコピーしました`);
  };

  const pasteShapes = () => {
    const source = clipboardShapes();
    if (source.length === 0) return;
    pushHistory();
    const nextCount = pasteCount() + 1;
    setPasteCount(nextCount);
    const step = snapEnabled() ? gridSize() : PASTE_STEP;
    const offset = step * nextCount;
    const pasted = source.map((s) => translateShape(cloneShapeWithNewIds(s), offset, offset));
    setShapes((prev) => [...prev, ...pasted]);
    setSelectedIds(pasted.map((s) => s.id));
    setSelectedConnectorId(null);
    notify(`${pasted.length} 件の要素をペーストしました`);
  };

  const removeSelected = () => {
    const cid = selectedConnectorId();
    if (cid) {
      removeConnector(cid);
      return;
    }
    const ids = selectedIds();
    if (ids.length === 0) return;
    pushHistory();
    const selectedSet = new Set(ids);
    setShapes((prev) => prev.filter((s) => !selectedSet.has(s.id)));
    setConnectors((prev) =>
      prev.filter((c) => !selectedSet.has(c.fromId) && !selectedSet.has(c.toId))
    );
    setSelectedIds([]);
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      e.shiftKey ? redo() : undo();
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      redo();
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c') {
      if (selectedIds().length > 0) {
        e.preventDefault();
        copySelected();
      }
    } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v') {
      if (clipboardShapes().length > 0) {
        e.preventDefault();
        pasteShapes();
      }
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      if (selectedIds().length > 0 || selectedConnectorId()) {
        e.preventDefault();
        removeSelected();
      }
    }
  };

  window.addEventListener('keydown', handleKeyDown);
  onCleanup(() => window.removeEventListener('keydown', handleKeyDown));

  const addShape = (type: Exclude<ShapeType, 'group'>, customLabel?: string) => {
    pushHistory();
    const baseX = snapVal(120 + Math.round(Math.random() * 80));
    const baseY = snapVal(100 + Math.round(Math.random() * 80));
    const id = crypto.randomUUID();

    if (type === 'lane') {
      const newLane: Shape = {
        id,
        type: 'lane',
        x: 40,
        y: snapVal(40 + Math.round(Math.random() * 60)),
        width: 580,
        height: 150,
        expandedHeight: 150,
        collapsed: false,
        fill: '#3b82f6',
        opacity: 1,
        cornerRadius: 10,
        borderEnabled: true,
        borderStyle: 'solid',
        borderColor: '#3b82f6',
        borderWidth: 1.5,
        label: customLabel ?? 'スイムレーン / 担当領域',
        labelColor: '#ffffff',
        labelFontSize: 13,
        labelFontWeight: 'bold',
      };
      setShapes((prev) => [newLane, ...prev]);
      setSelectedIds([newLane.id]);
      setSelectedConnectorId(null);
      notify('スイムレーンを追加しました');
      return;
    }

    let newShape: Shape;
    if (type === 'text') {
      newShape = {
        id,
        type,
        x: baseX,
        y: baseY,
        width: 0,
        height: 0,
        fill: darkMode() ? '#f1f5f9' : '#0f172a',
        opacity: 1,
        borderEnabled: false,
        borderStyle: DEFAULT_BORDER_STYLE,
        borderColor: DEFAULT_BORDER_COLOR,
        borderWidth: DEFAULT_BORDER_WIDTH,
        text: customLabel || '新規テキスト',
        fontSize: 24,
        fontFamily: 'sans-serif',
        fontWeight: 'normal',
        fontStyle: 'normal',
        textAlign: 'start',
      };
    } else if (type === 'line') {
      newShape = {
        id,
        type,
        x: baseX,
        y: baseY,
        x2: snapVal(baseX + 140),
        y2: snapVal(baseY + 60),
        width: 0,
        height: 0,
        fill: '#06b6d4',
        opacity: 1,
        strokeWidth: 4,
      };
    } else if (type === 'rect') {
      newShape = {
        id,
        type,
        x: baseX,
        y: baseY,
        width: snapVal(150) || 150,
        height: snapVal(86) || 86,
        fill: '#10b981',
        fillType: 'solid',
        gradientEndColor: DEFAULT_GRADIENT_END,
        gradientAngle: DEFAULT_GRADIENT_ANGLE,
        opacity: 1,
        cornerRadius: 10,
        borderEnabled: false,
        borderStyle: DEFAULT_BORDER_STYLE,
        borderColor: DEFAULT_BORDER_COLOR,
        borderWidth: DEFAULT_BORDER_WIDTH,
        label: customLabel ?? 'ステップ',
        labelColor: '#ffffff',
        labelFontSize: 14,
        labelFontWeight: 'bold',
        labelTextAlign: 'middle',
        autoFitLabel: true,
      };
    } else if (type === 'diamond') {
      newShape = {
        id,
        type,
        x: baseX,
        y: baseY,
        width: snapVal(130) || 130,
        height: snapVal(100) || 100,
        fill: '#8b5cf6',
        fillType: 'solid',
        gradientEndColor: DEFAULT_GRADIENT_END,
        gradientAngle: DEFAULT_GRADIENT_ANGLE,
        opacity: 1,
        borderEnabled: false,
        borderStyle: DEFAULT_BORDER_STYLE,
        borderColor: DEFAULT_BORDER_COLOR,
        borderWidth: DEFAULT_BORDER_WIDTH,
        label: customLabel ?? '条件分岐',
        labelColor: '#ffffff',
        labelFontSize: 14,
        labelFontWeight: 'bold',
        labelTextAlign: 'middle',
        autoFitLabel: true,
      };
    } else {
      newShape = {
        id,
        type,
        x: baseX,
        y: baseY,
        width: snapVal(140) || 140,
        height: snapVal(90) || 90,
        fill: '#f59e0b',
        fillType: 'solid',
        gradientEndColor: DEFAULT_GRADIENT_END,
        gradientAngle: DEFAULT_GRADIENT_ANGLE,
        opacity: 1,
        borderEnabled: false,
        borderStyle: DEFAULT_BORDER_STYLE,
        borderColor: DEFAULT_BORDER_COLOR,
        borderWidth: DEFAULT_BORDER_WIDTH,
        label: customLabel ?? 'ノード',
        labelColor: '#ffffff',
        labelFontSize: 14,
        labelFontWeight: 'bold',
        labelTextAlign: 'middle',
        autoFitLabel: true,
      };
    }

    setShapes((prev) => [...prev, newShape]);
    setSelectedIds([newShape.id]);
    setSelectedConnectorId(null);
  };

  const toggleLaneCollapse = (laneId: string) => {
    const target = shapes().find((s) => s.id === laneId && s.type === 'lane');
    if (!target) return;
    pushHistory();
    const nextCollapsed = !target.collapsed;
    setShapes((prev) =>
      prev.map((s) => {
        if (s.id !== laneId) return s;
        if (nextCollapsed) {
          return {
            ...s,
            collapsed: true,
            expandedHeight: s.height > LANE_HEADER_HEIGHT ? s.height : s.expandedHeight ?? 150,
            height: LANE_HEADER_HEIGHT,
          };
        }
        return { ...s, collapsed: false, height: s.expandedHeight ?? 150 };
      })
    );
    notify(nextCollapsed ? 'スイムレーンを折りたたみました' : 'スイムレーンを展開しました');
  };

  const addConnectedNodeFromSelected = (direction: 'right' | 'down') => {
    const src = singleSelectedShape();
    if (!src || src.type === 'lane') return;
    pushHistory();
    const b = getShapeBounds(src);
    const w = Math.max(120, src.width || 140);
    const h = Math.max(70, src.height || 80);
    const gap = 50;

    const rawX = direction === 'right' ? b.maxX + gap : b.minX;
    const rawY = direction === 'down' ? b.maxY + gap : b.minY;
    const nextX = Math.min(CANVAS_WIDTH - w - 20, Math.max(20, snapVal(rawX)));
    const nextY = Math.min(CANVAS_HEIGHT - h - 20, Math.max(20, snapVal(rawY)));

    const nextNode: Shape = {
      id: crypto.randomUUID(),
      type: 'rect',
      x: nextX,
      y: nextY,
      width: w,
      height: h,
      fill: '#3b82f6',
      fillType: 'solid',
      opacity: 1,
      cornerRadius: 10,
      label: '次の処理',
      labelColor: '#ffffff',
      labelFontSize: 14,
      labelFontWeight: 'bold',
      labelTextAlign: 'middle',
      autoFitLabel: true,
    };

    const nextConn: Connector = {
      id: crypto.randomUUID(),
      fromId: src.id,
      toId: nextNode.id,
      lineType: direction === 'down' ? 'orthogonal' : 'curve',
      anchorMode: 'edge',
      startEdgeEndType: 'none',
      endEdgeEndType: 'arrow',
      stroke: '#64748b',
      strokeWidth: 2,
      opacity: 1,
      label: '',
      waypoint: null,
    };

    setShapes((prev) => [...prev, nextNode]);
    setConnectors((prev) => [...prev, nextConn]);
    setSelectedIds([nextNode.id]);
    setSelectedConnectorId(null);
    notify('接続済みノードを追加しました');
  };

  const applyDiagramPreset = (kind: DiagramPresetType) => {
    pushHistory();
    const preset = createDiagramPreset(kind);
    setShapes(preset.shapes);
    setConnectors(preset.connectors);
    setSelectedIds(preset.selectedIds);
    setSelectedConnectorId(null);
    notify(preset.message);
  };

  const updateShape = (id: string, updates: Partial<Shape>, recordHistory = false) => {
    if (recordHistory) pushHistory();
    setShapes((prev) => prev.map((shape) => (shape.id === id ? { ...shape, ...updates } : shape)));
  };

  const updateSelectedShapesBulk = (updates: Partial<Shape>) => {
    const ids = selectedIds();
    if (ids.length === 0) return;
    pushHistory();
    const idSet = new Set(ids);
    setShapes((prev) => prev.map((s) => (idSet.has(s.id) ? { ...s, ...updates } : s)));
    notify(`${ids.length} 件の要素スタイルを一括更新しました`);
  };

  const groupSelected = () => {
    const ids = selectedIds();
    if (ids.length < 2) return;
    const currentShapes = shapes();
    const targets = currentShapes.filter((s) => ids.includes(s.id) && s.type !== 'lane');
    if (targets.length < 2) return;

    pushHistory();
    let insertIndex = 0;
    currentShapes.forEach((s, idx) => {
      if (ids.includes(s.id)) insertIndex = idx;
    });

    const newGroupId = crypto.randomUUID();
    const tempGroup: Shape = {
      id: newGroupId,
      type: 'group',
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      fill: 'none',
      opacity: 1,
      borderEnabled: false,
      borderStyle: DEFAULT_BORDER_STYLE,
      borderColor: DEFAULT_BORDER_COLOR,
      borderWidth: DEFAULT_BORDER_WIDTH,
      children: targets,
    };
    const bounds = getShapeBounds(tempGroup);
    const groupShape: Shape = {
      ...tempGroup,
      x: bounds.minX,
      y: bounds.minY,
      width: bounds.maxX - bounds.minX,
      height: bounds.maxY - bounds.minY,
    };

    const targetIds = new Set(targets.map((t) => t.id));
    const remainingBefore = currentShapes
      .slice(0, insertIndex + 1)
      .filter((s) => !targetIds.has(s.id));
    const remainingAfter = currentShapes
      .slice(insertIndex + 1)
      .filter((s) => !targetIds.has(s.id));

    setShapes([...remainingBefore, groupShape, ...remainingAfter]);
    setSelectedIds([newGroupId]);
    notify(`${targets.length} 個の要素を合成しました`);
  };

  const ungroupSelected = () => {
    const ids = selectedIds();
    if (ids.length === 0) return;
    const nextShapes: Shape[] = [];
    const nextSelected: string[] = [];
    let ungroupedCount = 0;

    for (const s of shapes()) {
      if (ids.includes(s.id) && s.type === 'group' && s.children) {
        for (const child of s.children) {
          nextShapes.push(child);
          nextSelected.push(child.id);
        }
        ungroupedCount++;
      } else {
        nextShapes.push(s);
        if (ids.includes(s.id)) nextSelected.push(s.id);
      }
    }

    if (ungroupedCount > 0) {
      pushHistory();
      setShapes(nextShapes);
      setSelectedIds(nextSelected);
      notify(`${ungroupedCount} 個の合成グループを解除しました`);
    }
  };

  const moveOrder = (direction: OrderDirection) => {
    const ids = selectedIds();
    if (ids.length === 0) return;
    pushHistory();
    setShapes((prev) => {
      const selectedSet = new Set(ids);
      if (direction === 'front') {
        return [
          ...prev.filter((s) => !selectedSet.has(s.id)),
          ...prev.filter((s) => selectedSet.has(s.id)),
        ];
      }
      if (direction === 'back') {
        return [
          ...prev.filter((s) => selectedSet.has(s.id)),
          ...prev.filter((s) => !selectedSet.has(s.id)),
        ];
      }
      const next = [...prev];
      if (direction === 'forward') {
        for (let i = next.length - 2; i >= 0; i--) {
          if (selectedSet.has(next[i].id) && !selectedSet.has(next[i + 1].id)) {
            [next[i], next[i + 1]] = [next[i + 1], next[i]];
          }
        }
      } else if (direction === 'backward') {
        for (let i = 1; i < next.length; i++) {
          if (selectedSet.has(next[i].id) && !selectedSet.has(next[i - 1].id)) {
            [next[i], next[i - 1]] = [next[i - 1], next[i]];
          }
        }
      }
      return next;
    });
  };

  const handleCanvasPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    setEditingShapeId(null);
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const pt = toSvgCoords(e.clientX, e.clientY);
    const additive = e.shiftKey;
    const baseSelectedIds = additive ? [...selectedIds()] : [];

    setSelectedConnectorId(null);
    if (!additive) setSelectedIds([]);
    setDragMode('marquee');
    setDidMutateInDrag(false);
    setMarquee({
      startX: pt.x,
      startY: pt.y,
      currentX: pt.x,
      currentY: pt.y,
      additive,
      baseSelectedIds,
    });
  };

  const handleShapePointerDown = (e: PointerEvent, shape: Shape) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    if (editingShapeId() === shape.id) return;

    if (connectMode()) {
      if (shape.type === 'lane') {
        notify('スイムレーン自体にはコネクタを接続できません');
        return;
      }
      const src = connectSourceId();
      if (!src) {
        setConnectSourceId(shape.id);
        setSelectedIds([shape.id]);
        setSelectedConnectorId(null);
        notify('接続先の要素をクリックしてください');
      } else {
        createConnector(src, shape.id);
        setConnectSourceId(null);
        setConnectMode(false);
      }
      return;
    }

    svgRef?.setPointerCapture(e.pointerId);
    setSelectedConnectorId(null);

    const current = selectedIds();
    if (e.shiftKey) {
      if (current.includes(shape.id)) {
        setSelectedIds(current.filter((id) => id !== shape.id));
        return;
      }
      setSelectedIds([...current, shape.id]);
    } else if (!current.includes(shape.id)) {
      setSelectedIds([shape.id]);
    }

    setLastPointer(toSvgCoords(e.clientX, e.clientY));
    setDidMutateInDrag(false);
    setDragMode('move');
  };

  const handleShapeDoubleClick = (e: MouseEvent, shape: Shape) => {
    e.stopPropagation();
    if (
      shape.type === 'rect' ||
      shape.type === 'ellipse' ||
      shape.type === 'diamond' ||
      shape.type === 'text' ||
      shape.type === 'lane'
    ) {
      setEditingShapeId(shape.id);
      setSelectedIds([shape.id]);
      setSelectedConnectorId(null);
    }
  };

  const handleResizeCornerDown = (e: PointerEvent, shape: Shape, corner: ResizeCorner) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    svgRef?.setPointerCapture(e.pointerId);
    setSelectedConnectorId(null);
    setSelectedIds([shape.id]);
    setDidMutateInDrag(false);
    setResizeSession({
      shapeId: shape.id,
      corner,
      initialBounds: getShapeBounds(shape),
      initialShape: cloneShapeWithNewIds(shape),
    });
    setDragMode('resize');
  };

  const handleEndpointDown = (e: PointerEvent, shape: Shape, mode: 'endpoint1' | 'endpoint2') => {
    e.stopPropagation();
    if (e.button !== 0) return;
    svgRef?.setPointerCapture(e.pointerId);
    setSelectedConnectorId(null);
    setSelectedIds([shape.id]);
    setActiveEndpointId(shape.id);
    setDidMutateInDrag(false);
    setDragMode(mode);
    setLastPointer(toSvgCoords(e.clientX, e.clientY));
  };

  const handleWaypointDown = (e: PointerEvent, connId: string) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    svgRef?.setPointerCapture(e.pointerId);
    setSelectedConnectorId(connId);
    setSelectedIds([]);
    setActiveWaypointConnId(connId);
    setDidMutateInDrag(false);
    setDragMode('waypoint');
  };

  const expandMoveTargetIds = (baseIds: string[], allShapes: Shape[]): Set<string> => {
    const result = new Set(baseIds);
    for (const id of baseIds) {
      const lane = allShapes.find((s) => s.id === id && s.type === 'lane');
      if (!lane) continue;
      const fullH = lane.collapsed ? lane.expandedHeight ?? 150 : lane.height;
      const laneBox: Bounds = {
        minX: lane.x,
        minY: lane.y,
        maxX: lane.x + lane.width,
        maxY: lane.y + fullH,
      };
      for (const s of allShapes) {
        if (s.type === 'lane' || result.has(s.id)) continue;
        const b = getShapeBounds(s);
        const cx = (b.minX + b.maxX) / 2;
        const cy = (b.minY + b.maxY) / 2;
        if (cx >= laneBox.minX && cx <= laneBox.maxX && cy >= laneBox.minY && cy <= laneBox.maxY) {
          result.add(s.id);
        }
      }
    }
    return result;
  };

  const handleCanvasPointerMove = (e: PointerEvent) => {
    const mode = dragMode();
    if (!mode) return;
    const pt = toSvgCoords(e.clientX, e.clientY);

    if (mode === 'waypoint') {
      const cid = activeWaypointConnId();
      if (!cid) return;
      if (!didMutateInDrag()) {
        pushHistory();
        setDidMutateInDrag(true);
      }
      setConnectors((prev) =>
        prev.map((c) =>
          c.id === cid ? { ...c, waypoint: { x: snapVal(pt.x), y: snapVal(pt.y) } } : c
        )
      );
      return;
    }

    if (mode === 'marquee') {
      const m = marquee();
      if (!m) return;
      const nextMarquee: MarqueeBox = { ...m, currentX: pt.x, currentY: pt.y };
      setMarquee(nextMarquee);

      const box: Bounds = {
        minX: Math.min(nextMarquee.startX, nextMarquee.currentX),
        minY: Math.min(nextMarquee.startY, nextMarquee.currentY),
        maxX: Math.max(nextMarquee.startX, nextMarquee.currentX),
        maxY: Math.max(nextMarquee.startY, nextMarquee.currentY),
      };

      const hiddenSet = getHiddenShapeIdsByCollapsedLanes(shapes());
      const hitIds = shapes()
        .filter(
          (s) => s.type !== 'lane' && !hiddenSet.has(s.id) && isIntersecting(getShapeBounds(s), box)
        )
        .map((s) => s.id);

      setSelectedIds(Array.from(new Set([...nextMarquee.baseSelectedIds, ...hitIds])));
      return;
    }

    if (mode === 'resize') {
      const session = resizeSession();
      if (!session) return;
      if (!didMutateInDrag()) {
        pushHistory();
        setDidMutateInDrag(true);
      }
      const nextBounds = computeNextBoundsFromCorner(
        session.corner,
        session.initialBounds,
        pt.x,
        pt.y
      );
      setShapes((prev) =>
        prev.map((s) =>
          s.id === session.shapeId
            ? scaleShapeToBounds(
                { ...session.initialShape, id: s.id },
                session.initialBounds,
                nextBounds
              )
            : s
        )
      );
      return;
    }

    if (mode === 'move') {
      const prevPt = lastPointer();
      const rawDx = pt.x - prevPt.x;
      const rawDy = pt.y - prevPt.y;
      if (rawDx === 0 && rawDy === 0) return;

      const allShapes = shapes();
      const selectedSet = expandMoveTargetIds(selectedIds(), allShapes);
      const firstTarget = allShapes.find((s) => selectedIds().includes(s.id));

      if (snapEnabled() && firstTarget) {
        const b = getShapeBounds(firstTarget);
        const snapDx = snapVal(b.minX + rawDx) - b.minX;
        const snapDy = snapVal(b.minY + rawDy) - b.minY;
        if (snapDx === 0 && snapDy === 0) return;

        if (!didMutateInDrag()) {
          pushHistory();
          setDidMutateInDrag(true);
        }
        setLastPointer({ x: prevPt.x + snapDx, y: prevPt.y + snapDy });
        setShapes((prev) =>
          prev.map((s) => (selectedSet.has(s.id) ? translateShape(s, snapDx, snapDy) : s))
        );
      } else {
        if (!didMutateInDrag()) {
          pushHistory();
          setDidMutateInDrag(true);
        }
        setLastPointer(pt);
        setShapes((prev) =>
          prev.map((s) => (selectedSet.has(s.id) ? translateShape(s, rawDx, rawDy) : s))
        );
      }
      return;
    }

    if (mode === 'endpoint1' || mode === 'endpoint2') {
      const targetId = activeEndpointId();
      if (!targetId) return;
      if (!didMutateInDrag()) {
        pushHistory();
        setDidMutateInDrag(true);
      }
      const nx = snapVal(pt.x);
      const ny = snapVal(pt.y);
      setLastPointer(pt);
      setShapes((prev) =>
        prev.map((s) => {
          if (s.id !== targetId || s.type !== 'line') return s;
          return mode === 'endpoint1' ? { ...s, x: nx, y: ny } : { ...s, x2: nx, y2: ny };
        })
      );
    }
  };

  const handleCanvasPointerUp = () => {
    setDragMode(null);
    setActiveEndpointId(null);
    setActiveWaypointConnId(null);
    setResizeSession(null);
    setMarquee(null);
    setDidMutateInDrag(false);
  };

  const currentSvgCode = () => generateSvgCode(shapes(), connectors(), canvasBg());

  const triggerDownload = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const exportSvgFile = () => {
    triggerDownload(currentSvgCode(), 'drawing.svg', 'image/svg+xml;charset=utf-8');
    notify('drawing.svg を保存しました');
  };

  const exportPngFile = () => {
    const svgBlob = new Blob([currentSvgCode()], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = CANVAS_WIDTH * scale;
      canvas.height = CANVAS_HEIGHT * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0);
        canvas.toBlob((pngBlob) => {
          if (pngBlob) {
            const pngUrl = URL.createObjectURL(pngBlob);
            const a = document.createElement('a');
            a.href = pngUrl;
            a.download = 'drawing.png';
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(pngUrl);
            notify('drawing.png (2x) を保存しました');
          }
        }, 'image/png');
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      notify('PNG変換に失敗しました');
    };
    img.src = url;
  };

  const exportJsonFile = () => {
    const payload = JSON.stringify(
      {
        version: 9,
        width: CANVAS_WIDTH,
        height: CANVAS_HEIGHT,
        backgroundColor: canvasBg(),
        shapes: shapes(),
        connectors: connectors(),
      },
      null,
      2
    );
    triggerDownload(payload, 'drawing-project.json', 'application/json;charset=utf-8');
    notify('drawing-project.json を保存しました');
  };

  const handleFileChange = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const lowerName = file.name.toLowerCase();
      let importedShapes: Shape[] = [];
      let importedConnectors: Connector[] = [];
      let importedBg: string | undefined;

      if (lowerName.endsWith('.json') || file.type === 'application/json') {
        const parsed = parseJsonToShapes(text);
        importedShapes = parsed.importedShapes;
        importedConnectors = parsed.importedConnectors;
        importedBg = parsed.importedBg;
      } else if (lowerName.endsWith('.svg') || file.type.includes('svg')) {
        const parsed = parseSvgToShapes(text);
        importedShapes = parsed.importedShapes;
        importedConnectors = parsed.importedConnectors;
        importedBg = parsed.importedBg;
      } else {
        try {
          const parsed = parseSvgToShapes(text);
          importedShapes = parsed.importedShapes;
          importedConnectors = parsed.importedConnectors;
          importedBg = parsed.importedBg;
        } catch {
          const parsed = parseJsonToShapes(text);
          importedShapes = parsed.importedShapes;
          importedConnectors = parsed.importedConnectors;
          importedBg = parsed.importedBg;
        }
      }

      if (importedShapes.length === 0) {
        notify('読み込める図形要素が見つかりませんでした');
        return;
      }

      pushHistory();
      if (replaceOnImport()) {
        setShapes(importedShapes);
        setConnectors(importedConnectors);
        if (importedBg) setCanvasBg(importedBg);
      } else {
        setShapes((prev) => [...prev, ...importedShapes]);
        setConnectors((prev) => [...prev, ...importedConnectors]);
      }
      setSelectedIds(importedShapes.map((s) => s.id));
      setSelectedConnectorId(null);
      notify(
        `${file.name} から ${importedShapes.length} 件の要素と ${importedConnectors.length} 件のコネクタを読み込みました`
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'ファイルの読み込みに失敗しました';
      notify(`エラー: ${message}`);
    } finally {
      input.value = '';
    }
  };

  const copySvgCodeToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(currentSvgCode());
      notify('SVGコードをクリップボードにコピーしました');
    } catch {
      notify('クリップボードへのコピーに失敗しました');
    }
  };

  const hasRemovableTarget = () => selectedIds().length > 0 || Boolean(selectedConnectorId());

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        height: '100vh',
        'min-height': '640px',
        'font-family':
          "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans JP', sans-serif",
        'background-color': theme().appBg,
        color: theme().text,
        overflow: 'hidden',
        transition: 'background-color 0.18s ease, color 0.18s ease',
      }}
    >
      <ToolbarHeader
        theme={theme()}
        darkMode={darkMode()}
        connectMode={connectMode()}
        selectedIdsCount={selectedIds().length}
        singleSelectedShape={singleSelectedShape()}
        presetType={presetType()}
        showSvgModal={showSvgModal()}
        onAddShape={(type) => addShape(type)}
        onToggleConnectMode={() => {
          const next = !connectMode();
          setConnectMode(next);
          setConnectSourceId(null);
          notify(
            next
              ? 'コネクタ接続モード: 始点となる要素をクリックしてください'
              : 'コネクタ接続モードを終了しました'
          );
        }}
        onConnectSelectedTwo={connectSelectedTwoShapes}
        onAddConnectedNode={addConnectedNodeFromSelected}
        onChangePresetType={setPresetType}
        onApplyPreset={applyDiagramPreset}
        onToggleDarkMode={toggleDarkMode}
        onExportSvg={exportSvgFile}
        onExportPng={exportPngFile}
        onExportJson={exportJsonFile}
        onFileChange={handleFileChange}
        onToggleSvgModal={() => setShowSvgModal((v) => !v)}
      />

      <SubToolbar
        theme={theme()}
        darkMode={darkMode()}
        undoCount={undoStack().length}
        redoCount={redoStack().length}
        selectedIdsCount={selectedIds().length}
        clipboardCount={clipboardShapes().length}
        hasSelectedGroup={hasSelectedGroup()}
        hasRemovableTarget={hasRemovableTarget()}
        removableCount={selectedConnectorId() ? 1 : selectedIds().length}
        snapEnabled={snapEnabled()}
        gridSize={gridSize()}
        zoom={zoom()}
        canvasBg={canvasBg()}
        replaceOnImport={replaceOnImport()}
        onUndo={undo}
        onRedo={redo}
        onCopy={copySelected}
        onPaste={pasteShapes}
        onGroup={groupSelected}
        onUngroup={ungroupSelected}
        onMoveOrder={moveOrder}
        onBringSmallToFront={bringSmallShapesToFront}
        onRemoveSelected={removeSelected}
        onToggleSnap={() => setSnapEnabled((p) => !p)}
        onChangeGridSize={setGridSize}
        onZoomOut={zoomOut}
        onZoomIn={zoomIn}
        onResetZoom={resetZoom}
        onChangeCanvasBg={(color) => {
          pushHistory();
          setCanvasBg(color);
        }}
        onToggleReplaceOnImport={setReplaceOnImport}
      />

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <CanvasStage
          theme={theme()}
          darkMode={darkMode()}
          shapes={shapes()}
          connectors={connectors()}
          selectedIds={selectedIds()}
          selectedConnectorId={selectedConnectorId()}
          editingShape={editingShape()}
          connectMode={connectMode()}
          connectSourceId={connectSourceId()}
          canvasBg={canvasBg()}
          snapEnabled={snapEnabled()}
          gridSize={gridSize()}
          zoom={zoom()}
          marquee={marquee()}
          statusMessage={statusMessage()}
          onRegisterSvgRef={(el) => {
            svgRef = el;
          }}
          onCanvasPointerDown={handleCanvasPointerDown}
          onCanvasPointerMove={handleCanvasPointerMove}
          onCanvasPointerUp={handleCanvasPointerUp}
          onShapePointerDown={handleShapePointerDown}
          onShapeDoubleClick={handleShapeDoubleClick}
          onResizeCornerDown={handleResizeCornerDown}
          onEndpointDown={handleEndpointDown}
          onWaypointDown={handleWaypointDown}
          onSelectConnector={(connId) => {
            setSelectedIds([]);
            setSelectedConnectorId(connId);
          }}
          onToggleLaneCollapse={toggleLaneCollapse}
          onInlineEditInput={(es, val) => {
            if (!didMutateInDrag()) {
              pushHistory();
              setDidMutateInDrag(true);
            }
            if (es.type === 'text') {
              updateShape(es.id, { text: val });
            } else {
              updateShape(es.id, { label: val });
            }
          }}
          onInlineEditFinish={() => {
            setEditingShapeId(null);
            setDidMutateInDrag(false);
          }}
        />

        <InspectorPanel
          theme={theme()}
          darkMode={darkMode()}
          totalShapesCount={shapes().length}
          selectedIds={selectedIds()}
          singleSelectedShape={singleSelectedShape()}
          singleSelectedIndex={singleSelectedIndex()}
          selectedConnector={selectedConnector()}
          hasSelectedGroup={hasSelectedGroup()}
          onUpdateShape={updateShape}
          onUpdateShapesBulk={updateSelectedShapesBulk}
          onToggleLaneCollapse={toggleLaneCollapse}
          onUpdateConnector={updateConnector}
          onRemoveConnector={removeConnector}
          onAlignShapes={alignSelectedShapes}
          onConnectSelectedTwo={connectSelectedTwoShapes}
          onGroupSelected={groupSelected}
          onUngroupSelected={ungroupSelected}
        />
      </div>

      <SvgCodeModal
        open={showSvgModal()}
        theme={theme()}
        svgCode={currentSvgCode()}
        onCopy={copySvgCodeToClipboard}
        onClose={() => setShowSvgModal(false)}
      />
    </div>
  );
}
```[cite: 1]

---

以上で全12ファイルの分割が完了です。既存の機能・SolidJS のリアクティブ更新・Undo/Redo 履歴・ショートカットキー・SVG/JSON インポート＆エクスポート仕様はそのまま維持しています[cite: 1]。必要に応じて特定ファイル（例：`CanvasStage.tsx` 内の図形ごとの描画コンポーネント化など）のさらなる細分化にも対応できます。