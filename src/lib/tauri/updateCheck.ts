import type { AvailableUpdate, UpdateCheckSource } from './updater'

/**
 * Built-in auto-updater is disabled in Sora; keep exported signatures as clean
 * no-ops so menu/startup callers do not make network requests.
 */
export async function runUpdateCheck(_source: UpdateCheckSource): Promise<void> {
  return
}

export async function installUpdate(_update: AvailableUpdate): Promise<void> {
  return
}
