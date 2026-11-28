/** Official workspace history: ranges, totals, daily bars, model ranking and CSV export. */
import css from '../SidebarPanel.module.css'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import {
  accountRefOf,
  type AnalyticsQuery,
  type AnalyticsRange,
  type AnalyticsReport,
} from '../../contracts.ts'
import { historyMoney, historyNumber } from '../AnalyticsDialog.tsx'
import { formatDateTime } from '../presentation.ts'
import type { PanelSectionProps } from './types.ts'

const RANGES: readonly AnalyticsRange[] = ['today', '7d', '30d', '90d']
const RANGE_KEYS: Record<AnalyticsRange, string> = {
  today: 'analyticsRangeToday',
  '7d': 'analyticsRange7d',
  '30d': 'analyticsRange30d',
  '90d': 'analyticsRange90d',
}

export function HistorySection(props: PanelSectionProps) {
  const { settings, readAnalytics, exportAnalytics, t, getLocale, wide } = props
  const readSettings = useCallback(() => settings.getSnapshot(), [settings])
  const subscribeSettings = useCallback((listener: () => void) => settings.subscribe(listener), [settings])
  const config = useSyncExternalStore(subscribeSettings, readSettings, readSettings)
  const [range, setRange] = useState<AnalyticsRange>('7d')
  const [report, setReport] = useState<AnalyticsReport | undefined>(undefined)
  const [failure, setFailure] = useState<string | undefined>(undefined)
  const [stale, setStale] = useState(false)
  const [loading, setLoading] = useState(false)
  const [exporting, setExporting] = useState(false)
  // A failed refresh keeps the last successful report on screen; the ref avoids
  // re-creating the loader on every report change, which would refetch forever.
  const hasReport = useRef(false)

  const value = config.value ?? {}
  const accountRef = accountRefOf(value)
  const locale = getLocale?.()
  const query = useMemo<AnalyticsQuery>(() => ({ accountRef, range }), [accountRef, range])

  const load = useCallback(async (target: AnalyticsQuery, signal: AbortSignal): Promise<void> => {
    if (readAnalytics === undefined) return
    setLoading(true)
    try {
      const next = await readAnalytics(target, signal)
      if (signal.aborted) return
      hasReport.current = true
      setReport(next)
      setFailure(undefined)
      setStale(false)
    } catch (error: unknown) {
      if (signal.aborted) return
      setFailure(error instanceof Error ? error.message : t('analyticsFailed'))
      setStale(hasReport.current)
    } finally {
      if (!signal.aborted) setLoading(false)
    }
  }, [readAnalytics, t])

  useEffect(() => {
    if (readAnalytics === undefined) return undefined
    const controller = new AbortController()
    void load(query, controller.signal)
    return () => { controller.abort() }
  }, [query, readAnalytics, load])

  const exportCsv = async (): Promise<void> => {
    if (exportAnalytics === undefined || exporting) return
    setExporting(true)
    try {
      const file = await exportAnalytics(query)
      const blob = new Blob([file.csv], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = file.filename
      anchor.click()
      URL.revokeObjectURL(url)
      setFailure(undefined)
    } catch (error: unknown) {
      setFailure(error instanceof Error ? error.message : t('analyticsExportFailed'))
    } finally {
      setExporting(false)
    }
  }

  const totals = report?.totals
  const byDay = report?.byDay ?? []
  const maxTokens = byDay.reduce((max, day) => Math.max(max, Number(day.tokens)), 0)
  const topModels = [...(report?.byModel ?? [])]
    .sort((a, b) => Number(b.tokens) - Number(a.tokens))
    .slice(0, 5)

  return <div className={[css.stack, wide === true ? css.stackWide : ''].join(' ')} data-oc-panel="history">
    <header className={css.head}>
      <div className={css.headText}>
        <span className={css.eyebrow}>{t('analyticsTitle')}</span>
        <span className={css.account}>
          {report === undefined ? t('analyticsSubtitle') : `${t('analyticsRefreshed')} ${formatDateTime(report.generatedAt, locale, { hour: '2-digit', minute: '2-digit' })}`}
        </span>
      </div>
      <button type="button" className={css.iconButton} aria-label={t('analyticsRefresh')}
        onClick={() => { void load(query, new AbortController().signal) }}>
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
          <path d="M13 8a5 5 0 1 1-1.6-3.7M13 3v3.4H9.6" />
        </svg>
      </button>
    </header>

    <div className={css.gran} role="group" aria-label={t('analyticsRange')}>
      {RANGES.map(option => <button
        key={option}
        type="button"
        aria-pressed={range === option}
        className={[css.granButton, range === option ? css.granOn : ''].join(' ')}
        onClick={() => { setRange(option) }}
      >{t(RANGE_KEYS[option])}</button>)}
    </div>

    {readAnalytics === undefined ? <p className={css.note}>{t('analyticsUnavailable')}</p> : null}
    {failure !== undefined ? <p className={css.error} role="alert">{failure}{stale ? ` · ${t('analyticsStale')}` : ''}</p> : null}
    {loading && report === undefined ? <p className={css.note}>{t('analyticsLoading')}</p> : null}
    {report !== undefined && byDay.length === 0 ? <p className={css.note}>{t('analyticsEmpty')}</p> : null}

    {totals !== undefined
      ? <section className={css.kpis} aria-label={t('analyticsTitle')}>
        <div className={css.kpi}><span>{t('analyticsRequests')}</span><strong>{historyNumber(totals.requests, locale)}</strong></div>
        <div className={css.kpi}><span>{t('analyticsTokens')}</span><strong>{historyNumber(totals.tokens, locale, true)}</strong></div>
        <div className={css.kpi}><span>{t('analyticsSpend')}</span><strong>{historyMoney(totals.costMicroCents, locale)}</strong></div>
      </section>
      : null}

    {byDay.length > 0
      ? <section className={css.card} aria-label={t('analyticsByDay')}>
        <div className={css.cardHead}><span className={css.cardTitle}>{t('analyticsByDay')}</span></div>
        <div className={css.bars}>
          {byDay.map(day => <div className={css.barRow} key={day.day}>
            <span className={css.barLabel}>{day.day.slice(5)}</span>
            <span className={css.barTrack}>
              <span className={css.barFill}
                style={{ width: `${maxTokens === 0 ? 0 : Math.max(2, (Number(day.tokens) / maxTokens) * 100)}%` }} />
            </span>
            <span className={css.barValue}>{historyNumber(day.tokens, locale, true)}</span>
          </div>)}
        </div>
      </section>
      : null}

    {topModels.length > 0
      ? <section className={css.card} aria-label={t('analyticsByModel')}>
        <div className={css.cardHead}>
          <span className={css.cardTitle}>{t('analyticsByModel')}</span>
          <button type="button" className={css.rowAction} disabled={exporting} onClick={() => { void exportCsv() }}>
            {exporting ? t('analyticsExporting') : t('analyticsExport')}
          </button>
        </div>
        <ul className={css.list}>
          {topModels.map(row => <li className={css.modelRow} key={`${row.provider}/${row.model}`}>
            <span className={css.modelText}>
              <span className={css.modelName}>{row.model}</span>
              <span className={css.modelMeta}><span className={css.modelId}>{row.provider}</span></span>
            </span>
            <span className={css.modelNumbers}>
              <strong>{historyNumber(row.tokens, locale, true)}</strong>
              <small>{historyMoney(row.costMicroCents, locale)}</small>
            </span>
          </li>)}
        </ul>
      </section>
      : null}
  </div>
}
