import { For, Show } from 'solid-js';
import type { DiagramPresetType, EditorTheme, OrderDirection, Shape, ShapeType } from '../types';
import { BG_PRESETS, MAX_ZOOM, MIN_ZOOM } from '../constants';
import { getInputStyle, getToolBtnStyle } from '../styles';

export interface SubToolbarProps {
  theme: EditorTheme;
  darkMode: boolean;
  connectMode: boolean;
  selectedIdsCount: number;
  singleSelectedShape: Shape | null;
  presetType: DiagramPresetType;
  undoCount: number;
  redoCount: number;
  clipboardCount: number;
  hasSelectedGroup: boolean;
  hasRemovableTarget: boolean;
  removableCount: number;
  snapEnabled: boolean;
  gridSize: number;
  zoom: number;
  canvasBg: string;
  replaceOnImport: boolean;
  onAddShape: (type: Exclude<ShapeType, 'group'>) => void;
  onToggleConnectMode: () => void;
  onConnectSelectedTwo: () => void;
  onAddConnectedNode: (direction: 'right' | 'down') => void;
  onChangePresetType: (type: DiagramPresetType) => void;
  onApplyPreset: (type: DiagramPresetType) => void;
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
  const btn = (active = false, disabled = false) => ({
    ...getToolBtnStyle(props.theme, active, disabled),
    'white-space': 'nowrap' as const,
    'flex-shrink': 0,
  });

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        'align-items': 'stretch',
        gap: '8px',
        padding: '7px 16px',
        'background-color': props.theme.surfaceAlt,
        'border-bottom': `1px solid ${props.theme.border}`,
        'font-size': '12px',
      }}
    >
      {/* 長方形〜テンプレ挿入ツール群 */}
      <div
        style={{
          display: 'flex',
          'align-self': 'flex-start',
          'align-items': 'center',
          gap: '6px',
          padding: '4px',
          'background-color': props.theme.surface,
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

        {/* テンプレート選択＆挿入ボタン */}
        <div
          style={{
            display: 'inline-flex',
            'align-items': 'center',
            gap: '6px',
            'flex-shrink': 0,
          }}
        >
          <select
            value={props.presetType}
            onChange={(e) => props.onChangePresetType(e.currentTarget.value as DiagramPresetType)}
            style={{
              ...getInputStyle(props.theme),
              width: '108px',
              'min-width': '108px',
              'max-width': '108px',
              'flex-shrink': 0,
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
      </div>

      {/* 編集・表示コントロール行 */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
          gap: '10px',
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
    </div>
  );
}

