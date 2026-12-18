# SVG & Diagram Studio 分割構成一覧

## ディレクトリツリー

```text
svg-editor/
├── types.ts
├── constants.ts
├── geometry.ts
├── presets.ts
├── styles.ts
├── serializer.ts
├── components/
│   ├── ToolbarHeader.tsx
│   ├── SubToolbar.tsx
│   ├── SvgCodeModal.tsx
│   ├── InspectorPanel.tsx
│   └── CanvasStage.tsx
└── SvgEditor.tsx

```


# ファイル別役割一覧

| ディレクトリ / ファイル | 主な役割 |
| :--- | :--- |
| `svg-editor/types.ts` | 図形・コネクタ・履歴・ツール・テーマなどの型定義 |
| `svg-editor/constants.ts` | キャンバスサイズ、デフォルト値、色パレット、フォント、リサイズハンドル定義 |
| `svg-editor/geometry.ts` | バウンディングボックス、辺交点、コネクタ経路・平行オフセット・変形計算 |
| `svg-editor/presets.ts` | フロー・スイムレーン・シーケンス・マインドマップのテンプレート生成 |
| `svg-editor/styles.ts` | ライト/ダークテーマ定義およびボタン・カード・入力欄のスタイル関数 |
| `svg-editor/serializer.ts` | SVG生成（`defs`/枠線/ラベル/コネクタ）およびSVG・JSONパース処理 |
| `svg-editor/components/ToolbarHeader.tsx` | 図形追加、コネクタ接続、テンプレ挿入、SVG/PNG/JSON入出力、テーマ切替 |
| `svg-editor/components/SubToolbar.tsx` | Undo/Redo、コピー/ペースト、グループ化、重なり順、グリッドスナップ、ズーム、背景色 |
| `svg-editor/components/SvgCodeModal.tsx` | 生成されたSVGコードのプレビューとクリップボードコピー用モーダル |
| `svg-editor/components/InspectorPanel.tsx` | 右サイドバー（コネクタ・複数選択・単一図形の配置/ラベル/塗り/枠線/影編集） |
| `svg-editor/components/CanvasStage.tsx` | メインSVGキャンバス（グリッド、コネクタ、図形・グループ・レーン描画、ハンドル、インライン編集） |
| `svg-editor/SvgEditor.tsx` | リアクティブ状態管理、キーボードショートカット、ドラッグ/リサイズ/マーキー操作の統合 |


