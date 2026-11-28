// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { Page, PageGlyph } from '../src/client/page/Page.tsx'
import { PAGE_ID, PAGE_ORDER, registerPage } from '../src/client/page/register.ts'
import { createConfigForm, translator } from './support/client.tsx'
import type { AnalyticsReport, GoModelCatalog, GoUsage } from '../src/contracts.ts'

afterEach(() => { cleanup() })

const usage = (): GoUsage => ({
  rolling: { status: 'ok', percent: 10, resetsAt: new Date(Date.now() + 3_600_000).toISOString() },
  weekly: { status: 'ok', percent: 20, resetsAt: new Date(Date.now() + 86_400_000).toISOString() },
  monthly: { status: 'ok', percent: 30, resetsAt: new Date(Date.now() + 7 * 86_400_000).toISOString() },
})

const catalog = (): GoModelCatalog => ({ stale: false, models: [{ id: 'm-one', name: 'Model One' }] })

const totals = {
  requests: '3', inputTokens: '30', outputTokens: '20', cacheReadTokens: '0', cacheWrite5mTokens: '0',
  cacheWrite1hTokens: '0', cacheWriteTokens: '0', tokens: '50', costMicroCents: '0',
}

const report = (): AnalyticsReport => ({
  accountRef: 'K', source: 'gateway', generatedAt: Date.now(), period: '7d',
  range: { from: 0, to: 0 }, timeZone: 'UTC', totals,
  byModel: [{ ...totals, provider: 'opencode-go', model: 'm-one' }],
  byDay: [{ ...totals, day: '2026-11-10' }],
})

function props() {
  const form = createConfigForm({} as never)
  form.publish({ status: 'ready', writable: true, value: {} as never, base: {} as never, user: {} })
  return {
    settings: form.form,
    form,
    readUsage: async () => usage(),
    readModels: async () => catalog(),
    readAnalytics: async () => report(),
    exportAnalytics: async () => ({ filename: 'usage.csv', csv: 'a\n' }),
    t: translator('en') as unknown as (key: string) => string,
    getLocale: () => 'en',
  }
}

describe('page surface', () => {
  it('renders every section on one wide page', async () => {
    render(<Page {...props()} />)
    expect(screen.getByRole('heading', { level: 1, name: 'OpenCode' })).toBeTruthy()
    expect(await screen.findByText('10%')).toBeTruthy()
    expect(await screen.findByText('Model One')).toBeTruthy()
    expect(screen.getByText('Daily activity')).toBeTruthy()
    expect(screen.getByText('Go gateway URL')).toBeTruthy()
  })

  it('renders the entry glyph at the requested size', () => {
    const { container } = render(<PageGlyph size={20} />)
    expect(container.querySelector('svg')?.getAttribute('width')).toBe('20')
  })

  it('registers the page and its sidebar entry together', () => {
    const registrations: Array<Record<string, unknown>> = []
    const disposed: string[] = []
    const slots = {
      inject: (_name: string, setup: () => unknown) => setup(),
      register: (spec: Record<string, unknown>, component: unknown) => {
        expect(typeof component).toBe('function')
        registrations.push(spec)
        return () => { disposed.push(String(spec.name)) }
      },
    }
    const dispose = registerPage({ slots } as never, () => props() as never, () => 'OpenCode', 'settings.opencode-ai')
    expect(registrations.map(spec => spec.name)).toEqual(['main', 'sidebar.panellist'])
    expect(registrations[0]).toMatchObject({ key: PAGE_ID, locale: 'settings.opencode-ai' })
    expect(registrations[1]).toMatchObject({ id: PAGE_ID, order: PAGE_ORDER, locale: 'settings.opencode-ai' })
    expect((registrations[1]!.label as () => string)()).toBe('OpenCode')
    dispose()
    expect(disposed).toEqual(['main', 'sidebar.panellist'])
  })

  it('stays inert without a slot service', () => {
    const factory = vi.fn()
    const dispose = registerPage({} as never, () => props() as never, () => 'OpenCode', 'ns')
    expect(factory).not.toHaveBeenCalled()
    expect(() => dispose()).not.toThrow()
  })

  it('rolls back when the page seat is refused', () => {
    const disposed: string[] = []
    const slots = {
      inject: (name: string, setup: () => unknown) => {
        if (name === 'main') throw new Error('occupied')
        return setup()
      },
      register: (spec: Record<string, unknown>) => () => { disposed.push(String(spec.name)) },
    }
    const dispose = registerPage({ slots } as never, () => props() as never, () => 'OpenCode', 'ns')
    expect(disposed).toEqual([])
    expect(() => dispose()).not.toThrow()
  })
})
