// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { SidebarPanel } from '../src/client/SidebarPanel.tsx'
import { createConfigForm, translator } from './support/client.tsx'
import type { AnalyticsReport, GoModelCatalog, GoUsage } from '../src/contracts.ts'

afterEach(() => { cleanup() })

const usage = (): GoUsage => ({
  rolling: { status: 'ok', percent: 10, resetsAt: new Date(Date.now() + 3_600_000).toISOString() },
  weekly: { status: 'ok', percent: 20, resetsAt: new Date(Date.now() + 86_400_000).toISOString() },
  monthly: { status: 'ok', percent: 30, resetsAt: new Date(Date.now() + 7 * 86_400_000).toISOString() },
})

const catalog = (): GoModelCatalog => ({
  stale: false,
  models: [
    { id: 'deepseek-v4.1-flash', name: 'DeepSeek V4.1 Flash' },
    { id: 'free-model', name: 'Free Model', source: 'free' },
    { id: 'broken-model', name: 'Broken', configurationMissing: true },
  ],
})

const totals = {
  requests: '12', inputTokens: '100', outputTokens: '50', cacheReadTokens: '10', cacheWrite5mTokens: '0',
  cacheWrite1hTokens: '0', cacheWriteTokens: '0', tokens: '160', costMicroCents: '120000000',
}

const report = (): AnalyticsReport => ({
  accountRef: 'WORK_KEY',
  source: 'gateway',
  generatedAt: Date.now(),
  period: '7d',
  range: { from: Date.now() - 7 * 86_400_000, to: Date.now() },
  timeZone: 'UTC',
  totals,
  byModel: [{ ...totals, provider: 'opencode-go', model: 'deepseek-v4.1-flash' }],
  byDay: [
    { ...totals, day: '2026-11-09' },
    { ...totals, day: '2026-11-10', tokens: '320' },
  ],
})

function harness(options: {
  value?: Record<string, unknown>
  readModels?: () => Promise<GoModelCatalog>
  readAnalytics?: () => Promise<AnalyticsReport>
  exportAnalytics?: () => Promise<{ filename: string, csv: string }>
} = {}) {
  const form = createConfigForm(options.value as never)
  if (options.value === undefined) {
    form.publish({ status: 'ready', writable: true, value: {} as never, base: {} as never, user: {} })
  }
  return {
    settings: form.form,
    form,
    readUsage: async () => usage(),
    readModels: options.readModels ?? (async () => catalog()),
    readAnalytics: options.readAnalytics ?? (async () => report()),
    exportAnalytics: options.exportAnalytics ?? (async () => ({ filename: 'usage.csv', csv: 'a,b\n1,2\n' })),
    t: translator('en') as unknown as (key: string) => string,
    getLocale: () => 'en',
    useTabInfo: () => ({ tab: { visible: true } }),
  }
}

const openSection = async (name: string): Promise<void> => {
  fireEvent.click(screen.getByRole('tab', { name }))
  await act(async () => { await Promise.resolve() })
}

describe('panel shell', () => {
  it('offers every section and starts on quota', async () => {
    render(<SidebarPanel {...harness()} />)
    const tabs = screen.getAllByRole('tab').map(tab => tab.textContent)
    expect(tabs).toEqual(['Quota', 'Models', 'History', 'Settings'])
    expect(screen.getByRole('tab', { name: 'Quota' }).getAttribute('aria-selected')).toBe('true')
    await screen.findByText('10%')
  })
})

describe('models section', () => {
  it('lists the catalog with per-model switches and a Free badge', async () => {
    render(<SidebarPanel {...harness()} />)
    await openSection('Models')
    expect(await screen.findByText('DeepSeek V4.1 Flash')).toBeTruthy()
    expect(screen.getByText('Free').textContent).toBe('Free')
    const toggles = screen.getAllByRole('switch')
    expect(toggles).toHaveLength(3)
    expect(toggles[0]!.getAttribute('aria-checked')).toBe('true')
  })

  it('writes a model switch into the visibility map', async () => {
    const p = harness({ value: { modelVisibility: { 'deepseek-v4.1-flash': true } } })
    render(<SidebarPanel {...p} />)
    await openSection('Models')
    const row = (await screen.findByText('DeepSeek V4.1 Flash')).closest('li')!
    fireEvent.click(row.querySelector('[role="switch"]')!)
    await act(async () => { await Promise.resolve() })
    expect(p.form.set).toHaveBeenCalledWith('modelVisibility', { 'deepseek-v4.1-flash': false })
  })

  it('filters by name and keeps a disabled model inert', async () => {
    render(<SidebarPanel {...harness()} />)
    await openSection('Models')
    await screen.findByText('DeepSeek V4.1 Flash')
    fireEvent.change(screen.getByRole('searchbox', { name: 'Filter models' }), { target: { value: 'free' } })
    expect(screen.getByText('Free Model')).toBeTruthy()
    expect(screen.queryByText('DeepSeek V4.1 Flash')).toBeNull()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'broken' } })
    const broken = screen.getByText('Broken').closest('li')!
    expect((broken.querySelector('[role="switch"]') as HTMLButtonElement).disabled).toBe(true)
  })

  it('reports an unavailable catalog without throwing', async () => {
    render(<SidebarPanel {...harness({ readModels: async () => { throw new Error('catalog down') } })} />)
    await openSection('Models')
    expect(screen.getByRole('alert').textContent).toContain('catalog down')
  })
})

describe('history section', () => {
  it('shows totals, daily bars and the ranking', async () => {
    render(<SidebarPanel {...harness()} />)
    await openSection('History')
    expect(await screen.findByText('12')).toBeTruthy()
    expect(screen.getAllByText('160').length).toBeGreaterThan(0)
    expect(screen.getByText('Daily activity')).toBeTruthy()
    expect(screen.getByText('Model distribution')).toBeTruthy()
    expect(screen.getByText('11-10')).toBeTruthy()
  })

  it('exports the current range as CSV', async () => {
    const exportAnalytics = vi.fn(async () => ({ filename: 'usage.csv', csv: 'a,b\n' }))
    render(<SidebarPanel {...harness({ exportAnalytics })} />)
    await openSection('History')
    fireEvent.click(await screen.findByRole('button', { name: 'Export CSV' }))
    await act(async () => { await Promise.resolve() })
    expect(exportAnalytics).toHaveBeenCalledTimes(1)
    expect(exportAnalytics.mock.calls[0]![0]).toMatchObject({ range: '7d' })
  })

  it('switches the range and refetches', async () => {
    const readAnalytics = vi.fn(async () => report())
    render(<SidebarPanel {...harness({ readAnalytics })} />)
    await openSection('History')
    await screen.findByText('12')
    fireEvent.click(screen.getByRole('button', { name: '30 days' }))
    await act(async () => { await Promise.resolve() })
    expect(readAnalytics.mock.calls.at(-1)![0]).toMatchObject({ range: '30d' })
  })

  it('explains an empty range', async () => {
    render(<SidebarPanel {...harness({ readAnalytics: async () => ({ ...report(), byDay: [], byModel: [] }) })} />)
    await openSection('History')
    expect(await screen.findByText('No recorded usage in this range.')).toBeTruthy()
  })
})

describe('settings section', () => {
  it('commits the gateway URL on blur and the Free switch on click', async () => {
    const p = harness({ value: { baseURL: 'https://opencode.ai/inference/go/v1', freeEnabled: false } })
    render(<SidebarPanel {...p} />)
    await openSection('Settings')
    const url = screen.getByDisplayValue('https://opencode.ai/inference/go/v1')
    fireEvent.change(url, { target: { value: 'https://relay.example/v1' } })
    fireEvent.blur(url)
    await act(async () => { await Promise.resolve() })
    expect(p.form.set).toHaveBeenCalledWith('baseURL', 'https://relay.example/v1')

    const free = screen.getAllByRole('switch')[0]!
    fireEvent.click(free)
    await act(async () => { await Promise.resolve() })
    expect(p.form.set).toHaveBeenCalledWith('freeEnabled', true)
  })

  it('writes the usage display and theme choices', async () => {
    const p = harness({ value: { usageDisplay: 'off', appearanceTheme: 'native' } })
    render(<SidebarPanel {...p} />)
    await openSection('Settings')
    fireEvent.click(screen.getByRole('button', { name: 'Always' }))
    await act(async () => { await Promise.resolve() })
    expect(p.form.set).toHaveBeenCalledWith('usageDisplay', 'always')
    fireEvent.click(screen.getByRole('button', { name: 'Classic' }))
    await act(async () => { await Promise.resolve() })
    expect(p.form.set).toHaveBeenCalledWith('appearanceTheme', 'classic')
  })

  it('keeps every control inert on a read-only profile', async () => {
    const p = harness({ value: { baseURL: 'https://opencode.ai/inference/go/v1' } })
    p.form.publish({ writable: false })
    render(<SidebarPanel {...p} />)
    await openSection('Settings')
    expect((screen.getByDisplayValue('https://opencode.ai/inference/go/v1') as HTMLInputElement).disabled).toBe(true)
    expect((screen.getAllByRole('switch')[0] as HTMLButtonElement).disabled).toBe(true)
  })
})
