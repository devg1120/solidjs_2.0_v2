//import { renderMermaidSVG, renderMermaidASCII, THEMES } from './index';
import { renderMermaidSVG,  THEMES } from './index';
//import { diagramColorsToAsciiTheme } from './ascii/index';
import { samples, type Sample } from '../samples-data';
import { test1 } from '../test1-data';
import { test2 } from '../test2-data';
import { test3 } from '../test3-data';
import { xychartSamples } from '../xychart-samples-data';
import { initSyntaxHelpModal } from './help-modal';
import { manualSamples } from '../manual-data';

const searchInput = document.getElementById('search-input') as HTMLInputElement;
const datasetSelect = document.getElementById('dataset-select') as HTMLSelectElement;
const categorySelect = document.getElementById('category-select') as HTMLSelectElement;
const themeSelect = document.getElementById('theme-select') as HTMLSelectElement;
const randomThemeBtn = document.getElementById('random-theme-btn') as HTMLButtonElement;
const statsBar = document.getElementById('stats-bar') as HTMLDivElement;
const container = document.getElementById('samples-container') as HTMLDivElement;

// テーマ選択肢のセットアップ
const themeKeys = Object.keys(THEMES);
const defaultOption = document.createElement('option');
defaultOption.value = '';
defaultOption.textContent = 'Default (Per-sample / Light)';
themeSelect.appendChild(defaultOption);

themeKeys.forEach((key) => {
  const opt = document.createElement('option');
  opt.value = key;
  opt.textContent = key;
  themeSelect.appendChild(opt);
});

//let currentThemeKey = localStorage.getItem('bm-theme') || '';
//if (currentThemeKey && !THEMES[currentThemeKey]) currentThemeKey = '';
//themeSelect.value = currentThemeKey;

const tn = "github-light"

//let currentThemeKey = localStorage.getItem('bm-theme') || 'nord';
//if (currentThemeKey && !THEMES[currentThemeKey]) currentThemeKey = 'nord';

let currentThemeKey = localStorage.getItem('bm-theme') || 'github-light';
if (currentThemeKey && !THEMES[currentThemeKey]) currentThemeKey = 'github-light';

themeSelect.value = currentThemeKey;
applyPageTheme(); 

// 現在のデータセットを取得
/*
function getCurrentDataset(): Sample[] {
  if (datasetSelect.value === 'xychart') {
    return xychartSamples.map((s) => ({
      ...s,
      options: { interactive: true },
    }));
  }
  return samples;
}
*/

function getCurrentDataset(): Sample[] {
  if (datasetSelect.value === 'xychart') {
    return xychartSamples.map((s) => ({
      ...s,
      options: { interactive: true },
    }));
  }
  if (datasetSelect.value === 'manual') {
    return manualSamples.map((s) => ({
      ...s,
      options: { ...s.options, interactive: true },
    }));
  }
  if (datasetSelect.value === 'test1') {
    return test1.map((s) => ({
      ...s,
      options: { ...s.options, interactive: true },
    }));
  }
  if (datasetSelect.value === 'test2') {
    return test2.map((s) => ({
      ...s,
      options: { ...s.options, interactive: true },
    }));
  }
  if (datasetSelect.value === 'test3') {
    return test3.map((s) => ({
      ...s,
      options: { ...s.options, interactive: true },
    }));
  }
  return samples;
}

/*
function getCurrentDataset(): Sample[] {
  if (datasetSelect.value === 'xychart') {
    return xychartSamples.map((s) => ({
      ...s,
      options: { interactive: true },
    }));
  }
  if (datasetSelect.value === 'test1') {
    return test1.map((s) => ({
      ...s,
      options: { interactive: true },
    }));
  }
  if (datasetSelect.value === 'test2') {
    return test2.map((s) => ({
      ...s,
      options: { interactive: true },
    }));
  }
  if (datasetSelect.value === 'test3') {
    return test3.map((s) => ({
      ...s,
      options: { interactive: true },
    }));
  }
  return samples;
}
*/
// カテゴリドロップダウンの更新
function updateCategoryOptions() {
  const data = getCurrentDataset();
  const categories = Array.from(new Set(data.map((s) => s.category ?? 'Other')));
  categorySelect.innerHTML = '<option value="ALL">All Categories (' + data.length + ')</option>';
  categories.forEach((cat) => {
    const count = data.filter((s) => (s.category ?? 'Other') === cat).length;
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = `${cat} (${count})`;
    categorySelect.appendChild(opt);
  });
}

// 画面全体のテーマ変数を適用
function applyPageTheme() {
  const theme = currentThemeKey ? THEMES[currentThemeKey] : null;
  document.body.style.setProperty('--t-bg', theme ? theme.bg : '#ffffff');
  document.body.style.setProperty('--t-fg', theme ? theme.fg : '#27272a');
  document.body.style.setProperty('--t-accent', theme?.accent || '#3b82f6');
}
function renderSamples() {
  applyPageTheme();
  const data = getCurrentDataset();
  const selectedCategory = categorySelect.value;
  const query = searchInput.value.trim().toLowerCase();
  const globalTheme = currentThemeKey ? THEMES[currentThemeKey] : null;

  // カテゴリとキーワードで絞り込み
  const filtered = data.filter((s) => {
    const matchCat = selectedCategory === 'ALL' || (s.category ?? 'Other') === selectedCategory;
    const matchQuery =
      !query ||
      s.title.toLowerCase().includes(query) ||
      s.description.toLowerCase().includes(query) ||
      s.source.toLowerCase().includes(query);
    return matchCat && matchQuery;
  });

  container.innerHTML = '';
  const startTime = performance.now();

  filtered.forEach((sample) => {
    const card = document.createElement('article');
    card.className = 'sample-card';

    // ヘッダー（タイトル・説明・カテゴリバッジ）
    const header = document.createElement('div');
    header.className = 'sample-header';
    header.innerHTML = `
      <div>
        <h2>${escapeHtml(sample.title)}</h2>
        <p class="sample-desc">${sample.description}</p>
      </div>
      <span class="badge">${escapeHtml(sample.category ?? 'Other')}</span>
    `;

/*
        <p class="sample-desc">${escapeHtml(sample.description)}</p>
    // 3カラムグリッド（ソース / SVG / ASCII）
    const grid = document.createElement('div');
    grid.className = 'sample-grid';
*/

   // 2カラムグリッド（ソース / SVG）
    const grid = document.createElement('div');
    grid.className = 'sample-grid';
    // ▼ ASCIIパネル廃止に伴い2カラム構成に変更（左：コード、右：SVGを広く表示）
    //grid.style.gridTemplateColumns = 'minmax(260px, 1fr) minmax(0, 3fr)';
    grid.style.gridTemplateColumns = '480px minmax(0, 1fr)';



    // 1. ソースコードパネル ＋ エディタで開くボタン
    const sourcePanel = document.createElement('div');
    sourcePanel.className = 'panel source-panel';
    const pre = document.createElement('pre');
    pre.textContent = sample.source;

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'edit-link';
    editBtn.textContent = 'Open in Editor ↗';

    editBtn.addEventListener('click', () => {
      // Base64（UTF-8対応）でURLハッシュに渡してエディタを開く
      const encoded = btoa(encodeURIComponent(sample.source));
      const params = new URLSearchParams({
        dataset: datasetSelect.value,
      });
      if (sample.options && Object.keys(sample.options).length > 0) {
        params.set('opts', btoa(encodeURIComponent(JSON.stringify(sample.options))));
      }

      window.location.href = `/editor.html?${params.toString()}#${encoded}`;
    });


    sourcePanel.appendChild(pre);
    sourcePanel.appendChild(editBtn);


    // 2. SVG プレビューパネル（原寸表示＋左端が切れないスクロール対応）
    const svgPanel = document.createElement('div');
    svgPanel.className = 'panel svg-panel';
    svgPanel.style.display = 'flex';
    svgPanel.style.alignItems = 'center';
    svgPanel.style.justifyContent = 'flex-start';
    svgPanel.style.overflow = 'auto';

    const renderOpts = globalTheme
      ? { ...sample.options, ...globalTheme }
      : { ...sample.options };
    if (renderOpts.bg) {
      svgPanel.style.background = renderOpts.bg;
    }
/*
    try {
      svgPanel.innerHTML = renderMermaidSVG(sample.source, renderOpts);
      const svgEl = svgPanel.querySelector('svg');
      if (svgEl) {
        svgEl.style.setProperty('max-width', 'none', 'important');
        svgEl.style.setProperty('max-height', 'none', 'important');
        svgEl.style.setProperty('flex-shrink', '0', 'important');
        svgEl.style.setProperty('margin', 'auto', 'important');
      }
*/
    try {
      svgPanel.innerHTML = renderMermaidSVG(sample.source, renderOpts);
      const svgEl = svgPanel.querySelector('svg');
      if (svgEl) {
        const isXYChart =
          datasetSelect.value === 'xychart' ||
          sample.category === 'XY Chart' ||
          /^\s*xychart/i.test(sample.source);

        if (isXYChart) {
          // XY Chart はパネル幅にぴったり収めてスクロールなしで全体を見やすく表示
          svgEl.style.setProperty('width', '100%', 'important');
          svgEl.style.setProperty('max-width', '100%', 'important');
          svgEl.style.setProperty('max-height', '360px', 'important');
          svgEl.style.setProperty('height', 'auto', 'important');
          svgEl.style.setProperty('margin', 'auto', 'important');
        } else {
          // フローチャート等の横長図は文字が潰れないよう原寸サイズ＋左端起点スクロールを維持
          svgEl.style.setProperty('max-width', 'none', 'important');
          svgEl.style.setProperty('max-height', 'none', 'important');
          svgEl.style.setProperty('flex-shrink', '0', 'important');
          svgEl.style.setProperty('margin', 'auto', 'important');
        }
      }

    } catch (err) {
      svgPanel.innerHTML = `<pre style="color:#ef4444;font-size:0.8rem;">SVG Error: ${escapeHtml(String(err))}</pre>`;
    }

/*
    // 3. ASCII プレビューパネル
    const asciiPanel = document.createElement('div');
    asciiPanel.className = 'panel ascii-panel';
    // ▼ 横長コンテンツでも左端が切れないように設定
    asciiPanel.style.display = 'flex';
    asciiPanel.style.alignItems = 'center';
    asciiPanel.style.justifyContent = 'flex-start';
    asciiPanel.style.overflowX = 'auto';

    const asciiPre = document.createElement('pre');

    asciiPre.style.fontFamily = "'Cascadia Mono', 'BIZ UDGothic', 'MS Gothic', 'Courier New', monospace";
    asciiPre.style.fontSize = '12px';
    asciiPre.style.lineHeight = '1.2';
    asciiPre.style.letterSpacing = '0px';
    asciiPre.style.fontVariantLigatures = 'none';
    asciiPre.style.whiteSpace = 'pre';
    asciiPre.style.margin = '0 auto';


    try {
      const asciiOpts = globalTheme
        ? { theme: diagramColorsToAsciiTheme(globalTheme), colorMode: 'html' as const }
        : { colorMode: 'html' as const };
      asciiPre.innerHTML = renderMermaidASCII(sample.source, asciiOpts);
    } catch {
      asciiPre.textContent = '(ASCII not supported for this diagram)';
    }
    asciiPanel.appendChild(asciiPre);
*/
    grid.appendChild(sourcePanel);
    grid.appendChild(svgPanel);
/*
    grid.appendChild(asciiPanel);
*/

    card.appendChild(header);
    card.appendChild(grid);
    container.appendChild(card);
  });

  const elapsed = (performance.now() - startTime).toFixed(0);
  statsBar.textContent = `Showing ${filtered.length} of ${data.length} samples — Rendered SVG + ASCII in ${elapsed} ms`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// イベントリスナー登録
datasetSelect.addEventListener('change', () => {
  updateCategoryOptions();
  renderSamples();
});

categorySelect.addEventListener('change', renderSamples);
searchInput.addEventListener('input', renderSamples);

themeSelect.addEventListener('change', () => {
  currentThemeKey = themeSelect.value;
  if (currentThemeKey) localStorage.setItem('bm-theme', currentThemeKey);
  else localStorage.removeItem('bm-theme');
  renderSamples();
});

randomThemeBtn.addEventListener('click', () => {
  const candidates = ['', ...themeKeys].filter((k) => k !== currentThemeKey);
  currentThemeKey = candidates[Math.floor(Math.random() * candidates.length)] || '';
  themeSelect.value = currentThemeKey;
  if (currentThemeKey) localStorage.setItem('bm-theme', currentThemeKey);
  else localStorage.removeItem('bm-theme');
  renderSamples();
});

// 初回起動処理
//updateCategoryOptions();
//renderSamples();

// 初回起動処理
applyPageTheme();
updateCategoryOptions();
// 1フレーム待機してテーマ背景色を先に画面へ反映させてから重たいSVG生成を実行
requestAnimationFrame(() => {
  renderSamples();
});

initSyntaxHelpModal(randomThemeBtn?.parentElement);

