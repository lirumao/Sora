import {
  customThemeCssVars,
  DEFAULT_CUSTOM_THEME,
  type CustomTheme,
} from '@/lib/customTheme'
import { resolveTheme, themeAppColor, type ThemePreference } from '@/lib/themes'
import { setWindowBackground } from '@/lib/tauri/appBridge'

let systemThemeUnwatch: (() => void) | null = null

function applyCustomTheme(theme: CustomTheme | undefined): void {
  const root = document.documentElement
  if (!theme) {
    for (const name of Object.keys(customThemeCssVars(DEFAULT_CUSTOM_THEME))) {
      root.style.removeProperty(name)
    }
    return
  }
  for (const [name, value] of Object.entries(customThemeCssVars(theme))) {
    root.style.setProperty(name, value)
  }
}

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return false
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  return (r * 299 + g * 587 + b * 114) / 1000 >= 128
}

function applyTheme(preference: ThemePreference, custom?: CustomTheme): void {
  const resolved = resolveTheme(preference)
  const customPalette = resolved === 'custom' ? (custom ?? DEFAULT_CUSTOM_THEME) : undefined
  applyCustomTheme(customPalette)
  document.documentElement.dataset.theme = resolved
  const isLight =
    resolved === 'light' ||
    resolved === 'solarized-light' ||
    (resolved === 'custom' && isLightHex((customPalette ?? DEFAULT_CUSTOM_THEME).app))
  document.documentElement.style.colorScheme = isLight ? 'light' : 'dark'
}

function watchSystemTheme(onChange: () => void): () => void {
  const mq = window.matchMedia('(prefers-color-scheme: dark)')
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}

export function syncThemePreference(
  preference: ThemePreference,
  custom?: CustomTheme,
): void {
  systemThemeUnwatch?.()
  systemThemeUnwatch = null

  applyTheme(preference, custom)

  void setWindowBackground(themeAppColor(preference, custom))

  if (preference === 'system') {
    systemThemeUnwatch = watchSystemTheme(() => {
      applyTheme('system', custom)
      void setWindowBackground(themeAppColor('system', custom))
    })
  }
}
