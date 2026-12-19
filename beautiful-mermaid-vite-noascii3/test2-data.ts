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

export const test2: Sample[] = [

  {
    title: 'Flowcharts',
    category: 'basic',
    description: '',
    source: `
graph TD
  A[Start] --> B{Decision}
  B -->|Yes| C[Process]
  B -->|No| D[End]
  C --> D
`,
    options: { transparent: true },
  },

  {
    title: 'State Diagrams',
    category: 'basic',
    description: '',
    source: `
stateDiagram-v2
  [*] --> Idle
  Idle --> Processing: start
  Processing --> Complete: done
  Complete --> [*]
`,
    options: { transparent: true },
  },

  {
    title: 'Sequence Diagrams',
    category: 'basic',
    description: '',
    source: `
sequenceDiagram
  Alice->>Bob: Hello Bob!
  Bob-->>Alice: Hi Alice!
  Alice->>Bob: How are you?
  Bob-->>Alice: Great, thanks!
`,
    options: { transparent: true },
  },

  {
    title: 'Class Diagrams',
    category: 'basic',
    description: '',
    source: `
classDiagram
  Animal <|-- Duck
  Animal <|-- Fish
  Animal: +int age
  Animal: +String gender
  Animal: +isMammal() bool
  Duck: +String beakColor
  Duck: +swim()
  Duck: +quack()
`,
    options: { transparent: true },
  },

  {
    title: 'ER Diagrams',
    category: 'basic',
    description: '',
    source: `
erDiagram
  CUSTOMER ||--o{ ORDER : places
  ORDER ||--|{ LINE_ITEM : contains
  PRODUCT ||--o{ LINE_ITEM : "is in"
`,
    options: { transparent: true },
  },

  {
    title: 'Inline Edge Styling',
    category: 'basic',
    description: '',
    source: `
graph TD
  A --> B --> C
  linkStyle 0 stroke:#ff0000,stroke-width:2px
  linkStyle default stroke:#888888
`,
    options: { transparent: true },
  },
]
