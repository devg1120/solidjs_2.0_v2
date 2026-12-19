# Beautiful Mermaid 文法マニュアル（最新版）

本ツールがサポートする Mermaid ダイアグラムの基本構文および独自拡張機能のリファレンスです。

---

## 1. 共通仕様・独自拡張機能

### コメント・改行・インラインテキスト装飾
- **単一行コメント**: 行頭に `%%` を記述するとコメントとして無視されます。
- **改行**: ラベルやコメント内の `<br>`、`<br/>`、または `\n` で複数行テキストになります。
- **インライン装飾**:
  - 太字: `**太字**` または `<b>太字</b>`
  - 斜体: `*斜体*` または `<i>斜体</i>`
  - 下線: `<u>下線</u>`
  - 打ち消し線: `~~打ち消し~~` または `<s>打ち消し</s>`

---

### 初期化ディレクティブ（`%%{init: ...}%%`）
ソースコード内に記述することで、図ごとのレイアウト間隔・ラベル枠線・個別ノードサイズ／位置・チャート全体のタイトルや説明文を一括指定できます。**単一行・複数行のどちらの記述にも対応**しています。

```text
%%{init: {
  'title': '受注処理ワークフロー',
  'description': '注文受付から在庫照会・発送手配までの一連の流れを示します。',
  'descriptionPosition': 'bottom',
  'flowchart': {
    'nodeSpacing': 45,
    'rankSpacing': 30,
    'diagramPadding': 24,
    'edgeLabelBorder': false
  },
  'nodes': {
    'A': { 'width': 150, 'height': 52 },
    'B': { 'dx': 40, 'dy': -10 }
  }
}}%%
graph TD
    A[注文受付] --> B{在庫確認}
    B -- 在庫あり --> C[発送手配]
```

#### 指定できるプロパティ一覧

| プロパティ名 | 別名 | デフォルト | 説明 |
| :--- | :--- | :--- | :--- |
| `nodeSpacing` | — | `28` | 同一階層内の横並びノード間隔（`px`） |
| `rankSpacing` | `layerSpacing` | `48` | 階層間の距離（`px`） |
| `diagramPadding` | `padding` | `40` | 図全体の外周余白（`px`） |
| `edgeLabelBorder` | — | `true` | エッジラベルの枠線表示（`true` / `false`） |
| `nodes` | — | — | ノードIDごとのサイズ・相対位置上書き（詳細は後述） |
| `title` | — | — | チャート見出しテキスト（全ダイアグラム種別対応） |
| `description` | `caption` | — | チャート全体の説明文（`<br>` / `\n` で複数行対応） |
| `descriptionPosition` | — | `'top'` | タイトル・説明文の表示位置（`'top'`：上部 / `'bottom'`：下部） |

---

### ノードのサイズ・相対位置指定（`width`, `height`, `dx`, `dy`）
自動レイアウトの結果に対して、特定のノードIDごとにサイズ（幅・高さ）の固定や、基準位置からの相対オフセット移動を指定できます。接続されているエッジやラベル、付箋も自動で追従します。

| プロパティ名 | 型 | 説明 |
| :--- | :--- | :--- |
| `width` | 数値 (`px`) | ノードの幅を固定指定 |
| `height` | 数値 (`px`) | ノードの高さを固定指定 |
| `dx` | 数値 (`px`) | 自動レイアウト位置からのX方向（左右）相対オフセット |
| `dy` | 数値 (`px`) | 自動レイアウト位置からのY方向（上下）相対オフセット |

#### 記述例（`style` 文でのインライン指定も可）
```text
graph TD
    A[開始ノード] --> B[オフセット付きノード]
    style A width:150px,height:56px
    style B dx:45,dy:-12
```

---

### ノードへの付箋コメント追記（`note` 構文）
フローチャート内の任意のノードに対して、角折れ（ドッグイヤー）付箋ボックス＋点線コネクタで補足コメントを付与できます。同じノード・同じ方向に複数指定した場合は自動で縦にスタックします。

```text
graph TD
    A[注文受付] --> B{在庫確認}
    B -->|あり| C[発送手配]
    B -->|なし| D[キャンセル通知]

    note right of B: 在庫管理APIへ問い合わせ
    note left of C: 倉庫システムへ自動連携<br>（当日15時締め）
    note top of A: 画面またはAPIから受付
    note bottom of D: 顧客へメール送信
```

- **配置キーワード**: `right of`、`left of`、`top of`（`above`）、`bottom of`（`below`）

---

## 2. フローチャート（Flowchart）

### ヘッダーと描画方向
`graph` または `flowchart` に続けて方向を指定します。
- `TD` / `TB`: 上から下（Top to Bottom）
- `BT`: 下から上（Bottom to Top）
- `LR`: 左から右（Left to Right）
- `RL`: 右から左（Right to Left）

### 全14種類のノード形状

| 形状 | 構文例 | 用途 |
| :--- | :--- | :--- |
| 四角形 | `A[テキスト]` | 基本処理 |
| 角丸四角形 | `A(テキスト)` | ステップ・状態 |
| ひし形 | `A{テキスト}` | 条件分岐 |
| スタジアム形 | `A([テキスト])` | 開始・終了 |
| 円形 | `A((テキスト))` | 接続子・状態 |
| 二重円 | `A(((テキスト)))` | 終了状態 |
| サブルーチン | `A[[テキスト]]` | 定義済み処理 |
| 六角形 | `A{{テキスト}}` | 準備・ループ条件 |
| 円柱（DB） | `A[(データベース)]` | データベース・ストレージ |
| 旗形（非対称） | `A>テキスト]` | フラグ・イベント |
| 台形（下広） | `A[/テキスト\]` | 手動操作 |
| 逆台形（上広） | `A[\テキスト/]` | 入力・出力 |
| 平行四辺形（右傾き） | `A[/テキスト/]` | データ・入出力 |
| 平行四辺形（左傾き） | `A[\テキスト\]` | データ・入出力（逆傾き） |

> **💡 JS/TS コード内に文字列として記述する場合の注意**
> テンプレートリテラル（`` `...` ``）内に `\テキスト\` や `\テキスト/` を記述する際は、バックスラッシュがエスケープ文字として消えないよう `String.raw` を付けるか、`\\` と二重に記述してください（例：`L[\\"平行四辺形2"\\]`）。

### エッジ（接続線）の種類とラベル

```text
flowchart TD
    %% 矢印あり（実線・点線・太線）
    A --> B
    A -.-> C
    A ==> D

    %% 矢印なし
    A --- B
    A -.- C
    A === D

    %% 双方向矢印
    A <--> B
    A <-.-> C
    A <==> D

    %% ラベル付きエッジ（2通りの書き方）
    A -->|ラベル| B
    A -- ラベル --> B
    A -. ラベル .-> C
    A == ラベル ==> D

    %% 複数同時接続（&）とチェーン接続
    A & B --> C & D
    E --> F --> G
```

### サブグラフ（グループ化・入れ子・グループ間接続）

```text
flowchart TB
    subgraph 1st [親グループ]
        A --> B & C & 3rd

        subgraph 2nd [子グループ1]
            direction LR
            C --> D
        end

        subgraph 3rd [子グループ2]
            direction LR
            E --> F
        end
    end
```
- サブグラフ内で `direction LR` 等を指定すると、そのグループ内だけの描画方向を上書きできます。
- サブグラフの入れ子（ネスト）や、ノードからサブグラフ自体への接続（`A --> 3rd`）、サブグラフ同士の接続にも対応しています。

### スタイル指定（`style` / `classDef` / `linkStyle`）

```text
graph TD
    A[通常] --> B[強調]:::highlight --> C[カスタム]
    C -- はい --> D[完了]

    %% クラス定義と割り当て
    classDef highlight fill:#fbbf24,stroke:#d97706,color:#000000

    %% 個別ノードのスタイル上書き
    style C fill:#3b82f6,stroke:#1d4ed8,color:#ffffff

    %% エッジのスタイルとラベル枠制御（0始まりのインデックス）
    linkStyle default label-border:none
    linkStyle 0 stroke:#22c55e,stroke-width:2px
    linkStyle 2 label-border:solid
```
- **`label-border:none` / `label-border:solid`**: エッジのラベルボックスの枠線を全体（`default`）またはインデックス単位で個別に消去・表示できます。

---

## 3. 状態遷移図（State Diagram）

`stateDiagram-v2`（または `stateDiagram`）で開始します。

```text
stateDiagram-v2
    direction LR
    [*] --> アイドル
    アイドル --> 処理中 : 開始

    state 処理中 {
        [*] --> 検証
        検証 --> 実行 : OK
        実行 --> [*]
    }

    処理中 --> 完了 : 成功
    処理中 --> エラー : 失敗
    エラー --> アイドル : リトライ
    完了 --> [*]
```
- `[*]`: 開始・終了の擬似状態（`-->` の左側なら開始、右側なら終了）。
- `state "表示名" as ID`: 状態IDに別名ラベルを付与します。
- `ID : 説明文`: 状態のラベルを設定します。

---

## 4. シーケンス図（Sequence Diagram）

`sequenceDiagram` で開始します。

```text
sequenceDiagram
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
    end
```

- **参加者定義**: `participant ID as 表示名`（四角枠）、`actor ID as 表示名`（人型アイコン）。
- **矢印の種類**:
  - `->>` / `-->>`: 塗りつぶし矢印（実線 / 点線）
  - `-)` / `--)`: 開いた矢印・非同期（実線 / 点線）
- **アクティベーション**: ターゲットの前に `+` / `-` を付けると実行期間バーを表示（例: `A->>+B: req`, `B-->>-A: res`）。
- **制御ブロック**: `loop`, `alt` / `else`, `opt`, `par` / `and`, `critical`, `break`, `rect`（いずれも `end` で閉じます）。
- **ノート**: `Note left of A: テキスト`, `Note right of A: テキスト`, `Note over A,B: テキスト`。

---

## 5. クラス図（Class Diagram）

`classDiagram` で開始します。

```text
classDiagram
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
    Bird ..|> Flyable : 実装
```

- **可視性**: `+`（public）、`-`（private）、`#`（protected）、`~`（package）。
- **修飾子**: 末尾に `$` で static（下線）、`*` で abstract（斜体）。
- **アノテーション**: `<<interface>>`, `<<abstract>>`, `<<enumeration>>` など。
- **関係線の種類**:
  - `<|--` / `--|>`: 継承（Inheritance）
  - `..|>` / `<|..`: 実現・実装（Realization）
  - `*--` / `--*`: コンポジション（Composition）
  - `o--` / `--o`: 集約（Aggregation）
  - `-->` / `<--`: 関連（Association）
  - `..>` / `<..`: 依存（Dependency）
  - 多重度指定: `ClassA "1" --> "*" ClassB : ラベル`

---

## 6. ER図（Entity Relationship Diagram）

`erDiagram` で開始します。

```text
erDiagram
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

    CUSTOMER ||--o{ ORDER : places
    ORDER ||..o{ SHIPMENT : ships
```

- **属性制約**: `PK`（主キー）、`FK`（外部キー）、`UK`（一意キー）。末尾に `"コメント"` を書くとツールチップになります。
- **線の種類**: `--`（実線：依存関係）、`..`（点線：非依存関係）。
- **カーディナリティ記号**:
  - `||`: 1（Exactly one）
  - `|o` / `o|`: 0または1（Zero or one）
  - `}|` / `|{`: 1以上（One or more）
  - `o{` / `{o`: 0以上（Zero or more）

---

## 7. XYチャート（XY Chart）

`xychart-beta`（横向き棒グラフにする場合は `xychart-beta horizontal`）で開始します。

```text
xychart-beta
    title "月別売上と目標推移"
    x-axis "月" [1月, 2月, 3月, 4月, 5月, 6月]
    y-axis "売上 (万円)" 0 --> 1000
    bar [420, 500, 580, 620, 750, 900]
    line [400, 480, 550, 650, 720, 850]
```

- `title "タイトル"`: チャート上部タイトル。
- `x-axis`: カテゴリ配列 `[A, B, C]` または数値範囲 `0 --> 100`。
- `y-axis`: `y-axis "ラベル" 最小 --> 最大`（省略時はデータから自動算出）。
- `bar [...]` / `line [...]`: 棒グラフ・折れ線グラフのデータ系列（複数行書くと複数系列を重ねて描画し、凡例が自動表示されます）。

