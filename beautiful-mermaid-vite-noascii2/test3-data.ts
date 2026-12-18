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
