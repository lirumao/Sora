import { computed, type ComputedRef } from 'vue'
import { storeToRefs } from 'pinia'
import { commitMatchesFilter, isGraphFiltering, stashMatchesFilter } from '@/lib/graph/graphFilter'
import { stashVirtualIndexByStash } from '@/lib/graph/stashGraphRows'
import { resolvePendingWipLane } from '@/lib/graph/worktreeWipLanes'
import { buildCommitIndex } from '@/lib/graph/commitIndex'
import { nodeEdgeEndInset } from '@/lib/graph/nodeEdgeInset'
import { nodeCenterX } from '@/lib/graph/graphViewport'
import { sameRepoPath } from '@/lib/git/repoPath'
import { worktreeTipSha } from '@/lib/git/worktree'
import { laneColor } from '@/lib/utils'
import type { GraphRow } from '@/lib/graph/stashGraphRows'
import { useRepositoryStore } from '@/stores/repository'
import { useSelectionStore } from '@/stores/selection'
import { useUiStore } from '@/stores/ui'
import type { Author } from '@/types/git'
import { commitGraphBezierPath } from './commitGraphBezierPath'
import { laneX, LANE_LEFT_PAD, LANE_RIGHT_PAD, rowCenterY } from './useCommitGraphZoom'

export interface VisibleEdge {
  key: string
  d: string
  color: string
  dashed?: boolean
  dimmed?: boolean
  /** Both ends sit on nodes, so it stays drawn above the lane fade. */
  pinned?: boolean
  /** Part of the active or hovered worktree's branch lane. */
  highlighted?: boolean
  /** True when explicitly highlighted via worktree hover/selection in sidebar or chip. */
  strongHighlight?: boolean
}

export interface VisibleNode {
  key: string
  cx: number
  cy: number
  color: string
  selected: boolean
  merge: boolean
  author?: Author
  pending?: boolean
  stash?: boolean
  stashIndex?: number
  dimmed?: boolean
  isHead?: boolean
  worktreeHighlighted?: boolean
  strongWorktreeHighlight?: boolean
}

export function useCommitGraphOverlay(options: {
  virtualItems: ComputedRef<{ index: number }[]>
  rows: ComputedRef<GraphRow[]>
  hasPendingRow: ComputedRef<boolean>
  headIndex: ComputedRef<number>
  pendingRowSelected: ComputedRef<boolean>
  rowHeight: ComputedRef<number>
  laneWidth: ComputedRef<number>
  nodeSize: ComputedRef<number>
  graphColumnWidth: ComputedRef<number>
  resolveCommitIndex: (virtualIndex: number) => number | null
  resolveStashIndex: (virtualIndex: number) => number | null
  resolveWorktreeRow: (
    virtualIndex: number,
  ) => { worktreeId: string; commitIndex: number } | null
  virtualIndexForCommitIndex: (commitIndex: number) => number
}) {
  const repo = useRepositoryStore()
  const selection = useSelectionStore()
  const ui = useUiStore()
  const { selectedSha, selectedStash, graphFilter } = storeToRefs(selection)
  /** Filtered rows/layout the graph actually renders (see `repo.graphView`). */
  const graphView = computed(() => repo.graphView)
  const viewCommits = computed(() => graphView.value.commits)
  const {
    virtualItems,
    rows,
    hasPendingRow,
    headIndex,
    pendingRowSelected,
    rowHeight,
    laneWidth,
    nodeSize,
    graphColumnWidth,
    resolveCommitIndex,
    resolveStashIndex,
    virtualIndexForCommitIndex,
  } = options
  void options.resolveWorktreeRow

  /**
   * A squeezed column pins commit nodes inside its right edge instead of
   * letting them scroll out (GitKraken/GitCraft), so their own lane has to
   * bend in to reach them. Through-lanes keep their position and are clipped
   * by the column edge.
   */
  const nodeX = (lane: number): number =>
    nodeCenterX(laneX(lane, laneWidth.value), nodeSize.value, graphColumnWidth.value)

  const laneXAtRow = (row: number, lane: number): number =>
    displayLayout.value.nodes[row]?.lane === lane ? nodeX(lane) : laneX(lane, laneWidth.value)

  const commitIndexBySha = computed(() => buildCommitIndex(viewCommits.value))

  /** Layout with HEAD's foreign segment split out and the stash lanes inserted. */
  const displayLayout = computed(() => repo.graphDisplayLayout.layout)
  const stashLanes = computed(() => repo.graphDisplayLayout.lanes)
  const stashBoxX = (stashIndex: number): number =>
    nodeX(stashLanes.value[stashIndex] ?? 0)
  /** Stash boxes take their lane's color so each stash reads as its own line. */
  const stashColor = (stashIndex: number): string =>
    laneColor(stashLanes.value[stashIndex] ?? 0)

  /** Non-active worktree WIP rows are suppressed from the main graph. */
  const worktreeWipLane = (_worktreeId: string, tipLane: number): number => tipLane

  /**
   * Lanes of extras that actually sit between the pending row and HEAD. Only
   * those can collide with the pending WIP edge.
   */
  const pendingReservedLanes = computed<number[]>(() => {
    const headVirtual = virtualIndexForCommitIndex(headIndex.value)
    if (headVirtual < 0) return []
    const lanes = new Set<number>()
    rows.value.forEach((row, virtualIndex) => {
      if (virtualIndex >= headVirtual) return
      if (row.kind === 'stash') {
        lanes.add(stashLanes.value[row.stashIndex] ?? 0)
      }
    })
    return [...lanes]
  })

  /**
   * The pending row stays at the top of the list, so its dashed edge reaches
   * HEAD across any newer rows. If another branch continues HEAD's lane above
   * it, the edge would pass through those commits; give the WIP its own lane
   * to the right so it curves into HEAD instead.
   */
  const pendingWipLane = computed(() =>
    resolvePendingWipLane({
      layout: displayLayout.value,
      headIndex: headIndex.value,
      reservedLanes: pendingReservedLanes.value,
    }),
  )

  const graphContentWidth = computed(() => {
    // `maxLanes` already counts the inserted stash lanes.
    const lanes = Math.max(
      1,
      displayLayout.value.maxLanes,
      pendingWipLane.value + 1,
    )
    return LANE_LEFT_PAD + LANE_RIGHT_PAD + lanes * laneWidth.value
  })

  const stashVirtualByStashMap = computed(() => stashVirtualIndexByStash(rows.value))

  /**
   * Worktree currently targeted for graph linkage highlighting: explicit hover
   * on a sidebar card / branch chip takes precedence over the open repository.
   */
  const hoveredWorktreePath = computed(() => ui.highlightedWorktreePath ?? null)
  const isExplicitWorktreeHighlight = computed(() => Boolean(hoveredWorktreePath.value))
  const targetWorktreePath = computed(
    () => hoveredWorktreePath.value ?? repo.repository?.path ?? null,
  )
  const targetWorktree = computed(() => {
    const target = targetWorktreePath.value
    if (!target) return undefined
    return repo.worktrees.find((wt) => sameRepoPath(wt.path, target))
  })
  const targetWorktreeHeadSha = computed<string | null>(() => {
    if (targetWorktree.value) {
      return worktreeTipSha(targetWorktree.value, repo.branches)
    }
    if (!hoveredWorktreePath.value) {
      return repo.repository?.headSha ?? viewCommits.value[headIndex.value]?.sha ?? null
    }
    return null
  })
  const activeHeadSha = computed<string | null>(
    () => repo.repository?.headSha ?? viewCommits.value[headIndex.value]?.sha ?? null,
  )

  /**
   * Edges belonging to the targeted worktree's branch lane (first-parent chain
   * down until it converges into a parent lane).
   */
  const highlightedEdgeKeys = computed<Set<string>>(() => {
    const keys = new Set<string>()
    const headSha = targetWorktreeHeadSha.value
    if (!headSha) return keys
    const startIndex = commitIndexBySha.value.get(headSha)
    if (startIndex == null) return keys

    const layout = displayLayout.value
    const commits = viewCommits.value
    if (!layout.nodes[startIndex]) return keys

    let currIndex = startIndex
    const visited = new Set<number>()
    while (currIndex >= 0 && currIndex < commits.length && !visited.has(currIndex)) {
      visited.add(currIndex)
      const currNode = layout.nodes[currIndex]
      const commit = commits[currIndex]
      if (!currNode || !commit || commit.parents.length === 0) break

      const parentSha = commit.parents[0]
      const parentIndex = commitIndexBySha.value.get(parentSha)
      if (parentIndex == null || parentIndex <= currIndex) break
      const parentNode = layout.nodes[parentIndex]
      if (!parentNode) break

      const fromLane = currNode.lane
      const toLane = parentNode.lane

      for (let band = currIndex; band < parentIndex; band++) {
        const segments = layout.bands[band]
        if (!segments) continue
        for (let i = 0; i < segments.length; i++) {
          const seg = segments[i]
          if (fromLane === toLane) {
            if (seg.fromLane === fromLane && seg.toLane === toLane) {
              keys.add(`${band}-${i}`)
            }
          } else if (
            (band < parentIndex - 1 && seg.fromLane === fromLane && seg.toLane === fromLane) ||
            (band === parentIndex - 1 && seg.fromLane === fromLane && seg.toLane === toLane) ||
            (band === currIndex && seg.fromLane === fromLane && seg.toLane === toLane)
          ) {
            keys.add(`${band}-${i}`)
          }
        }
      }

      if (fromLane !== toLane) break
      currIndex = parentIndex
    }

    if (
      !hoveredWorktreePath.value ||
      sameRepoPath(hoveredWorktreePath.value, repo.repository?.path)
    ) {
      keys.add('pending-head')
    }

    return keys
  })

  /**
   * Tip of the branch being merged into the current one. The backend records
   * the merge source (branch name or short sha) in the repository state; the
   * graph draws a dashed edge from the WIP node to that tip so an unfinished
   * merge is visible in the lane where it belongs.
   */
  const mergeSourceSha = computed<string | null>(() => {
    const state = repo.repository?.state
    const source = state?.operationSource
    if (!state?.merging || !source) return null
    const branch = repo.branches.find(
      (candidate) =>
        candidate.name === source ||
        (candidate.kind === 'remote' &&
          candidate.remote != null &&
          `${candidate.remote}/${candidate.name}` === source),
    )
    if (branch) return branch.tipSha
    const commit = viewCommits.value.find(
      (candidate) => candidate.sha === source || candidate.sha.startsWith(source),
    )
    return commit?.sha ?? null
  })

  const visibleEdges = computed<VisibleEdge[]>(() => {
    const items = virtualItems.value
    if (items.length === 0) return []
    const edges: VisibleEdge[] = []
    const filtering = isGraphFiltering(graphFilter.value)
    const highlighted = highlightedEdgeKeys.value
    const strong = isExplicitWorktreeHighlight.value

    const isCommitDimmed = (commitIndex: number): boolean => {
      if (!filtering) return false
      const commit = viewCommits.value[commitIndex]
      return commit ? !commitMatchesFilter(commit, graphFilter.value) : false
    }

    /**
     * Converging edges join the target lane at the next row's center. When a
     * node sits there, stop the stroke at its opaque ring: avatar images are
     * transparent at the circular edge, so a stroke reaching the center shows
     * through the node as a sliver of the branch color.
     */
    const convergeEndX = (band: number, toLane: number, x1: number, x2: number): number => {
      const node = displayLayout.value.nodes[band + 1]
      const commit = viewCommits.value[band + 1]
      if (!node || !commit || node.lane !== toLane) return x2
      const inset = nodeEdgeEndInset(nodeSize.value, commit.isMerge)
      if (inset <= 0) return x2
      return x2 + Math.sign(x1 - x2) * Math.min(inset, Math.abs(x1 - x2))
    }

    /**
     * Vertical inset for an edge end that touches a node in the given row and
     * lane. Straight strokes otherwise reach the node center and show through
     * the transparent edge of the avatar as a sliver of the branch color.
     */
    const nodeEndInset = (row: number, lane: number): number => {
      const node = displayLayout.value.nodes[row]
      const commit = viewCommits.value[row]
      if (!node || !commit || node.lane !== lane) return 0
      return nodeEdgeEndInset(nodeSize.value, commit.isMerge)
    }

    const visibleCommitIndices = items
      .map((item) => resolveCommitIndex(item.index))
      .filter((index): index is number => index !== null)

    if (visibleCommitIndices.length > 0) {
      const minCommit = Math.min(...visibleCommitIndices)
      const maxCommit = Math.max(...visibleCommitIndices)
      for (let band = minCommit; band <= maxCommit; band++) {
        const segments = displayLayout.value.bands[band]
        if (!segments) continue
        // Bands connect consecutive commit rows; stash/pending rows inserted
        // between them shift Y positions via the row map.
        const y1 = rowCenterY(virtualIndexForCommitIndex(band), rowHeight)
        const nextVirtual =
          band + 1 < viewCommits.value.length
            ? virtualIndexForCommitIndex(band + 1)
            : virtualIndexForCommitIndex(band) + 1
        const y2 = rowCenterY(nextVirtual, rowHeight)
        for (let i = 0; i < segments.length; i++) {
          const seg = segments[i]
          const x1 = laneXAtRow(band, seg.fromLane)
          const x2 = laneXAtRow(band + 1, seg.toLane)
          const x2e =
            seg.kind === 'converge' ? convergeEndX(band, seg.toLane, x1, x2) : x2
          const gap = Math.abs(y2 - y1)
          const sy = y2 >= y1 ? 1 : -1
          const startInset =
            seg.kind === 'straight' || seg.kind === 'converge'
              ? Math.min(nodeEndInset(band, seg.fromLane), gap / 2)
              : 0
          const endInset =
            seg.kind === 'straight' || seg.kind === 'merge'
              ? Math.min(nodeEndInset(band + 1, seg.toLane), gap / 2)
              : 0
          const d = commitGraphBezierPath(
            x1,
            y1 + sy * startInset,
            x2e,
            y2 - sy * endInset,
            seg.kind,
            { landOnNode: seg.kind === 'converge' && x2e !== x2 },
          )
          const key = `${band}-${i}`
          const isHighlighted = highlighted.has(key)
          edges.push({
            key,
            d,
            color: seg.color,
            dimmed: isCommitDimmed(band),
            highlighted: isHighlighted,
            strongHighlight: isHighlighted && strong,
          })
        }
      }
    }

    const pendingVirtual = rows.value.findIndex((row) => row.kind === 'pending')
    if (
      hasPendingRow.value &&
      pendingVirtual >= 0 &&
      items[0].index <= pendingVirtual
    ) {
      const headVirtual = virtualIndexForCommitIndex(headIndex.value)
      if (items[items.length - 1].index >= headVirtual && headVirtual >= 0) {
        const headNode = displayLayout.value.nodes[headIndex.value]
        if (headNode) {
          const x = nodeX(pendingWipLane.value)
          const headX = nodeX(headNode.lane)
          const y1 = rowCenterY(pendingVirtual, rowHeight)
          const y2 = rowCenterY(headVirtual, rowHeight)
          const pendingHighlighted = highlighted.has('pending-head')
          if (pendingWipLane.value === headNode.lane) {
            const headInset = Math.min(
              nodeEndInset(headIndex.value, headNode.lane),
              Math.abs(y2 - y1) / 2,
            )
            edges.push({
              key: 'pending-head',
              d: commitGraphBezierPath(x, y1, x, y2 - headInset, 'straight'),
              color: headNode.color,
              dashed: true,
              pinned: true,
              highlighted: pendingHighlighted,
              strongHighlight: pendingHighlighted && strong,
            })
          } else {
            const inset = Math.min(
              nodeEndInset(headIndex.value, headNode.lane),
              Math.abs(x - headX),
            )
            const endX = headX + Math.sign(x - headX) * inset
            edges.push({
              key: 'pending-head',
              d: commitGraphBezierPath(x, y1, endX, y2, 'converge', {
                landOnNode: endX !== headX,
              }),
              color: headNode.color,
              dashed: true,
              pinned: true,
              highlighted: pendingHighlighted,
              strongHighlight: pendingHighlighted && strong,
            })
          }

          // Dashed merge edge from the WIP node to the tip of the branch that
          // could not be merged, matching the pending commit's dotted node.
          const sourceIndex = mergeSourceSha.value
            ? commitIndexBySha.value.get(mergeSourceSha.value)
            : undefined
          const sourceNode = sourceIndex == null ? undefined : displayLayout.value.nodes[sourceIndex]
          if (sourceIndex != null && sourceNode) {
            const sourceVirtual = virtualIndexForCommitIndex(sourceIndex)
            const firstVisible = items[0].index
            const lastVisible = items[items.length - 1].index
            if (sourceVirtual >= firstVisible && sourceVirtual <= lastVisible) {
              const sourceY = rowCenterY(sourceVirtual, rowHeight)
              const sourceInset = Math.min(
                nodeEndInset(sourceIndex, sourceNode.lane),
                Math.abs(sourceY - y1) / 2,
              )
              edges.push({
                key: 'merge-conflict-source',
                d: commitGraphBezierPath(
                  x,
                  y1,
                  nodeX(sourceNode.lane),
                  sourceY - (sourceY >= y1 ? sourceInset : -sourceInset),
                  'merge',
                ),
                color: sourceNode.color,
                dashed: true,
                pinned: true,
              })
            }
          }
        }
      }
    }

    // Dotted connector anchored at the base commit circle: sweeps smoothly from
    // the base commit into the stash lane and up to the stash box.
    {
      const stashVirtualByStash = stashVirtualByStashMap.value
      const firstVisible = items[0].index
      const lastVisible = items[items.length - 1].index
      const indexBySha = commitIndexBySha.value
      repo.visibleStashes.forEach((stash, stashIndex) => {
        const stashVirtual = stashVirtualByStash.get(stashIndex)
        if (stashVirtual == null) return
        if (stashVirtual < firstVisible || stashVirtual > lastVisible) return
        const baseIndex = stash.baseSha ? (indexBySha.get(stash.baseSha) ?? -1) : -1
        if (baseIndex < 0) return
        const baseNode = displayLayout.value.nodes[baseIndex]
        if (!baseNode) return
        const baseVirtual = virtualIndexForCommitIndex(baseIndex)
        if (baseVirtual < firstVisible || baseVirtual > lastVisible) return
        const baseX = nodeX(baseNode.lane)
        const boxX = stashBoxX(stashIndex)
        const stashY = rowCenterY(stashVirtual, rowHeight)
        const baseY = rowCenterY(baseVirtual, rowHeight)
        edges.push({
          key: `stash-${stashIndex}`,
          d: commitGraphBezierPath(baseX, baseY, boxX, stashY, 'merge'),
          color: stashColor(stashIndex),
          dashed: true,
          pinned: true,
          dimmed: filtering && !stashMatchesFilter(stash, graphFilter.value),
        })
      })
    }

    return edges
  })

  const visibleNodes = computed<VisibleNode[]>(() => {
    const nodes: VisibleNode[] = []
    const filtering = isGraphFiltering(graphFilter.value)
    const worktreeHeadSha = targetWorktreeHeadSha.value
    const headSha = activeHeadSha.value
    const strong = isExplicitWorktreeHighlight.value

    if (hasPendingRow.value) {
      const pendingVirtual = rows.value.findIndex((row) => row.kind === 'pending')
      const visible =
        pendingVirtual >= 0 &&
        virtualItems.value.some((item) => item.index === pendingVirtual)
      const headNode = displayLayout.value.nodes[headIndex.value]
      if (visible && headNode) {
        nodes.push({
          key: 'pending',
          cx: nodeX(pendingWipLane.value),
          cy: rowCenterY(pendingVirtual, rowHeight),
          color: headNode.color,
          selected: pendingRowSelected.value,
          merge: false,
          pending: true,
        })
      }
    }

    for (const item of virtualItems.value) {
      const stashIndex = resolveStashIndex(item.index)
      if (stashIndex !== null) {
        const stash = repo.visibleStashes[stashIndex]
        nodes.push({
          key: `stash-${stashIndex}`,
          cx: stashBoxX(stashIndex),
          cy: rowCenterY(item.index, rowHeight),
          color: stashColor(stashIndex),
          selected: repo.visibleStashes[stashIndex]?.id === selectedStash.value,
          merge: false,
          stash: true,
          stashIndex,
          dimmed: filtering && stash ? !stashMatchesFilter(stash, graphFilter.value) : false,
        })
        continue
      }
      const commitIndex = resolveCommitIndex(item.index)
      if (commitIndex === null) continue
      const node = displayLayout.value.nodes[commitIndex]
      const commit = viewCommits.value[commitIndex]
      if (!node || !commit) continue
      const isWorktreeHead = worktreeHeadSha != null && node.sha === worktreeHeadSha
      nodes.push({
        key: node.sha,
        cx: nodeX(node.lane),
        cy: rowCenterY(item.index, rowHeight),
        color: node.color,
        selected: node.sha === selectedSha.value,
        merge: commit.isMerge,
        author: commit.author,
        dimmed: filtering && !commitMatchesFilter(commit, graphFilter.value),
        isHead: headSha != null && node.sha === headSha,
        worktreeHighlighted: isWorktreeHead,
        strongWorktreeHighlight: isWorktreeHead && strong,
      })
    }

    return nodes
  })

  return {
    graphContentWidth,
    visibleEdges,
    visibleNodes,
    layout: displayLayout,
    laneX: nodeX,
    stashColor,
    stashBoxX,
    worktreeWipLane,
    pendingWipLane,
  }
}
