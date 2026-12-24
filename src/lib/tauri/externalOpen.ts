import { isTauri } from '../backend'
import { defaultInvoke, type InvokeFn } from './invoke'

export type ExternalEditorPreset = 'vscode' | 'cursor' | 'custom'

export async function openPathInExternalEditor(
  path: string,
  preset: ExternalEditorPreset,
  customPath?: string,
  invoker: InvokeFn = defaultInvoke,
): Promise<void> {
  if (!isTauri()) return
  const trimmedCustom = customPath?.trim()
  await invoker('open_in_external_editor', {
    path,
    editorPreset: preset,
    customPath: trimmedCustom ? trimmedCustom : undefined,
  })
}

export async function openPathInFileExplorer(
  path: string,
  invoker: InvokeFn = defaultInvoke,
): Promise<void> {
  if (!isTauri()) return
  await invoker('open_in_file_explorer', { path })
}
