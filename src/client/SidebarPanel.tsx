/** Right-sidebar shell: the panel's sections over one shared theme and one tab identity. */
import css from './SidebarPanel.module.css'
import { useState } from 'react'
import type { UsagePillProps } from './UsagePill.tsx'
import { themeStyle, useGoThemeTokens } from './presentation.ts'
import { QuotaSection } from './panel/QuotaSection.tsx'
import { ModelsSection } from './panel/ModelsSection.tsx'
import { HistorySection } from './panel/HistorySection.tsx'
import { SettingsSection } from './panel/SettingsSection.tsx'
import type { PanelSection, PanelSectionProps, TabInfo } from './panel/types.ts'

export type { TabInfo } from './panel/types.ts'
export { remainingText } from './panel/QuotaSection.tsx'

export type SidebarPanelProps = Omit<UsagePillProps, 'directory'> & {
  /** Injected by the dock framework into every `sidebar.right.pane.tab` body. */
  useTabInfo?: () => TabInfo
  /** Catalog reader, passed only where the models remote is mounted. */
  readModels?: PanelSectionProps['readModels']
}

const SECTIONS: readonly PanelSection[] = ['quota', 'models', 'history', 'settings']
const SECTION_KEYS: Record<PanelSection, string> = {
  quota: 'panelSectionQuota',
  models: 'panelSectionModels',
  history: 'panelSectionHistory',
  settings: 'panelSectionSettings',
}

/** The chosen section survives a tab switch, which remounts this body. */
let lastSection: PanelSection = 'quota'

export function SidebarPanel(props: SidebarPanelProps) {
  const tokens = useGoThemeTokens()
  const style = themeStyle(tokens)
  const [section, setSection] = useState<PanelSection>(lastSection)
  const t = props.t as unknown as (key: string) => string

  const choose = (next: PanelSection): void => {
    lastSection = next
    setSection(next)
  }

  const sectionProps: PanelSectionProps = props

  return <div className={css.root} style={style} data-oc-panel={section}>
    <nav className={css.tabs} role="tablist" aria-label={t('panelTab')}>
      {SECTIONS.map(option => <button
        key={option}
        type="button"
        role="tab"
        aria-selected={section === option}
        className={[css.tab, section === option ? css.tabActive : ''].join(' ')}
        onClick={() => { choose(option) }}
      >{t(SECTION_KEYS[option])}</button>)}
    </nav>

    {section === 'quota' ? <QuotaSection {...sectionProps} /> : null}
    {section === 'models' ? <ModelsSection {...sectionProps} /> : null}
    {section === 'history' ? <HistorySection {...sectionProps} /> : null}
    {section === 'settings' ? <SettingsSection {...sectionProps} /> : null}
  </div>
}

/** The tab chip: a glyph plus the localized name, owned by this plugin. */
export function makeSidebarTitle(t: (key: string) => string) {
  return function SidebarTitle() {
    return <span className={css.title}>
      <svg className={css.titleIcon} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
        <path d="M2.5 12.5V7M6.5 12.5V3.5M10.5 12.5V9M13.5 12.5V5.5" />
      </svg>
      <span className={css.titleText}>{t('panelTab')}</span>
    </span>
  }
}

/** The sidebar guide card: what this tab is for, in one line. */
export function SidebarGlyph() {
  return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
    <path d="M2.5 12.5V7M6.5 12.5V3.5M10.5 12.5V9M13.5 12.5V5.5" />
  </svg>
}
