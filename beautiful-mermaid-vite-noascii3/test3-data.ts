/**
 * Sample definitions for the beautiful-mermaid visual test suite.
 *
 * Shared by:
 *   - index.ts     — generates the HTML visual test page
 *   - bench.ts     — runs performance benchmarks in Bun (no browser)
 *   - dev.ts       — dev server with live reload
 *
 * Every supported feature, shape, edge type, block construct, and theme
 * variant is exercised by at least one sample.
 */

export interface Sample {
  title: string
  description: string
  source: string
  /** Optional category tag for grouping in the Table of Contents */
  category?: string
  options?: { bg?: string; fg?: string; line?: string; accent?: string; muted?: string; surface?: string; border?: string; font?: string; padding?: number; transparent?: boolean; interactive?: boolean }
}


/*
    [Mermaid] flowchart 書き方メモ
    https://zenn.dev/fm_radio/articles/5ee416119bfa69
*/

export const test3: Sample[] = [

  {
    title: 'ノード付箋＆チャート説明文（上部・下部指定）',
    category: 'Annotation',
    description: 'note によるノード付箋（点線コネクタ）と、%%{init}%% による説明文の上部/下部配置サンプル',
    source: `%%{init: {
  'title': '受注処理ワークフロー',
  'description': '注文受付から在庫照会・発送手配までの一連の流れを示します。',
  'descriptionPosition': 'bottom'
}}%%
graph TD
    A[注文受付] --> B{在庫確認}
    B -->|在庫あり| C[発送手配]
    B -->|在庫なし| D[キャンセル通知]

    note right of B: 在庫管理APIへ問い合わせ
    note left of C: 倉庫システムへ自動連携<br>（当日15時締め）
    note bottom of D: 顧客へメール送信`,
  },


	  {
    title: 'ノードサイズ・相対位置指定（options.nodes）',
    category: 'Layout',
    description: 'options.nodes で個別ノードの幅・高さ（width/height）と相対移動量（dx/dy）を指定する例',
    source: `graph TD
    A[開始ノード（幅150×高さ56）] --> B[右へ45・上へ12オフセット]
    B --> C[幅130・左へ20・下へ16オフセット]`,
    options: {
      nodes: {
        A: { width: 150, height: 56 },
        B: { dx: 45, dy: -12 },
        C: { width: 130, dx: -20, dy: 16 },
      },
    },
  },

  {
    title: 'ノードサイズ・相対位置指定（%%init）',
    category: 'Layout',
    description: '%%{init}%% ディレクティブでノードのサイズと相対位置を直接指定する例',
    source: `%%{init: {'nodes': {'A': {'width': 150, 'height': 56}, 'B': {'dx': 45, 'dy': -12}, 'C': {'width': 130, 'dx': -20, 'dy': 16}}}}%%
graph TD
    A[開始ノード（幅150×高さ56）] --> B[右へ45・上へ12オフセット]
    B --> C[幅130・左へ20・下へ16オフセット]`,
  },

  {
    title: '複数行 %%init サンプル（間隔＋ノードサイズ・位置指定）',
    category: 'Layout',
    description: '複数行に改行した %%{init}%% で間隔とノードサイズ・相対位置をまとめて指定する例',
    source: `%%{init: {
  'flowchart': {
    'nodeSpacing': 45,
    'rankSpacing': 30,
    'edgeLabelBorder': false
  },
  'nodes': {
    'A': { 'width': 150, 'height': 52 },
    'B': { 'dx': 40, 'dy': -10 }
  }
}}%%
graph TD
    A[開始ノード] --> B[オフセット付きノード]
    B -- ラベル枠なし --> C[終了ノード]`,
  },


  {
    title: '全機能網羅チェック（コンパクト版）',
    category: 'Test',
    description: '全14図形（3段折り返し）、双方向矢印、init間隔指定、linkStyleラベル枠制御の一括確認',
    source: String.raw`%%{init: {'flowchart': {'nodeSpacing': 40, 'rankSpacing': 34, 'diagramPadding': 20, 'edgeLabelBorder': false}}}%%
flowchart TD
    subgraph shapes [1. 全14種類のノード形状]
        direction LR
        S1[四角形] --> S2(角丸四角) --> S3{ひし形} --> S4([スタジアム]) --> S5((円形))
        S6(((二重円))) --> S7[[サブルーチン]] --> S8{{六角形}} --> S9[(円柱DB)] --> S10>旗形]
        S11[/台形\] --> S12[\逆台形/] --> S13[/平行四辺形1/] --> S14[\平行四辺形2\]
    end

    subgraph edges [2. エッジ種別・双方向矢印・ラベル枠制御]
        direction TB
        E1[開始] -->|実線矢印| E2{分岐判定}
        E2 -- 枠なしラベル --> E3[処理A]
        E2 -- 枠あり上書き --> E4[処理B]
        E3 <-->|双方向実線| E5[連携先1]
        E4 <-.->|双方向点線| E6[連携先2]
        E5 <==>|双方向太線| E7[ストレージ]
        E6 ---|矢印なし| E7
    end

    shapes --> E1
    E7 --> EndNode([完了]):::done

    classDef done fill:#10b981,stroke:#059669,color:#ffffff
    style E2 fill:#fef3c7,stroke:#d97706,color:#92400e

    linkStyle 13 label-border:solid
    linkStyle 14 stroke:#3b82f6,stroke-width:2px`,
  },


  {
    title: 'TEST3 Mermaid graph TD',
    category: 'Basic',
    description: 'Mermaid basic.',
    source: `
graph LR 
    A[開始] --> B[処理];
    B --> C{判断};
    C -- はい --> D[処理1];
    C -- いいえ --> E[処理2];
    D --> F[終了];
    E --> F;
`,
    options: { transparent: true },
  },

  {
    title: 'エッジラベル制御',
    category: 'edge-label',
    description: '',
    source: `
graph LR 
    A[開始] --> B[処理];
    B --> C{判断};
    C -- はい --> D[処理1];
    C -- いいえ --> E[処理2];
    D --> F[終了];
    E --> F;

    %% 全エッジのラベル枠を消す（デフォルト変更）
    linkStyle default label-border:none

    %% 特定のエッジ（例: 2番目「はい」）だけ枠ありに戻す
    linkStyle 3 label-border:solid
`,
    options: { transparent: true },
  },
  {
    title: 'エッジラベル制御',
    category: 'edge-label',
    description: '',
    source: `
graph TD
    A[開始] --> B[処理];
    B --> C{判断};
    C -- はい --> D[処理1];
    C -- いいえ --> E[処理2];
    D --> F[終了];
    E --> F;

    %% 全エッジのラベル枠を消す（デフォルト変更）
    linkStyle default label-border:none

`,
  },

{
  title: '間隔調整サンプル',
  category: 'Basic',
  description: '上下を詰め、分岐の左右間隔を広げた例',
  source: `graph TD
    A[開始] --> B[処理];
    B --> C{判断};
    C -- はい --> D[処理1];
    C -- いいえ --> E[処理2];
    D --> F[終了];
    E --> F;
    linkStyle default label-border:none`,
  options: {
    layerSpacing: 26,
    nodeSpacing: 100,
  },
},

{
  title: '%%initサンプル',
  category: 'Basic',
  description: '上下を詰め、分岐の左右間隔を広げた例',
  source: `
%%{init: {'flowchart': {'nodeSpacing': 90, 'rankSpacing': 28, 'edgeLabelBorder': false}}}%%
graph TD
    A[開始] --> B[処理];
    B --> C{判断};
    C -- はい --> D[処理1];
    C -- いいえ --> E[処理2];
    D --> F[終了];
    E --> F;`,
},
  {
    title: 'Mermaid flowchart LR',
    category: 'Basic',
    description: 'Mermaid basic.',
    source: `
flowchart LR
    %% 接続先を複数指定
    A --- B & C

    %% 接続元を複数指定
    C & D --- E

    %% 連続で接続を指定
    E --- F --- G

`,
    options: { transparent: true },
  },

  {
    title: 'Mermaid flowchart TD',
    category: 'Basic',
    description: 'Mermaid basic.',
    source: `
    %%{init: {'theme':'dark'}}%%
flowchart TD
    %% 接続先を複数指定
    A --- B & C

    %% 接続元を複数指定
    C & D --- E

    %% 連続で接続を指定
    E --- F --- G

`,
    options: { transparent: true },
  },

  {
    title: 'Mermaid flowchart TB',
    category: 'Basic',
    description: 'Mermaid basic.',
    source: `
flowchart TB

    subgraph 1st
        A --> B & C & 3rd

        subgraph 2nd
            direction LR
            C --> D
        end

        subgraph 3rd
            direction LR
            E --> F
        end
    end

`,
    options: { transparent: true },
  },

  {
    title: 'Mermaid graph TD Cluster',
    category: 'Basic',
    description: 'Mermaid basic.',
    source: `
graph TD
    subgraph グループ1
        A[処理A] --> B[処理B]
    end
    subgraph グループ2
        C[処理C] --> D[処理D]
    end
    B --> C
`,
    options: { transparent: true },
  },

  {
    title: 'Mermaid graph State Diagram v2',
    category: 'Basic',
    description: 'Mermaid basic.',
    source: `
stateDiagram-v2
    [*] --> アイドル
    
    state アイドル {
        [*] --> 省電力モード
        省電力モード --> フル稼働: イベント発生
        フル稼働 --> 省電力モード: タイムアウト
    }
    
    アイドル --> 処理中: タスク開始
    処理中 --> アイドル: タスク完了
`,
    options: { transparent: true },
  },


  {
    title: 'Mermaid graph Sequence Diagram',
    category: 'Basic',
    description: 'Mermaid basic.',
    source: `
sequenceDiagram
    participant Client
    participant Server
    participant Database
    
    Client->>+Server: リクエスト送信
    Server->>+Database: データ問い合わせ
    Database-->>-Server: 結果返却
    Server-->>-Client: レスポンス送信
    
    Note over Client,Server: REST API通信
    
    alt データあり
        Client->>Server: データ更新要求
        Server->>Database: 更新実行
    else データなし
        Client->>Server: データ作成要求
        Server->>Database: 作成実行
    end
`,
    options: { transparent: true },
  },

  // ══════════════════════════════════════════════════════════════════════════
  //  HERO — Showcase diagram
  // ══════════════════════════════════════════════════════════════════════════

  {
    title: 'Beautiful Mermaid',
    category: 'Hero',
    description: 'Mermaid rendering, made beautiful.',
    source: `stateDiagram-v2
    direction LR
    [*] --> Input
    Input --> Parse: DSL
    Parse --> Layout: AST
    Layout --> SVG: Vector
    Layout --> ASCII: Text
    SVG --> Theme
    ASCII --> Theme
    Theme --> Output
    Output --> [*]`,
    options: { transparent: true },
  },

]
