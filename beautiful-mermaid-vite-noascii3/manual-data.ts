/**
 * Beautiful Mermaid 解説付き文法マニュアル・データセット
 *
 * 全7カテゴリの基本構文および独自拡張機能（initディレクティブ、ノードサイズ・相対位置指定、
 * 付箋コメント、ラベル枠線制御、全14図形など）を実例と解説付きで網羅しています。
 */

export interface Sample {
  title: string
  description: string
  source: string
  category?: string
  options?: {
    bg?: string
    fg?: string
    line?: string
    accent?: string
    muted?: string
    surface?: string
    border?: string
    font?: string
    padding?: number
    nodeSpacing?: number
    layerSpacing?: number
    transparent?: boolean
    interactive?: boolean
    edgeLabelBorder?: boolean
    title?: string
    description?: string
    descriptionPosition?: 'top' | 'bottom'
    nodes?: Record<string, { width?: number; height?: number; dx?: number; dy?: number }>
  }
}

export const manualSamples: Sample[] = [
  // ==========================================================================
  // 1. 共通仕様・独自拡張機能
  // ==========================================================================
  {
    title: '1-1. コメント・改行・インラインテキスト装飾',
    category: '1. 共通・独自拡張',
    description:
      '行頭の <code>%%</code> は単一行コメントとして無視されます。ラベル内では <code>&lt;br&gt;</code> または <code>\\n</code> で改行でき、<code>**太字**</code>・<code>*斜体*</code>・<code>&lt;u&gt;下線&lt;/u&gt;</code>・<code>~~打ち消し~~</code> のインライン装飾が使えます。',
    source: `graph LR
    %% 行頭が %% の行はコメントとして無視されます
    A["**太字テキスト**<br>2行目のラベル"] --> B["*斜体* と <u>下線</u><br>~~打ち消し線~~ も利用可能"]
    B -->|複数行<br>エッジラベル| C([完了])`,
  },
  {
    title: '1-2. 初期化ディレクティブ（%%{init}%% 複数行対応）',
    category: '1. 共通・独自拡張',
    description:
      '<code>%%{init: { ... }}%%</code> を単一行または複数行で記述すると、横間隔（<code>nodeSpacing</code>）・階層間距離（<code>rankSpacing</code> / <code>layerSpacing</code>）・外周余白（<code>diagramPadding</code> / <code>padding</code>）・ラベル枠線（<code>edgeLabelBorder</code>）を図ごとに直接指定できます。',
    source: `%%{init: {
  'flowchart': {
    'nodeSpacing': 90,
    'rankSpacing': 28,
    'diagramPadding': 20,
    'edgeLabelBorder': false
  }
}}%%
graph TD
    A[開始] --> B[処理]
    B --> C{条件分岐}
    C -- はい --> D[処理1（左右間隔を拡大）]
    C -- いいえ --> E[処理2（上下間隔を圧縮）]
    D --> F[終了]
    E --> F`,
  },
  {
    title: '1-3. 個別ノードのサイズ・相対位置指定（width, height, dx, dy）',
    category: '1. 共通・独自拡張',
    description:
      '<code>%%{init: {\'nodes\': ...}}%%</code> または <code>style ノードID width:150px,dx:40</code> を使うと、特定ノードの幅・高さの固定や、自動レイアウト位置からの相対移動（<code>dx</code>, <code>dy</code>）を指定できます。接続エッジやラベルも自動追従します。',
    source: `%%{init: {
  'nodes': {
    'A': { 'width': 160, 'height': 54 },
    'B': { 'dx': 45, 'dy': -10 }
  }
}}%%
graph TD
    A[幅160×高さ54に固定] --> B[右へ45・上へ10オフセット]
    B --> C[style文で幅140・下へ14移動]
    style C width:140px,dy:14`,
  },
  {
    title: '1-4. ノードへの付箋コメント追記（note 構文）',
    category: '1. 共通・独自拡張',
    description:
      '<code>note right of / left of / top of / bottom of ノードID: コメント</code> と記述すると、対象ノードの隣に角折れ（ドッグイヤー）付箋ボックスと点線コネクタを描画します。同じノード・同じ方向に複数指定すると自動で縦にスタックします。',
    source: `graph TD
    A[注文受付] --> B{在庫確認}
    B -->|あり| C[発送手配]
    B -->|なし| D[キャンセル通知]

    note top of A: 画面または外部APIから受付
    note right of B: 在庫管理システムへリアルタイム照会
    note left of C: 倉庫システムへ自動連携<br>（当日15時締め）
    note bottom of D: 顧客へメール送信`,
  },
  {
    title: '1-5. チャート全体のタイトル・説明文追記（上部 / 下部指定）',
    category: '1. 共通・独自拡張',
    description:
      '<code>%%{init}%%</code> 内に <code>title</code> と <code>description</code>（または <code>caption</code>）を指定すると、チャート全体に見出しと説明文を追加できます。<code>descriptionPosition</code> で <code>\'top\'</code>（上部・既定）または <code>\'bottom\'</code>（下部）を切り替えられます。',
    source: `%%{init: {
  'title': '受注処理ワークフロー全体図',
  'description': '顧客からの注文受付後、在庫状況に応じて発送またはキャンセル処理へ分岐します。',
  'descriptionPosition': 'bottom'
}}%%
graph LR
    A[注文受付] --> B{在庫あり？}
    B -->|Yes| C[発送手配]
    B -->|No| D[キャンセル]`,
  },

  // ==========================================================================
  // 2. フローチャート（Flowchart）
  // ==========================================================================
  {
    title: '2-1. フローチャートの描画方向（TD / BT / LR / RL）',
    category: '2. フローチャート',
    description:
      'ヘッダーの <code>graph</code> または <code>flowchart</code> に続けて方向を指定します。<code>TD</code>（上から下）、<code>BT</code>（下から上）、<code>LR</code>（左から右）、<code>RL</code>（右から左）に対応しています。',
    source: `flowchart LR
    A[入力] --> B[検証] --> C[変換] --> D[出力]`,
  },
  {
    title: '2-2. 全14種類のノード形状',
    category: '2. フローチャート',
    description:
      '四角形 <code>[ ]</code>、角丸 <code>( )</code>、ひし形 <code>{ }</code>、スタジアム <code>([ ])</code>、円 <code>(( ))</code>、二重円 <code>((( )))</code>、サブルーチン <code>[[ ]]</code>、六角形 <code>{{ }}</code>、円柱 <code>[( )]</code>、旗形 <code>&gt; ]</code>、台形 <code>[/ \\]</code>、逆台形 <code>[\\ /]</code>、平行四辺形 <code>[/ /]</code>・<code>[\\ \\]</code> の全14種をサポートしています。',
    source: String.raw`flowchart LR
    subgraph row1 [基本・円形系]
        direction LR
        S1[四角形] --> S2(角丸四角) --> S3{ひし形} --> S4([スタジアム]) --> S5((円形))
    end
    subgraph row2 [特殊・データ系]
        direction LR
        S6(((二重円))) --> S7[[サブルーチン]] --> S8{{六角形}} --> S9[(円柱DB)] --> S10>旗形]
    end
    subgraph row3 [台形・平行四辺形]
        direction LR
        S11[/台形\] --> S12[\逆台形/] --> S13[/平行四辺形1/] --> S14[\平行四辺形2\]
    end
    row1 --> row2 --> row3`,
  },
  {
    title: '2-3. エッジ（接続線）の種類・双方向矢印・並列接続',
    category: '2. フローチャート',
    description:
      '実線（<code>--&gt;</code> / <code>---</code>）、点線（<code>-.-&gt;</code> / <code>-.-</code>）、太線（<code>==&gt;</code> / <code>===</code>）および双方向矢印（<code>&lt;--&gt;</code> / <code>&lt;-.-&gt;</code> / <code>&lt;==&gt;</code>）に加え、<code>&amp;</code> による複数同時接続やチェーン接続が使えます。',
    source: `flowchart LR
    A[クライアント] <-->|双方向実線| B[APIサーバー]
    B <-.->|双方向点線| C[監視モニター]
    C <==>|双方向太線| D[ストレージ]
    E[入力1] & F[入力2] --> G[集約処理]
    G ---|矢印なし| H[関連メモ]`,
  },
  {
    title: '2-4. サブグラフ（入れ子・グループ内方向上書き・グループ間接続）',
    category: '2. フローチャート',
    description:
      '<code>subgraph ID [表示名] ... end</code> でノードをグループ化できます。グループ内に <code>direction LR</code> を書くと局所的な方向変更ができ、入れ子構造やグループ自体へのエッジ接続（<code>A --&gt; 3rd</code>）も可能です。',
    source: `flowchart TB
    subgraph 1st [親グループ]
        A --> B & C & 3rd

        subgraph 2nd [子グループ1（横並び）]
            direction LR
            C --> D
        end

        subgraph 3rd [子グループ2（横並び）]
            direction LR
            E --> F
        end
    end`,
  },
  {
    title: '2-5. スタイル指定とラベル枠線制御（classDef / style / linkStyle）',
    category: '2. フローチャート',
    description:
      '<code>classDef</code> と <code>:::クラス名</code>、個別 <code>style</code> でノード配色を変更できます。また <code>linkStyle default label-border:none</code> や <code>linkStyle インデックス label-border:solid</code> でエッジラベルの枠線有無を切り替えられます。',
    source: `graph TD
    A[通常ノード] --> B[強調ノード]:::highlight --> C[個別カスタム]
    C -- 枠なしラベル --> D[完了A]
    C -- 枠ありラベル --> E[完了B]

    classDef highlight fill:#fbbf24,stroke:#d97706,color:#000000
    style C fill:#3b82f6,stroke:#1d4ed8,color:#ffffff

    linkStyle default label-border:none
    linkStyle 0 stroke:#22c55e,stroke-width:2px
    linkStyle 3 label-border:solid`,
  },

  // ==========================================================================
  // 3. 状態遷移図（State Diagram）
  // ==========================================================================
  {
    title: '3-1. 状態遷移図の基本・複合状態（stateDiagram-v2）',
    category: '3. 状態遷移図',
    description:
      '<code>stateDiagram-v2</code> で開始し、<code>[*]</code> で開始・終了状態を表します。<code>state 状態名 { ... }</code> で入れ子の複合状態、<code>state "表示名" as ID</code> で別名ラベルを定義できます。',
    source: `stateDiagram-v2
    direction LR
    [*] --> アイドル
    アイドル --> 処理中 : 開始

    state 処理中 {
        [*] --> 入力検証
        入力検証 --> 本処理 : OK
        本処理 --> [*]
    }

    処理中 --> 完了 : 成功
    処理中 --> エラー : 失敗
    エラー --> アイドル : リトライ
    完了 --> [*]`,
  },

  // ==========================================================================
  // 4. シーケンス図（Sequence Diagram）
  // ==========================================================================
  {
    title: '4-1. シーケンス図（参加者・矢印・実行バー・制御ブロック・ノート）',
    category: '4. シーケンス図',
    description:
      '<code>participant</code>（四角枠）や <code>actor</code>（人型アイコン）で参加者を定義し、<code>-&gt;&gt;</code>（実線）・<code>--&gt;&gt;</code>（点線）・<code>-)</code>（非同期）でメッセージを記述します。<code>+</code>/<code>-</code> でアクティベーションバー、<code>alt</code>/<code>else</code>・<code>loop</code>・<code>opt</code>・<code>par</code> で制御ブロックを表現できます。',
    source: `sequenceDiagram
    actor U as ユーザー
    participant A as アプリ
    participant S as サーバー

    U->>+A: ログイン操作
    A->>+S: 認証リクエスト
    Note over A,S: HTTPS通信

    alt 認証成功
        S-->>A: 200 OK (Token)
        A-->>U: ホーム画面表示
    else 認証失敗
        S-->>-A: 401 Unauthorized
        A-->>-U: エラー表示
    end

    loop 30秒ごと
        A-)S: ハートビート
    end`,
  },

  // ==========================================================================
  // 5. クラス図（Class Diagram）
  // ==========================================================================
  {
    title: '5-1. クラス図（可視性・アノテーション・UML関係線）',
    category: '5. クラス図',
    description:
      '可視性は <code>+</code>(public)・<code>-</code>(private)・<code>#</code>(protected)・<code>~</code>(package)、修飾子は <code>$</code>(static)・<code>*</code>(abstract) を指定します。関係線は <code>&lt;|--</code>(継承)・<code>..|&gt;</code>(実装)・<code>*--</code>(コンポジション)・<code>o--</code>(集約)・<code>--&gt;</code>(関連)・<code>..&gt;</code>(依存) に対応しています。',
    source: `classDiagram
    class Animal {
        <<abstract>>
        +String name
        -int age
        #String secret
        ~String pkgField
        +eat() void
        +sleep()$ void
    }
    class Flyable {
        <<interface>>
        +fly() void
    }
    class Bird {
        +fly() void
    }

    Animal <|-- Bird : 継承
    Bird ..|> Flyable : 実装`,
  },

  // ==========================================================================
  // 6. ER図（Entity Relationship Diagram）
  // ==========================================================================
  {
    title: '6-1. ER図（属性制約 PK/FK/UK とカーディナリティ記号）',
    category: '6. ER図',
    description:
      '<code>erDiagram</code> でエンティティ属性（<code>PK</code> / <code>FK</code> / <code>UK</code> および <code>"コメント"</code> ツールチップ）と関係線を定義します。カーディナリティ <code>||</code>(1)・<code>|o</code>(0..1)・<code>}|</code>(1..*)・<code>o{</code>(0..*) と、<code>--</code>（実線）・<code>..</code>（点線）を組み合わせて記述します。',
    source: `erDiagram
    CUSTOMER {
        int id PK
        string name
        string email UK "メールアドレス"
    }
    ORDER {
        int id PK
        int customer_id FK
        date order_date
    }
    SHIPMENT {
        int id PK
        int order_id FK
        string tracking_no
    }

    CUSTOMER ||--o{ ORDER : places
    ORDER ||..o{ SHIPMENT : ships`,
  },

  // ==========================================================================
  // 7. XYチャート（XY Chart）
  // ==========================================================================
  {
    title: '7-1. XYチャート（縦向き・棒グラフと折れ線グラフの重ね合わせ）',
    category: '7. XYチャート',
    description:
      '<code>xychart-beta</code> で開始し、<code>title</code>・<code>x-axis</code>・<code>y-axis</code> と <code>bar [...]</code>・<code>line [...]</code> を記述します。複数系列を書くと自動で色分けされ凡例が表示されます。',
    source: `xychart-beta
    title "月別売上と目標推移"
    x-axis "月" [1月, 2月, 3月, 4月, 5月, 6月]
    y-axis "売上 (万円)" 0 --> 1000
    bar [420, 500, 580, 620, 750, 900]
    line [400, 480, 550, 650, 720, 850]`,
    options: { interactive: true },
  },
  {
    title: '7-2. XYチャート（横向き horizontal モード）',
    category: '7. XYチャート',
    description:
      '<code>xychart-beta horizontal</code> と指定すると、カテゴリが縦軸・数値が横軸の横向き棒グラフ／折れ線グラフとして描画されます。',
    source: `xychart-beta horizontal
    title "開発言語の利用率 (%)"
    x-axis [TypeScript, Python, Go, Rust, Java]
    y-axis "利用率" 0 --> 100
    bar [78, 65, 42, 28, 35]`,
    options: { interactive: true },
  },
]
