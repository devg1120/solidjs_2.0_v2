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

export const test1: Sample[] = [

{title: 'コメントアウト',
 category: 'basic',
 description: 'comment',
 source: `
 flowchart TB
    A --- B

    %% C と D に分岐する
    B --- C & D
`},

{title: 'ノードの繋ぎ方',
 category: 'basic',
 description: `
 <ul style="padding-inline-start:40px;">
  <li>ノードの接続は&で一度に複数指定できる</li>
  <li>1行にノードの接続を連続で指定することも可能</li>
 </ul>`,
 source: `
flowchart LR
    %% 接続先を複数指定
    A --- B & C

    %% 接続元を複数指定
    C & D --- E

    %% 連続で接続を指定
    E --- F --- G

`},

{title: 'フローチャートの方向',
 category: 'layout',
 description: `
 <ul style="padding-inline-start:40px;">
  <li>flowchartの横のTBorTD/BT/LR/RLによってメインのチャートの方向を決められる</li>
 </ul>`,
 source: `
%% 「TB」を変える
flowchart TB
    A --- B & C
    B --- D & E

`},
{title: '',
 category: 'layout',
 description: '下から上',
 source: `
flowchart BT
    A --- B & C
    B --- D & E
`},

{title: '',
 category: 'layout',
 description: '左から右',
 source: `
flowchart LR
    A --- B & C
    B --- D & E
`},
{title: '',
 category: 'layout',
 description: '右から左',
 source: `
flowchart RL
    A --- B & C
    B --- D & E
`},

{title: '線の種類',
 category: 'edge',
 description: '',
 source: `
flowchart LR
    1 --- 2
    3 === 4
    5 -.- 6
    A --> B
    A2 <--> B2
    C ==> D
    C2 <==> D2
    E -.-> F
    E2 <-.-> F2
    G --> H
    i --- j --- k
    linkStyle 6 stroke:#f7768e,stroke-width:2px
    style C fill:#10b981,stroke:#059669

`},

{title: 'ノードの種類',
 category: 'node',
 description: '',
 source: `
flowchart TB
    A["四角"]
    B("四角2")
    C[["四角3"]]
    D(["小判形"])

    E(("円"))
    F((("円2")))
    G[("円筒")]

`},

{title: 'ノードの種類',
 category: 'node',
 description: '',
 source: `
flowchart TB
    H>"旗形"]
    I{"ひし形"}
    J{{"六角形"}}

    K[/"平行四辺形"/]
    L[\\"平行四辺形2"\\]
    M[/"台形"\\]
    N[\\"台形2"/]

`},

{title: 'ノードグループの作成',
 category: 'node-group',
 description: 'subgraph～endで囲うことでノードのグループを作成できる',
 source: `
flowchart TB

    subgraph 1st
        A --- B
    end

    subgraph 2nd
        C --- D
    end
`},
{title: 'ノードグループの作成2',
 category: 'node-group',
 description: 'ノードからグループへの接続も可能',
 source: `
flowchart LR

    %% 他のグループのノードに接続
    A --> C

    %% ノードからグループに接続
    C --> 1st

    %% グループからノードに接続
    2nd --> B

    %% グループからグループへ接続
    1st <--> 2nd

    subgraph 1st
        A
        B
    end

    subgraph 2nd
        C
        D
    end
`},

{title: 'ノードグループの作成3',
 category: 'node-group',
 description: 'directionを使うことでflowchartとは別にグループ内のチャート方向を設定できる',
 source: `
flowchart TB

    subgraph 1st
        %% 上から下
        direction TB
        A --> B
    end

    subgraph 2nd
        %% 下から上
        direction BT
        C --> D
    end

    subgraph 3rd
        %% 左から右
        direction LR
        E --> F
    end

    subgraph 4th
        %% 右から左
        direction RL    
        G --> H
    end
`},

{title: 'ノードグループの作成4',
 category: 'node-group',
 description: 'グループ内にグループを作成することも可能',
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
`},




{title: '',
 category: '',
 description: '',
 source: `
 flowchart LR 
    A --- B
`},
]
