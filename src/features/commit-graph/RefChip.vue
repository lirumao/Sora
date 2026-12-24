<script setup lang="ts">
import { computed, onUnmounted, ref, useTemplateRef } from 'vue'
import { Check, Cloud, Monitor, Tag as TagIcon, TreePine } from '@lucide/vue'
import { formatRefLabel } from '@shared/git/refLabel'
import RemoteProviderIcon from '@/components/icons/RemoteProviderIcon.vue'
import { remoteNameFromRef, remoteProviderFor } from '@/lib/git/remoteProvider'
import { sameRepoPath } from '@/lib/git/repoPath'
import { resolveTheme } from '@/lib/themes'
import type { Ref } from '@/types/git'
import { useRepositoryStore } from '@/stores/repository'
import { useUiStore } from '@/stores/ui'

const props = defineProps<{
  refData: Ref
  color: string
  /** When set, overrides type-based local icon visibility (e.g. merged local+remote). */
  hasLocal?: boolean
  /** When set, overrides type-based remote icon visibility (e.g. merged local+remote). */
  hasRemote?: boolean
  /** Remote behind the remote icon; merged local+remote chips carry the remote branch's name. */
  remoteName?: string
  /** Reduced opacity for hover preview chips that are not branch tips. */
  muted?: boolean
}>()

const label = computed(() =>
  props.refData.label
    ? props.refData.label
    : formatRefLabel(props.refData.name, props.refData.type),
)

const repo = useRepositoryStore()
const ui = useUiStore()
const isLightTheme = computed(() => {
  const resolved = resolveTheme(ui.theme)
  return resolved === 'light' || resolved === 'solarized-light'
})

const isCurrent = computed(() => props.refData.isHead === true)
const showLocalIcon = computed(
  () => props.hasLocal ?? props.refData.type === 'localBranch',
)
const showRemoteIcon = computed(
  () => props.hasRemote ?? props.refData.type === 'remoteBranch',
)
const showTagIcon = computed(() => props.refData.type === 'tag')

/** Provider logo shown on remote branch chips, e.g. origin + github.com -> GitHub. */
const remoteIcon = computed(() => {
  if (!showRemoteIcon.value) return null
  const remoteName = props.remoteName ?? remoteNameFromRef(props.refData)
  if (!remoteName) return null
  return remoteProviderFor(repo.repository, remoteName)
})

/** Worktree bound to this local branch (shown whenever linked worktrees exist or it belongs to another worktree). */
const boundWorktree = computed(() => {
  if (props.refData.type !== 'localBranch') return undefined
  const name = formatRefLabel(props.refData.name, 'localBranch')
  const match = repo.worktrees.find((entry) => entry.branch === name)
  if (!match) return undefined
  const isCurrentRepo = sameRepoPath(match.path, repo.repository?.path)
  if (isCurrentRepo && repo.worktrees.length <= 1) return undefined
  return match
})

function worktreeShortName(path: string): string {
  const normalized = path.replace(/[\\/]+$/, '')
  const idx = Math.max(normalized.lastIndexOf('/'), normalized.lastIndexOf('\\'))
  return idx >= 0 ? normalized.slice(idx + 1) || normalized : normalized
}

const resolvedColor = computed((): string =>
  props.refData.type === 'tag' ? 'var(--color-warning)' : props.color,
)

const hovered = ref(false)

const chipStyle = computed(() => {
  const hover = hovered.value
  if (isCurrent.value) {
    return {
      color: isLightTheme.value ? '#0066D6' : 'var(--color-fg)',
      backgroundColor: `color-mix(in srgb, #007AFF ${hover ? 15 : 10}%, var(--color-panel-raised))`,
      border: `1px solid ${hover ? 'rgba(0, 122, 255, 0.85)' : 'rgba(0, 122, 255, 0.55)'}`,
      boxShadow: hover
        ? '0 0 0 1px rgba(0, 122, 255, 0.25)'
        : '0 1px 2px rgba(15, 23, 42, 0.04)',
    }
  }
  const mix = hover ? 16 : 9
  const borderMix = hover ? 60 : 34
  const textColor = `color-mix(in srgb, ${resolvedColor.value} ${hover ? 52 : 35}%, var(--color-fg))`
  return {
    color: textColor,
    backgroundColor: `color-mix(in srgb, ${resolvedColor.value} ${mix}%, var(--color-panel-raised))`,
    border: `1px solid color-mix(in srgb, ${resolvedColor.value} ${borderMix}%, var(--color-border-strong))`,
    boxShadow: hover
      ? `0 0 0 1px color-mix(in srgb, ${resolvedColor.value} 28%, transparent)`
      : '0 1px 2px rgba(15, 23, 42, 0.04)',
  }
})

const worktreeBadgeStyle = {
  backgroundColor: 'rgba(0, 122, 255, 0.10)',
  color: '#007AFF',
  border: '1px solid rgba(0, 122, 255, 0.34)',
}

const anchorRef = useTemplateRef('anchorRef')
const labelRef = useTemplateRef('labelRef')
const expanded = ref(false)
const anchorRect = ref({ top: 0, left: 0, width: 0, height: 22 })

let leaveTimer: ReturnType<typeof setTimeout> | undefined

function highlightBoundWorktree(): void {
  if (boundWorktree.value) {
    ui.setHighlightedWorktreePath?.(boundWorktree.value.path)
  }
}

function clearBoundWorktreeHighlight(): void {
  if (
    boundWorktree.value &&
    sameRepoPath(ui.highlightedWorktreePath, boundWorktree.value.path)
  ) {
    ui.setHighlightedWorktreePath?.(null)
  }
}

function onChipEnter(): void {
  hovered.value = true
  highlightBoundWorktree()
  expand()
}

function onChipLeave(): void {
  if (expanded.value) {
    // Keep the highlight until the expand overlay actually collapses.
    scheduleCollapse()
    return
  }
  hovered.value = false
  clearBoundWorktreeHighlight()
}

function expand(): void {
  cancelCollapse()

  const anchor = anchorRef.value
  const labelEl = labelRef.value
  if (!anchor || !labelEl) return
  if (labelEl.scrollWidth <= labelEl.clientWidth) return

  const rect = anchor.getBoundingClientRect()
  anchorRect.value = {
    top: rect.top,
    left: rect.left,
    width: rect.width,
    height: rect.height,
  }
  expanded.value = true
}

function collapse(): void {
  cancelCollapse()
  expanded.value = false
  hovered.value = false
  clearBoundWorktreeHighlight()
}

function cancelCollapse(): void {
  if (leaveTimer !== undefined) {
    clearTimeout(leaveTimer)
    leaveTimer = undefined
  }
}

function scheduleCollapse(): void {
  cancelCollapse()
  leaveTimer = setTimeout(collapse, 100)
}

function onScroll(): void {
  if (expanded.value) collapse()
}

window.addEventListener('scroll', onScroll, true)
onUnmounted(() => {
  window.removeEventListener('scroll', onScroll, true)
  cancelCollapse()
  clearBoundWorktreeHighlight()
})
</script>

<template>
  <span
    class="block h-[22px] w-fit min-w-0 max-w-full"
    :style="expanded ? { width: `${anchorRect.width}px` } : undefined"
  >
    <span
      ref="anchorRef"
      class="relative z-20 inline-flex h-[22px] w-auto max-w-full min-w-0 items-center gap-1 overflow-hidden rounded-[6px] px-2 text-[12px] font-medium transition-[color,background-color,border-color,box-shadow] duration-150 ease-out select-none"
      :class="[expanded ? 'opacity-0' : muted ? 'opacity-45' : '']"
      :style="chipStyle"
      @mouseenter="onChipEnter"
      @mouseleave="onChipLeave"
    >
      <Check v-if="isCurrent" :size="11" class="shrink-0 text-[#007AFF]" :stroke-width="2.5" />
      <TagIcon v-if="showTagIcon" :size="11" class="shrink-0 opacity-90" />
      <span
        ref="labelRef"
        class="min-w-0 flex-1 truncate"
        :class="isCurrent ? 'font-semibold' : 'font-medium'"
      >
        {{ label }}
      </span>
      <span v-if="showLocalIcon || showRemoteIcon" class="ms-auto flex shrink-0 items-center gap-1">
        <span
          v-if="showLocalIcon && boundWorktree"
          class="inline-flex h-[15px] shrink-0 items-center gap-0.5 rounded-full px-1 text-[10px] font-semibold leading-none"
          :style="worktreeBadgeStyle"
          :title="$t('common.labels.checkedOutInWorktree', { path: boundWorktree.path })"
          :aria-label="$t('common.labels.checkedOutInWorktree', { path: boundWorktree.path })"
        >
          <TreePine :size="10" class="shrink-0" />
        </span>
        <Monitor v-else-if="showLocalIcon" :size="11" class="opacity-70" />
        <RemoteProviderIcon
          v-if="showRemoteIcon && remoteIcon"
          :provider="remoteIcon"
          :size="11"
          class="opacity-85"
        />
        <Cloud v-else-if="showRemoteIcon" :size="11" class="opacity-80" />
      </span>
    </span>

    <!-- Teleport stays inside the root so the chip remains single-root and
         still inherits classes from callers (e.g. `shrink-0 overflow-hidden`). -->
    <Teleport to="body">
      <span
        v-if="expanded"
        class="pointer-events-none fixed z-40 inline-flex items-center gap-1 whitespace-nowrap rounded-[6px] px-2 text-[12px] font-medium drop-shadow-md transition-[color,background-color,border-color,box-shadow] duration-150 ease-out select-none"
        :style="{
          ...chipStyle,
          top: `${anchorRect.top}px`,
          left: `${anchorRect.left}px`,
          height: `${anchorRect.height}px`,
        }"
      >
        <Check v-if="isCurrent" :size="11" class="shrink-0 text-[#007AFF]" :stroke-width="2.5" />
        <TagIcon v-if="showTagIcon" :size="11" class="shrink-0 opacity-90" />
        <span :class="isCurrent ? 'font-semibold' : 'font-medium'">{{ label }}</span>
        <span v-if="showLocalIcon || showRemoteIcon" class="ms-auto flex shrink-0 items-center gap-1">
          <span
            v-if="showLocalIcon && boundWorktree"
            class="inline-flex h-[15px] shrink-0 items-center gap-0.5 rounded-full px-1.5 text-[10px] font-semibold leading-none"
            :style="worktreeBadgeStyle"
            :aria-label="$t('common.labels.checkedOutInWorktree', { path: boundWorktree.path })"
          >
            <TreePine :size="10" class="shrink-0" />
            <span>{{ worktreeShortName(boundWorktree.path) }}</span>
          </span>
          <Monitor v-else-if="showLocalIcon" :size="11" class="opacity-70" />
          <RemoteProviderIcon
            v-if="showRemoteIcon && remoteIcon"
            :provider="remoteIcon"
            :size="11"
            class="opacity-85"
          />
          <Cloud v-else-if="showRemoteIcon" :size="11" class="opacity-80" />
        </span>
      </span>
    </Teleport>
  </span>
</template>
