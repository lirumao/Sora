<script setup lang="ts">
import { onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { Code2, FolderOpen, GitBranch, Home, Trash2, TreePine } from '@lucide/vue'
import ContextMenu from '@/components/ui/ContextMenu.vue'
import type { MenuItem } from '@/components/ui/menu'
import { sameRepoPath } from '@/lib/git/repoPath'
import { isLinkedWorktree } from '@/lib/git/worktree'
import { openPathInExternalEditor, openPathInFileExplorer } from '@/lib/tauri/externalOpen'
import { branchColor } from '@/lib/utils'
import { translate } from '@/locales'
import { useRepositoryStore } from '@/stores/repository'
import { useToastStore } from '@/stores/toast'
import { useUiStore } from '@/stores/ui'
import type { Worktree } from '@/types/git'

const repo = useRepositoryStore()
const ui = useUiStore()
const toast = useToastStore()
const { t, te } = useI18n()

function label(key: string, fallback: string, params?: Record<string, unknown>): string {
  if (te(key)) {
    const translated = params ? t(key, params) : t(key)
    if (translated && translated !== key) return translated
  }
  return fallback
}

function changesLabel(count: number): string {
  const fallback = `${count} ${count === 1 ? 'change' : 'changes'}`
  return label('branches.worktrees.changes', fallback, { count })
}

function isActiveWorktree(worktree: Worktree): boolean {
  return sameRepoPath(worktree.path, repo.repository?.path)
}

function changeCountFor(worktree: Worktree): number {
  if (isActiveWorktree(worktree)) {
    return repo.workingTree.length
  }
  return worktree.changes ?? 0
}

function worktreeBasename(path: string): string {
  const normalized = path.replace(/[\\/]+$/, '')
  const idx = Math.max(normalized.lastIndexOf('/'), normalized.lastIndexOf('\\'))
  return idx >= 0 ? normalized.slice(idx + 1) || normalized : normalized
}

function shortenPath(path: string): string {
  const homeMatch = /^(\/(?:Users|home)\/[^/]+|[A-Za-z]:\\Users\\[^\\]+)/.exec(path)
  if (homeMatch) {
    return `~${path.slice(homeMatch[1]!.length)}`
  }
  const parts = path.split(/[\\/]/).filter(Boolean)
  if (parts.length <= 3) return path
  return `…/${parts.slice(-2).join('/')}`
}

function branchDotColor(branchName: string): string {
  const local = repo.branches.find((b) => b.kind === 'local' && b.name === branchName)
  if (local) return repo.branchColors.get(local.id) ?? branchColor(local.name)
  return branchColor(branchName)
}

function onCardClick(worktree: Worktree): void {
  if (isActiveWorktree(worktree)) return
  void repo.switchRepository(worktree.path)
}

function onCardEnter(worktree: Worktree): void {
  ui.setHighlightedWorktreePath?.(worktree.path)
}

function onCardLeave(worktree: Worktree): void {
  if (sameRepoPath(ui.highlightedWorktreePath, worktree.path)) {
    ui.setHighlightedWorktreePath?.(null)
  }
}

async function openInEditor(path: string): Promise<void> {
  try {
    await openPathInExternalEditor(path, ui.externalEditorPreset, ui.externalEditorCustomPath)
  } catch (err) {
    toast.push(err instanceof Error ? err.message : String(err), 'error')
  }
}

async function openInExplorer(path: string): Promise<void> {
  try {
    await openPathInFileExplorer(path)
  } catch (err) {
    toast.push(err instanceof Error ? err.message : String(err), 'error')
  }
}

function worktreeMenu(worktree: Worktree): MenuItem[] {
  const items: MenuItem[] = [
    {
      label: label('branches.worktrees.openInEditor', 'Open in Editor'),
      icon: Code2,
      onSelect: () => void openInEditor(worktree.path),
    },
    {
      label: translate('branches.worktrees.reveal'),
      icon: FolderOpen,
      onSelect: () => void repo.runAction({ kind: 'reveal-in-finder', target: worktree.path }),
    },
  ]
  if (!worktree.isMain) {
    items.push(
      { separator: true },
      {
        label: translate('branches.worktrees.remove'),
        icon: Trash2,
        danger: true,
        onSelect: () => void repo.removeWorktree(worktree.path),
      },
    )
    if (worktree.branch && worktree.branch !== 'detached HEAD' && worktree.branch !== 'bare') {
      items.push({
        label: translate('branches.worktrees.removeAndDeleteBranch'),
        icon: Trash2,
        danger: true,
        onSelect: () => void repo.removeWorktreeAndDeleteBranch(worktree.path, worktree.branch),
      })
    }
  }
  return items
}

onUnmounted(() => {
  if (ui.highlightedWorktreePath) {
    ui.setHighlightedWorktreePath?.(null)
  }
})
</script>

<template>
  <div class="flex flex-col gap-1.5 px-2 py-1">
    <ContextMenu
      v-for="worktree in repo.worktrees"
      :key="worktree.id"
      :items="worktreeMenu(worktree)"
    >
      <div
        role="button"
        tabindex="0"
        class="group/wt focus-ring relative flex cursor-pointer flex-col gap-1.5 rounded-[10px] border p-2.5 text-start transition-all duration-150 ease-out"
        :class="
          isActiveWorktree(worktree)
            ? 'border-[var(--color-accent)]'
            : 'border-[var(--color-border-strong)] bg-[var(--color-panel-raised)] shadow-[var(--shadow-card)] hover:border-[var(--color-accent)]/45'
        "
        :style="
          isActiveWorktree(worktree)
            ? {
                backgroundColor: 'color-mix(in srgb, var(--color-accent) 8%, var(--color-panel-raised))',
              }
            : undefined
        "
        :aria-current="isActiveWorktree(worktree) ? 'true' : undefined"
        @click="onCardClick(worktree)"
        @keydown.enter.prevent="onCardClick(worktree)"
        @keydown.space.prevent="onCardClick(worktree)"
        @mouseenter="onCardEnter(worktree)"
        @mouseleave="onCardLeave(worktree)"
      >
        <!-- Row 1: Name + Main Tag + Quick Action Buttons -->
        <div class="flex min-w-0 items-center gap-1.5">
          <Home
            v-if="!isLinkedWorktree(worktree.path, repo.worktrees)"
            :size="13"
            class="shrink-0"
            :class="isActiveWorktree(worktree) ? 'text-[var(--color-accent)]' : 'text-[var(--color-fg-muted)]'"
          />
          <TreePine
            v-else
            :size="13"
            class="shrink-0"
            :class="isActiveWorktree(worktree) ? 'text-[var(--color-accent)]' : 'text-[var(--color-fg-muted)]'"
          />
          <span
            class="min-w-0 truncate text-[12.5px] font-semibold text-[var(--color-fg)]"
            :title="worktreeBasename(worktree.path)"
          >
            {{ worktreeBasename(worktree.path) }}
          </span>
          <span
            v-if="worktree.isMain"
            class="inline-flex shrink-0 items-center rounded-full px-1.5 py-[1px] text-[10px] font-medium leading-tight text-[var(--color-accent)]"
            :style="{
              backgroundColor: 'var(--color-accent-soft)',
              border: '1px solid color-mix(in srgb, var(--color-accent) 25%, transparent)',
            }"
          >
            {{ label('branches.worktrees.main', 'Main') }}
          </span>

          <div class="ms-auto flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              class="focus-ring flex h-6 w-6 items-center justify-center rounded-md text-[var(--color-fg-muted)] transition-colors duration-150 hover:bg-[var(--color-hover)] hover:text-[var(--color-accent)]"
              :title="label('branches.worktrees.openInEditor', 'Open in Editor')"
              :aria-label="label('branches.worktrees.openInEditor', 'Open in Editor')"
              @click.stop="openInEditor(worktree.path)"
              @dblclick.stop
            >
              <Code2 :size="13" />
            </button>
            <button
              type="button"
              class="focus-ring flex h-6 w-6 items-center justify-center rounded-md text-[var(--color-fg-muted)] transition-colors duration-150 hover:bg-[var(--color-hover)] hover:text-[var(--color-accent)]"
              :title="label('branches.worktrees.openInExplorer', 'Open in File Explorer')"
              :aria-label="label('branches.worktrees.openInExplorer', 'Open in File Explorer')"
              @click.stop="openInExplorer(worktree.path)"
              @dblclick.stop
            >
              <FolderOpen :size="13" />
            </button>
          </div>
        </div>

        <!-- Row 2: Associated Branch Pill + Workspace Status -->
        <div class="flex min-w-0 items-center justify-between gap-1.5">
          <span
            v-if="worktree.branch"
            class="inline-flex min-w-0 max-w-full items-center gap-1 rounded-[6px] border border-[var(--color-border-strong)] bg-[var(--color-app)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--color-fg)]"
            :title="worktree.branch"
          >
            <GitBranch
              :size="10"
              class="shrink-0"
              :style="{ color: branchDotColor(worktree.branch) }"
            />
            <span class="truncate">{{ worktree.branch }}</span>
          </span>

          <span
            v-if="changeCountFor(worktree) === 0"
            class="ms-auto inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[var(--color-success)]"
            :title="label('branches.worktrees.clean', 'Clean')"
          >
            <span class="h-1.5 w-1.5 rounded-full bg-[var(--color-success)]" aria-hidden="true" />
            <span>{{ label('branches.worktrees.clean', 'Clean') }}</span>
          </span>
          <span
            v-else
            class="ms-auto inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-[1px] text-[10.5px] font-semibold text-[var(--color-warning)]"
            :style="{
              backgroundColor: 'var(--color-warning-soft)',
              border: '1px solid color-mix(in srgb, var(--color-warning) 35%, transparent)',
            }"
            :title="changesLabel(changeCountFor(worktree))"
          >
            <span class="h-1.5 w-1.5 rounded-full bg-[var(--color-warning)]" aria-hidden="true" />
            <span>{{ changesLabel(changeCountFor(worktree)) }}</span>
          </span>
        </div>

        <!-- Row 3: Shortened path with full path tooltip -->
        <div
          class="truncate font-mono text-[10.5px] text-[var(--color-fg-subtle)]"
          :title="worktree.path"
        >
          {{ shortenPath(worktree.path) }}
        </div>
      </div>
    </ContextMenu>
  </div>
</template>
