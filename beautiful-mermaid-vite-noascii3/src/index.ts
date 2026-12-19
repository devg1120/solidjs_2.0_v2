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


  switch (diagramType) {
    case 'sequence': {
      const diagram = parseSequenceDiagram(lines)
      const positioned = layoutSequenceDiagram(diagram, mergedOptions)
      return renderSequenceSvg(positioned, colors, font, transparent)
    }
    case 'class': {
      const diagram = parseClassDiagram(lines)
      const positioned = layoutClassDiagramSync(diagram, mergedOptions)
      return renderClassSvg(positioned, colors, font, transparent)
    }
    case 'er': {
      const diagram = parseErDiagram(lines)
      const positioned = layoutErDiagramSync(diagram, mergedOptions)
      return renderErSvg(positioned, colors, font, transparent)
    }
    case 'xychart': {
      const chart = parseXYChart(lines)
      const positioned = layoutXYChart(chart, mergedOptions)
      return renderXYChartSvg(positioned, colors, font, transparent, mergedOptions.interactive ?? false)
    }
    case 'flowchart':
    default: {
      const graph = parseMermaid(text)
      const positioned = layoutGraphSync(graph, mergedOptions)
      return renderSvg(positioned, colors, font, transparent, mergedOptions.edgeLabelBorder ?? true)
    }
  }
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
