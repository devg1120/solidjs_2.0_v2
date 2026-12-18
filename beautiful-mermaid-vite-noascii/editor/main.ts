//import { renderMermaidSVG, renderMermaidASCII, THEMES } from '../src/index';
import { renderMermaidSVG,  THEMES } from '../src/index';
import { diagramColorsToAsciiTheme } from '../src/ascii/index';
import { samples } from '../samples-data';
import { test1 } from '../test1-data';
import { test2 } from '../test2-data';
import { test3 } from '../test3-data';
import { xychartSamples } from '../xychart-samples-data';

const codeInput = document.getElementById('code-input') as HTMLTextAreaElement;
const previewStage = document.getElementById('preview-stage') as HTMLDivElement;
const presetSelect = document.getElementById('preset-select') as HTMLSelectElement;
const modeSelect = document.getElementById('mode-select') as HTMLSelectElement;
const themeSelect = document.getElementById('theme-select') as HTMLSelectElement;
const shareBtn = document.getElementById('share-btn') as HTMLButtonElement;
const copyBtn = document.getElementById('copy-btn') as HTMLButtonElement;
const downloadBtn = document.getElementById('download-btn') as HTMLButtonElement;
const zoomInBtn = document.getElementById('zoom-in-btn') as HTMLButtonElement;
const zoomOutBtn = document.getElementById('zoom-out-btn') as HTMLButtonElement;
const zoomResetBtn = document.getElementById('zoom-reset-btn') as HTMLButtonElement;
const zoomLabel = document.getElementById('zoom-label') as HTMLSpanElement;
/*
const queryString = window.location.search; // URLのクエリ文字列を取得
console.log(queryString); // 取得

const urlParams = new URLSearchParams(window.location.search); // URLSearchParamsオブジェクトを作成し、クエリ文字列を解析
for (const [key, value] of urlParams) { // URLSearchParamsオブジェクトをループで反復処理
  console.log(`${key}: ${value}`); // 各パラメータのキーと値をコンソールに出力
}
*/

const url = new URL(window.location.href);

// ?sel=... の取得
const dataset = url.searchParams.get('dataset');
console.log("dataset:", dataset)

// プリセット一覧の構築（samples-data + xychart-samples-data の代表例）
/*
const allPresets = [
  ...samples,
  ...xychartSamples.slice(0, 15),
];
*/

let allPresets = []

if (dataset == "test1") {
  allPresets = [ ...test1 ]
} else if (dataset == "test2") {
  allPresets = [ ...test2 ]
} else if (dataset == "test3") {
  allPresets = [ ...test3 ]
} else if (dataset == "test4") {
  allPresets = [ ...test4 ]
} else if (dataset == "main") {
  allPresets = [ ...samples ]
} else if (dataset == "xychart") {
  allPresets = [ ...xychartSamples ]
}

allPresets.forEach((item, idx) => {
  const opt = document.createElement('option');
  opt.value = String(idx);
  opt.textContent = `[${item.category ?? 'Other'}] ${item.title}`;
  presetSelect.appendChild(opt);
});

const group = document.getElementById('group');

group.textContent = "dataset: " + dataset ;


// テーマ選択肢の生成
const themeNames = Object.keys(THEMES);
themeNames.forEach((name) => {
  const option = document.createElement('option');
  option.value = name;
  option.textContent = name;
  themeSelect.appendChild(option);
});

/*
const savedTheme = localStorage.getItem('bm-theme');
if (savedTheme && themeNames.includes(savedTheme)) {
  themeSelect.value = savedTheme;
} else if (themeNames.includes('tokyo-night')) {
  themeSelect.value = 'tokyo-night';
}
*/

const savedTheme = localStorage.getItem('bm-theme') || 'nord';
if (savedTheme && themeNames.includes(savedTheme)) {
  themeSelect.value = savedTheme;
} else if (themeNames.includes('nord')) {
  themeSelect.value = 'nord';
}


function applyEditorThemeColors() {
  const theme = THEMES[themeSelect.value] || THEMES['nord'] || THEMES['github-light'];
  document.body.style.setProperty('--t-bg', theme.bg);
  document.body.style.setProperty('--t-fg', theme.fg);
  document.body.style.setProperty('--t-accent', theme.accent || '#3b82f6');
  document.body.style.backgroundColor = theme.bg;
  document.body.style.color = theme.fg;

  previewStage.style.backgroundColor = theme.bg;
  if (previewStage.parentElement) {
    previewStage.parentElement.style.backgroundColor = theme.bg;
  }
}

// URLハッシュからコード復元（「Open in Editor ↗」や共有リンクから開かれた場合）
function loadInitialCode(): string {
  const hash = window.location.hash.slice(1);
  if (hash) {
    try {
      return decodeURIComponent(atob(hash));
    } catch {
      // デコード失敗時はデフォルトにフォールバック
    }
  }
  return samples[0]?.source ?? 'graph TD\n  A[Start] --> B[End]';
}

codeInput.value = loadInitialCode();
let lastOutput = '';
let zoomLevel = 1;

function updatePreview() {
  const code = codeInput.value;
  //const mode = modeSelect.value;
  const mode = "svg";
  const theme = THEMES[themeSelect.value] || THEMES['github-light'];
  applyEditorThemeColors();

  document.body.style.setProperty('--t-bg', theme.bg);
  document.body.style.setProperty('--t-fg', theme.fg);
  document.body.style.setProperty('--t-accent', theme.accent || '#3b82f6');

  const parentEl = previewStage.parentElement;
  if (parentEl) {
    parentEl.style.display = 'flex';
    parentEl.style.alignItems = 'center';
    parentEl.style.justifyContent = 'flex-start';
    parentEl.style.overflow = 'auto';
  }
  previewStage.style.margin = 'auto';
  previewStage.style.transform = 'none';

  try {
    if (mode === 'svg') {
      const svg = renderMermaidSVG(code, { ...theme, interactive: true });
      previewStage.innerHTML = svg;
      lastOutput = svg;
      applyZoom(); // 現在のズーム倍率をSVGの実寸に反映
   } else {
    /*
      const ascii = renderMermaidASCII(code, {
        useAscii: mode === 'ascii-pure',
        colorMode: 'html',
        theme: diagramColorsToAsciiTheme(theme),
      });

      // 1. 先に DOM へ要素を生成して挿入する
      previewStage.innerHTML = `<pre id="ascii-output">${ascii}</pre>`;

      // 2. 挿入した後の要素を取得して等幅フォントを適用する
      const asciiOut = document.getElementById('ascii-output');
      if (asciiOut) {
        asciiOut.style.setProperty(
          'font-family',
          "'Cascadia Mono', 'BIZ UDGothic', 'MS Gothic', 'Courier New', monospace",
          'important'
        );
        asciiOut.style.setProperty('font-size', '12px', 'important');
        asciiOut.style.setProperty('line-height', '1.2', 'important');
        asciiOut.style.setProperty('letter-spacing', '0px', 'important');
        asciiOut.style.setProperty('font-variant-ligatures', 'none', 'important');
        asciiOut.style.setProperty('white-space', 'pre', 'important');
        asciiOut.style.setProperty('margin', '0', 'important');
      }

      lastOutput = renderMermaidASCII(code, {
        useAscii: mode === 'ascii-pure',
        colorMode: 'none',
      });
      */
    }
/*
    } else {
      const ascii = renderMermaidASCII(code, {
        useAscii: mode === 'ascii-pure',
        colorMode: 'html',
        theme: diagramColorsToAsciiTheme(theme),
      });

     const asciiOut = document.getElementById('ascii-output');
      if (asciiOut) {
        asciiOut.style.setProperty(
          'font-family',
          "'Cascadia Mono', 'BIZ UDGothic', 'MS Gothic', 'Courier New', monospace",
          'important'
        );
        asciiOut.style.setProperty('font-size', '12px', 'important');
        asciiOut.style.setProperty('line-height', '1.2', 'important');
        asciiOut.style.setProperty('letter-spacing', '0px', 'important');
        asciiOut.style.setProperty('font-variant-ligatures', 'none', 'important');
        asciiOut.style.setProperty('white-space', 'pre', 'important');
        asciiOut.style.setProperty('margin', '0', 'important');
      }

      previewStage.innerHTML = `<pre id="ascii-output">${ascii}</pre>`;
      lastOutput = renderMermaidASCII(code, {
        useAscii: mode === 'ascii-pure',
        colorMode: 'none',
      });


    }
    */
  } catch (err) {
    previewStage.innerHTML = `<pre style="color:#ef4444;font-size:0.85rem;">${String(err)}</pre>`;
    lastOutput = '';
  }
}
// 入力・設定変更時のリアルタイム更新
codeInput.addEventListener('input', updatePreview);
//modeSelect.addEventListener('change', updatePreview);

themeSelect.addEventListener('change', () => {
  localStorage.setItem('bm-theme', themeSelect.value);
  updatePreview();
});

presetSelect.addEventListener('change', () => {
  const idx = Number(presetSelect.value);
  if (!Number.isNaN(idx) && allPresets[idx]) {
    codeInput.value = allPresets[idx]!.source;
    updatePreview();
  }
});
// 出力コピー（SVGまたはASCIIテキスト）
copyBtn.addEventListener('click', async () => {
  if (!lastOutput) return;
  await navigator.clipboard.writeText(lastOutput);
  flashButton(copyBtn, 'Copied!');
});

// 共有リンクコピー（URLハッシュに現在のコードを埋め込み）
shareBtn.addEventListener('click', async () => {
  const encoded = btoa(encodeURIComponent(codeInput.value));
  const url = `${window.location.origin}${window.location.pathname}#${encoded}`;
  window.history.replaceState(null, '', `#${encoded}`);
  await navigator.clipboard.writeText(url);
  flashButton(shareBtn, 'Link Copied!');
});

// SVGファイルとしてダウンロード
downloadBtn.addEventListener('click', () => {
  const theme = THEMES[themeSelect.value] || THEMES['github-light'];
  const svg = renderMermaidSVG(codeInput.value, theme);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'diagram.svg';
  a.click();
  URL.revokeObjectURL(url);
});

function flashButton(btn: HTMLButtonElement, text: string) {
  const orig = btn.textContent;
  btn.textContent = text;
  setTimeout(() => { btn.textContent = orig; }, 1500);
}

// ズーム操作
function applyZoom() {
  previewStage.style.transform = `scale(${zoomLevel})`;
  zoomLabel.textContent = `${Math.round(zoomLevel * 100)}%`;
}

zoomInBtn.addEventListener('click', () => {
  zoomLevel = Math.min(3, +(zoomLevel + 0.1).toFixed(1));
  applyZoom();
});

zoomOutBtn.addEventListener('click', () => {
  zoomLevel = Math.max(0.3, +(zoomLevel - 0.1).toFixed(1));
  applyZoom();
});

zoomResetBtn.addEventListener('click', () => {
  zoomLevel = 1;
  applyZoom();
});

// 初回描画
updatePreview();
