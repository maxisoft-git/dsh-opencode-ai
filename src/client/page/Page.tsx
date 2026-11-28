/** Full-page surface: the same sections as the docked panel, laid out for a wide viewport. */
import css from '../SidebarPanel.module.css'
import { themeStyle, useGoThemeTokens } from '../presentation.ts'
import { QuotaSection } from '../panel/QuotaSection.tsx'
import { ModelsSection } from '../panel/ModelsSection.tsx'
import { HistorySection } from '../panel/HistorySection.tsx'
import { SettingsSection } from '../panel/SettingsSection.tsx'
import type { PanelSectionProps } from '../panel/types.ts'

export type PageProps = Omit<PanelSectionProps, 'wide' | 'useTabInfo'>

export function Page(props: PageProps) {
  const tokens = useGoThemeTokens()
  const style = themeStyle(tokens)
  const t = props.t as unknown as (key: string) => string
  const wide: PanelSectionProps = { ...props, wide: true }

  return <div className={css.page} style={style} data-oc-page="opencode-ai">
    <header className={css.pageHead}>
      <h1 className={css.pageTitle}>{t('pageTitle')}</h1>
      <p className={css.pageSubtitle}>{t('pageSubtitle')}</p>
    </header>
    <div className={css.pageGrid}>
      <QuotaSection {...wide} />
      <HistorySection {...wide} />
      <ModelsSection {...wide} />
      <SettingsSection {...wide} />
    </div>
  </div>
}

/** The left-sidebar list entry glyph; the shell owns the button and its label. */
export function PageGlyph(props: { size?: number }) {
  const size = typeof props.size === 'number' ? props.size : 16
  return <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
    <path d="M2.5 12.5V7M6.5 12.5V3.5M10.5 12.5V9M13.5 12.5V5.5" />
  </svg>
}
