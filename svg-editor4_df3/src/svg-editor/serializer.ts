import type {
    Connector,
    ConnectorAnchorMode,
    ConnectorEdgeEndType,
    ConnectorLineType,
    Shape,
    ShapeBorderStyle,
    ShapeType,
    TextAlignType,
} from "./types"
import {
    CANVAS_HEIGHT,
    CANVAS_WIDTH,
    DEFAULT_BORDER_COLOR,
    DEFAULT_BORDER_STYLE,
    DEFAULT_BORDER_WIDTH,
    DEFAULT_GRADIENT_ANGLE,
    DEFAULT_GRADIENT_END,
    DEFAULT_SHADOW_BLUR,
    DEFAULT_SHADOW_COLOR,
    DEFAULT_SHADOW_OFFSET_X,
    DEFAULT_SHADOW_OFFSET_Y,
    LANE_HEADER_HEIGHT,
    MIN_SIZE,
} from "./constants"
import {
    angleToGradientCoords,
    computeConnectorGeometry,
    fmtNum,
    getBorderDashArray,
    getDiamondPoints,
    getDoubleLineMetrics,
    getEffectiveLabelFontSize,
    getHiddenShapeIdsByCollapsedLanes,
    getShapeBounds,
    sanitizeIdToken,
} from "./geometry"

export const escapeXml = (unsafe: string) =>
    unsafe.replace(/[<>&'"]/g, (c) => {
        switch (c) {
            case "<":
                return "&lt;"
            case ">":
                return "&gt;"
            case "&":
                return "&amp;"
            case "'":
                return "&apos;"
            case '"':
                return "&quot;"
            default:
                return c
        }
    })

export const collectShapesWithEffects = (list: Shape[]): Shape[] => {
    const out: Shape[] = []
    for (const s of list) {
        out.push(s)
        if (s.type === "group" && s.children) {
            out.push(...collectShapesWithEffects(s.children))
        }
    }
    return out
}

export const getGradientDefId = (s: Shape) => `grad-${sanitizeIdToken(s.id)}`
export const getShadowDefId = (s: Shape) => `shadow-${sanitizeIdToken(s.id)}`

export const resolveFillAttr = (s: Shape): string =>
    s.fillType === "gradient" ? `url(#${getGradientDefId(s)})` : s.fill

const buildShapeBorderAttrs = (s: Shape): string => {
    if (!s.borderEnabled) return ""
    const color = escapeXml(s.borderColor || DEFAULT_BORDER_COLOR)
    const width = Math.max(1, s.borderWidth ?? DEFAULT_BORDER_WIDTH)
    if (s.borderStyle === "double") {
        const { subStrokeWidth } = getDoubleLineMetrics(width)
        return ` stroke="${color}" stroke-width="${fmtNum(subStrokeWidth)}" data-border-style="double" data-border-width="${fmtNum(width)}"`
    }
    const dash = getBorderDashArray(s.borderStyle, width)
    const dashAttr = dash ? ` stroke-dasharray="${dash}"` : ""
    return ` stroke="${color}" stroke-width="${fmtNum(width)}"${dashAttr}`
}

const serializeNodeLabelToSvg = (s: Shape, indent: string): string => {
    if (
        !s.label ||
        (s.type !== "rect" && s.type !== "ellipse" && s.type !== "diamond")
    ) {
        return ""
    }
    const cx = s.x + s.width / 2
    const cy = s.y + s.height / 2
    const fs = getEffectiveLabelFontSize(s)
    const color = escapeXml(s.labelColor || "#ffffff")
    const weight = s.labelFontWeight === "bold" ? ' font-weight="bold"' : ""
    return `${indent}<text data-node-label-for="${escapeXml(s.id)}" x="${fmtNum(cx)}" y="${fmtNum(cy)}" fill="${color}" font-size="${fmtNum(fs)}"${weight} text-anchor="middle" dominant-baseline="central">${escapeXml(s.label)}</text>`
}

const serializeShapeToSvg = (s: Shape, indent = "  "): string => {
    const idAttr = ` data-shape-id="${escapeXml(s.id)}"`
    const borderAttrs = buildShapeBorderAttrs(s)
    const isDouble = Boolean(s.borderEnabled) && s.borderStyle === "double"
    const borderColor = escapeXml(s.borderColor || DEFAULT_BORDER_COLOR)
    const borderWidth = Math.max(1, s.borderWidth ?? DEFAULT_BORDER_WIDTH)
    const { subStrokeWidth, inset } = getDoubleLineMetrics(borderWidth)
    const opacityAttr =
        s.opacity !== undefined && s.opacity < 1
            ? ` opacity="${fmtNum(s.opacity)}"`
            : ""
    const filterAttr = s.shadowEnabled
        ? ` filter="url(#${getShadowDefId(s)})"`
        : ""
    const fillVal = resolveFillAttr(s)

    if (s.type === "lane") {
        const h = s.collapsed ? LANE_HEADER_HEIGHT : s.height
        const rx = Math.max(0, s.cornerRadius ?? 8)
        const laneStroke = escapeXml(s.borderColor || s.fill || "#3b82f6")
        return [
            `${indent}<g${idAttr} data-shape-type="lane"${opacityAttr}>`,
            `${indent}  <rect x="${fmtNum(s.x)}" y="${fmtNum(s.y)}" width="${fmtNum(s.width)}" height="${fmtNum(h)}" rx="${fmtNum(rx)}" ry="${fmtNum(rx)}" fill="${escapeXml(s.fill)}" fill-opacity="0.08" stroke="${laneStroke}" stroke-width="${fmtNum(s.borderWidth ?? 1.5)}" />`,
            `${indent}  <rect x="${fmtNum(s.x)}" y="${fmtNum(s.y)}" width="${fmtNum(s.width)}" height="${LANE_HEADER_HEIGHT}" rx="${fmtNum(rx)}" ry="${fmtNum(rx)}" fill="${escapeXml(s.fill)}" />`,
            `${indent}  <text x="${fmtNum(s.x + 14)}" y="${fmtNum(s.y + LANE_HEADER_HEIGHT / 2)}" fill="${escapeXml(s.labelColor || "#ffffff")}" font-size="${fmtNum(s.labelFontSize ?? 13)}" font-weight="bold" dominant-baseline="central">${escapeXml(s.label || "スイムレーン")}</text>`,
            `${indent}</g>`,
        ].join("\n")
    }

    if (s.type === "rect") {
        const rx = Math.max(0, s.cornerRadius ?? 0)
        const rxAttr = rx > 0 ? ` rx="${fmtNum(rx)}" ry="${fmtNum(rx)}"` : ""
        const outer = `${indent}<rect${idAttr} x="${fmtNum(s.x)}" y="${fmtNum(s.y)}" width="${fmtNum(s.width)}" height="${fmtNum(s.height)}"${rxAttr} fill="${fillVal}"${opacityAttr}${filterAttr}${borderAttrs} />`
        const parts = [outer]
        if (isDouble) {
            const innerW = Math.max(1, s.width - inset * 2)
            const innerH = Math.max(1, s.height - inset * 2)
            const innerRx = Math.max(0, rx - inset * 0.6)
            const innerRxAttr =
                innerRx > 0
                    ? ` rx="${fmtNum(innerRx)}" ry="${fmtNum(innerRx)}"`
                    : ""
            parts.push(
                `${indent}<rect x="${fmtNum(s.x + inset)}" y="${fmtNum(s.y + inset)}" width="${fmtNum(innerW)}" height="${fmtNum(innerH)}"${innerRxAttr} fill="none" stroke="${borderColor}" stroke-width="${fmtNum(subStrokeWidth)}"${opacityAttr} />`,
            )
        }
        const lbl = serializeNodeLabelToSvg(s, indent)
        if (lbl) parts.push(lbl)
        return parts.join("\n")
    }

    if (s.type === "ellipse") {
        const rx = s.width / 2
        const ry = s.height / 2
        const cx = s.x + rx
        const cy = s.y + ry
        const outer = `${indent}<ellipse${idAttr} cx="${fmtNum(cx)}" cy="${fmtNum(cy)}" rx="${fmtNum(rx)}" ry="${fmtNum(ry)}" fill="${fillVal}"${opacityAttr}${filterAttr}${borderAttrs} />`
        const parts = [outer]
        if (isDouble) {
            const innerRx = Math.max(1, rx - inset)
            const innerRy = Math.max(1, ry - inset)
            parts.push(
                `${indent}<ellipse cx="${fmtNum(cx)}" cy="${fmtNum(cy)}" rx="${fmtNum(innerRx)}" ry="${fmtNum(innerRy)}" fill="none" stroke="${borderColor}" stroke-width="${fmtNum(subStrokeWidth)}"${opacityAttr} />`,
            )
        }
        const lbl = serializeNodeLabelToSvg(s, indent)
        if (lbl) parts.push(lbl)
        return parts.join("\n")
    }

    if (s.type === "diamond") {
        const outer = `${indent}<polygon${idAttr} points="${getDiamondPoints(s)}" fill="${fillVal}"${opacityAttr}${filterAttr}${borderAttrs} />`
        const parts = [outer]
        if (isDouble) {
            parts.push(
                `${indent}<polygon points="${getDiamondPoints(s, inset)}" fill="none" stroke="${borderColor}" stroke-width="${fmtNum(subStrokeWidth)}"${opacityAttr} />`,
            )
        }
        const lbl = serializeNodeLabelToSvg(s, indent)
        if (lbl) parts.push(lbl)
        return parts.join("\n")
    }

    if (s.type === "line") {
        const x2 = s.x2 ?? s.x + 100
        const y2 = s.y2 ?? s.y
        const sw = s.strokeWidth ?? 4
        return `${indent}<line${idAttr} x1="${fmtNum(s.x)}" y1="${fmtNum(s.y)}" x2="${fmtNum(x2)}" y2="${fmtNum(y2)}" stroke="${s.fill}" stroke-width="${fmtNum(sw)}" stroke-linecap="round"${opacityAttr}${filterAttr} />`
    }

    if (s.type === "group") {
        const childrenSvg = (s.children || [])
            .map((c) => serializeShapeToSvg(c, indent + "  "))
            .join("\n")
        const b = getShapeBounds(s)
        const groupW = Math.max(1, b.maxX - b.minX)
        const groupH = Math.max(1, b.maxY - b.minY)
        let groupBorderRect = ""
        if (s.borderEnabled) {
            groupBorderRect = `\n${indent}  <rect x="${fmtNum(b.minX)}" y="${fmtNum(b.minY)}" width="${fmtNum(groupW)}" height="${fmtNum(groupH)}" fill="none"${borderAttrs} />`
            if (isDouble) {
                groupBorderRect += `\n${indent}  <rect x="${fmtNum(b.minX + inset)}" y="${fmtNum(b.minY + inset)}" width="${fmtNum(Math.max(1, groupW - inset * 2))}" height="${fmtNum(Math.max(1, groupH - inset * 2))}" fill="none" stroke="${borderColor}" stroke-width="${fmtNum(subStrokeWidth)}" />`
            }
        }
        return `${indent}<g${idAttr}${opacityAttr}${filterAttr}>\n${childrenSvg}${groupBorderRect}\n${indent}</g>`
    }

    const textDecor = s.borderEnabled ? ` text-decoration="underline"` : ""
    const textStroke = s.borderEnabled
        ? ` stroke="${borderColor}" stroke-width="${fmtNum(Math.max(0.5, borderWidth * 0.4))}"${getBorderDashArray(s.borderStyle, s.borderWidth) ? ` stroke-dasharray="${getBorderDashArray(s.borderStyle, s.borderWidth)}"` : ""}`
        : ""
    const fontFamilyAttr = s.fontFamily
        ? ` font-family="${escapeXml(s.fontFamily)}"`
        : ` font-family="sans-serif"`
    const fontWeightAttr = s.fontWeight === "bold" ? ` font-weight="bold"` : ""
    const fontStyleAttr = s.fontStyle === "italic" ? ` font-style="italic"` : ""
    const textAnchorAttr =
        s.textAlign && s.textAlign !== "start"
            ? ` text-anchor="${s.textAlign}"`
            : ""
    return `${indent}<text${idAttr} x="${fmtNum(s.x)}" y="${fmtNum(s.y)}" fill="${s.fill}"${textStroke}${textDecor} font-size="${fmtNum(s.fontSize || 24)}"${fontFamilyAttr}${fontWeightAttr}${fontStyleAttr}${textAnchorAttr}${opacityAttr}${filterAttr} dominant-baseline="hanging">${escapeXml(s.text || "")}</text>`
}

const buildEdgeEndSvg = (
    endType: ConnectorEdgeEndType,
    x: number,
    y: number,
    angleDeg: number,
    stroke: string,
    strokeWidth: number,
    indent: string,
): string => {
    if (endType === "none") return ""
    const size = Math.max(8, strokeWidth * 4 + 4)
    const transform = `translate(${fmtNum(x)}, ${fmtNum(y)}) rotate(${fmtNum(angleDeg)})`
    if (endType === "arrow") {
        return `${indent}<path d="M ${fmtNum(-size)} ${fmtNum(-size * 0.65)} L 0 0 L ${fmtNum(-size)} ${fmtNum(size * 0.65)}" fill="none" stroke="${escapeXml(stroke)}" stroke-width="${fmtNum(Math.max(2, strokeWidth))}" stroke-linecap="round" stroke-linejoin="round" transform="${transform}" />`
    }
    return `${indent}<polygon points="0,0 ${fmtNum(-size * 1.15)},${fmtNum(-size * 0.65)} ${fmtNum(-size * 1.15)},${fmtNum(size * 0.65)}" fill="${escapeXml(stroke)}" transform="${transform}" />`
}

const serializeConnectorToSvg = (
    conn: Connector,
    allShapes: Shape[],
    allConnectors: Connector[],
    canvasBg: string,
    indent = "  ",
): string => {
    const geom = computeConnectorGeometry(conn, allShapes, allConnectors)
    if (!geom) return ""

    const opacityAttr =
        conn.opacity !== undefined && conn.opacity < 1
            ? ` opacity="${fmtNum(conn.opacity)}"`
            : ""
    //const metaAttrs = `data-connector-id="${escapeXml(conn.id)}" data-from-id="${escapeXml(conn.fromId)}" data-to-id="${escapeXml(conn.toId)}" data-line-type="${escapeXml(conn.lineType)}" data-anchor-mode="${escapeXml(conn.anchorMode)}" data-start-edge="${escapeXml(conn.startEdgeEndType)}" data-end-edge="${escapeXml(conn.endEdgeEndType)}"`;

    const metaAttrs = `data-connector-id="${escapeXml(conn.id)}" data-from-id="${escapeXml(conn.fromId)}" data-to-id="${escapeXml(conn.toId)}" data-line-type="${escapeXml(conn.lineType)}" data-anchor-mode="${escapeXml(conn.anchorMode)}" data-from-port="${escapeXml(conn.fromPort ?? "auto")}" data-to-port="${escapeXml(conn.toPort ?? "auto")}" data-start-edge="${escapeXml(conn.startEdgeEndType)}" data-end-edge="${escapeXml(conn.endEdgeEndType)}"`

    const lines: string[] = [
        `${indent}<g ${metaAttrs}${opacityAttr}>`,
        `${indent}  <path d="${geom.pathD}" fill="none" stroke="${escapeXml(conn.stroke)}" stroke-width="${fmtNum(conn.strokeWidth)}" />`,
    ]

    const startCap = buildEdgeEndSvg(
        geom.effectiveStartEndType,
        geom.startX,
        geom.startY,
        geom.startTipAngleDeg,
        conn.stroke,
        conn.strokeWidth,
        indent + "  ",
    )
    if (startCap) lines.push(startCap)

    const endCap = buildEdgeEndSvg(
        geom.effectiveEndEdgeType,
        geom.endX,
        geom.endY,
        geom.endTipAngleDeg,
        conn.stroke,
        conn.strokeWidth,
        indent + "  ",
    )
    if (endCap) lines.push(endCap)

    if (conn.label) {
        const badgeW = Math.max(28, conn.label.length * 11 + 14)
        lines.push(
            `${indent}  <rect x="${fmtNum(geom.midX - badgeW / 2)}" y="${fmtNum(geom.midY - 11)}" width="${fmtNum(badgeW)}" height="22" rx="11" fill="${escapeXml(canvasBg)}" stroke="${escapeXml(conn.stroke)}" stroke-width="1" />`,
            `${indent}  <text x="${fmtNum(geom.midX)}" y="${fmtNum(geom.midY)}" fill="${escapeXml(conn.stroke)}" font-size="11" font-weight="700" text-anchor="middle" dominant-baseline="central">${escapeXml(conn.label)}</text>`,
        )
    }

    lines.push(`${indent}</g>`)
    return lines.join("\n")
}

const buildSvgDefsCode = (allShapes: Shape[]): string => {
    const flatShapes = collectShapesWithEffects(allShapes)
    const defLines: string[] = []

    for (const s of flatShapes) {
        if (s.fillType === "gradient") {
            const coords = angleToGradientCoords(
                s.gradientAngle ?? DEFAULT_GRADIENT_ANGLE,
            )
            defLines.push(
                `    <linearGradient id="${getGradientDefId(s)}" x1="${coords.x1}" y1="${coords.y1}" x2="${coords.x2}" y2="${coords.y2}">`,
                `      <stop offset="0%" stop-color="${escapeXml(s.fill)}" />`,
                `      <stop offset="100%" stop-color="${escapeXml(s.gradientEndColor || DEFAULT_GRADIENT_END)}" />`,
                `    </linearGradient>`,
            )
        }
        if (s.shadowEnabled) {
            const dx = s.shadowOffsetX ?? DEFAULT_SHADOW_OFFSET_X
            const dy = s.shadowOffsetY ?? DEFAULT_SHADOW_OFFSET_Y
            const blur = s.shadowBlur ?? DEFAULT_SHADOW_BLUR
            const color = escapeXml(s.shadowColor || DEFAULT_SHADOW_COLOR)
            defLines.push(
                `    <filter id="${getShadowDefId(s)}" x="-30%" y="-30%" width="160%" height="160%">`,
                `      <feDropShadow dx="${fmtNum(dx)}" dy="${fmtNum(dy)}" stdDeviation="${fmtNum(blur / 2)}" flood-color="${color}" flood-opacity="0.32" />`,
                `    </filter>`,
            )
        }
    }

    if (defLines.length === 0) return ""
    return `  <defs>\n${defLines.join("\n")}\n  </defs>`
}

export const generateSvgCode = (
    shapes: Shape[],
    connectors: Connector[],
    canvasBg: string,
    width = CANVAS_WIDTH,
    height = CANVAS_HEIGHT,
): string => {
    const hiddenSet = getHiddenShapeIdsByCollapsedLanes(shapes)
    const visibleShapes = shapes.filter((s) => !hiddenSet.has(s.id))
    const defsBlock = buildSvgDefsCode(shapes)
    const bgRect = `  <rect x="0" y="0" width="${width}" height="${height}" fill="${escapeXml(canvasBg)}" />`
    const centerConnsSvg = connectors
        .filter((c) => c.anchorMode === "center")
        .map((c) =>
            serializeConnectorToSvg(c, shapes, connectors, canvasBg, "  "),
        )
        .filter(Boolean)
        .join("\n")
    const shapesSvg = visibleShapes
        .map((s) => serializeShapeToSvg(s, "  "))
        .join("\n")
    const edgeConnsSvg = connectors
        .filter((c) => c.anchorMode === "edge")
        .map((c) =>
            serializeConnectorToSvg(c, shapes, connectors, canvasBg, "  "),
        )
        .filter(Boolean)
        .join("\n")
    const payload = JSON.stringify({
        width,
        height,
        shapes,
        connectors,
    }).replace(/--/g, "\\u002d\\u002d")
    const metaComment = `  <!-- svg-studio-meta: ${payload} -->`

    const parts = [
        defsBlock,
        bgRect,
        centerConnsSvg,
        shapesSvg,
        edgeConnsSvg,
        metaComment,
    ]
        .filter(Boolean)
        .join("\n")
    return `<svg width="${width}" height="${height}" xmlns="http://w3.org">\n${parts}\n</svg>`
}


const parseEdgeEndType = (
    val: unknown,
    fallback: ConnectorEdgeEndType,
): ConnectorEdgeEndType =>
    typeof val === "string" && ["none", "arrow", "triangle"].includes(val)
        ? (val as ConnectorEdgeEndType)
        : fallback

const parseBorderStyleFromSvg = (
    el: Element,
): {
    borderEnabled: boolean
    borderStyle: ShapeBorderStyle
    borderColor: string
    borderWidth: number
} => {
    const stroke = el.getAttribute("stroke")
    const dash = el.getAttribute("stroke-dasharray")
    const explicitStyle = el.getAttribute("data-border-style")
    const explicitWidth = parseFloat(el.getAttribute("data-border-width") || "")
    const sw = parseFloat(el.getAttribute("stroke-width") || "")
    const hasBorder = Boolean(stroke && stroke !== "none")

    let borderStyle: ShapeBorderStyle = DEFAULT_BORDER_STYLE
    if (explicitStyle === "double") {
        borderStyle = "double"
    } else if (dash) {
        const parts = dash
            .split(/[\s,]+/)
            .map(Number)
            .filter(Number.isFinite)
        if (
            parts.length >= 2 &&
            parts[0] <= Math.max(2, (Number.isFinite(sw) ? sw : 2) * 1.3)
        ) {
            borderStyle = "dotted"
        } else {
            borderStyle = "dashed"
        }
    }

    const resolvedWidth =
        Number.isFinite(explicitWidth) && explicitWidth > 0
            ? explicitWidth
            : Number.isFinite(sw) && sw > 0
              ? sw
              : DEFAULT_BORDER_WIDTH

    return {
        borderEnabled: hasBorder,
        borderStyle,
        borderColor: hasBorder && stroke ? stroke : DEFAULT_BORDER_COLOR,
        borderWidth: resolvedWidth,
    }
}

export const normalizeConnectorsList = (
    rawList: any[],
    shapeIdMap?: Map<string, string>,
): Connector[] =>
    rawList
        .filter(
            (c: any) =>
                c && typeof c.fromId === "string" && typeof c.toId === "string",
        )
        .map((c: any): Connector => {
            const anchorMode: ConnectorAnchorMode =
                c.anchorMode === "center" ? "center" : "edge"
            const lineType: ConnectorLineType =
                c.lineType === "orthogonal"
                    ? "orthogonal"
                    : c.lineType === "straight"
                      ? "straight"
                      : "curve"
            const legacyEnd = parseEdgeEndType(c.edgeEndType, "arrow")
            const startEdgeEndType: ConnectorEdgeEndType =
                anchorMode === "center"
                    ? "none"
                    : parseEdgeEndType(c.startEdgeEndType, "none")
            const endEdgeEndType: ConnectorEdgeEndType =
                anchorMode === "center"
                    ? "none"
                    : parseEdgeEndType(c.endEdgeEndType, legacyEnd)
            const mappedFromId = shapeIdMap
                ? (shapeIdMap.get(c.fromId) ?? c.fromId)
                : c.fromId
            const mappedToId = shapeIdMap
                ? (shapeIdMap.get(c.toId) ?? c.toId)
                : c.toId
            const waypoint =
                c.waypoint &&
                typeof c.waypoint.x === "number" &&
                typeof c.waypoint.y === "number"
                    ? { x: c.waypoint.x, y: c.waypoint.y }
                    : null
            return {
                id: crypto.randomUUID(),
                fromId: mappedFromId,
                toId: mappedToId,
                lineType,
                anchorMode,
                startEdgeEndType,
                endEdgeEndType,
                stroke: typeof c.stroke === "string" ? c.stroke : "#64748b",
                strokeWidth: Number(c.strokeWidth) || 2,
                opacity:
                    c.opacity !== undefined
                        ? Math.max(0.1, Math.min(1, Number(c.opacity)))
                        : 1,
                label: typeof c.label === "string" ? c.label : "",
                waypoint,
                fromPort: parseConnectorPort(c.fromPort),
                toPort: parseConnectorPort(c.toPort),
            }
        })

export const normalizeJsonShapes = (
    rawList: any[],
    idMap?: Map<string, string>,
): Shape[] =>
    rawList
        .filter(
            (item: any) =>
                item &&
                [
                    "rect",
                    "ellipse",
                    "circle",
                    "diamond",
                    "text",
                    "line",
                    "group",
                    "lane",
                ].includes(item.type),
        )
        .map((item: any): Shape => {
            const type = (
                item.type === "circle" ? "ellipse" : item.type
            ) as ShapeType
            const newId = crypto.randomUUID()
            if (idMap && typeof item.id === "string") {
                idMap.set(item.id, newId)
            }
            const children =
                type === "group" && Array.isArray(item.children)
                    ? normalizeJsonShapes(item.children, idMap)
                    : undefined
            const borderStyle: ShapeBorderStyle =
                typeof item.borderStyle === "string" &&
                ["solid", "dashed", "dotted", "double"].includes(
                    item.borderStyle,
                )
                    ? (item.borderStyle as ShapeBorderStyle)
                    : DEFAULT_BORDER_STYLE
            return {
                id: newId,
                type,
                x: Number(item.x) || 0,
                y: Number(item.y) || 0,
                width: Number(item.width) || 100,
                height: Number(item.height) || 80,
                fill: typeof item.fill === "string" ? item.fill : "#3b82f6",
                fillType: item.fillType === "gradient" ? "gradient" : "solid",
                gradientEndColor:
                    typeof item.gradientEndColor === "string"
                        ? item.gradientEndColor
                        : DEFAULT_GRADIENT_END,
                gradientAngle:
                    item.gradientAngle !== undefined
                        ? Number(item.gradientAngle) || 0
                        : DEFAULT_GRADIENT_ANGLE,
                opacity:
                    item.opacity !== undefined
                        ? Math.max(0.1, Math.min(1, Number(item.opacity)))
                        : 1,
                cornerRadius:
                    item.cornerRadius !== undefined
                        ? Math.max(0, Number(item.cornerRadius) || 0)
                        : 0,
                shadowEnabled: Boolean(item.shadowEnabled),
                shadowColor:
                    typeof item.shadowColor === "string"
                        ? item.shadowColor
                        : DEFAULT_SHADOW_COLOR,
                shadowBlur:
                    item.shadowBlur !== undefined
                        ? Math.max(0, Number(item.shadowBlur) || 0)
                        : DEFAULT_SHADOW_BLUR,
                shadowOffsetX:
                    item.shadowOffsetX !== undefined
                        ? Number(item.shadowOffsetX) || 0
                        : DEFAULT_SHADOW_OFFSET_X,
                shadowOffsetY:
                    item.shadowOffsetY !== undefined
                        ? Number(item.shadowOffsetY) || 0
                        : DEFAULT_SHADOW_OFFSET_Y,
                borderEnabled: Boolean(item.borderEnabled),
                borderStyle,
                borderColor:
                    typeof item.borderColor === "string"
                        ? item.borderColor
                        : DEFAULT_BORDER_COLOR,
                borderWidth:
                    item.borderWidth !== undefined
                        ? Math.max(
                              1,
                              Number(item.borderWidth) || DEFAULT_BORDER_WIDTH,
                          )
                        : DEFAULT_BORDER_WIDTH,
                label: typeof item.label === "string" ? item.label : "",
                labelColor:
                    typeof item.labelColor === "string"
                        ? item.labelColor
                        : "#ffffff",
                labelFontSize:
                    item.labelFontSize !== undefined
                        ? Number(item.labelFontSize) || 14
                        : 14,
                labelFontWeight:
                    item.labelFontWeight === "normal" ? "normal" : "bold",
                labelTextAlign:
                    item.labelTextAlign === "start" ||
                    item.labelTextAlign === "end"
                        ? item.labelTextAlign
                        : "middle",
                autoFitLabel:
                    item.autoFitLabel !== undefined
                        ? Boolean(item.autoFitLabel)
                        : true,
                collapsed: Boolean(item.collapsed),
                expandedHeight:
                    item.expandedHeight !== undefined
                        ? Number(item.expandedHeight)
                        : undefined,
                text: typeof item.text === "string" ? item.text : undefined,
                fontSize:
                    item.fontSize !== undefined
                        ? Number(item.fontSize) || 24
                        : undefined,
                fontFamily:
                    typeof item.fontFamily === "string"
                        ? item.fontFamily
                        : "sans-serif",
                fontWeight: item.fontWeight === "bold" ? "bold" : "normal",
                fontStyle: item.fontStyle === "italic" ? "italic" : "normal",
                textAlign:
                    item.textAlign === "middle" || item.textAlign === "end"
                        ? item.textAlign
                        : "start",
                x2: item.x2 !== undefined ? Number(item.x2) : undefined,
                y2: item.y2 !== undefined ? Number(item.y2) : undefined,
                strokeWidth:
                    item.strokeWidth !== undefined
                        ? Number(item.strokeWidth) || 4
                        : undefined,
                children,
            }
        })

const extractConnectorsFromSvg = (
    svgText: string,
    doc: Document,
    shapeIdMap: Map<string, string>,
): Connector[] => {
    const commentMatch = svgText.match(/<!--\s*connectors:\s*([\s\S]*?)\s*-->/)
    if (commentMatch && commentMatch[1]) {
        try {
            const parsed = JSON.parse(commentMatch[1])
            if (Array.isArray(parsed))
                return normalizeConnectorsList(parsed, shapeIdMap)
        } catch {
            // フォールバックへ
        }
    }

    const attrGroups = Array.from(
        doc.querySelectorAll("g[data-from-id][data-to-id]"),
    )
    if (attrGroups.length > 0) {
        const rawFromAttrs = attrGroups.map((el) => {
            const pathEl = el.querySelector("path")
            const textEl = el.querySelector("text")
            return {
                id: el.getAttribute("data-connector-id") || crypto.randomUUID(),
                fromId: el.getAttribute("data-from-id") || "",
                toId: el.getAttribute("data-to-id") || "",
                lineType: el.getAttribute("data-line-type") || "curve",
                anchorMode: el.getAttribute("data-anchor-mode") || "edge",
                startEdgeEndType: el.getAttribute("data-start-edge") || "none",
                endEdgeEndType: el.getAttribute("data-end-edge") || "arrow",
                stroke: pathEl?.getAttribute("stroke") || "#64748b",
                strokeWidth: Number(pathEl?.getAttribute("stroke-width")) || 2,
                opacity: el.getAttribute("opacity")
                    ? Number(el.getAttribute("opacity"))
                    : 1,
                label: textEl?.textContent || "",
                fromPort: parseConnectorPort(c.fromPort),
                toPort: parseConnectorPort(c.toPort),
            }
        })
        return normalizeConnectorsList(rawFromAttrs, shapeIdMap)
    }
    return []
}

export const parseSvgToShapes = (
    svgText: string,
): {
    importedShapes: Shape[]
    importedConnectors: Connector[]
    importedBg?: string
} => {
    const parser = new DOMParser()
    const doc = parser.parseFromString(svgText, "image/svg+xml")
    if (doc.querySelector("parsererror")) {
        throw new Error("SVGファイルの解析に失敗しました")
    }

    const svgEl = doc.querySelector("svg")
    if (!svgEl) {
        throw new Error("<svg> 要素が見つかりません")
    }

    const num = (el: Element, attr: string, fallback = 0) => {
        const raw = el.getAttribute(attr)
        if (!raw) return fallback
        const n = parseFloat(raw)
        return Number.isFinite(n) ? n : fallback
    }

    let detectedBg: string | undefined
    const childElements = Array.from(svgEl.children)
    const firstNonDefsIdx = childElements.findIndex(
        (el) => el.tagName.toLowerCase() !== "defs",
    )
    if (
        firstNonDefsIdx >= 0 &&
        childElements[firstNonDefsIdx].tagName.toLowerCase() === "rect"
    ) {
        const firstRect = childElements[firstNonDefsIdx]
        const rx = num(firstRect, "x", 0)
        const ry = num(firstRect, "y", 0)
        const rw = num(firstRect, "width", 0)
        const rh = num(firstRect, "height", 0)
        if (rx === 0 && ry === 0 && rw >= CANVAS_WIDTH && rh >= CANVAS_HEIGHT) {
            detectedBg = firstRect.getAttribute("fill") || undefined
        }
    }

    const studioMetaMatch = svgText.match(
        /<!--\s*svg-studio-meta:\s*([\s\S]*?)\s*-->/,
    )
    if (studioMetaMatch && studioMetaMatch[1]) {
        try {
            const parsedMeta = JSON.parse(studioMetaMatch[1])
            if (parsedMeta && Array.isArray(parsedMeta.shapes)) {
                const idMap = new Map<string, string>()
                const importedShapes = normalizeJsonShapes(
                    parsedMeta.shapes,
                    idMap,
                )
                const importedConnectors = Array.isArray(parsedMeta.connectors)
                    ? normalizeConnectorsList(parsedMeta.connectors, idMap)
                    : []
                return {
                    importedShapes,
                    importedConnectors,
                    importedBg: detectedBg,
                }
            }
        } catch {
            // メタ解析失敗時はDOMパースへフォールバック
        }
    }

    const shapeIdMap = new Map<string, string>()
    const registerShapeId = (el: Element, newId: string) => {
        const origId = el.getAttribute("data-shape-id") || el.getAttribute("id")
        if (origId) shapeIdMap.set(origId, newId)
    }

    const parseChildren = (parent: Element, bgRectEl?: Element): Shape[] => {
        const list: Shape[] = []
        const childrenArr = Array.from(parent.children)

        for (let idx = 0; idx < childrenArr.length; idx++) {
            const child = childrenArr[idx]
            if (child === bgRectEl) continue
            const tag = child.tagName.toLowerCase()
            if (tag === "defs") continue
            if (
                child.hasAttribute("data-from-id") &&
                child.hasAttribute("data-to-id")
            )
                continue

            const id = crypto.randomUUID()
            const nextChild = childrenArr[idx + 1]
            const hasDoubleInnerFollower =
                child.getAttribute("data-border-style") === "double" &&
                nextChild &&
                nextChild.tagName.toLowerCase() === tag &&
                nextChild.getAttribute("fill") === "none" &&
                !nextChild.hasAttribute("data-shape-id")
            const op = child.getAttribute("opacity")
                ? Math.max(0.1, Math.min(1, num(child, "opacity", 1)))
                : 1

            if (tag === "rect") {
                registerShapeId(child, id)
                const x = num(child, "x", 0)
                const y = num(child, "y", 0)
                const width = Math.max(MIN_SIZE, num(child, "width", 120))
                const height = Math.max(MIN_SIZE, num(child, "height", 80))
                const rx = Math.max(0, num(child, "rx", 0))
                const rawFill = child.getAttribute("fill") || "#3b82f6"
                const fill = rawFill.startsWith("url(") ? "#3b82f6" : rawFill
                const border = parseBorderStyleFromSvg(child)
                list.push({
                    id,
                    type: "rect",
                    x,
                    y,
                    width,
                    height,
                    cornerRadius: rx,
                    opacity: op,
                    fill,
                    ...border,
                })
                if (hasDoubleInnerFollower) idx++
            } else if (tag === "ellipse") {
                registerShapeId(child, id)
                const cx = num(child, "cx", 100)
                const cy = num(child, "cy", 100)
                const rx = Math.max(5, num(child, "rx", 60))
                const ry = Math.max(5, num(child, "ry", 40))
                const rawFill = child.getAttribute("fill") || "#ef4444"
                const fill = rawFill.startsWith("url(") ? "#ef4444" : rawFill
                const border = parseBorderStyleFromSvg(child)
                list.push({
                    id,
                    type: "ellipse",
                    x: cx - rx,
                    y: cy - ry,
                    width: rx * 2,
                    height: ry * 2,
                    opacity: op,
                    fill,
                    ...border,
                })
                if (hasDoubleInnerFollower) idx++
            } else if (tag === "circle") {
                registerShapeId(child, id)
                const cx = num(child, "cx", 100)
                const cy = num(child, "cy", 100)
                const r = Math.max(5, num(child, "r", 40))
                const rawFill = child.getAttribute("fill") || "#ef4444"
                const fill = rawFill.startsWith("url(") ? "#ef4444" : rawFill
                const border = parseBorderStyleFromSvg(child)
                list.push({
                    id,
                    type: "ellipse",
                    x: cx - r,
                    y: cy - r,
                    width: r * 2,
                    height: r * 2,
                    opacity: op,
                    fill,
                    ...border,
                })
            } else if (tag === "polygon") {
                registerShapeId(child, id)
                const rawPts = child.getAttribute("points") || ""
                const coords = rawPts
                    .trim()
                    .split(/[\s,]+/)
                    .map((v) => parseFloat(v))
                    .filter((n) => Number.isFinite(n))
                if (coords.length >= 6) {
                    const xs: number[] = []
                    const ys: number[] = []
                    for (let i = 0; i + 1 < coords.length; i += 2) {
                        xs.push(coords[i])
                        ys.push(coords[i + 1])
                    }
                    const minX = Math.min(...xs)
                    const minY = Math.min(...ys)
                    const maxX = Math.max(...xs)
                    const maxY = Math.max(...ys)
                    const rawFill = child.getAttribute("fill") || "#8b5cf6"
                    const fill = rawFill.startsWith("url(")
                        ? "#8b5cf6"
                        : rawFill
                    const border = parseBorderStyleFromSvg(child)
                    list.push({
                        id,
                        type: "diamond",
                        x: minX,
                        y: minY,
                        width: Math.max(MIN_SIZE, maxX - minX),
                        height: Math.max(MIN_SIZE, maxY - minY),
                        opacity: op,
                        fill,
                        ...border,
                    })
                }
                if (hasDoubleInnerFollower) idx++
            } else if (tag === "line") {
                registerShapeId(child, id)
                const x = num(child, "x1", 0)
                const y = num(child, "y1", 0)
                const x2 = num(child, "x2", x + 100)
                const y2 = num(child, "y2", y)
                const strokeWidth = Math.max(1, num(child, "stroke-width", 4))
                const fill = child.getAttribute("stroke") || "#0ea5e9"
                list.push({
                    id,
                    type: "line",
                    x,
                    y,
                    x2,
                    y2,
                    width: 0,
                    height: 0,
                    opacity: op,
                    fill,
                    strokeWidth,
                })
            } else if (tag === "text") {
                const x = num(child, "x", 50)
                const y = num(child, "y", 50)
                const text = child.textContent || ""
                const fontSize = Math.max(8, num(child, "font-size", 24))
                const fill = child.getAttribute("fill") || "#111827"
                const anchor = child.getAttribute("text-anchor")
                const baseline = child.getAttribute("dominant-baseline")

                const prevShape = list[list.length - 1]
                if (
                    prevShape &&
                    (prevShape.type === "rect" ||
                        prevShape.type === "ellipse" ||
                        prevShape.type === "diamond") &&
                    (child.hasAttribute("data-node-label-for") ||
                        (anchor === "middle" &&
                            baseline === "central" &&
                            x >= prevShape.x &&
                            x <= prevShape.x + prevShape.width &&
                            y >= prevShape.y &&
                            y <= prevShape.y + prevShape.height))
                ) {
                    prevShape.label = text
                    prevShape.labelColor = fill
                    prevShape.labelFontSize = fontSize
                    prevShape.labelFontWeight =
                        child.getAttribute("font-weight") === "bold"
                            ? "bold"
                            : "normal"
                    prevShape.autoFitLabel = true
                    continue
                }

                registerShapeId(child, id)
                const fontFamily =
                    child.getAttribute("font-family") || "sans-serif"
                const fontWeight =
                    child.getAttribute("font-weight") === "bold"
                        ? "bold"
                        : "normal"
                const fontStyle =
                    child.getAttribute("font-style") === "italic"
                        ? "italic"
                        : "normal"
                const textAlign: TextAlignType =
                    anchor === "middle" || anchor === "end" ? anchor : "start"
                const border = parseBorderStyleFromSvg(child)
                list.push({
                    id,
                    type: "text",
                    x,
                    y,
                    width: 0,
                    height: 0,
                    opacity: op,
                    fill,
                    text,
                    fontSize,
                    fontFamily,
                    fontWeight,
                    fontStyle,
                    textAlign,
                    ...border,
                })
            } else if (tag === "g") {
                if (child.getAttribute("data-shape-type") === "lane") {
                    const rects = child.querySelectorAll("rect")
                    const textEl = child.querySelector("text")
                    const outerRect = rects[0]
                    const headerRect = rects[1]
                    if (outerRect) {
                        registerShapeId(child, id)
                        list.push({
                            id,
                            type: "lane",
                            x: num(outerRect, "x", 40),
                            y: num(outerRect, "y", 40),
                            width: Math.max(120, num(outerRect, "width", 580)),
                            height: Math.max(
                                LANE_HEADER_HEIGHT,
                                num(outerRect, "height", 150),
                            ),
                            expandedHeight: Math.max(
                                120,
                                num(outerRect, "height", 150),
                            ),
                            collapsed: false,
                            fill: headerRect?.getAttribute("fill") || "#3b82f6",
                            opacity: op,
                            cornerRadius: num(outerRect, "rx", 10),
                            borderEnabled: true,
                            borderStyle: "solid",
                            borderColor:
                                outerRect.getAttribute("stroke") || "#3b82f6",
                            borderWidth: num(outerRect, "stroke-width", 1.5),
                            label: textEl?.textContent || "スイムレーン",
                            labelColor:
                                textEl?.getAttribute("fill") || "#ffffff",
                            labelFontSize: num(
                                textEl || outerRect,
                                "font-size",
                                13,
                            ),
                            labelFontWeight: "bold",
                        })
                        continue
                    }
                }

                const directChildElements = Array.from(child.children)
                const lastChild =
                    directChildElements[directChildElements.length - 1]
                const secondLastChild =
                    directChildElements[directChildElements.length - 2]

                const hasDoubleGroupOverlay =
                    lastChild &&
                    secondLastChild &&
                    lastChild.tagName.toLowerCase() === "rect" &&
                    secondLastChild.tagName.toLowerCase() === "rect" &&
                    lastChild.getAttribute("fill") === "none" &&
                    secondLastChild.getAttribute("fill") === "none" &&
                    secondLastChild.getAttribute("data-border-style") ===
                        "double"

                const hasSingleGroupOverlay =
                    !hasDoubleGroupOverlay &&
                    lastChild &&
                    lastChild.tagName.toLowerCase() === "rect" &&
                    lastChild.getAttribute("fill") === "none" &&
                    Boolean(lastChild.getAttribute("stroke"))

                const overlayCount = hasDoubleGroupOverlay
                    ? 2
                    : hasSingleGroupOverlay
                      ? 1
                      : 0
                const borderSourceEl = hasDoubleGroupOverlay
                    ? secondLastChild
                    : hasSingleGroupOverlay
                      ? lastChild
                      : undefined

                const subParent =
                    overlayCount > 0
                        ? (() => {
                              const clone = child.cloneNode(false) as Element
                              directChildElements
                                  .slice(0, -overlayCount)
                                  .forEach((el) =>
                                      clone.appendChild(el.cloneNode(true)),
                                  )
                              return clone
                          })()
                        : child

                const groupChildren = parseChildren(subParent)
                if (groupChildren.length > 0) {
                    registerShapeId(child, id)
                    const border = borderSourceEl
                        ? parseBorderStyleFromSvg(borderSourceEl)
                        : {
                              borderEnabled: false,
                              borderStyle: DEFAULT_BORDER_STYLE,
                              borderColor: DEFAULT_BORDER_COLOR,
                              borderWidth: DEFAULT_BORDER_WIDTH,
                          }
                    const tempGroup: Shape = {
                        id,
                        type: "group",
                        x: 0,
                        y: 0,
                        width: 0,
                        height: 0,
                        fill: "none",
                        opacity: op,
                        ...border,
                        children: groupChildren,
                    }
                    const b = getShapeBounds(tempGroup)
                    list.push({
                        ...tempGroup,
                        x: b.minX,
                        y: b.minY,
                        width: b.maxX - b.minX,
                        height: b.maxY - b.minY,
                    })
                }
            }
        }
        return list
    }

    const bgRectEl =
        detectedBg && firstNonDefsIdx >= 0
            ? childElements[firstNonDefsIdx]
            : undefined
    const importedShapes = parseChildren(svgEl, bgRectEl)
    const importedConnectors = extractConnectorsFromSvg(
        svgText,
        doc,
        shapeIdMap,
    )

    return { importedShapes, importedConnectors, importedBg: detectedBg }
}

export const parseJsonToShapes = (
    jsonText: string,
): {
    importedShapes: Shape[]
    importedConnectors: Connector[]
    importedBg?: string
    importedWidth?: number
    importedHeight?: number
} => {
    const data = JSON.parse(jsonText)
    const rawShapes = Array.isArray(data) ? data : data?.shapes
    if (!Array.isArray(rawShapes)) {
        throw new Error("有効なプロジェクトJSONではありません")
    }
    const importedBg =
        !Array.isArray(data) && typeof data?.backgroundColor === "string"
            ? data.backgroundColor
            : undefined
    const importedWidth =
        !Array.isArray(data) &&
        typeof data?.width === "number" &&
        data.width > 0
            ? data.width
            : undefined
    const importedHeight =
        !Array.isArray(data) &&
        typeof data?.height === "number" &&
        data.height > 0
            ? data.height
            : undefined

    const idMap = new Map<string, string>()
    const importedShapes = normalizeJsonShapes(rawShapes, idMap)
    const rawConnectors =
        !Array.isArray(data) && Array.isArray(data?.connectors)
            ? data.connectors
            : []
    const normalizedConnectors = normalizeConnectorsList(rawConnectors, idMap)

    return {
        importedShapes,
        importedConnectors: normalizedConnectors,
        importedBg,
        importedWidth,
        importedHeight,
    }
}


const parseConnectorPort = (val: unknown): ConnectorPort =>
    typeof val === "string" &&
    ["auto", "top", "right", "bottom", "left"].includes(val)
        ? (val as ConnectorPort)
        : "auto"
