<script setup lang="ts">
import { Copy, Folder, FolderGit2, Minus, Pencil, Plus, Square, TreePine, Undo2, X } from '@lucide/vue'
import { storeToRefs } from 'pinia'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import ContextMenu from '@/components/ui/ContextMenu.vue'
import DropdownMenu from '@/components/ui/DropdownMenu.vue'
import IconButton from '@/components/ui/IconButton.vue'
import type { MenuItem } from '@/components/ui/menu'
import AppSettingsMenu from '@/features/settings/AppSettingsMenu.vue'
import { useRepoMenu } from '@/features/toolbar/useRepoMenu'
import ProfileSwitcher from '@/features/profiles/ProfileSwitcher.vue'
import { useProcessingLock } from '@/composables/useProcessingLock'
import { useTrafficLights } from '@/composables/useWindowFullscreen'
import { reopenClosedRepositoryTab } from '@/composables/useRepoActions'
import { isTauri } from '@/lib/backend'
import { formatBindings } from '@/lib/keybindings'
import { sameRepoPath } from '@/lib/git/repoPath'
import { usePromptStore } from '@/stores/prompt'
import { useRepositoryStore } from '@/stores/repository'
import { useRepoTabsStore, type RepoTab } from '@/stores/repoTabs'
import { preloadTabInBackground } from '@/stores/repo/tabPreload'
import { useToastStore } from '@/stores/toast'
import { useUiStore } from '@/stores/ui'

const repo = useRepositoryStore()
const tabsStore = useRepoTabsStore()
const prompt = usePromptStore()
const ui = useUiStore()
const trafficLights = useTrafficLights()
const { lock } = useProcessingLock()
const { t } = useI18n()
const { repoMenu, newTabMenu } = useRepoMenu()
const { tabs, activePath } = storeToRefs(tabsStore)

const isMaximized = ref(false)
let unlistenResized: (() => void) | null = null
let disposed = false

onMounted(async () => {
  if (!isTauri()) return
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window')
    const win = getCurrentWindow()
    const syncMaximized = async (): Promise<void> => {
      if (!disposed) isMaximized.value = await win.isMaximized()
    }
    await syncMaximized()
    const unlisten = await win.onResized(() => {
      void syncMaximized()
    })
    if (disposed) {
      unlisten()
    } else {
      unlistenResized = unlisten
    }
  } catch {
    /* window API unavailable */
  }
})

onBeforeUnmount(() => {
  disposed = true
  unlistenResized?.()
  unlistenResized = null
})

async function minimizeWindow(): Promise<void> {
  if (!isTauri()) return
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window')
    await getCurrentWindow().minimize()
  } catch {
    /* window API unavailable */
  }
}

async function toggleMaximize(): Promise<void> {
  if (!isTauri()) return
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window')
    const win = getCurrentWindow()
    await win.toggleMaximize()
    isMaximized.value = await win.isMaximized()
  } catch {
    /* window API unavailable */
  }
}

async function closeWindow(): Promise<void> {
  if (!isTauri()) return
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window')
    await getCurrentWindow().close()
  } catch {
    /* window API unavailable */
  }
}

const tabsRow = ref<HTMLElement | null>(null)
const draggingPath = ref<string | null>(null)
const dragOrder = ref<RepoTab[] | null>(null)
const displayTabs = computed(() => dragOrder.value ?? tabs.value)
let suppressClick = false
let dragStart: { path: string; x: number; y: number } | null = null

/** Reorder the live preview so the dragged tab follows the pointer. */
function previewOrder(path: string, clientX: number): void {
  const order = dragOrder.value
  const row = tabsRow.value
  if (!order || !row) return

  const dragged = order.find((tab) => tab.path === path)
  if (!dragged) return
  const others = order.filter((tab) => tab.path !== path)

  const rects = new Map<string, DOMRect>()
  for (const el of row.querySelectorAll<HTMLElement>('[data-repo-tab]')) {
    const key = el.dataset.repoTab
    if (key) rects.set(key, el.getBoundingClientRect())
  }

  let insertIndex = others.length
  for (let index = 0; index < others.length; index += 1) {
    const rect = rects.get(others[index].path)
    if (rect && clientX < rect.left + rect.width / 2) {
      insertIndex = index
      break
    }
  }

  if (insertIndex === order.findIndex((tab) => tab.path === path)) return
  const next = [...others]
  next.splice(insertIndex, 0, dragged)
  dragOrder.value = next
}

function autoScroll(clientX: number): void {
  const row = tabsRow.value
  if (!row) return
  const rect = row.getBoundingClientRect()
  const edge = 32
  if (clientX < rect.left + edge) row.scrollLeft -= 12
  else if (clientX > rect.right - edge) row.scrollLeft += 12
}

function onTabMouseDown(path: string, event: MouseEvent): void {
  if (event.button !== 0) return
  if ((event.target as HTMLElement | null)?.closest('[data-tab-close]')) return

  dragStart = { path, x: event.clientX, y: event.clientY }
  document.addEventListener('mousemove', onTabMouseMove)
  document.addEventListener('mouseup', onTabMouseUp)
}

function onTabMouseMove(event: MouseEvent): void {
  const start = dragStart
  if (!start) return

  if (!draggingPath.value) {
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < 5) return
    draggingPath.value = start.path
    dragOrder.value = tabs.value.map((tab) => ({ ...tab }))
    suppressClick = true
    document.body.style.cursor = 'grabbing'
    document.body.style.userSelect = 'none'
  }

  event.preventDefault()
  previewOrder(start.path, event.clientX)
  autoScroll(event.clientX)
}

function onTabMouseUp(): void {
  document.removeEventListener('mousemove', onTabMouseMove)
  document.removeEventListener('mouseup', onTabMouseUp)

  const wasDragging = draggingPath.value != null
  const order = dragOrder.value
  dragStart = null
  draggingPath.value = null
  dragOrder.value = null
  document.body.style.cursor = ''
  document.body.style.userSelect = ''

  if (wasDragging && order) {
    tabsStore.reorderTabs(order.map((tab) => tab.path))
    // Swallow the click browsers emit right after a drag gesture.
    window.setTimeout(() => {
      suppressClick = false
    }, 0)
  }
}

async function switchTo(path: string): Promise<void> {
  try {
    const ok = await repo.switchRepository(path)
    if (!ok) useToastStore().push(t('shell.toasts.couldNotOpen', { path }), 'error')
  } catch (err) {
    console.error('[git-light] switch repository failed:', err)
    useToastStore().push(t('shell.toasts.couldNotOpen', { path }), 'error')
  }
}

async function selectTab(path: string): Promise<void> {
  if (suppressClick) return
  // The tab highlight can run ahead of the store: `setActive`, `cycleTab` and
  // a superseded cold switch all move `activePath` before (or without) the
  // repository's data landing. Comparing against the tab alone would make a
  // click on the highlighted tab a no-op, stranding the previous repository on
  // screen with no way to retry. Only skip when the data is actually here.
  if (path === activePath.value && sameRepoPath(repo.repository?.path, path)) return
  await switchTo(path)
}

/** Drop recents for tabs that were just closed so syncFromRecent won't re-add them. */
async function pruneRecents(paths: string[]): Promise<void> {
  for (const path of paths) await repo.removeRecent(path)
}

function onTabAuxClick(path: string, event: MouseEvent): void {
  // Only the middle mouse button closes a tab. On macOS a trackpad
  // two-finger click reports button 2 here, which must keep the context menu.
  if (event.button !== 1) return
  event.preventDefault()
  void closeTab(path)
}

async function closeTab(path: string, event?: MouseEvent): Promise<void> {
  event?.stopPropagation()
  const wasActive = activePath.value === path
  const nextPath = tabsStore.removeTab(path)
  // Await the recents write before any open: the backend merges recents
  // read-modify-write, and an open landing first would re-add this tab.
  await repo.removeRecent(path)
  if (!wasActive) return
  if (nextPath) {
    await switchTo(nextPath)
  } else {
    await repo.closeRepository()
  }
}

async function closeOtherTabs(tab: RepoTab): Promise<void> {
  const wasActive = activePath.value === tab.path
  const removed = tabsStore.closeOtherTabs(tab.path)
  await pruneRecents(removed)
  if (!wasActive) await switchTo(tab.path)
}

async function closeTabsToRight(tab: RepoTab): Promise<void> {
  const index = tabs.value.findIndex((item) => item.path === tab.path)
  if (index === -1) return

  const closing = tabs.value.slice(index + 1).map((item) => item.path)
  const activeClosed = activePath.value != null && closing.includes(activePath.value)
  const removed = tabsStore.closeTabsToRight(tab.path)
  await pruneRecents(removed)
  if (activeClosed) await switchTo(tab.path)
}

async function aliasTab(tab: RepoTab): Promise<void> {
  const alias = await prompt.prompt({
    title: t('shell.tabs.aliasTitle'),
    message: t('shell.tabs.aliasMessage'),
    placeholder: tab.name,
    defaultValue: tab.alias ?? tab.name,
  })
  if (alias === null) return
  tabsStore.setAlias(tab.path, alias)
}

function tabMenu(tab: RepoTab): MenuItem[] {
  const index = tabs.value.findIndex((item) => item.path === tab.path)
  const hasTabsToRight = index !== -1 && index < tabs.value.length - 1

  const items: MenuItem[] = [
    { label: t('shell.tabs.closeTab'), icon: X, onSelect: () => void closeTab(tab.path) },
    {
      label: t('shell.tabs.closeOthers'),
      icon: X,
      disabled: tabs.value.length <= 1,
      onSelect: () => void closeOtherTabs(tab),
    },
    {
      label: t('shell.tabs.closeToRight'),
      icon: X,
      disabled: !hasTabsToRight,
      onSelect: () => void closeTabsToRight(tab),
    },
    { separator: true },
    { label: t('shell.tabs.alias'), icon: Pencil, onSelect: () => void aliasTab(tab) },
  ]

  if (tab.alias) {
    items.push({
      label: t('shell.tabs.removeAlias'),
      icon: Pencil,
      onSelect: () => tabsStore.setAlias(tab.path, null),
    })
  }

  items.push(
    { separator: true },
    {
      label: t('shell.tabs.reopenClosed'),
      icon: Undo2,
      shortcut: formatBindings(ui.keybindings.reopenClosedTab),
      disabled: tabsStore.closedStack.length === 0,
      onSelect: () => void reopenClosedRepositoryTab(),
    },
  )

  return items
}

function tabLabel(tab: RepoTab): string {
  return tab.alias ?? tab.name
}

/** The tab's checkout is a linked worktree of the repository it represents. */
function isWorktreeTab(tab: RepoTab): boolean {
  return Boolean(tab.repoPath) && !sameRepoPath(tab.repoPath, tab.path)
}
</script>

<template>
  <header
    data-tauri-drag-region
    class="app-drag flex h-10 shrink-0 items-center border-b border-[var(--color-border)] bg-[var(--color-panel)] select-none"
  >
    <!-- Only macOS overlays the traffic lights here; elsewhere (Windows/Linux
         frameless custom titlebar, or fullscreen) just a subtle inset remains. -->
    <div
      data-tauri-drag-region
      class="app-drag shrink-0 self-stretch"
      :class="trafficLights ? 'w-20' : 'w-2'"
      aria-hidden="true"
      @dblclick="toggleMaximize"
    />

    <div v-bind="lock" class="app-no-drag flex min-w-0 items-center gap-1.5 pe-2">
      <DropdownMenu :items="repoMenu" align="start">
        <IconButton :icon="Folder" :label="$t('shell.tabs.management')" />
      </DropdownMenu>

      <div
        ref="tabsRow"
        class="flex min-w-0 items-center gap-1 overflow-x-auto py-1"
        role="tablist"
        :aria-label="$t('shell.tabs.openList')"
      >
        <ContextMenu
          v-for="tab in displayTabs"
          :key="tab.path"
          :items="tabMenu(tab)"
        >
          <button
            type="button"
            role="tab"
            :aria-selected="tab.path === activePath"
            :title="tab.alias ? `${tab.alias} — ${tab.path}` : tab.path"
            :data-repo-tab="tab.path"
            class="app-no-drag focus-ring group relative flex h-7 max-w-[220px] shrink-0 cursor-grab items-center gap-2 rounded-[8px] border px-2.5 text-xs transition-all duration-150 ease-out active:cursor-grabbing"
            :class="[
              tab.path === activePath
                ? 'border-[var(--color-border-strong)] bg-[var(--color-app)] text-[var(--color-fg)] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                : 'border-transparent text-[var(--color-fg-muted)] hover:bg-[var(--color-hover)] hover:text-[var(--color-fg)]',
              draggingPath === tab.path ? 'opacity-60' : '',
            ]"
            @click="selectTab(tab.path)"
            @auxclick="onTabAuxClick(tab.path, $event)"
            @pointerenter="preloadTabInBackground(tab.path)"
            @mousedown="onTabMouseDown(tab.path, $event)"
          >
            <TreePine
              v-if="isWorktreeTab(tab)"
              :size="13"
              class="shrink-0"
              :class="tab.path === activePath ? 'text-[var(--color-accent)]' : 'text-[var(--color-fg-subtle)]'"
            />
            <FolderGit2
              v-else
              :size="13"
              class="shrink-0"
              :class="tab.path === activePath ? 'text-[var(--color-accent)]' : 'text-[var(--color-fg-subtle)]'"
            />
            <span class="truncate font-medium">{{ tabLabel(tab) }}</span>
            <span
              role="button"
              tabindex="-1"
              data-tab-close
              class="app-no-drag focus-ring flex h-4 w-4 shrink-0 items-center justify-center rounded-sm opacity-0 transition-opacity duration-150 group-hover:opacity-100"
              :class="tab.path === activePath ? 'opacity-60 hover:opacity-100' : ''"
              :aria-label="$t('shell.tabs.closeTabAria')"
              @mousedown.stop
              @click="closeTab(tab.path, $event)"
            >
              <X :size="11" />
            </span>
          </button>
        </ContextMenu>

        <DropdownMenu :items="newTabMenu" align="start">
          <button
            type="button"
            class="app-no-drag focus-ring flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] text-[var(--color-fg-subtle)] transition-all duration-150 ease-out hover:bg-[var(--color-hover)] hover:text-[var(--color-fg)]"
            :aria-label="$t('shell.tabs.openAria')"
          >
            <Plus :size="14" />
          </button>
        </DropdownMenu>
      </div>
    </div>

    <div
      data-tauri-drag-region
      class="app-drag min-w-8 flex-1 self-stretch"
      @dblclick="toggleMaximize"
    />

    <div v-bind="lock" class="app-no-drag flex shrink-0 items-center gap-1 px-1.5">
      <ProfileSwitcher />
      <AppSettingsMenu />
    </div>

    <div
      v-if="!trafficLights"
      class="app-no-drag flex h-full shrink-0 items-stretch border-s border-[var(--color-border)]"
    >
      <button
        type="button"
        class="app-no-drag focus-ring flex h-full w-11 items-center justify-center text-[var(--color-fg-muted)] transition-colors duration-150 hover:bg-[var(--color-hover)] hover:text-[var(--color-fg)]"
        aria-label="Minimize"
        title="Minimize"
        @click="minimizeWindow"
      >
        <Minus :size="14" :stroke-width="1.75" aria-hidden="true" />
      </button>
      <button
        type="button"
        class="app-no-drag focus-ring flex h-full w-11 items-center justify-center text-[var(--color-fg-muted)] transition-colors duration-150 hover:bg-[var(--color-hover)] hover:text-[var(--color-fg)]"
        :aria-label="isMaximized ? 'Restore' : 'Maximize'"
        :title="isMaximized ? 'Restore' : 'Maximize'"
        @click="toggleMaximize"
      >
        <Copy v-if="isMaximized" :size="12" :stroke-width="1.75" class="-scale-x-100" aria-hidden="true" />
        <Square v-else :size="12" :stroke-width="1.75" aria-hidden="true" />
      </button>
      <button
        type="button"
        class="app-no-drag focus-ring flex h-full w-11 items-center justify-center text-[var(--color-fg-muted)] transition-colors duration-150 hover:bg-[#F43F5E] hover:text-white"
        aria-label="Close"
        title="Close"
        @click="closeWindow"
      >
        <X :size="14" :stroke-width="1.75" aria-hidden="true" />
      </button>
    </div>
  </header>
</template>
