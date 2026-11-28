/** Model catalog: what the picker offers, per-model switches and provenance. */
import css from '../SidebarPanel.module.css'
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { isModelEnabled, modelSettingsKey, type GoModel, type GoModelCatalog } from '../../contracts.ts'
import type { PanelSectionProps } from './types.ts'

export function ModelsSection(props: PanelSectionProps) {
  const { settings, readModels, t, getLocale, wide } = props
  const readSettings = useCallback(() => settings.getSnapshot(), [settings])
  const subscribeSettings = useCallback((listener: () => void) => settings.subscribe(listener), [settings])
  const config = useSyncExternalStore(subscribeSettings, readSettings, readSettings)
  const [catalog, setCatalog] = useState<GoModelCatalog | undefined>(undefined)
  const [failure, setFailure] = useState<string | undefined>(undefined)
  const [query, setQuery] = useState('')
  const [pending, setPending] = useState<string | undefined>(undefined)
  const [writeError, setWriteError] = useState<string | undefined>(undefined)

  const load = useCallback(async (): Promise<void> => {
    if (readModels === undefined) return
    try {
      setCatalog(await readModels())
      setFailure(undefined)
    } catch (error: unknown) {
      setFailure(error instanceof Error ? error.message : t('modelsUnavailable'))
    }
  }, [readModels, t])

  useEffect(() => {
    void load()
    const timer = setInterval(() => { void load() }, 5 * 60_000)
    return () => { clearInterval(timer) }
  }, [load])

  const value = config.value ?? {}
  const visibility = value.modelVisibility ?? {}
  const writable = config.writable && config.status === 'ready'
  const models = catalog?.models ?? []

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (needle === '') return models
    return models.filter(model => model.id.toLowerCase().includes(needle)
      || (model.name ?? '').toLowerCase().includes(needle))
  }, [models, query])

  const enabledCount = models.filter(model => isModelEnabled(model, visibility)).length

  const toggle = async (model: GoModel): Promise<void> => {
    const key = modelSettingsKey(model)
    if (pending !== undefined) return
    setPending(key)
    setWriteError(undefined)
    try {
      const accepted = await settings.set('modelVisibility', { ...visibility, [key]: !isModelEnabled(model, visibility) })
      if (!accepted) setWriteError(t('modelsWriteFailed'))
    } catch {
      setWriteError(t('modelsWriteFailed'))
    } finally {
      setPending(undefined)
    }
  }

  return <div className={[css.stack, wide === true ? css.stackWide : ''].join(' ')} data-oc-panel="models">
    <header className={css.head}>
      <div className={css.headText}>
        <span className={css.eyebrow}>{t('modelsTitle')}</span>
        <span className={css.account}>
          {models.length === 0 ? t('modelsLoading') : t('modelsAvailability').replace('{total}', String(models.length)).replace('{ready}', String(enabledCount))}
        </span>
      </div>
      <button type="button" className={css.iconButton} onClick={() => { void load() }} aria-label={t('modelsRefresh')}>
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
          <path d="M13 8a5 5 0 1 1-1.6-3.7M13 3v3.4H9.6" />
        </svg>
      </button>
    </header>

    <input
      className={css.search}
      type="search"
      value={query}
      placeholder={t('modelsSearch')}
      aria-label={t('modelsSearch')}
      onChange={event => { setQuery(event.target.value) }}
    />

    {failure !== undefined ? <p className={css.error} role="alert">{failure}</p> : null}
    {writeError !== undefined ? <p className={css.error} role="alert">{writeError}</p> : null}
    {catalog?.stale === true ? <p className={css.note}>{t('modelsStale')}</p> : null}

    <ul className={css.list} aria-label={t('modelsTitle')}>
      {filtered.map(model => {
        const enabled = isModelEnabled(model, visibility)
        const key = modelSettingsKey(model)
        return <li className={[css.modelRow, model.configurationMissing ? css.modelBlocked : ''].join(' ')} key={key}>
          <span className={css.modelText}>
            <span className={css.modelName} title={model.name ?? model.id}>{model.name ?? model.id}</span>
            <span className={css.modelMeta}>
              {model.source === 'free' ? <span className={css.badgeFree}>{t('modelsFreeBadge')}</span> : null}
              <span className={css.modelId}>{model.id}</span>
            </span>
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label={t('modelsVisibleToggle').replace('{model}', model.name ?? model.id)}
            className={[css.toggleTrack, enabled ? css.toggleOn : ''].join(' ')}
            disabled={!writable || model.configurationMissing === true || pending !== undefined}
            onClick={() => { void toggle(model) }}
          >
            <span className={css.toggleKnob} />
          </button>
        </li>
      })}
    </ul>
    {filtered.length === 0 && models.length > 0 ? <p className={css.note}>{t('modelsNoMatch')}</p> : null}
    <footer className={css.foot}>
      <span className={css.updated}>{getLocale?.() === undefined ? '' : t('modelsHint')}</span>
    </footer>
  </div>
}
