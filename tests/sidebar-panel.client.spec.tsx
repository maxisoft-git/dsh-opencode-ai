// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { SidebarPanel, makeSidebarTitle, remainingText } from '../src/client/SidebarPanel.tsx'
import { createConfigForm, translator } from './support/client.tsx'
import type { GoUsage } from '../src/contracts.ts'

afterEach(() => { cleanup(); vi.useRealTimers() })

const iso = (msFromNow: number): string => new Date(Date.now() + msFromNow).toISOString()

function usage(overrides: Partial<GoUsage> = {}): GoUsage {
  return {
    rolling: { status: 'ok', percent: 62, resetsAt: iso(2 * 3_600_000) },
    weekly: { status: 'ok', percent: 38, resetsAt: iso(3 * 24 * 3_600_000) },
    monthly: { status: 'ok', percent: 21, resetsAt: iso(12 * 24 * 3_600_000) },
    ...overrides,
  }
}

function props(options: {
  value?: Record<string, unknown>
  readUsage?: () => Promise<GoUsage>
  visible?: boolean
} = {}) {
  const form = createConfigForm(options.value as never)
  if (options.value === undefined) form.publish({ status: 'ready', writable: true, value: {} as never, base: {} as never, user: {} })
  return {
    settings: form.form,
    form,
    readUsage: options.readUsage ?? (async () => usage()),
    t: translator('en') as unknown as (key: string) => string,
    getLocale: () => 'en',
    useTabInfo: () => ({ tab: { visible: options.visible ?? true } }),
  }
}

describe('remainingText', () => {
  const t = (key: string) => ({
    usageResetMinutes: 'resets in {minutes} min',
    usageResetHours: 'resets in {hours} h',
    usageResetDays: 'resets in {days} d',
    usageResetDue: 'resets now',
    usageResets: 'Resets',
  })[key] ?? key

  it('counts down in minutes, hours and days', () => {
    const now = Date.parse('2026-01-01T00:00:00Z')
    expect(remainingText({ status: 'ok', percent: 1, resetsAt: '2026-01-01T00:30:00Z' }, t, now)).toBe('resets in 30 min')
    expect(remainingText({ status: 'ok', percent: 1, resetsAt: '2026-01-01T05:00:00Z' }, t, now)).toBe('resets in 5 h')
    expect(remainingText({ status: 'ok', percent: 1, resetsAt: '2026-01-04T00:00:00Z' }, t, now)).toBe('resets in 3 d')
    expect(remainingText({ status: 'ok', percent: 1, resetsAt: '2025-12-31T23:00:00Z' }, t, now)).toBe('resets now')
  })

  it('falls back to the label for an unparseable stamp', () => {
    expect(remainingText({ status: 'ok', percent: 1, resetsAt: 'not-a-date' }, t, Date.now())).toBe('Resets')
  })
})

describe('SidebarPanel', () => {
  it('shows every quota window with its percentage', async () => {
    const p = props()
    render(<SidebarPanel {...p} />)
    await screen.findByText('62%')
    expect(screen.getByText('38%')).toBeTruthy()
    expect(screen.getByText('21%')).toBeTruthy()
    expect(screen.getByText('5 hours')).toBeTruthy()
    expect(screen.getByText('Weekly')).toBeTruthy()
    expect(screen.getByText('Monthly')).toBeTruthy()
  })

  it('names the active account in the header and lists the roster', async () => {
    const p = props({
      value: {
        apiKeyEnv: 'WORK_KEY',
        accounts: [
          { id: 'a'.repeat(32), name: 'work-main', apiKeyEnv: 'WORK_KEY' },
          { id: 'b'.repeat(32), name: 'fallback', apiKeyEnv: 'OTHER_KEY' },
        ],
      },
    })
    render(<SidebarPanel {...p} />)
    expect(await screen.findAllByText('work-main')).toHaveLength(2)
    expect(screen.getByText('fallback')).toBeTruthy()
    expect(screen.getByText('Current')).toBeTruthy()
  })

  it('switches the active account through the row action', async () => {
    const selectAccount = vi.fn(async () => true)
    const p = props({
      value: {
        apiKeyEnv: 'WORK_KEY',
        accounts: [
          { id: 'a'.repeat(32), name: 'work-main', apiKeyEnv: 'WORK_KEY' },
          { id: 'b'.repeat(32), name: 'fallback', apiKeyEnv: 'OTHER_KEY' },
        ],
      },
    })
    render(<SidebarPanel {...p} selectAccount={selectAccount} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Switch' }))
    await act(async () => { await Promise.resolve() })
    expect(selectAccount).toHaveBeenCalledWith('OTHER_KEY')
  })

  it('reports a refused account switch', async () => {
    const selectAccount = vi.fn(async () => false)
    const p = props({
      value: {
        apiKeyEnv: 'WORK_KEY',
        accounts: [
          { id: 'a'.repeat(32), name: 'work-main', apiKeyEnv: 'WORK_KEY' },
          { id: 'b'.repeat(32), name: 'fallback', apiKeyEnv: 'OTHER_KEY' },
        ],
      },
    })
    render(<SidebarPanel {...p} selectAccount={selectAccount} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Switch' }))
    await act(async () => { await Promise.resolve() })
    expect(screen.getByRole('alert').textContent).toContain('Could not switch account')
  })

  it('writes the auto-failover switch through the settings form', async () => {
    const p = props({
      value: {
        accounts: [
          { id: 'a'.repeat(32), name: 'work-main', apiKeyEnv: 'WORK_KEY' },
          { id: 'b'.repeat(32), name: 'fallback', apiKeyEnv: 'OTHER_KEY' },
        ],
      },
    })
    render(<SidebarPanel {...p} />)
    const toggle = await screen.findByRole('switch')
    expect(toggle.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(toggle)
    await act(async () => { await Promise.resolve() })
    expect(p.form.set).toHaveBeenCalledWith('autoSwitch', true)
  })

  it('keeps account controls inert on a read-only profile', async () => {
    const p = props({
      value: {
        accounts: [
          { id: 'a'.repeat(32), name: 'work-main', apiKeyEnv: 'WORK_KEY' },
          { id: 'b'.repeat(32), name: 'fallback', apiKeyEnv: 'OTHER_KEY' },
        ],
      },
    })
    p.form.publish({ writable: false })
    render(<SidebarPanel {...p} />)
    expect((await screen.findByRole('switch') as HTMLButtonElement).disabled).toBe(true)
    const actions = screen.getAllByRole('button', { name: 'Switch' }) as HTMLButtonElement[]
    expect(actions.length).toBeGreaterThan(0)
    expect(actions.every(action => action.disabled)).toBe(true)
  })

  it('hides the roster for a single account', async () => {
    const p = props({ value: { accounts: [{ id: 'a'.repeat(32), name: 'solo', apiKeyEnv: 'WORK_KEY' }] } })
    render(<SidebarPanel {...p} />)
    await screen.findByText('62%')
    expect(screen.queryByRole('switch')).toBeNull()
    expect(screen.queryByText('Accounts')).toBeNull()
  })

  it('marks a rate-limited window', async () => {
    const p = props({ readUsage: async () => usage({ monthly: { status: 'rate-limited', percent: 100, resetsAt: iso(3_600_000) } }) })
    render(<SidebarPanel {...p} />)
    await screen.findByText('62%')
    expect(screen.getByText('Limit reached')).toBeTruthy()
  })

  it('re-reads on the refresh control', async () => {
    const readUsage = vi.fn(async () => usage())
    render(<SidebarPanel {...props({ readUsage })} />)
    await screen.findByText('62%')
    expect(readUsage).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Refresh quota' }))
    await act(async () => { await Promise.resolve() })
    expect(readUsage).toHaveBeenCalledTimes(2)
  })

  it('keeps the last numbers and flags them when a refresh fails retryably', async () => {
    let fail = false
    const readUsage = vi.fn(async () => {
      if (fail) throw Object.assign(new Error('usage unavailable'), { details: { retainPrevious: true } })
      return usage()
    })
    render(<SidebarPanel {...props({ readUsage })} />)
    await screen.findByText('62%')
    fail = true
    fireEvent.click(screen.getByRole('button', { name: 'Refresh quota' }))
    await act(async () => { await Promise.resolve() })
    expect(screen.getByText(/usage unavailable · Last data/)).toBeTruthy()
    expect(screen.getByText('62%')).toBeTruthy()
  })

  it('clears the numbers when the failure is not retryable', async () => {
    const readUsage = vi.fn(async () => { throw new Error('no key') })
    render(<SidebarPanel {...props({ readUsage })} />)
    await act(async () => { await Promise.resolve() })
    expect(screen.getByRole('alert').textContent).toContain('no key')
    expect(screen.queryByText('62%')).toBeNull()
    expect(screen.getAllByText('—')).toHaveLength(3)
  })

  it('does not poll while the tab is hidden', async () => {
    const readUsage = vi.fn(async () => usage())
    render(<SidebarPanel {...props({ readUsage, visible: false })} />)
    await act(async () => { await Promise.resolve() })
    expect(readUsage).not.toHaveBeenCalled()
  })

  it('polls on the configured interval only while visible', async () => {
    vi.useFakeTimers()
    const readUsage = vi.fn(async () => usage())
    const p = props({ readUsage, value: { refreshMinutes: 2 } })
    const view = render(<SidebarPanel {...p} />)
    await act(async () => { await Promise.resolve() })
    expect(readUsage).toHaveBeenCalledTimes(1)
    await act(async () => { vi.advanceTimersByTime(2 * 60_000); await Promise.resolve() })
    expect(readUsage).toHaveBeenCalledTimes(2)
    view.unmount()
    await act(async () => { vi.advanceTimersByTime(10 * 60_000); await Promise.resolve() })
    expect(readUsage).toHaveBeenCalledTimes(2)
  })
})

describe('sidebar chip', () => {
  it('renders the localized tab name with a glyph', () => {
    const Title = makeSidebarTitle(() => 'OpenCode')
    render(<Title />)
    expect(screen.getByText('OpenCode')).toBeTruthy()
    expect(document.querySelector('svg')).toBeTruthy()
  })
})
