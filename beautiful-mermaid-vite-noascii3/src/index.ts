export type { RenderOptions, MermaidGraph, PositionedGraph, NodeLayoutOverride } from './types.ts'
export type { DiagramColors, ThemeName } from './theme.ts'
export { fromShikiTheme, THEMES, DEFAULTS } from './theme.ts'
export { parseMermaid } from './parser.ts'

import { decodeXML } from 'entities'
import { parseMermaid } from './parser.ts'
import { layoutGraphSync } from './layout.ts'
import { renderSvg } from './renderer.ts'
import type { RenderOptions, NodeLayoutOverride } from './types.ts'
import type { DiagramColors } from './theme.ts'
import { DEFAULTS } from './theme.ts'

import { parseSequenceDiagram } from './sequence/parser.ts'
import { layoutSequenceDiagram } from './sequence/layout.ts'
import { renderSequenceSvg } from './sequence/renderer.ts'
import { parseClassDiagram } from './class/parser.ts'
import { layoutClassDiagramSync } from './class/layout.ts'
import { renderClassSvg } from './class/renderer.ts'
import { parseErDiagram } from './er/parser.ts'
import { layoutErDiagramSync } from './er/layout.ts'
import { renderErSvg } from './er/renderer.ts'
import { parseXYChart } from './xychart/parser.ts'
import { layoutXYChart } from './xychart/layout.ts'
import { renderXYChartSvg } from './xychart/renderer.ts'

import { normalizeBrTags, renderMultilineText } from './multiline-utils.ts'
import { measureMultilineText } from './text-metrics.ts'
import { FONT_SIZES } from './styles.ts'

/**
 * SVG 全体の上部（top）または下部（bottom）にチャートタイトル・説明文ブロックを追加する。
 */
function applyChartCaption(svg: string, options: RenderOptions): string {
  const title = options.title ? normalizeBrTags(options.title) : ''
  const desc = options.description ? normalizeBrTags(options.description) : ''
  if (!title && !desc) return svg

  const pos = options.descriptionPosition ?? 'top'
  const svgMatch = svg.match(/<svg[^>]*viewBox="0 0 ([\d.]+) ([\d.]+)"[^>]*>/)
  if (!svgMatch) return svg

  const origW = parseFloat(svgMatch[1]!)
  const origH = parseFloat(svgMatch[2]!)

  const titleMetrics = title ? measureMultilineText(title, 16, 700) : null
  const descMetrics = desc ? measureMultilineText(desc, FONT_SIZES.groupHeader, 400) : null

  const textMaxW = Math.max(titleMetrics?.width ?? 0, descMetrics?.width ?? 0)
  const padX = 24
  const padY = 14
  const gapBetween = title && desc ? 6 : 0
  const captionH = padY * 2 + (titleMetrics?.height ?? 0) + gapBetween + (descMetrics?.height ?? 0)

  const newW = Math.max(origW, Math.ceil(textMaxW + padX * 2))
  const newH = Math.ceil(origH + captionH)
  const centerX = newW / 2

  const captionParts: string[] = ['<g class="chart-caption">']
  let curY = pos === 'top' ? padY : origH + padY

  if (title && titleMetrics) {
    captionParts.push(
      '  ' + renderMultilineText(
        title,
        centerX,
        curY + titleMetrics.height / 2,
        16,
        `text-anchor="middle" font-size="16" font-weight="700" fill="var(--_text)"`
      )
    )
    curY += titleMetrics.height + gapBetween
  }

  if (desc && descMetrics) {
    captionParts.push(
      '  ' + renderMultilineText(
        desc,
        centerX,
        curY + descMetrics.height / 2,
        FONT_SIZES.groupHeader,
        `text-anchor="middle" font-size="${FONT_SIZES.groupHeader}" font-weight="400" fill="var(--_text-sec)"`
      )
    )
  }
  captionParts.push('</g>')
  const captionSvg = captionParts.join('\n')

  // <svg> の viewBox, width, height を更新
  let updated = svg.replace(
    /(<svg[^>]*?)viewBox="0 0 [\d.]+ [\d.]+"([^>]*?)width="[\d.]+"([^>]*?)height="[\d.]+"/,
    `$1viewBox="0 0 ${newW} ${newH}"$2width="${newW}"$3height="${newH}"`
  )

  if (pos === 'top') {
    // 既存の描画要素を captionH 分だけ下にずらし、上部にキャプションを挿入
    const shiftX = Math.max(0, (newW - origW) / 2)
    updated = updated
      .replace(/(<\/defs>)/, `$1\n${captionSvg}\n<g transform="translate(${shiftX}, ${captionH})">`)
      .replace(/<\/svg>\s*$/, '</g>\n</svg>')
  } else {
    // 下部にキャプションを追加
    const shiftX = Math.max(0, (newW - origW) / 2)
    if (shiftX > 0) {
      updated = updated
        .replace(/(<\/defs>)/, `$1\n<g transform="translate(${shiftX}, 0)">`)
        .replace(/<\/svg>\s*$/, `</g>\n${captionSvg}\n</svg>`)
    } else {
      updated = updated.replace(/<\/svg>\s*$/, `${captionSvg}\n</svg>`)
    }
  }

  return updated
}

/**
 * Detect the diagram type from the mermaid source text.
 */
/**
 * 複数行の `%%{ ... }%%` ディレクティブブロックと単一行の `%%` コメントを除去する。
 */
function stripMermaidComments(text: string): string {
  return text
    .replace(/%%\{[\s\S]*?\}%%/g, '')
    .split('\n')
    .map(l => l.trim())
    .filter(l => l.length > 0 && !l.startsWith('%%'))
    .join('\n')
}

/**
 * Detect the diagram type from the mermaid source text.
 */
function detectDiagramType(text: string): 'flowchart' | 'sequence' | 'class' | 'er' | 'xychart' {
  const cleaned = stripMermaidComments(text)
  const firstLine = cleaned.split(/[\n;]/)[0]?.trim().toLowerCase() ?? ''

  if (/^xychart(-beta)?\b/.test(firstLine)) return 'xychart'
  if (/^sequencediagram\s*$/.test(firstLine)) return 'sequence'
  if (/^classdiagram\s*$/.test(firstLine)) return 'class'
  if (/^erdiagram\s*$/.test(firstLine)) return 'er'

  return 'flowchart'
}

/*
function detectDiagramType(text: string): 'flowchart' | 'sequence' | 'class' | 'er' | 'xychart' {
  const firstLine = text.trim().split(/[\n;]/)[0]?.trim().toLowerCase() ?? ''

  if (/^xychart(-beta)?\b/.test(firstLine)) return 'xychart'
  if (/^sequencediagram\s*$/.test(firstLine)) return 'sequence'
  if (/^classdiagram\s*$/.test(firstLine)) return 'class'
  if (/^erdiagram\s*$/.test(firstLine)) return 'er'

  return 'flowchart'
}
*/

function buildColors(options: RenderOptions): DiagramColors {
  return {
    bg: options.bg ?? DEFAULTS.bg,
    fg: options.fg ?? DEFAULTS.fg,
    line: options.line,
    accent: options.accent,
    muted: options.muted,
    surface: options.surface,
    border: options.border,
  }
}

/**
 * Mermaid ソース先頭付近の `%%{init: ...}%%` ディレクティブを解析し、
 * RenderOptions（nodeSpacing, layerSpacing, padding, edgeLabelBorder, nodes 等）を抽出する。
 */
function extractInitOptions(text: string): Partial<RenderOptions> {
  const match = text.match(/%%\{\s*init\s*:\s*(\{[\s\S]*?\})\s*\}%%/i)
  if (!match) return {}

  try {
    const raw = match[1]!
      .replace(/'/g, '"')
      .replace(/,\s*([}\]])/g, '$1')
    const parsed = JSON.parse(raw) as Record<string, unknown>

    const extracted: Partial<RenderOptions> = {}
    const fc = (parsed.flowchart ?? parsed) as Record<string, unknown>

    if (typeof fc.nodeSpacing === 'number') {
      extracted.nodeSpacing = fc.nodeSpacing
    }
    if (typeof fc.layerSpacing === 'number') {
      extracted.layerSpacing = fc.layerSpacing
    } else if (typeof fc.rankSpacing === 'number') {
      extracted.layerSpacing = fc.rankSpacing
    }
    if (typeof fc.padding === 'number') {
      extracted.padding = fc.padding
    } else if (typeof fc.diagramPadding === 'number') {
      extracted.padding = fc.diagramPadding
    }
    if (typeof fc.edgeLabelBorder === 'boolean') {
      extracted.edgeLabelBorder = fc.edgeLabelBorder
    }
    if (parsed.nodes && typeof parsed.nodes === 'object') {
      extracted.nodes = parsed.nodes as Record<string, NodeLayoutOverride>
    } else if (fc.nodes && typeof fc.nodes === 'object') {
      extracted.nodes = fc.nodes as Record<string, NodeLayoutOverride>
    }
// extractInitOptions 内に追記：
    if (typeof parsed.title === 'string') {
      extracted.title = parsed.title
    } else if (typeof fc.title === 'string') {
      extracted.title = fc.title
    }
    if (typeof parsed.description === 'string') {
      extracted.description = parsed.description
    } else if (typeof parsed.caption === 'string') {
      extracted.description = parsed.caption
    } else if (typeof fc.description === 'string') {
      extracted.description = fc.description
    }
    const rawPos = (parsed.descriptionPosition ?? fc.descriptionPosition) as string | undefined
    if (rawPos === 'top' || rawPos === 'bottom') {
      extracted.descriptionPosition = rawPos
    }

    return extracted
  } catch {
    return {}
  }
}

export function renderMermaidSVG(
  text: string,
  options: RenderOptions = {}
): string {
  text = decodeXML(text)

  const initOpts = extractInitOptions(text)
  const mergedOptions: RenderOptions = {
    ...options,
    ...initOpts,
    nodes: {
      ...options.nodes,
      ...initOpts.nodes,
    },
  }

  const colors = buildColors(mergedOptions)
  const font = mergedOptions.font ?? 'Inter'
  const transparent = mergedOptions.transparent ?? false
  const diagramType = detectDiagramType(text)

  //const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0 && !l.startsWith('%%'))

  const cleanedText = stripMermaidComments(text)
  const lines = cleanedText.split('\n')


  let svg: string

  switch (diagramType) {
    case 'sequence': {
      const diagram = parseSequenceDiagram(lines)
      const positioned = layoutSequenceDiagram(diagram, mergedOptions)
      svg = renderSequenceSvg(positioned, colors, font, transparent)
      break
    }
    case 'class': {
      const diagram = parseClassDiagram(lines)
      const positioned = layoutClassDiagramSync(diagram, mergedOptions)
      svg = renderClassSvg(positioned, colors, font, transparent)
      break
    }
    case 'er': {
      const diagram = parseErDiagram(lines)
      const positioned = layoutErDiagramSync(diagram, mergedOptions)
      svg = renderErSvg(positioned, colors, font, transparent)
      break
    }
    case 'xychart': {
      const chart = parseXYChart(lines)
      const positioned = layoutXYChart(chart, mergedOptions)
      svg = renderXYChartSvg(positioned, colors, font, transparent, mergedOptions.interactive ?? false)
      break
    }
    case 'flowchart':
    default: {
      const graph = parseMermaid(text)
      const positioned = layoutGraphSync(graph, mergedOptions)
      svg = renderSvg(positioned, colors, font, transparent, mergedOptions.edgeLabelBorder ?? true)
      break
    }
  }

  return applyChartCaption(svg, mergedOptions)

}

export async function renderMermaidSVGAsync(
  text: string,
  options: RenderOptions = {}
): Promise<string> {
  return renderMermaidSVG(text, options)
}

/** @deprecated Use `renderMermaidSVG` */
export const renderMermaidSync = renderMermaidSVG

/** @deprecated Use `renderMermaidSVGAsync` */
export const renderMermaid = renderMermaidSVGAsync
