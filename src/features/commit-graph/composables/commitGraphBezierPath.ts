import type { GraphEdgeKind } from '@/lib/graph/graphEdgePath'

export interface BezierEdgeOptions {
  /**
   * True when a converging edge terminates horizontally at a target node's
   * ring instead of continuing vertically down the target lane.
   */
  landOnNode?: boolean
}

/**
 * Builds a smooth cubic Bezier SVG path for commit graph edges.
 * - `straight` (or equal X): vertical line segment.
 * - `merge`: fans out horizontally from the merge commit and arrives vertically
 *   at the parent lane.
 * - `converge` (when landing on a node ring): exits the branch lane vertically
 *   and sweeps tangentially into the target node's ring.
 * - `laneChange` (or un-inset converge): smooth symmetric S-curve with vertical
 *   tangents at both ends.
 */
export function commitGraphBezierPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  kind: GraphEdgeKind = 'laneChange',
  options: BezierEdgeOptions = {},
): string {
  if (x1 === x2 || kind === 'straight') {
    return `M${x1} ${y1} L${x2} ${y2}`
  }

  const dx = x2 - x1
  const dy = y2 - y1

  if (kind === 'merge') {
    const cx1 = x1 + dx * 0.62
    const cy1 = y1
    const cx2 = x2
    const cy2 = y1 + dy * 0.38
    return `M${x1} ${y1} C${cx1} ${cy1} ${cx2} ${cy2} ${x2} ${y2}`
  }

  if (kind === 'converge' && options.landOnNode) {
    const cx1 = x1
    const cy1 = y1 + dy * 0.62
    const cx2 = x1 + dx * 0.38
    const cy2 = y2
    return `M${x1} ${y1} C${cx1} ${cy1} ${cx2} ${cy2} ${x2} ${y2}`
  }

  const yMid = (y1 + y2) / 2
  return `M${x1} ${y1} C${x1} ${yMid} ${x2} ${yMid} ${x2} ${y2}`
}
