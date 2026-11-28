/** Endpoint, proxy, channel and presentation settings, plus a link to the full settings page. */
import css from '../SidebarPanel.module.css'
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import type { PanelSectionProps } from './types.ts'

const USAGE_DISPLAY = ['off', 'auto', 'always'] as const
const THEMES = ['native', 'classic'] as const

export function SettingsSection(props: PanelSectionProps) {
  const { settings, t, wide } = props
  const readSettings = useCallback(() => settings.getSnapshot(), [settings])
  const subscribeSettings = useCallback((listener: () => void) => settings.subscribe(listener), [settings])
  const config = useSyncExternalStore(subscribeSettings, readSettings, readSettings)
  const value = config.value ?? {}
  const writable = config.writable && config.status === 'ready'

  const [baseURL, setBaseURL] = useState('')
  const [proxyURL, setProxyURL] = useState('')
  const [pending, setPending] = useState<string | undefined>(undefined)
  const [writeError, setWriteError] = useState<string | undefined>(undefined)

  useEffect(() => {
    setBaseURL(typeof value.baseURL === 'string' ? value.baseURL : '')
    setProxyURL(typeof value.proxyURL === 'string' ? value.proxyURL : '')
  }, [value.baseURL, value.proxyURL])

  const commit = async (field: string, next: unknown): Promise<void> => {
    if (pending !== undefined || !writable) return
    setPending(field)
    setWriteError(undefined)
    try {
      const accepted = await settings.set(field, next)
      if (!accepted) setWriteError(t('settingsWriteFailed'))
    } catch {
      setWriteError(t('settingsWriteFailed'))
    } finally {
      setPending(undefined)
    }
  }

  const usageDisplay = USAGE_DISPLAY.includes(value.usageDisplay as typeof USAGE_DISPLAY[number])
    ? value.usageDisplay as typeof USAGE_DISPLAY[number]
    : 'off'
  const theme = THEMES.includes(value.appearanceTheme as typeof THEMES[number])
    ? value.appearanceTheme as typeof THEMES[number]
    : 'native'

  return <div className={[css.stack, wide === true ? css.stackWide : ''].join(' ')} data-oc-panel="settings">
    <header className={css.head}>
      <div className={css.headText}>
        <span className={css.eyebrow}>{t('settingsTitle')}</span>
        <span className={css.account}>{t('advancedHint')}</span>
      </div>
    </header>

    {writeError !== undefined ? <p className={css.error} role="alert">{writeError}</p> : null}

    <section className={css.card}>
      <label className={css.field}>
        <span className={css.fieldLabel}>{t('baseURLLabel')}</span>
        <input
          className={css.fieldInput}
          type="url"
          inputMode="url"
          spellCheck={false}
          value={baseURL}
          disabled={!writable || pending !== undefined}
          onChange={event => { setBaseURL(event.target.value) }}
          onBlur={() => { if (baseURL !== (value.baseURL ?? '')) void commit('baseURL', baseURL) }}
        />
        <span className={css.fieldHint}>{t('baseURLHint')}</span>
      </label>

      <label className={css.field}>
        <span className={css.fieldLabel}>{t('proxyURLLabel')}</span>
        <input
          className={css.fieldInput}
          type="text"
          spellCheck={false}
          placeholder={t('proxyURLHint')}
          value={proxyURL}
          disabled={!writable || pending !== undefined}
          onChange={event => { setProxyURL(event.target.value) }}
          onBlur={() => { if (proxyURL !== (value.proxyURL ?? '')) void commit('proxyURL', proxyURL) }}
        />
      </label>
    </section>

    <section className={css.card}>
      <button
        type="button"
        role="switch"
        aria-checked={value.freeEnabled === true}
        className={css.toggle}
        disabled={!writable || pending !== undefined}
        onClick={() => { void commit('freeEnabled', value.freeEnabled !== true) }}
      >
        <span className={[css.toggleTrack, value.freeEnabled === true ? css.toggleOn : ''].join(' ')} aria-hidden="true">
          <span className={css.toggleKnob} />
        </span>
        <span className={css.toggleLabel}>{t('freeEnabledLabel')}</span>
      </button>
      <p className={css.note}>{t('freeEnabledHint')}</p>
    </section>

    <section className={css.card}>
      <div className={css.field}>
        <span className={css.fieldLabel}>{t('usageDisplayLabel')}</span>
        <div className={css.gran} role="group" aria-label={t('usageDisplayLabel')}>
          {USAGE_DISPLAY.map(option => <button
            key={option}
            type="button"
            aria-pressed={usageDisplay === option}
            className={[css.granButton, usageDisplay === option ? css.granOn : ''].join(' ')}
            disabled={!writable || pending !== undefined}
            onClick={() => { void commit('usageDisplay', option) }}
          >{t(option === 'off' ? 'usageDisplayOff' : option === 'auto' ? 'usageDisplayAuto' : 'usageDisplayAlways')}</button>)}
        </div>
      </div>

      <div className={css.field}>
        <span className={css.fieldLabel}>{t('appearanceThemeLabel')}</span>
        <div className={css.gran} role="group" aria-label={t('appearanceThemeLabel')}>
          {THEMES.map(option => <button
            key={option}
            type="button"
            aria-pressed={theme === option}
            className={[css.granButton, theme === option ? css.granOn : ''].join(' ')}
            disabled={!writable || pending !== undefined}
            onClick={() => { void commit('appearanceTheme', option) }}
          >{t(option === 'native' ? 'themeNative' : 'themeClassic')}</button>)}
        </div>
      </div>
    </section>

    <footer className={css.foot}>
      <span className={css.updated}>{t('settingsPageHint')}</span>
    </footer>
  </div>
}
