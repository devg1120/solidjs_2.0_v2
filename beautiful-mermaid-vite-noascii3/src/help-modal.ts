// ============================================================================
// アプリ内 文法マニュアル（ヘルプモーダル）
//
// メイン画面（src/samples-main.ts）とエディタ画面（editor/main.ts）の
// 両方から呼び出して利用できる共通ヘルプモーダル。
// ページのテーマ変数（--t-bg, --t-fg, --t-accent）に自動追従します。
// ============================================================================

interface ManualSection {
  id: string
  title: string
  items: Array<{
    heading: string
    desc?: string
    code?: string
    table?: { headers: string[]; rows: string[][] }
  }>
}

const MANUAL_SECTIONS: ManualSection[] = [
  {
    id: 'common',
    title: '1. 共通・独自拡張',
    items: [
      {
        heading: 'コメント・改行・インライン装飾',
        desc: '行頭の <code>%%</code> は単一行コメント、<code>&lt;br&gt;</code> または <code>\\n</code> で改行できます。装飾は <code>**太字**</code>、<code>*斜体*</code>、<code>&lt;u&gt;下線&lt;/u&gt;</code>、<code>~~打ち消し~~</code> に対応しています。',
      },
      {
        heading: '初期化ディレクティブ（%%{init: ...}%%）※複数行対応',
        desc: 'レイアウト間隔・ラベル枠線・個別ノードサイズ／位置・チャート全体のタイトルや説明文を一括指定できます。',
        code: `%%{init: {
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
    B -- 在庫あり --> C[発送手配]`,
        table: {
          headers: ['プロパティ', '別名', '既定値', '説明'],
          rows: [
            ['nodeSpacing', '—', '28', '同一階層内の横並びノード間隔 (px)'],
            ['rankSpacing', 'layerSpacing', '48', '階層間の距離 (px)'],
            ['diagramPadding', 'padding', '40', '図全体の外周余白 (px)'],
            ['edgeLabelBorder', '—', 'true', 'エッジラベルの枠線表示 (true/false)'],
            ['nodes', '—', '—', 'ノードIDごとの width / height / dx / dy 指定'],
            ['title', '—', '—', 'チャート見出し（全ダイアグラム共通）'],
            ['description', 'caption', '—', 'チャート全体の説明文（複数行対応）'],
            ['descriptionPosition', '—', "'top'", "説明文の位置（'top' 上部 / 'bottom' 下部）"],
          ],
        },
      },
      {
        heading: 'ノード付箋コメント（note 構文）',
        desc: '任意のノードの <code>right of</code> / <code>left of</code> / <code>top of</code> / <code>bottom of</code> に角折れ付箋＋点線コネクタを追加できます。',
        code: `graph TD
    A[注文受付] --> B{在庫確認}
    B -->|あり| C[発送手配]
    B -->|なし| D[キャンセル通知]

    note right of B: 在庫管理APIへ問い合わせ
    note left of C: 倉庫システムへ自動連携<br>（当日15時締め）
    note bottom of D: 顧客へメール送信`,
      },
    ],
  },
  {
    id: 'flowchart',
    title: '2. フローチャート',
    items: [
      {
        heading: '全14種類のノード形状',
        desc: 'ヘッダーは <code>graph TD</code> / <code>flowchart LR</code>（方向: <code>TD</code>, <code>TB</code>, <code>BT</code>, <code>LR</code>, <code>RL</code>）を指定します。',
        table: {
          headers: ['形状', '構文例', '形状', '構文例'],
          rows: [
            ['四角形', 'A[テキスト]', '角丸四角形', 'A(テキスト)'],
            ['ひし形', 'A{テキスト}', 'スタジアム形', 'A([テキスト])'],
            ['円形', 'A((テキスト))', '二重円', 'A(((テキスト)))'],
            ['サブルーチン', 'A[[テキスト]]', '六角形', 'A{{テキスト}}'],
            ['円柱（DB）', 'A[(DB)]', '旗形', 'A>テキスト]'],
            ['台形（下広）', 'A[/テキスト\\]', '逆台形（上広）', 'A[\\テキスト/]'],
            ['平行四辺形（右）', 'A[/テキスト/]', '平行四辺形（左）', 'A[\\テキスト\\]'],
          ],
        },
      },
      {
        heading: 'エッジ種類・サブグラフ・スタイル（linkStyle ラベル枠制御）',
        code: `flowchart TB
    subgraph 1st [親グループ]
        A -->|実線| B & C & 3rd
        subgraph 2nd [子グループ1]
            direction LR
            C <-->|双方向| D
        end
        subgraph 3rd [子グループ2]
            direction LR
            E -.->|点線| F
        end
    end
    F ==>|太線| G([完了]):::done

    classDef done fill:#10b981,stroke:#059669,color:#ffffff
    style A width:120px,dx:10
    linkStyle default label-border:none
    linkStyle 0 label-border:solid`,
      },
    ],
  },
  {
    id: 'state',
    title: '3. 状態遷移図',
    items: [
      {
        heading: 'stateDiagram-v2 基本と複合状態',
        desc: '<code>[*]</code> は開始・終了の擬似状態を表します。<code>state 状態名 { ... }</code> で入れ子の複合状態を定義できます。',
        code: `stateDiagram-v2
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
    完了 --> [*]`,
      },
    ],
  },
  {
    id: 'sequence',
    title: '4. シーケンス図',
    items: [
      {
        heading: '参加者・矢印・アクティベーション・制御ブロック・ノート',
        desc: '矢印は <code>->></code>（実線矢印）、<code>-->></code>（点線矢印）、<code>-)</code>（非同期）。<code>+</code>/<code>-</code> で実行バー、<code>loop</code> / <code>alt</code> / <code>opt</code> / <code>par</code> でブロックを記述します。',
        code: `sequenceDiagram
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
    end`,
      },
    ],
  },
  {
    id: 'class',
    title: '5. クラス図',
    items: [
      {
        heading: '可視性・アノテーション・UML関係線',
        desc: '可視性は <code>+</code>(public), <code>-</code>(private), <code>#</code>(protected), <code>~</code>(package)。関係線は <code>&lt;|--</code>(継承), <code>..|&gt;</code>(実装), <code>*--</code>(コンポジション), <code>o--</code>(集約), <code>--&gt;</code>(関連), <code>..&gt;</code>(依存)。',
        code: `classDiagram
    class Animal {
        <<abstract>>
        +String name
        -int age
        +eat() void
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
    ],
  },
  {
    id: 'er',
    title: '6. ER図',
    items: [
      {
        heading: 'エンティティ属性（PK/FK/UK）とカーディナリティ',
        desc: '<code>||</code>(1), <code>|o</code>(0..1), <code>}|</code>(1..*), <code>o{</code>(0..*) を組み合わせ、<code>--</code>（実線）または <code>..</code>（点線）で結びます。',
        code: `erDiagram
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
    CUSTOMER ||--o{ ORDER : places`,
      },
    ],
  },
  {
    id: 'xychart',
    title: '7. XYチャート',
    items: [
      {
        heading: '棒グラフ・折れ線グラフ（縦向き / horizontal）',
        desc: '横向きにする場合は <code>xychart-beta horizontal</code> と記述します。<code>bar</code> や <code>line</code> を複数行書くと複数系列を重ねて描画します。',
        code: `xychart-beta
    title "月別売上と目標推移"
    x-axis "月" [1月, 2月, 3月, 4月, 5月, 6月]
    y-axis "売上 (万円)" 0 --> 1000
    bar [420, 500, 580, 620, 750, 900]
    line [400, 480, 550, 650, 720, 850]`,
      },
    ],
  },
]

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * 画面に「📖 文法マニュアル」トリガーボタンとヘルプモーダルを組み込む。
 * @param insertTarget ボタンを追加する親要素（省略時は画面右上にフローティング配置）
 */
export function initSyntaxHelpModal(insertTarget?: HTMLElement | null): void {
  if (document.getElementById('bm-help-overlay')) return

  // スタイル注入
  const style = document.createElement('style')
  style.textContent = `
    .bm-help-trigger {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 5px 11px;
      border-radius: 6px;
      border: 1px solid color-mix(in srgb, var(--t-fg, #27272a) 18%, var(--t-bg, #ffffff));
      background: color-mix(in srgb, var(--t-fg, #27272a) 5%, var(--t-bg, #ffffff));
      color: var(--t-fg, #27272a);
      font-size: 12px;
      font-weight: 500;
      font-family: inherit;
      cursor: pointer;
      white-space: nowrap;
      transition: background 0.15s, border-color 0.15s;
    }
    .bm-help-trigger:hover {
      background: color-mix(in srgb, var(--t-fg, #27272a) 11%, var(--t-bg, #ffffff));
    }
    .bm-help-trigger.floating {
      position: fixed;
      top: 10px;
      right: 14px;
      z-index: 1500;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
    }
    .bm-help-overlay {
      display: none;
      position: fixed;
      inset: 0;
      z-index: 3000;
      background: rgba(0, 0, 0, 0.48);
      backdrop-filter: blur(3px);
      align-items: center;
      justify-content: center;
      padding: 1.5rem;
    }
    .bm-help-overlay.open {
      display: flex;
    }
    .bm-help-dialog {
      background: var(--t-bg, #ffffff);
      color: var(--t-fg, #27272a);
      border: 1px solid color-mix(in srgb, var(--t-fg, #27272a) 15%, var(--t-bg, #ffffff));
      border-radius: 12px;
      width: min(920px, 100%);
      height: min(82vh, 760px);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.25);
    }
    .bm-help-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0.9rem 1.25rem;
      border-bottom: 1px solid color-mix(in srgb, var(--t-fg, #27272a) 10%, var(--t-bg, #ffffff));
    }
    .bm-help-header h2 {
      margin: 0;
      font-size: 1rem;
      font-weight: 700;
    }
    .bm-help-close {
      background: none;
      border: none;
      color: color-mix(in srgb, var(--t-fg, #27272a) 55%, var(--t-bg, #ffffff));
      font-size: 1.4rem;
      line-height: 1;
      cursor: pointer;
      padding: 0 4px;
    }
    .bm-help-close:hover {
      color: var(--t-fg, #27272a);
    }
    .bm-help-body {
      flex: 1;
      display: grid;
      grid-template-columns: 190px 1fr;
      min-height: 0;
    }
    @media (max-width: 680px) {
      .bm-help-body {
        grid-template-columns: 1fr;
      }
      .bm-help-nav {
        display: flex;
        overflow-x: auto;
        border-right: none !important;
        border-bottom: 1px solid color-mix(in srgb, var(--t-fg, #27272a) 10%, var(--t-bg, #ffffff));
      }
    }
    .bm-help-nav {
      border-right: 1px solid color-mix(in srgb, var(--t-fg, #27272a) 10%, var(--t-bg, #ffffff));
      background: color-mix(in srgb, var(--t-fg, #27272a) 3%, var(--t-bg, #ffffff));
      padding: 0.65rem;
      overflow-y: auto;
    }
    .bm-help-tab {
      display: block;
      width: 100%;
      text-align: left;
      padding: 0.5rem 0.7rem;
      margin-bottom: 2px;
      border: none;
      border-radius: 6px;
      background: transparent;
      color: color-mix(in srgb, var(--t-fg, #27272a) 75%, var(--t-bg, #ffffff));
      font-size: 0.8rem;
      font-weight: 500;
      font-family: inherit;
      cursor: pointer;
      white-space: nowrap;
    }
    .bm-help-tab:hover {
      background: color-mix(in srgb, var(--t-fg, #27272a) 7%, var(--t-bg, #ffffff));
    }
    .bm-help-tab.active {
      background: color-mix(in srgb, var(--t-accent, #3b82f6) 15%, var(--t-bg, #ffffff));
      color: var(--t-fg, #27272a);
      font-weight: 600;
    }
    .bm-help-content {
      padding: 1.15rem 1.4rem;
      overflow-y: auto;
      font-size: 0.85rem;
      line-height: 1.6;
    }
    .bm-help-content h3 {
      margin: 0 0 0.85rem;
      font-size: 1.1rem;
      font-weight: 700;
      padding-bottom: 0.45rem;
      border-bottom: 1px solid color-mix(in srgb, var(--t-fg, #27272a) 10%, var(--t-bg, #ffffff));
    }
    .bm-help-item {
      margin-bottom: 1.25rem;
    }
    .bm-help-item h4 {
      margin: 0 0 0.35rem;
      font-size: 0.9rem;
      font-weight: 600;
    }
    .bm-help-item p {
      margin: 0 0 0.5rem;
      color: color-mix(in srgb, var(--t-fg, #27272a) 78%, var(--t-bg, #ffffff));
    }
    .bm-help-item code {
      font-family: 'Cascadia Mono', 'JetBrains Mono', Consolas, monospace;
      font-size: 0.8em;
      padding: 0.1rem 0.35rem;
      border-radius: 4px;
      background: color-mix(in srgb, var(--t-fg, #27272a) 8%, var(--t-bg, #ffffff));
    }
    .bm-help-code-wrap {
      position: relative;
      margin-top: 0.4rem;
    }
    .bm-help-code-wrap pre {
      margin: 0;
      padding: 0.75rem 0.9rem;
      border-radius: 8px;
      border: 1px solid color-mix(in srgb, var(--t-fg, #27272a) 10%, var(--t-bg, #ffffff));
      background: color-mix(in srgb, var(--t-fg, #27272a) 4%, var(--t-bg, #ffffff));
      font-family: 'Cascadia Mono', 'JetBrains Mono', Consolas, monospace;
      font-size: 0.78rem;
      line-height: 1.45;
      overflow-x: auto;
      white-space: pre;
    }
    .bm-help-copy {
      position: absolute;
      top: 6px;
      right: 6px;
      padding: 3px 8px;
      font-size: 11px;
      border-radius: 5px;
      border: 1px solid color-mix(in srgb, var(--t-fg, #27272a) 15%, var(--t-bg, #ffffff));
      background: var(--t-bg, #ffffff);
      color: var(--t-fg, #27272a);
      cursor: pointer;
    }
    .bm-help-copy:hover {
      background: color-mix(in srgb, var(--t-fg, #27272a) 8%, var(--t-bg, #ffffff));
    }
    .bm-help-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 0.5rem;
      font-size: 0.78rem;
    }
    .bm-help-table th,
    .bm-help-table td {
      text-align: left;
      padding: 0.4rem 0.6rem;
      border: 1px solid color-mix(in srgb, var(--t-fg, #27272a) 12%, var(--t-bg, #ffffff));
    }
    .bm-help-table th {
      background: color-mix(in srgb, var(--t-fg, #27272a) 5%, var(--t-bg, #ffffff));
      font-weight: 600;
    }
  `
  document.head.appendChild(style)

  // トリガーボタン生成
  const triggerBtn = document.createElement('button')
  triggerBtn.type = 'button'
  triggerBtn.className = 'bm-help-trigger'
  triggerBtn.textContent = '📖 文法マニュアル'

  if (insertTarget) {
    insertTarget.appendChild(triggerBtn)
  } else {
    triggerBtn.classList.add('floating')
    document.body.appendChild(triggerBtn)
  }

  // モーダルDOM生成
  const overlay = document.createElement('div')
  overlay.id = 'bm-help-overlay'
  overlay.className = 'bm-help-overlay'

  const navButtonsHtml = MANUAL_SECTIONS.map(
    (s, idx) =>
      `<button type="button" class="bm-help-tab${idx === 0 ? ' active' : ''}" data-sec="${s.id}">${escapeHtml(s.title)}</button>`
  ).join('')

  overlay.innerHTML = `
    <div class="bm-help-dialog" role="dialog" aria-modal="true" aria-label="Mermaid 文法マニュアル">
      <div class="bm-help-header">
        <h2>📖 Mermaid 文法マニュアル</h2>
        <button type="button" class="bm-help-close" id="bm-help-close" title="閉じる (Esc)">&times;</button>
      </div>
      <div class="bm-help-body">
        <nav class="bm-help-nav">${navButtonsHtml}</nav>
        <div class="bm-help-content" id="bm-help-content"></div>
      </div>
    </div>
  `
  document.body.appendChild(overlay)

  const contentEl = overlay.querySelector('#bm-help-content') as HTMLDivElement
  const closeBtn = overlay.querySelector('#bm-help-close') as HTMLButtonElement

  function renderSection(sectionId: string) {
    const sec = MANUAL_SECTIONS.find((s) => s.id === sectionId) ?? MANUAL_SECTIONS[0]!
    overlay.querySelectorAll('.bm-help-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-sec') === sec.id)
    })

    const itemsHtml = sec.items
      .map((item, idx) => {
        const descHtml = item.desc ? `<p>${item.desc}</p>` : ''
        const codeHtml = item.code
          ? `<div class="bm-help-code-wrap">
               <button type="button" class="bm-help-copy" data-code-idx="${idx}">コピー</button>
               <pre>${escapeHtml(item.code)}</pre>
             </div>`
          : ''
        const tableHtml = item.table
          ? `<table class="bm-help-table">
               <thead><tr>${item.table.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>
               <tbody>${item.table.rows
                 .map(
                   (row) =>
                     `<tr>${row.map((cell) => `<td><code>${escapeHtml(cell)}</code></td>`).join('')}</tr>`
                 )
                 .join('')}</tbody>
             </table>`
          : ''

        return `<div class="bm-help-item"><h4>${escapeHtml(item.heading)}</h4>${descHtml}${codeHtml}${tableHtml}</div>`
      })
      .join('')

    contentEl.innerHTML = `<h3>${escapeHtml(sec.title)}</h3>${itemsHtml}`
    contentEl.scrollTop = 0

    // コピーボタンのイベント設定
    contentEl.querySelectorAll('.bm-help-copy').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const idx = Number(btn.getAttribute('data-code-idx'))
        const code = sec.items[idx]?.code
        if (!code) return
        await navigator.clipboard.writeText(code)
        const orig = btn.textContent
        btn.textContent = 'Copied!'
        setTimeout(() => {
          btn.textContent = orig
        }, 1200)
      })
    })
  }

  // タブ切り替え
  overlay.querySelectorAll('.bm-help-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const secId = btn.getAttribute('data-sec')
      if (secId) renderSection(secId)
    })
  })

  // 開閉処理
  const openModal = () => {
    renderSection('common')
    overlay.classList.add('open')
  }
  const closeModal = () => {
    overlay.classList.remove('open')
  }

  triggerBtn.addEventListener('click', openModal)
  closeBtn.addEventListener('click', closeModal)
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeModal()
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && overlay.classList.contains('open')) {
      closeModal()
    }
  })
}
