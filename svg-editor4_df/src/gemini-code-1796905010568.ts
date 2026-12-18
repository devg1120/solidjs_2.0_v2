import { Show } from 'solid-js';
import type { DiagramPresetType, EditorTheme, Shape, ShapeType } from '../types';
import { getInputStyle, getToolBtnStyle } from '../styles';

export interface ToolbarHeaderProps {
  theme: EditorTheme;
  darkMode: boolean;
  connectMode: boolean;
  selectedIdsCount: number;
  singleSelectedShape: Shape | null;
  presetType: DiagramPresetType;
  showSvgModal: boolean;
  onAddShape: (type: Exclude<ShapeType, 'group'>) => void;
  onToggleConnectMode: () => void;
  onConnectSelectedTwo: () => void;
  onAddConnectedNode: (direction: 'right' | 'down') => void;
  onChangePresetType: (type: DiagramPresetType) => void;
  onApplyPreset: (type: DiagramPresetType) => void;
  onToggleDarkMode: () => void;
  onExportSvg: () => void;
  onExportPng: () => void;
  onExportJson: () => void;
  onFileChange: (e: Event) => void;
  onToggleSvgModal: () => void;
}

export default function ToolbarHeader(props: ToolbarHeaderProps) {
  let fileInputRef: HTMLInputElement | undefined;

  const btn = (active = false, disabled = false) =>
    getToolBtnStyle(props.theme, active, disabled);

  return (
    <header
      style={{
        display: 'flex',
        'align-items': 'center',
        'justify-content': 'space-between',
        gap: '10px',
        padding: '10px 16px',
        'background-color': props.theme.surface,
        'border-bottom': `1px solid ${props.theme.border}`,
        'box-shadow': '0 1px 3px rgba(0, 0, 0, 0.08)',
        'flex-wrap': 'wrap',
        'z-index': 10,
      }}
    >
      <div style={{ display: 'flex', 'align-items': 'center', gap: '10px' }}>
        <div
          style={{
            width: '30px',
            height: '30px',
            'border-radius': '8px',
            background: 'linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)',
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            color: '#ffffff',
            'font-weight': '800',
            'font-size': '14px',
            'box-shadow': '0 2px 6px rgba(59, 130, 246, 0.35)',
          }}
        >
          D
        </div>
        <div>
          <div style={{ 'font-size': '14px', 'font-weight': '700', 'line-height': '1.2' }}>
            SVG &amp; Diagram Studio
          </div>
          <div style={{ 'font-size': '11px', color: props.theme.textMuted }}>
            図形・スイムレーン・フローチャート作図エディタ
          </div>
        </div>
      </div>

      {/* 図形追加＆ダイアグラムツール群 */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: '6px',
          padding: '4px',
          'background-color': props.theme.surfaceAlt,
          border: `1px solid ${props.theme.border}`,
          'border-radius': '9px',
          'flex-wrap': 'wrap',
        }}
      >
        <button style={btn()} onClick={() => props.onAddShape('rect')} title="長方形を追加">
          <span style={{ color: '#10b981', 'font-weight': '700' }}>▭</span> 長方形
        </button>
        <button style={btn()} onClick={() => props.onAddShape('ellipse')} title="楕円を追加">
          <span style={{ color: '#f59e0b', 'font-weight': '700' }}>◯</span> 楕円
        </button>
        <button style={btn()} onClick={() => props.onAddShape('diamond')} title="ひし形を追加">
          <span style={{ color: '#8b5cf6', 'font-weight': '700' }}>◇</span> ひし形
        </button>
        <button style={btn()} onClick={() => props.onAddShape('line')} title="線分を追加">
          <span style={{ color: '#06b6d4', 'font-weight': '700' }}>╱</span> 線分
        </button>
        <button style={btn()} onClick={() => props.onAddShape('text')} title="テキストを追加">
          <span style={{ 'font-weight': '700' }}>T</span> テキスト
        </button>
        <button style={btn()} onClick={() => props.onAddShape('lane')} title="スイムレーン領域を追加">
          <span style={{ color: '#3b82f6', 'font-weight': '700' }}>▤</span> レーン
        </button>

        <div
          style={{
            width: '1px',
            height: '20px',
            'background-color': props.theme.borderStrong,
            margin: '0 2px',
          }}
        />

        <button type="button" onClick={props.onToggleConnectMode} style={btn(props.connectMode)}>
          <span>☍</span> {props.connectMode ? '接続キャンセル' : 'コネクタ接続'}
        </button>

        <Show when={props.selectedIdsCount === 2}>
          <button type="button" onClick={props.onConnectSelectedTwo} style={btn(true)}>
            2要素を接続
          </button>
        </Show>

        <Show
          when={
            props.singleSelectedShape &&
            props.singleSelectedShape.type !== 'line' &&
            props.singleSelectedShape.type !== 'lane'
          }
        >
          <button
            type="button"
            onClick={() => props.onAddConnectedNode('right')}
            style={btn()}
            title="右側に接続済みノードを追加"
          >
            +右ノード
          </button>
          <button
            type="button"
            onClick={() => props.onAddConnectedNode('down')}
            style={btn()}
            title="下側に接続済みノードを追加"
          >
            +下ノード
          </button>
        </Show>

        <div
          style={{
            width: '1px',
            height: '20px',
            'background-color': props.theme.borderStrong,
            margin: '0 2px',
          }}
        />

        <select
          value={props.presetType}
          onChange={(e) => props.onChangePresetType(e.currentTarget.value as DiagramPresetType)}
          style={{
            ...getInputStyle(props.theme),
            width: '108px',
            'min-width': '0',
            'max-width': '108px',
            'flex-shrink': '0',
          }}
          title="ダイアグラムテンプレート種別"
        >
          <option value="flowchart">フロー</option>
          <option value="swimlane">レーン</option>
          <option value="sequence">シーケンス</option>
          <option value="mindmap">マインド</option>
        </select>
        <button
          type="button"
          onClick={() => props.onApplyPreset(props.presetType)}
          style={btn()}
          title="テンプレートをキャンバスに展開"
        >
          テンプレ挿入
        </button>
      </div>

      {/* 入出力・テーマ・コード表示アクション */}
      <div style={{ display: 'flex', 'align-items': 'center', gap: '6px', 'flex-wrap': 'wrap' }}>
        <button
          type="button"
          style={btn(props.darkMode)}
          onClick={props.onToggleDarkMode}
          title="ライト/ダークモード切り替え"
        >
          <span>{props.darkMode ? '☀' : '☾'}</span>
          {props.darkMode ? 'ライト' : 'ダーク'}
        </button>
        <button style={btn()} onClick={props.onExportSvg}>
          SVG保存
        </button>
        <button style={btn()} onClick={props.onExportPng}>
          PNG保存
        </button>
        <button style={btn()} onClick={props.onExportJson}>
          JSON保存
        </button>
        <button style={btn()} onClick={() => fileInputRef?.click()}>
          読込
        </button>
        <button
          style={{
            ...btn(props.showSvgModal),
            ...(props.showSvgModal
              ? {
                  'background-color': '#3b82f6',
                  color: '#ffffff',
                  border: '1px solid #3b82f6',
                }
              : {}),
          }}
          onClick={props.onToggleSvgModal}
        >
          {'</>'} SVGコード
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".svg,.json,image/svg+xml,application/json"
          style={{ display: 'none' }}
          onChange={props.onFileChange}
        />
      </div>
    </header>
  );
}
```[cite: 1]

---

### 8. `components/SubToolbar.tsx`

```tsx
import { For } from 'solid-js';
import type { EditorTheme, OrderDirection } from '../types';
import { BG_PRESETS, MAX_ZOOM, MIN_ZOOM } from '../constants';
import { getInputStyle, getToolBtnStyle } from '../styles';

export interface SubToolbarProps {
  theme: EditorTheme;
  darkMode: boolean;
  undoCount: number;
  redoCount: number;
  selectedIdsCount: number;
  clipboardCount: number;
  hasSelectedGroup: boolean;
  hasRemovableTarget: boolean;
  removableCount: number;
  snapEnabled: boolean;
  gridSize: number;
  zoom: number;
  canvasBg: string;
  replaceOnImport: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onGroup: () => void;
  onUngroup: () => void;
  onMoveOrder: (dir: OrderDirection) => void;
  onBringSmallToFront: () => void;
  onRemoveSelected: () => void;
  onToggleSnap: () => void;
  onChangeGridSize: (size: number) => void;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onResetZoom: () => void;
  onChangeCanvasBg: (color: string) => void;
  onToggleReplaceOnImport: (checked: boolean) => void;
}

export default function SubToolbar(props: SubToolbarProps) {
  const btn = (active = false, disabled = false) =>
    getToolBtnStyle(props.theme, active, disabled);

  return (
    <div
      style={{
        display: 'flex',
        'align-items': 'center',
        'justify-content': 'space-between',
        gap: '10px',
        padding: '7px 16px',
        'background-color': props.theme.surfaceAlt,
        'border-bottom': `1px solid ${props.theme.border}`,
        'font-size': '12px',
        'flex-wrap': 'wrap',
      }}
    >
      <div style={{ display: 'flex', 'align-items': 'center', gap: '6px', 'flex-wrap': 'wrap' }}>
        <button
          style={btn(false, props.undoCount === 0)}
          onClick={props.onUndo}
          disabled={props.undoCount === 0}
          title="元に戻す (Ctrl/Cmd+Z)"
        >
          ↶ 戻す ({props.undoCount})
        </button>
        <button
          style={btn(false, props.redoCount === 0)}
          onClick={props.onRedo}
          disabled={props.redoCount === 0}
          title="やり直す (Ctrl/Cmd+Shift+Z)"
        >
          ↷ やり直し ({props.redoCount})
        </button>

        <span style={{ color: props.theme.borderStrong }}>|</span>

        <button
          style={btn(false, props.selectedIdsCount === 0)}
          onClick={props.onCopy}
          disabled={props.selectedIdsCount === 0}
        >
          コピー
        </button>
        <button
          style={btn(false, props.clipboardCount === 0)}
          onClick={props.onPaste}
          disabled={props.clipboardCount === 0}
        >
          ペースト ({props.clipboardCount})
        </button>

        <span style={{ color: props.theme.borderStrong }}>|</span>

        <button
          style={btn(props.selectedIdsCount >= 2, props.selectedIdsCount < 2)}
          onClick={props.onGroup}
          disabled={props.selectedIdsCount < 2}
        >
          グループ化
        </button>
        <button
          style={btn(props.hasSelectedGroup, !props.hasSelectedGroup)}
          onClick={props.onUngroup}
          disabled={!props.hasSelectedGroup}
        >
          解除
        </button>

        <span style={{ color: props.theme.borderStrong }}>|</span>

        <button
          style={btn(false, props.selectedIdsCount === 0)}
          onClick={() => props.onMoveOrder('front')}
          disabled={props.selectedIdsCount === 0}
          title="最前面へ"
        >
          最前面
        </button>
        <button
          style={btn(false, props.selectedIdsCount === 0)}
          onClick={() => props.onMoveOrder('forward')}
          disabled={props.selectedIdsCount === 0}
          title="前面へ"
        >
          前面
        </button>
        <button
          style={btn(false, props.selectedIdsCount === 0)}
          onClick={() => props.onMoveOrder('backward')}
          disabled={props.selectedIdsCount === 0}
          title="背面へ"
        >
          背面
        </button>
        <button
          style={btn(false, props.selectedIdsCount === 0)}
          onClick={() => props.onMoveOrder('back')}
          disabled={props.selectedIdsCount === 0}
          title="最背面へ"
        >
          最背面
        </button>
        <button
          style={btn()}
          onClick={props.onBringSmallToFront}
          title="小さい図形を前面に自動配置"
        >
          小図形を前へ
        </button>

        <span style={{ color: props.theme.borderStrong }}>|</span>

        <button
          style={{
            ...btn(false, !props.hasRemovableTarget),
            color: props.hasRemovableTarget ? '#ef4444' : props.theme.textSubtle,
            'border-color': props.hasRemovableTarget
              ? props.darkMode
                ? '#7f1d1d'
                : '#fecaca'
              : props.theme.border,
          }}
          onClick={props.onRemoveSelected}
          disabled={!props.hasRemovableTarget}
        >
          削除 ({props.removableCount})
        </button>
      </div>

      {/* 右側コントロール群 */}
      <div
        style={{
          display: 'flex',
          'flex-direction': 'row',
          'align-items': 'center',
          'flex-wrap': 'wrap',
          gap: '8px',
        }}
      >
        <button
          type="button"
          style={{ ...btn(props.snapEnabled), 'flex-shrink': '0' }}
          onClick={props.onToggleSnap}
        >
          スナップ: {props.snapEnabled ? 'ON' : 'OFF'}
        </button>

        <select
          value={props.gridSize}
          onChange={(e) => props.onChangeGridSize(Number(e.currentTarget.value) || 20)}
          style={{
            ...getInputStyle(props.theme),
            width: 'auto',
            'min-width': '74px',
            'max-width': 'max-content',
            'flex-shrink': '0',
          }}
          title="グリッド間隔"
        >
          <option value={10}>10px</option>
          <option value={20}>20px</option>
          <option value={40}>40px</option>
        </select>

        {/* ズームIN / OUT / 倍率リセット */}
        <div
          style={{
            display: 'inline-flex',
            'flex-direction': 'row',
            'align-items': 'center',
            'flex-shrink': '0',
            gap: '4px',
            'background-color': props.theme.surface,
            border: `1px solid ${props.theme.border}`,
            'border-radius': '7px',
            padding: '3px 8px',
          }}
        >
          <button
            type="button"
            onClick={props.onZoomOut}
            disabled={props.zoom <= MIN_ZOOM}
            title="ズームアウト"
            style={{
              border: 'none',
              background: 'none',
              cursor: props.zoom <= MIN_ZOOM ? 'not-allowed' : 'pointer',
              'font-weight': '700',
              'font-size': '13px',
              padding: '0 4px',
              color: props.zoom <= MIN_ZOOM ? props.theme.textSubtle : props.theme.text,
            }}
          >
            －
          </button>
          <span
            style={{
              'min-width': '42px',
              'text-align': 'center',
              'font-weight': '600',
              'font-size': '11px',
              color: props.theme.text,
            }}
          >
            {Math.round(props.zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={props.onZoomIn}
            disabled={props.zoom >= MAX_ZOOM}
            title="ズームイン"
            style={{
              border: 'none',
              background: 'none',
              cursor: props.zoom >= MAX_ZOOM ? 'not-allowed' : 'pointer',
              'font-weight': '700',
              'font-size': '13px',
              padding: '0 4px',
              color: props.zoom >= MAX_ZOOM ? props.theme.textSubtle : props.theme.text,
            }}
          >
            ＋
          </button>
          <button
            type="button"
            onClick={props.onResetZoom}
            disabled={props.zoom === 1}
            title="100%に戻す"
            style={{
              border: 'none',
              background: 'none',
              cursor: props.zoom === 1 ? 'not-allowed' : 'pointer',
              'font-size': '11px',
              padding: '0 2px',
              color: props.zoom === 1 ? props.theme.textSubtle : props.theme.textMuted,
            }}
          >
            100%
          </button>
        </div>

        <div
          style={{
            display: 'inline-flex',
            'flex-direction': 'row',
            'align-items': 'center',
            'flex-shrink': '0',
            gap: '4px',
          }}
        >
          <input
            type="color"
            value={props.canvasBg}
            onInput={(e) => props.onChangeCanvasBg(e.currentTarget.value)}
            title="キャンバス背景色"
            style={{
              width: '24px',
              height: '24px',
              border: `1px solid ${props.theme.inputBorder}`,
              'border-radius': '5px',
              padding: 0,
              cursor: 'pointer',
              'flex-shrink': '0',
            }}
          />
          <For each={BG_PRESETS}>
            {(preset) => (
              <button
                type="button"
                onClick={() => props.onChangeCanvasBg(preset.color)}
                style={{
                  padding: '3px 7px',
                  'font-size': '11px',
                  'background-color': preset.color,
                  color: preset.color === '#0f172a' ? '#ffffff' : '#1e293b',
                  border:
                    props.canvasBg.toLowerCase() === preset.color.toLowerCase()
                      ? '2px solid #3b82f6'
                      : '1px solid #94a3b8',
                  'border-radius': '5px',
                  cursor: 'pointer',
                  'white-space': 'nowrap',
                  'flex-shrink': '0',
                }}
              >
                {preset.label}
              </button>
            )}
          </For>
        </div>

        <label
          style={{
            display: 'inline-flex',
            'flex-direction': 'row',
            'align-items': 'center',
            'flex-shrink': '0',
            gap: '4px',
            'font-size': '11px',
            color: props.theme.textMuted,
            'white-space': 'nowrap',
          }}
        >
          <input
            type="checkbox"
            checked={props.replaceOnImport}
            onChange={(e) => props.onToggleReplaceOnImport(e.currentTarget.checked)}
          />
          読込時置換
        </label>
      </div>
    </div>
  );
}
```[cite: 1]

---

### 9. `components/SvgCodeModal.tsx`

```tsx
import { Show } from 'solid-js';
import type { EditorTheme } from '../types';
import { getToolBtnStyle } from '../styles';

export interface SvgCodeModalProps {
  open: boolean;
  theme: EditorTheme;
  svgCode: string;
  onCopy: () => void;
  onClose: () => void;
}

export default function SvgCodeModal(props: SvgCodeModalProps) {
  return (
    <Show when={props.open}>
      <div
        onClick={props.onClose}
        style={{
          position: 'fixed',
          inset: 0,
          'background-color': 'rgba(2, 6, 23, 0.65)',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          padding: '24px',
          'z-index': 50,
        }}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            width: '100%',
            'max-width': '720px',
            'background-color': props.theme.surface,
            border: `1px solid ${props.theme.border}`,
            'border-radius': '12px',
            'box-shadow': '0 20px 45px rgba(0, 0, 0, 0.45)',
            padding: '18px',
            display: 'flex',
            'flex-direction': 'column',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', 'justify-content': 'space-between', 'align-items': 'center' }}>
            <h3 style={{ margin: 0, 'font-size': '15px', 'font-weight': '700', color: props.theme.text }}>
              生成された SVG コード
            </h3>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button style={getToolBtnStyle(props.theme, true)} onClick={props.onCopy}>
                コードをコピー
              </button>
              <button style={getToolBtnStyle(props.theme)} onClick={props.onClose}>
                閉じる
              </button>
            </div>
          </div>
          <pre
            style={{
              margin: 0,
              padding: '14px',
              'background-color': '#0b1120',
              color: '#e2e8f0',
              'border-radius': '8px',
              'font-size': '12px',
              'line-height': '1.5',
              'max-height': '420px',
              overflow: 'auto',
              'font-family': 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
            }}
          >
            {props.svgCode}
          </pre>
        </div>
      </div>
    </Show>
  );
}
```[cite: 1]

---

### 10. `components/InspectorPanel.tsx`

```tsx
import { For, Match, Show, Switch } from 'solid-js';
import type {
  AlignType,
  Connector,
  ConnectorAnchorMode,
  ConnectorEdgeEndType,
  ConnectorLineType,
  EditorTheme,
  Shape,
  ShapeBorderStyle,
  TextAlignType,
} from '../types';
import {
  COLOR_SWATCHES,
  DEFAULT_BORDER_COLOR,
  DEFAULT_BORDER_STYLE,
  DEFAULT_BORDER_WIDTH,
  DEFAULT_GRADIENT_ANGLE,
  DEFAULT_GRADIENT_END,
  DEFAULT_SHADOW_BLUR,
  DEFAULT_SHADOW_COLOR,
  DEFAULT_SHADOW_OFFSET_X,
  DEFAULT_SHADOW_OFFSET_Y,
  FONT_OPTIONS,
} from '../constants';
import {
  getInputStyle,
  getSectionCardStyle,
  getSectionTitleStyle,
  getToolBtnStyle,
} from '../styles';

export interface InspectorPanelProps {
  theme: EditorTheme;
  darkMode: boolean;
  totalShapesCount: number;
  selectedIds: string[];
  singleSelectedShape: Shape | null;
  singleSelectedIndex: number;
  selectedConnector: Connector | null;
  hasSelectedGroup: boolean;
  onUpdateShape: (id: string, updates: Partial<Shape>, recordHistory?: boolean) => void;
  onUpdateShapesBulk: (updates: Partial<Shape>) => void;
  onToggleLaneCollapse: (laneId: string) => void;
  onUpdateConnector: (id: string, updates: Partial<Connector>, recordHistory?: boolean) => void;
  onRemoveConnector: (id: string) => void;
  onAlignShapes: (mode: AlignType) => void;
  onConnectSelectedTwo: () => void;
  onGroupSelected: () => void;
  onUngroupSelected: () => void;
}

export default function InspectorPanel(props: InspectorPanelProps) {
  const cardStyle = () => getSectionCardStyle(props.theme);
  const titleStyle = () => getSectionTitleStyle(props.theme);
  const inputStyle = () => getInputStyle(props.theme);
  const btnStyle = (active = false) => getToolBtnStyle(props.theme, active);

  const renderColorPalette = (currentColor: string, onSelect: (hex: string) => void) => (
    <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '5px', 'align-items': 'center' }}>
      <For each={COLOR_SWATCHES}>
        {(hex) => {
          const isMatch = () => currentColor.toLowerCase() === hex.toLowerCase();
          return (
            <button
              type="button"
              onClick={() => onSelect(hex)}
              title={hex}
              style={{
                width: '20px',
                height: '20px',
                'border-radius': '5px',
                'background-color': hex,
                border: isMatch()
                  ? '2px solid #3b82f6'
                  : hex === '#ffffff'
                    ? '1px solid #cbd5e1'
                    : '1px solid rgba(148,163,184,0.35)',
                cursor: 'pointer',
                padding: '0',
                'box-shadow': isMatch() ? '0 0 0 2px rgba(59,130,246,0.35)' : 'none',
              }}
            />
          );
        }}
      </For>
      <label
        title="カスタムカラー"
        style={{
          display: 'inline-flex',
          'align-items': 'center',
          gap: '4px',
          'margin-left': 'auto',
          'font-size': '11px',
          color: props.theme.textMuted,
          cursor: 'pointer',
        }}
      >
        <input
          type="color"
          value={currentColor}
          onInput={(e) => onSelect(e.currentTarget.value)}
          style={{
            width: '24px',
            height: '22px',
            border: `1px solid ${props.theme.inputBorder}`,
            'border-radius': '5px',
            padding: '0',
            cursor: 'pointer',
            background: 'none',
          }}
        />
      </label>
    </div>
  );

  const renderNodeLabelControls = (shape: Shape) => {
    if (
      shape.type !== 'rect' &&
      shape.type !== 'ellipse' &&
      shape.type !== 'diamond' &&
      shape.type !== 'lane'
    ) {
      return null;
    }
    return (
      <div style={cardStyle()}>
        <div style={{ display: 'flex', 'justify-content': 'space-between', 'align-items': 'center' }}>
          <span style={titleStyle()}>
            {shape.type === 'lane' ? 'レーンタイトル' : '図形ラベル (Node Text)'}
          </span>
          <Show when={shape.type !== 'lane'}>
            <label
              style={{
                display: 'inline-flex',
                'align-items': 'center',
                gap: '4px',
                'font-size': '11px',
                color: shape.autoFitLabel ? '#3b82f6' : props.theme.textMuted,
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={Boolean(shape.autoFitLabel)}
                onChange={(e) =>
                  props.onUpdateShape(shape.id, { autoFitLabel: e.currentTarget.checked }, true)
                }
              />
              自動フィット
            </label>
          </Show>
        </div>

        <input
          type="text"
          style={inputStyle()}
          placeholder="ラベルを入力"
          value={shape.label || ''}
          onInput={(e) => props.onUpdateShape(shape.id, { label: e.currentTarget.value })}
        />

        <div
          style={{
            display: 'grid',
            'grid-template-columns': '1fr 1fr',
            gap: '8px',
            'align-items': 'center',
          }}
        >
          <label
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
              'font-size': '12px',
              color: props.theme.textMuted,
            }}
          >
            <span>文字色</span>
            <input
              type="color"
              value={shape.labelColor || '#ffffff'}
              onInput={(e) => props.onUpdateShape(shape.id, { labelColor: e.currentTarget.value })}
              style={{
                width: '28px',
                height: '22px',
                border: `1px solid ${props.theme.inputBorder}`,
                'border-radius': '4px',
                padding: 0,
              }}
            />
          </label>
          <label
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '6px',
              'font-size': '12px',
              color: props.theme.textMuted,
            }}
          >
            <span>サイズ</span>
            <input
              type="number"
              min="8"
              max="64"
              style={inputStyle()}
              value={shape.labelFontSize ?? 14}
              onInput={(e) =>
                props.onUpdateShape(shape.id, {
                  labelFontSize: Math.max(8, Number(e.currentTarget.value) || 14),
                })
              }
            />
          </label>
        </div>

        <Show when={shape.type === 'lane'}>
          <button
            type="button"
            onClick={() => props.onToggleLaneCollapse(shape.id)}
            style={{ ...btnStyle(Boolean(shape.collapsed)), 'justify-content': 'center' }}
          >
            {shape.collapsed ? '▸ レーンを展開する' : '▾ レーンを折りたたむ'}
          </button>
        </Show>
      </div>
    );
  };

  const renderShapeFillControls = (shape: Shape) => {
    const isGradient = () => shape.fillType === 'gradient';
    const endColor = () => shape.gradientEndColor || DEFAULT_GRADIENT_END;
    const angle = () => shape.gradientAngle ?? DEFAULT_GRADIENT_ANGLE;

    return (
      <div style={cardStyle()}>
        <div style={{ display: 'flex', 'justify-content': 'space-between', 'align-items': 'center' }}>
          <span style={titleStyle()}>
            {shape.type === 'line'
              ? 'ストロークカラー'
              : shape.type === 'lane'
                ? 'レーンテーマ色'
                : '塗りつぶし (Fill)'}
          </span>
          <Show when={shape.type !== 'line' && shape.type !== 'text' && shape.type !== 'lane'}>
            <div
              style={{
                display: 'inline-flex',
                'background-color': props.theme.surfaceAlt,
                padding: '2px',
                'border-radius': '6px',
                border: `1px solid ${props.theme.border}`,
              }}
            >
              <button
                type="button"
                onClick={() => props.onUpdateShape(shape.id, { fillType: 'solid' }, true)}
                style={{
                  padding: '2px 8px',
                  'font-size': '11px',
                  'font-weight': '600',
                  border: 'none',
                  'border-radius': '5px',
                  'background-color': !isGradient() ? props.theme.surface : 'transparent',
                  color: !isGradient() ? props.theme.text : props.theme.textMuted,
                  'box-shadow': !isGradient() ? '0 1px 2px rgba(0,0,0,0.12)' : 'none',
                  cursor: 'pointer',
                }}
              >
                単色
              </button>
              <button
                type="button"
                onClick={() =>
                  props.onUpdateShape(
                    shape.id,
                    { fillType: 'gradient', gradientEndColor: endColor(), gradientAngle: angle() },
                    true
                  )
                }
                style={{
                  padding: '2px 8px',
                  'font-size': '11px',
                  'font-weight': '600',
                  border: 'none',
                  'border-radius': '5px',
                  'background-color': isGradient() ? props.theme.surface : 'transparent',
                  color: isGradient() ? props.theme.text : props.theme.textMuted,
                  'box-shadow': isGradient() ? '0 1px 2px rgba(0,0,0,0.12)' : 'none',
                  cursor: 'pointer',
                }}
              >
                グラデーション
              </button>
            </div>
          </Show>
        </div>

        <div>
          <div style={{ 'font-size': '11px', color: props.theme.textMuted, 'margin-bottom': '4px' }}>
            {isGradient() ? '開始色' : 'カラー'}
          </div>
          {renderColorPalette(shape.fill, (hex) =>
            props.onUpdateShape(
              shape.id,
              shape.type === 'lane' ? { fill: hex, borderColor: hex } : { fill: hex }
            )
          )}
        </div>

        <Show
          when={isGradient() && shape.type !== 'line' && shape.type !== 'text' && shape.type !== 'lane'}
        >
          <div>
            <div style={{ 'font-size': '11px', color: props.theme.textMuted, 'margin-bottom': '4px' }}>
              終了色
            </div>
            {renderColorPalette(endColor(), (hex) =>
              props.onUpdateShape(shape.id, { gradientEndColor: hex })
            )}
          </div>
          <label
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '8px',
              'font-size': '12px',
              color: props.theme.textSubtle,
            }}
          >
            <span>角度</span>
            <input
              type="range"
              min="0"
              max="360"
              step="15"
              value={angle()}
              onInput={(e) =>
                props.onUpdateShape(shape.id, { gradientAngle: Number(e.currentTarget.value) })
              }
              style={{ flex: 1 }}
            />
            <span
              style={{
                'min-width': '34px',
                'text-align': 'right',
                'font-variant-numeric': 'tabular-nums',
                color: props.theme.text,
              }}
            >
              {angle()}°
            </span>
          </label>
        </Show>
      </div>
    );
  };

  const renderShapeBorderControls = (shape: Shape) => {
    const enabled = () => Boolean(shape.borderEnabled);
    const styleVal = () => shape.borderStyle || DEFAULT_BORDER_STYLE;
    const colorVal = () => shape.borderColor || DEFAULT_BORDER_COLOR;
    const widthVal = () => shape.borderWidth ?? DEFAULT_BORDER_WIDTH;

    const styleChoices: { value: ShapeBorderStyle; label: string }[] = [
      { value: 'solid', label: '実線' },
      { value: 'dashed', label: '破線' },
      { value: 'dotted', label: '点線' },
      { value: 'double', label: '二重線' },
    ];

    return (
      <div style={cardStyle()}>
        <div style={{ display: 'flex', 'justify-content': 'space-between', 'align-items': 'center' }}>
          <span style={titleStyle()}>枠線 (Border)</span>
          <label
            style={{
              display: 'inline-flex',
              'align-items': 'center',
              gap: '6px',
              'font-size': '12px',
              'font-weight': '600',
              color: enabled() ? '#3b82f6' : props.theme.textMuted,
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={enabled()}
              onChange={(e) => {
                const isOn = e.currentTarget.checked;
                props.onUpdateShape(
                  shape.id,
                  {
                    borderEnabled: isOn,
                    borderStyle: styleVal(),
                    borderColor: colorVal(),
                    borderWidth: widthVal(),
                  },
                  true
                );
              }}
            />
            {enabled() ? 'あり' : 'なし'}
          </label>
        </div>

        <Show when={enabled()}>
          <div>
            <div style={{ 'font-size': '11px', color: props.theme.textMuted, 'margin-bottom': '4px' }}>
              線種
            </div>
            <div
              style={{
                display: 'grid',
                'grid-template-columns': 'repeat(4, 1fr)',
                gap: '4px',
                'background-color': props.theme.surfaceAlt,
                padding: '3px',
                'border-radius': '7px',
                border: `1px solid ${props.theme.border}`,
              }}
            >
              <For each={styleChoices}>
                {(item) => {
                  const active = () => styleVal() === item.value;
                  return (
                    <button
                      type="button"
                      onClick={() => props.onUpdateShape(shape.id, { borderStyle: item.value }, true)}
                      style={{
                        padding: '4px 2px',
                        'font-size': '11px',
                        'font-weight': active() ? '700' : '500',
                        border: 'none',
                        'border-radius': '5px',
                        'background-color': active() ? props.theme.surface : 'transparent',
                        color: active() ? props.theme.activeText : props.theme.textMuted,
                        'box-shadow': active() ? '0 1px 2px rgba(0,0,0,0.12)' : 'none',
                        cursor: 'pointer',
                      }}
                    >
                      {item.label}
                    </button>
                  );
                }}
              </For>
            </div>
          </div>

          <div>
            <div style={{ 'font-size': '11px', color: props.theme.textMuted, 'margin-bottom': '4px' }}>
              枠線カラー
            </div>
            {renderColorPalette(colorVal(), (hex) =>
              props.onUpdateShape(shape.id, { borderColor: hex })
            )}
          </div>

          <label
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '8px',
              'font-size': '12px',
              color: props.theme.textSubtle,
            }}
          >
            <span>太さ</span>
            <input
              type="range"
              min="1"
              max="16"
              value={widthVal()}
              onInput={(e) =>
                props.onUpdateShape(shape.id, {
                  borderWidth: Math.max(1, Number(e.currentTarget.value) || DEFAULT_BORDER_WIDTH),
                })
              }
              style={{ flex: 1 }}
            />
            <span
              style={{
                'min-width': '34px',
                'text-align': 'right',
                'font-variant-numeric': 'tabular-nums',
                color: props.theme.text,
              }}
            >
              {widthVal()}px
            </span>
          </label>
        </Show>
      </div>
    );
  };

  const renderShapeEffectsControls = (shape: Shape) => {
    const opacityPct = () => Math.round((shape.opacity ?? 1) * 100);
    const hasShadow = () => Boolean(shape.shadowEnabled);
    const shadowBlur = () => shape.shadowBlur ?? DEFAULT_SHADOW_BLUR;
    const shadowOffsetY = () => shape.shadowOffsetY ?? DEFAULT_SHADOW_OFFSET_Y;
    const shadowColor = () => shape.shadowColor || DEFAULT_SHADOW_COLOR;

    return (
      <div style={cardStyle()}>
        <span style={titleStyle()}>スタイル・エフェクト</span>

        <label
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '8px',
            'font-size': '12px',
            color: props.theme.textSubtle,
          }}
        >
          <span>不透明度</span>
          <input
            type="range"
            min="10"
            max="100"
            step="5"
            value={opacityPct()}
            onInput={(e) =>
              props.onUpdateShape(shape.id, { opacity: Number(e.currentTarget.value) / 100 })
            }
            style={{ flex: 1 }}
          />
          <span
            style={{
              'min-width': '36px',
              'text-align': 'right',
              'font-variant-numeric': 'tabular-nums',
              color: props.theme.text,
            }}
          >
            {opacityPct()}%
          </span>
        </label>

        <Show when={shape.type === 'rect' || shape.type === 'lane'}>
          <label
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '8px',
              'font-size': '12px',
              color: props.theme.textSubtle,
            }}
          >
            <span>角丸</span>
            <input
              type="range"
              min="0"
              max="60"
              value={shape.cornerRadius ?? 0}
              onInput={(e) =>
                props.onUpdateShape(shape.id, {
                  cornerRadius: Math.max(0, Number(e.currentTarget.value) || 0),
                })
              }
              style={{ flex: 1 }}
            />
            <span
              style={{
                'min-width': '36px',
                'text-align': 'right',
                'font-variant-numeric': 'tabular-nums',
                color: props.theme.text,
              }}
            >
              {shape.cornerRadius ?? 0}px
            </span>
          </label>
        </Show>

        <div style={{ 'border-top': `1px solid ${props.theme.border}`, 'padding-top': '8px' }}>
          <div style={{ display: 'flex', 'justify-content': 'space-between', 'align-items': 'center' }}>
            <span style={{ 'font-size': '12px', 'font-weight': '600', color: props.theme.text }}>
              ドロップシャドウ
            </span>
            <label
              style={{
                display: 'inline-flex',
                'align-items': 'center',
                gap: '5px',
                'font-size': '12px',
                color: hasShadow() ? '#3b82f6' : props.theme.textMuted,
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={hasShadow()}
                onChange={(e) =>
                  props.onUpdateShape(
                    shape.id,
                    {
                      shadowEnabled: e.currentTarget.checked,
                      shadowColor: shadowColor(),
                      shadowBlur: shadowBlur(),
                      shadowOffsetX: shape.shadowOffsetX ?? DEFAULT_SHADOW_OFFSET_X,
                      shadowOffsetY: shadowOffsetY(),
                    },
                    true
                  )
                }
              />
              {hasShadow() ? 'ON' : 'OFF'}
            </label>
          </div>

          <Show when={hasShadow()}>
            <div
              style={{
                display: 'flex',
                'flex-direction': 'column',
                gap: '6px',
                'margin-top': '8px',
              }}
            >
              <label
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '8px',
                  'font-size': '12px',
                  color: props.theme.textMuted,
                }}
              >
                <span>ぼかし</span>
                <input
                  type="range"
                  min="0"
                  max="24"
                  value={shadowBlur()}
                  onInput={(e) =>
                    props.onUpdateShape(shape.id, { shadowBlur: Number(e.currentTarget.value) })
                  }
                  style={{ flex: 1 }}
                />
                <span style={{ 'min-width': '34px', 'text-align': 'right', color: props.theme.text }}>
                  {shadowBlur()}px
                </span>
              </label>

              <label
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '8px',
                  'font-size': '12px',
                  color: props.theme.textMuted,
                }}
              >
                <span>縦ずれ</span>
                <input
                  type="range"
                  min="-16"
                  max="24"
                  value={shadowOffsetY()}
                  onInput={(e) =>
                    props.onUpdateShape(shape.id, { shadowOffsetY: Number(e.currentTarget.value) })
                  }
                  style={{ flex: 1 }}
                />
                <span style={{ 'min-width': '34px', 'text-align': 'right', color: props.theme.text }}>
                  {shadowOffsetY()}px
                </span>
              </label>

              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'space-between',
                  'font-size': '12px',
                  color: props.theme.textMuted,
                }}
              >
                <span>影の色</span>
                <input
                  type="color"
                  value={shadowColor()}
                  onInput={(e) =>
                    props.onUpdateShape(shape.id, { shadowColor: e.currentTarget.value })
                  }
                  style={{
                    width: '28px',
                    height: '22px',
                    border: `1px solid ${props.theme.inputBorder}`,
                    'border-radius': '4px',
                    padding: 0,
                  }}
                />
              </div>
            </div>
          </Show>
        </div>
      </div>
    );
  };

  return (
    <aside
      style={{
        width: '320px',
        'background-color': props.theme.surfaceAlt,
        'border-left': `1px solid ${props.theme.border}`,
        padding: '14px',
        'overflow-y': 'auto',
        display: 'flex',
        'flex-direction': 'column',
        gap: '12px',
      }}
    >
      <div style={{ display: 'flex', 'align-items': 'center', 'justify-content': 'space-between' }}>
        <h2 style={{ margin: 0, 'font-size': '14px', 'font-weight': '700', color: props.theme.text }}>
          インスペクター
        </h2>
        <span style={{ 'font-size': '11px', color: props.theme.textMuted }}>
          {props.selectedConnector
            ? 'コネクタ'
            : props.selectedIds.length > 1
              ? `${props.selectedIds.length}個選択`
              : props.singleSelectedShape
                ? props.singleSelectedShape.type.toUpperCase()
                : '未選択'}
        </span>
      </div>

      <Switch
        fallback={
          <div
            style={{
              ...cardStyle(),
              'align-items': 'center',
              'text-align': 'center',
              padding: '28px 16px',
              color: props.theme.textMuted,
              'font-size': '12px',
            }}
          >
            <div style={{ 'font-size': '22px', 'margin-bottom': '6px', color: props.theme.textSubtle }}>
              ✦
            </div>
            <div>
              キャンバス上の図形またはコネクタをクリックしてスタイルを編集できます（ダブルクリックでラベル編集）
            </div>
          </div>
        }
      >
        {/* コネクタ選択時 */}
        <Match when={props.selectedConnector}>
          {(conn) => (
            <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
              <div style={cardStyle()}>
                <span style={titleStyle()}>コネクタ形状・ラベル</span>

                <label style={{ display: 'flex', 'flex-direction': 'column', gap: '4px', 'font-size': '12px' }}>
                  <span>線ラベル（バッジ表示）</span>
                  <input
                    type="text"
                    style={inputStyle()}
                    placeholder="例: Yes / No / 送信"
                    value={conn().label || ''}
                    onInput={(e) => props.onUpdateConnector(conn().id, { label: e.currentTarget.value })}
                  />
                </label>

                <label style={{ display: 'flex', 'flex-direction': 'column', gap: '4px', 'font-size': '12px' }}>
                  <span>線タイプ</span>
                  <select
                    value={conn().lineType}
                    style={inputStyle()}
                    onChange={(e) =>
                      props.onUpdateConnector(
                        conn().id,
                        { lineType: e.currentTarget.value as ConnectorLineType },
                        true
                      )
                    }
                  >
                    <option value="curve">曲線 (Bezier)</option>
                    <option value="orthogonal">カギ型 (Orthogonal)</option>
                    <option value="straight">直線 (Straight)</option>
                  </select>
                </label>

                <label style={{ display: 'flex', 'flex-direction': 'column', gap: '4px', 'font-size': '12px' }}>
                  <span>終端アンカー位置</span>
                  <select
                    value={conn().anchorMode}
                    style={inputStyle()}
                    onChange={(e) =>
                      props.onUpdateConnector(
                        conn().id,
                        { anchorMode: e.currentTarget.value as ConnectorAnchorMode },
                        true
                      )
                    }
                  >
                    <option value="edge">辺（前面表示）</option>
                    <option value="center">中心（背面表示）</option>
                  </select>
                </label>

                <div style={{ display: 'grid', 'grid-template-columns': '1fr 1fr', gap: '8px' }}>
                  <label
                    style={{
                      display: 'flex',
                      'flex-direction': 'column',
                      gap: '4px',
                      'font-size': '12px',
                      'min-width': '0',
                    }}
                  >
                    <span>A端（始点）</span>
                    <select
                      disabled={conn().anchorMode !== 'edge'}
                      style={inputStyle()}
                      value={conn().anchorMode === 'edge' ? conn().startEdgeEndType : 'none'}
                      onChange={(e) =>
                        props.onUpdateConnector(
                          conn().id,
                          { startEdgeEndType: e.currentTarget.value as ConnectorEdgeEndType },
                          true
                        )
                      }
                    >
                      <option value="none">なし</option>
                      <option value="arrow">矢</option>
                      <option value="triangle">三角</option>
                    </select>
                  </label>

                  <label
                    style={{
                      display: 'flex',
                      'flex-direction': 'column',
                      gap: '4px',
                      'font-size': '12px',
                      'min-width': '0',
                    }}
                  >
                    <span>B端（終点）</span>
                    <select
                      disabled={conn().anchorMode !== 'edge'}
                      style={inputStyle()}
                      value={conn().anchorMode === 'edge' ? conn().endEdgeEndType : 'none'}
                      onChange={(e) =>
                        props.onUpdateConnector(
                          conn().id,
                          { endEdgeEndType: e.currentTarget.value as ConnectorEdgeEndType },
                          true
                        )
                      }
                    >
                      <option value="none">なし</option>
                      <option value="arrow">矢</option>
                      <option value="triangle">三角</option>
                    </select>
                  </label>
                </div>

                <Show when={conn().waypoint}>
                  <button
                    type="button"
                    onClick={() => props.onUpdateConnector(conn().id, { waypoint: null }, true)}
                    style={{ ...btnStyle(), 'justify-content': 'center' }}
                  >
                    経由点 (Waypoint) をリセット
                  </button>
                </Show>
              </div>

              <div style={cardStyle()}>
                <span style={titleStyle()}>コネクタスタイル</span>
                {renderColorPalette(conn().stroke, (hex) =>
                  props.onUpdateConnector(conn().id, { stroke: hex })
                )}

                <label style={{ display: 'flex', 'align-items': 'center', gap: '8px', 'font-size': '12px' }}>
                  <span>太さ</span>
                  <input
                    type="range"
                    min="1"
                    max="12"
                    value={conn().strokeWidth}
                    onInput={(e) =>
                      props.onUpdateConnector(conn().id, {
                        strokeWidth: Math.max(1, Number(e.currentTarget.value) || 2),
                      })
                    }
                    style={{ flex: 1 }}
                  />
                  <span style={{ 'min-width': '34px', 'text-align': 'right' }}>
                    {conn().strokeWidth}px
                  </span>
                </label>

                <label style={{ display: 'flex', 'align-items': 'center', gap: '8px', 'font-size': '12px' }}>
                  <span>不透明度</span>
                  <input
                    type="range"
                    min="10"
                    max="100"
                    step="5"
                    value={Math.round((conn().opacity ?? 1) * 100)}
                    onInput={(e) =>
                      props.onUpdateConnector(conn().id, {
                        opacity: Number(e.currentTarget.value) / 100,
                      })
                    }
                    style={{ flex: 1 }}
                  />
                  <span style={{ 'min-width': '36px', 'text-align': 'right' }}>
                    {Math.round((conn().opacity ?? 1) * 100)}%
                  </span>
                </label>
              </div>

              <button
                type="button"
                onClick={() => props.onRemoveConnector(conn().id)}
                style={{
                  ...btnStyle(),
                  'justify-content': 'center',
                  color: '#ef4444',
                  'border-color': props.darkMode ? '#7f1d1d' : '#fecaca',
                  'background-color': props.darkMode ? 'rgba(127, 29, 29, 0.25)' : '#fef2f2',
                }}
              >
                このコネクタを削除
              </button>
            </div>
          )}
        </Match>

        {/* 複数選択時 */}
        <Match when={props.selectedIds.length > 1}>
          <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
            <div style={cardStyle()}>
              <span style={titleStyle()}>整列・等間隔配置</span>
              <div style={{ display: 'grid', 'grid-template-columns': 'repeat(3, 1fr)', gap: '5px' }}>
                <button
                  style={{ ...btnStyle(), 'justify-content': 'center', padding: '5px 4px' }}
                  onClick={() => props.onAlignShapes('left')}
                >
                  左揃え
                </button>
                <button
                  style={{ ...btnStyle(), 'justify-content': 'center', padding: '5px 4px' }}
                  onClick={() => props.onAlignShapes('centerX')}
                >
                  左右中央
                </button>
                <button
                  style={{ ...btnStyle(), 'justify-content': 'center', padding: '5px 4px' }}
                  onClick={() => props.onAlignShapes('right')}
                >
                  右揃え
                </button>
                <button
                  style={{ ...btnStyle(), 'justify-content': 'center', padding: '5px 4px' }}
                  onClick={() => props.onAlignShapes('top')}
                >
                  上揃え
                </button>
                <button
                  style={{ ...btnStyle(), 'justify-content': 'center', padding: '5px 4px' }}
                  onClick={() => props.onAlignShapes('centerY')}
                >
                  上下中央
                </button>
                <button
                  style={{ ...btnStyle(), 'justify-content': 'center', padding: '5px 4px' }}
                  onClick={() => props.onAlignShapes('bottom')}
                >
                  下揃え
                </button>
              </div>
              <Show when={props.selectedIds.length >= 3}>
                <div style={{ display: 'grid', 'grid-template-columns': '1fr 1fr', gap: '5px' }}>
                  <button
                    style={{ ...btnStyle(), 'justify-content': 'center' }}
                    onClick={() => props.onAlignShapes('distH')}
                  >
                    水平等間隔
                  </button>
                  <button
                    style={{ ...btnStyle(), 'justify-content': 'center' }}
                    onClick={() => props.onAlignShapes('distV')}
                  >
                    垂直等間隔
                  </button>
                </div>
              </Show>
            </div>

            <div style={cardStyle()}>
              <span style={titleStyle()}>複数選択アクション</span>
              <div style={{ 'font-size': '13px', 'font-weight': '600', color: props.theme.activeText }}>
                {props.selectedIds.length} 個の要素を選択中
              </div>
              <Show when={props.selectedIds.length === 2}>
                <button
                  type="button"
                  onClick={props.onConnectSelectedTwo}
                  style={{ ...btnStyle(true), 'justify-content': 'center' }}
                >
                  選択2要素をコネクタ接続
                </button>
              </Show>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  onClick={props.onGroupSelected}
                  style={{ ...btnStyle(), flex: 1, 'justify-content': 'center' }}
                >
                  グループ化
                </button>
                <Show when={props.hasSelectedGroup}>
                  <button
                    onClick={props.onUngroupSelected}
                    style={{ ...btnStyle(), flex: 1, 'justify-content': 'center' }}
                  >
                    解除
                  </button>
                </Show>
              </div>
            </div>

            <div style={cardStyle()}>
              <span style={titleStyle()}>一括スタイル変更</span>
              <div>
                <div style={{ 'font-size': '11px', color: props.theme.textMuted, 'margin-bottom': '4px' }}>
                  一括塗りつぶし / 線色
                </div>
                {renderColorPalette('#3b82f6', (hex) =>
                  props.onUpdateShapesBulk({ fill: hex, fillType: 'solid' })
                )}
              </div>
              <div>
                <div style={{ 'font-size': '11px', color: props.theme.textMuted, 'margin-bottom': '4px' }}>
                  一括枠線色
                </div>
                {renderColorPalette(DEFAULT_BORDER_COLOR, (hex) =>
                  props.onUpdateShapesBulk({ borderEnabled: true, borderColor: hex })
                )}
              </div>
            </div>
          </div>
        </Match>

        {/* 単一図形選択時 */}
        <Match when={props.singleSelectedShape}>
          {(shape) => (
            <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
              <div style={cardStyle()}>
                <div style={{ display: 'flex', 'justify-content': 'space-between', 'align-items': 'center' }}>
                  <span style={titleStyle()}>配置・サイズ</span>
                  <span style={{ 'font-size': '11px', color: props.theme.textMuted }}>
                    レイヤー {props.singleSelectedIndex + 1} / {props.totalShapesCount}
                  </span>
                </div>

                <Show when={shape().type !== 'line'}>
                  <div
                    style={{
                      display: 'grid',
                      'grid-template-columns': '1fr 1fr',
                      gap: '8px',
                      'font-size': '12px',
                    }}
                  >
                    <label style={{ display: 'flex', 'flex-direction': 'column', gap: '3px', 'min-width': '0' }}>
                      <span style={{ 'font-size': '11px', color: props.theme.textMuted }}>X 座標</span>
                      <input
                        type="number"
                        style={inputStyle()}
                        value={Math.round(shape().x)}
                        onInput={(e) =>
                          props.onUpdateShape(shape().id, { x: Number(e.currentTarget.value) || 0 })
                        }
                      />
                    </label>
                    <label style={{ display: 'flex', 'flex-direction': 'column', gap: '3px', 'min-width': '0' }}>
                      <span style={{ 'font-size': '11px', color: props.theme.textMuted }}>Y 座標</span>
                      <input
                        type="number"
                        style={inputStyle()}
                        value={Math.round(shape().y)}
                        onInput={(e) =>
                          props.onUpdateShape(shape().id, { y: Number(e.currentTarget.value) || 0 })
                        }
                      />
                    </label>
                  </div>
                </Show>

                <Show
                  when={
                    shape().type === 'rect' ||
                    shape().type === 'ellipse' ||
                    shape().type === 'diamond' ||
                    shape().type === 'lane'
                  }
                >
                  <div
                    style={{
                      display: 'grid',
                      'grid-template-columns': '1fr 1fr',
                      gap: '8px',
                      'font-size': '12px',
                    }}
                  >
                    <label style={{ display: 'flex', 'flex-direction': 'column', gap: '3px', 'min-width': '0' }}>
                      <span style={{ 'font-size': '11px', color: props.theme.textMuted }}>幅 (W)</span>
                      <input
                        type="number"
                        min="10"
                        max="680"
                        style={inputStyle()}
                        value={Math.round(shape().width)}
                        onInput={(e) =>
                          props.onUpdateShape(shape().id, {
                            width: Math.max(10, Number(e.currentTarget.value) || 10),
                          })
                        }
                      />
                    </label>
                    <label style={{ display: 'flex', 'flex-direction': 'column', gap: '3px', 'min-width': '0' }}>
                      <span style={{ 'font-size': '11px', color: props.theme.textMuted }}>高さ (H)</span>
                      <input
                        type="number"
                        min="10"
                        max="460"
                        disabled={Boolean(shape().collapsed)}
                        style={inputStyle()}
                        value={Math.round(shape().height)}
                        onInput={(e) => {
                          const nextH = Math.max(10, Number(e.currentTarget.value) || 10);
                          props.onUpdateShape(shape().id, {
                            height: nextH,
                            expandedHeight:
                              shape().type === 'lane' ? nextH : shape().expandedHeight,
                          });
                        }}
                      />
                    </label>
                  </div>
                </Show>

                <Show when={shape().type === 'line'}>
                  <label style={{ display: 'flex', 'align-items': 'center', gap: '8px', 'font-size': '12px' }}>
                    <span>線の太さ</span>
                    <input
                      type="range"
                      min="1"
                      max="30"
                      value={shape().strokeWidth ?? 4}
                      onInput={(e) =>
                        props.onUpdateShape(shape().id, {
                          strokeWidth: Math.max(1, Number(e.currentTarget.value) || 1),
                        })
                      }
                      style={{ flex: 1 }}
                    />
                    <span style={{ 'min-width': '34px', 'text-align': 'right' }}>
                      {shape().strokeWidth ?? 4}px
                    </span>
                  </label>
                  <div
                    style={{
                      display: 'grid',
                      'grid-template-columns': '1fr 1fr',
                      gap: '8px',
                      'font-size': '12px',
                    }}
                  >
                    <label style={{ display: 'flex', 'flex-direction': 'column', gap: '3px', 'min-width': '0' }}>
                      <span style={{ 'font-size': '11px', color: props.theme.textMuted }}>始点 X1</span>
                      <input
                        type="number"
                        style={inputStyle()}
                        value={Math.round(shape().x)}
                        onInput={(e) =>
                          props.onUpdateShape(shape().id, { x: Number(e.currentTarget.value) || 0 })
                        }
                      />
                    </label>
                    <label style={{ display: 'flex', 'flex-direction': 'column', gap: '3px', 'min-width': '0' }}>
                      <span style={{ 'font-size': '11px', color: props.theme.textMuted }}>始点 Y1</span>
                      <input
                        type="number"
                        style={inputStyle()}
                        value={Math.round(shape().y)}
                        onInput={(e) =>
                          props.onUpdateShape(shape().id, { y: Number(e.currentTarget.value) || 0 })
                        }
                      />
                    </label>
                    <label style={{ display: 'flex', 'flex-direction': 'column', gap: '3px', 'min-width': '0' }}>
                      <span style={{ 'font-size': '11px', color: props.theme.textMuted }}>終点 X2</span>
                      <input
                        type="number"
                        style={inputStyle()}
                        value={Math.round(shape().x2 ?? shape().x + 100)}
                        onInput={(e) =>
                          props.onUpdateShape(shape().id, { x2: Number(e.currentTarget.value) || 0 })
                        }
                      />
                    </label>
                    <label style={{ display: 'flex', 'flex-direction': 'column', gap: '3px', 'min-width': '0' }}>
                      <span style={{ 'font-size': '11px', color: props.theme.textMuted }}>終点 Y2</span>
                      <input
                        type="number"
                        style={inputStyle()}
                        value={Math.round(shape().y2 ?? shape().y)}
                        onInput={(e) =>
                          props.onUpdateShape(shape().id, { y2: Number(e.currentTarget.value) || 0 })
                        }
                      />
                    </label>
                  </div>
                </Show>
              </div>

              {renderNodeLabelControls(shape())}

              {/* テキスト専用プロパティ */}
              <Show when={shape().type === 'text'}>
                <div style={cardStyle()}>
                  <span style={titleStyle()}>タイポグラフィ</span>
                  <label style={{ display: 'flex', 'flex-direction': 'column', gap: '4px', 'font-size': '12px' }}>
                    <span style={{ 'font-size': '11px', color: props.theme.textMuted }}>テキスト内容</span>
                    <input
                      type="text"
                      style={inputStyle()}
                      value={shape().text || ''}
                      onInput={(e) => props.onUpdateShape(shape().id, { text: e.currentTarget.value })}
                    />
                  </label>

                  <div style={{ display: 'grid', 'grid-template-columns': '1.4fr 1fr', gap: '8px' }}>
                    <label style={{ display: 'flex', 'flex-direction': 'column', gap: '3px', 'min-width': '0' }}>
                      <span style={{ 'font-size': '11px', color: props.theme.textMuted }}>フォント</span>
                      <select
                        style={inputStyle()}
                        value={shape().fontFamily || 'sans-serif'}
                        onChange={(e) =>
                          props.onUpdateShape(shape().id, { fontFamily: e.currentTarget.value }, true)
                        }
                      >
                        <For each={FONT_OPTIONS}>
                          {(opt) => <option value={opt.value}>{opt.label}</option>}
                        </For>
                      </select>
                    </label>

                    <label style={{ display: 'flex', 'flex-direction': 'column', gap: '3px', 'min-width': '0' }}>
                      <span style={{ 'font-size': '11px', color: props.theme.textMuted }}>サイズ (px)</span>
                      <input
                        type="number"
                        min="8"
                        max="200"
                        style={inputStyle()}
                        value={Math.round(shape().fontSize || 24)}
                        onInput={(e) =>
                          props.onUpdateShape(shape().id, {
                            fontSize: Number(e.currentTarget.value) || 12,
                          })
                        }
                      />
                    </label>
                  </div>

                  <div style={{ display: 'flex', gap: '6px', 'align-items': 'center' }}>
                    <button
                      type="button"
                      onClick={() =>
                        props.onUpdateShape(
                          shape().id,
                          { fontWeight: shape().fontWeight === 'bold' ? 'normal' : 'bold' },
                          true
                        )
                      }
                      style={{
                        ...btnStyle(shape().fontWeight === 'bold'),
                        'font-weight': '800',
                        padding: '4px 10px',
                      }}
                      title="太字"
                    >
                      B
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        props.onUpdateShape(
                          shape().id,
                          { fontStyle: shape().fontStyle === 'italic' ? 'normal' : 'italic' },
                          true
                        )
                      }
                      style={{
                        ...btnStyle(shape().fontStyle === 'italic'),
                        'font-style': 'italic',
                        padding: '4px 10px',
                      }}
                      title="斜体"
                    >
                      I
                    </button>

                    <div
                      style={{
                        display: 'inline-flex',
                        'margin-left': 'auto',
                        'background-color': props.theme.surfaceAlt,
                        padding: '2px',
                        'border-radius': '6px',
                        border: `1px solid ${props.theme.border}`,
                      }}
                    >
                      {(
                        [
                          { value: 'start', label: '左' },
                          { value: 'middle', label: '中央' },
                          { value: 'end', label: '右' },
                        ] as { value: TextAlignType; label: string }[]
                      ).map((al) => {
                        const isAct = () => (shape().textAlign || 'start') === al.value;
                        return (
                          <button
                            type="button"
                            onClick={() =>
                              props.onUpdateShape(shape().id, { textAlign: al.value }, true)
                            }
                            style={{
                              padding: '3px 8px',
                              'font-size': '11px',
                              border: 'none',
                              'border-radius': '5px',
                              'background-color': isAct() ? props.theme.surface : 'transparent',
                              color: isAct() ? props.theme.text : props.theme.textMuted,
                              cursor: 'pointer',
                            }}
                          >
                            {al.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </Show>

              <Show
                when={shape().type !== 'group'}
                fallback={
                  <div style={cardStyle()}>
                    <span style={titleStyle()}>グループ操作</span>
                    <div
                      style={{
                        'font-size': '12px',
                        color: props.darkMode ? '#c4b5fd' : '#5b21b6',
                      }}
                    >
                      内包要素数: <strong>{shape().children?.length ?? 0}</strong> 個
                    </div>
                    <button
                      onClick={props.onUngroupSelected}
                      style={{ ...btnStyle(true), 'justify-content': 'center' }}
                    >
                      グループを解除する
                    </button>
                  </div>
                }
              >
                {renderShapeFillControls(shape())}
              </Show>

              <Show when={shape().type !== 'line' && shape().type !== 'lane'}>
                {renderShapeBorderControls(shape())}
              </Show>

              {renderShapeEffectsControls(shape())}
            </div>
          )}
        </Match>
      </Switch>
    </aside>
  );
}
```[cite: 1]

---

最後に **`components/CanvasStage.tsx`** と統合用の **`SvgEditor.tsx`** を作成しますか？