/** Quota overview: the active account's three windows, the roster and failover. */
import css from '../SidebarPanel.module.css'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import {
  accountRefOf,
  accountsOf,
  type GoAccount,
  type GoUsage,
  type UsageWindow,
} from '../../contracts.ts'
import { formatDateTime } from '../presentation.ts'
import type { PanelSectionProps, TabInfo } from './types.ts'

const WINDOWS = ['rolling', 'weekly', 'monthly'] as const
const DEFAULT_REFRESH_MINUTES = 1

/** Bars turn amber near the limit and red once the window is exhausted. */
function levelOf(window: UsageWindow): string {
  if (window.status === 'rate-limited' || window.percent >= 100) return css.limited
  return window.percent >= 80 ? css.high : ''
}

/** Relative countdown; the absolute stamp stays available as the title. */
export function remainingText(window: UsageWindow, t: (key: string) => string, now: number): string {
  const target = Date.parse(window.resetsAt)
  if (!Number.isFinite(target)) return t('usageResets')
  const ms = target - now
  if (ms <= 0) return t('usageResetDue')
  const minutes = Math.ceil(ms / 60_000)
  if (minutes < 60) return t('usageResetMinutes').replace('{minutes}', String(minutes))
  const hours = Math.ceil(minutes / 60)
  if (hours < 48) return t('usageResetHours').replace('{hours}', String(hours))
  return t('usageResetDays').replace('{days}', String(Math.ceil(hours / 24)))
}

interface Failure {
  message: string
  retainPrevious: boolean
}

function failureOf(error: unknown, t: (key: string) => string): Failure {
  const record = error as { message?: unknown; details?: { retainPrevious?: unknown } } | null
  return {
    message: typeof record?.message === 'string' ? record.message : t('usageUnavailable'),
    retainPrevious: record?.details?.retainPrevious === true,
  }
}

export function QuotaSection(props: PanelSectionProps) {
  const { settings, readUsage, selectAccount, t, getLocale, useTabInfo, wide } = props
  const readSettings = useCallback(() => settings.getSnapshot(), [settings])
  const subscribeSettings = useCallback((listener: () => void) => settings.subscribe(listener), [settings])
  const config = useSyncExternalStore(subscribeSettings, readSettings, readSettings)
  const info = (useTabInfo as (() => TabInfo) | undefined)?.()
  const visible = info?.tab?.visible ?? true

  const [usage, setUsage] = useState<GoUsage | undefined>(undefined)
  const [failure, setFailure] = useState<Failure | undefined>(undefined)
  const [stale, setStale] = useState(false)
  const [updatedAt, setUpdatedAt] = useState<number | undefined>(undefined)
  const [now, setNow] = useState(() => Date.now())
  const [pending, setPending] = useState<string | undefined>(undefined)
  const [writeError, setWriteError] = useState<string | undefined>(undefined)
  const alive = useRef(true)

  const value = config.value ?? {}
  const accounts = useMemo(() => accountsOf(value), [value])
  const rosterSize = Array.isArray(value.accounts) ? value.accounts.length : 0
  const activeRef = accountRefOf(value)
  const account = accounts.find(entry => entry.apiKeyEnv === activeRef)
  const writable = config.writable && config.status === 'ready'
  const autoSwitch = value.autoSwitch === true

  const load = useCallback(async (): Promise<void> => {
    try {
      const next = await readUsage()
      if (!alive.current) return
      setUsage(next)
      setFailure(undefined)
      setStale(false)
      setUpdatedAt(Date.now())
    } catch (error: unknown) {
      if (!alive.current) return
      const next = failureOf(error, t)
      setFailure(next)
      setStale(next.retainPrevious)
      if (!next.retainPrevious) setUsage(undefined)
    }
  }, [readUsage, t])

  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])

  const refreshMinutes = typeof value.refreshMinutes === 'number' ? value.refreshMinutes : DEFAULT_REFRESH_MINUTES

  useEffect(() => {
    if (!visible) return undefined
    void load()
    const timer = setInterval(() => { void load() }, Math.max(1, refreshMinutes) * 60_000)
    return () => { clearInterval(timer) }
  }, [visible, refreshMinutes, load])

  useEffect(() => {
    const timer = setInterval(() => { setNow(Date.now()) }, 30_000)
    return () => { clearInterval(timer) }
  }, [])

  const switchTo = async (entry: GoAccount): Promise<void> => {
    if (selectAccount === undefined || pending !== undefined) return
    setPending(entry.apiKeyEnv)
    setWriteError(undefined)
    try {
      const accepted = await selectAccount(entry.apiKeyEnv)
      if (!accepted) setWriteError(t('accountSwitchFailed'))
      else await load()
    } catch {
      setWriteError(t('accountSwitchFailed'))
    } finally {
      if (alive.current) setPending(undefined)
    }
  }

  const toggleAutoSwitch = async (next: boolean): Promise<void> => {
    if (pending !== undefined) return
    setPending('autoSwitch')
    setWriteError(undefined)
    try {
      const accepted = await settings.set('autoSwitch', next)
      if (!accepted) setWriteError(t('accountSwitchFailed'))
    } catch {
      setWriteError(t('accountSwitchFailed'))
    } finally {
      if (alive.current) setPending(undefined)
    }
  }

  const locale = getLocale?.()

  return <div className={[css.stack, wide === true ? css.stackWide : ''].join(' ')} data-oc-panel="quota">
    <header className={css.head}>
      <div className={css.headText}>
        <span className={css.eyebrow}>{t('usageTitle')}</span>
        <span className={css.account} title={account?.name ?? t('usageTitle')}>
          {account?.name ?? t('accountsSummaryEmpty')}
        </span>
      </div>
      <button type="button" className={css.iconButton} onClick={() => { void load() }} aria-label={t('panelRefresh')}>
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
          <path d="M13 8a5 5 0 1 1-1.6-3.7M13 3v3.4H9.6" />
        </svg>
      </button>
    </header>

    <section className={css.card} aria-busy={usage === undefined && failure === undefined}>
      {WINDOWS.map(key => {
        const window = usage?.[key]
        return <div className={css.window} key={key}>
          <div className={css.row}>
            <span className={css.winLabel}>{t(`usage_${key}`)}</span>
            <strong className={css.percent}>{window === undefined ? '—' : `${window.percent}%`}</strong>
          </div>
          <div className={css.track} role="meter" aria-label={t(`usage_${key}`)}
            aria-valuemin={0} aria-valuemax={100}
            aria-valuenow={window === undefined ? 0 : Math.min(100, Math.round(window.percent))}>
            <div className={[css.fill, window === undefined ? '' : levelOf(window)].join(' ')}
              style={{ width: `${window === undefined ? 0 : Math.min(100, window.percent)}%` }} />
          </div>
          <div className={css.row}>
            <span className={css.reset} title={window === undefined ? undefined : formatDateTime(window.resetsAt, locale)}>
              {window === undefined ? '' : remainingText(window, t, now)}
            </span>
            {window?.status === 'rate-limited' ? <span className={css.limitedText}>{t('usageLimited')}</span> : null}
          </div>
        </div>
      })}
      {failure !== undefined ? <p className={css.error} role="alert">
        {failure.message}{stale ? ` · ${t('usageStaleShort')}` : ''}
      </p> : null}
    </section>

    {rosterSize > 1
      ? <section className={css.card} aria-label={t('accountsTitle')}>
        <div className={css.cardHead}>
          <span className={css.cardTitle}>{t('accountsTitle')}</span>
          <span className={css.count}>{accounts.length}</span>
        </div>
        <ul className={css.list}>
          {accounts.map(entry => <AccountRow
            key={entry.id}
            account={entry}
            current={entry.apiKeyEnv === activeRef}
            pending={pending === entry.apiKeyEnv}
            disabled={!writable || pending !== undefined}
            label={t('accountSwitchAction')}
            currentLabel={t('accountPreferredTag')}
            onSelect={() => { void switchTo(entry) }}
          />)}
        </ul>
        <button
          type="button"
          role="switch"
          aria-checked={autoSwitch}
          className={css.toggle}
          disabled={!writable || pending !== undefined}
          onClick={() => { void toggleAutoSwitch(!autoSwitch) }}
        >
          <span className={[css.toggleTrack, autoSwitch ? css.toggleOn : ''].join(' ')} aria-hidden="true">
            <span className={css.toggleKnob} />
          </span>
          <span className={css.toggleLabel}>{t('accountAutoSwitch')}</span>
        </button>
      </section>
      : null}

    <footer className={css.foot}>
      {writeError !== undefined ? <span className={css.error} role="alert">{writeError}</span> : null}
      {usage?.lastSwitch !== undefined
        ? <span className={css.switch}>{t('sidebarNextAccount')}: {usage.lastSwitch.toRef}</span>
        : null}
      <span className={css.updated}>
        {updatedAt === undefined ? t('usageLoading') : formatDateTime(updatedAt, locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
      </span>
    </footer>
  </div>
}

function AccountRow(props: {
  account: GoAccount
  current: boolean
  pending: boolean
  disabled: boolean
  label: string
  currentLabel: string
  onSelect: () => void
}) {
  const { account, current, pending, disabled, label, currentLabel, onSelect } = props
  return <li className={[css.accountRow, current ? css.accountCurrent : ''].join(' ')}>
    <span className={css.accountName} title={account.name}>{account.name}</span>
    {current
      ? <span className={css.badge}>{currentLabel}</span>
      : <button type="button" className={css.rowAction} disabled={disabled} onClick={onSelect}>
        {pending ? '…' : label}
      </button>}
  </li>
}
