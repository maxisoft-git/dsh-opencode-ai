import { describe, expect, it, vi } from 'vitest'
import { SIDEBAR_TAB_ID, SIDEBAR_TAB_KIND, registerSidebarTab } from '../src/client/sidebar.ts'

interface Registration {
  readonly kind: 'tab' | 'slot'
  readonly spec: Record<string, unknown>
}

function harness(options: {
  failTabRegistration?: boolean
  openTabs?: readonly Record<string, unknown>[]
  close?: (id: string) => void
} = {}) {
  const registrations: Registration[] = []
  const disposed: string[] = []
  const closed: string[] = []
  const slots = {
    inject: (name: string, setup: () => unknown) => {
      expect(typeof name).toBe('string')
      return setup()
    },
    register: (spec: Record<string, unknown>, component: unknown) => {
      expect(typeof component).toBe('function')
      registrations.push({ kind: 'slot', spec })
      return () => { disposed.push(`slot:${String(spec.key)}`) }
    },
  }
  const sidebarRightTabs = {
    register: (spec: Record<string, unknown>) => {
      if (options.failTabRegistration === true) throw new Error('kind collision')
      registrations.push({ kind: 'tab', spec })
      return () => { disposed.push('tab') }
    },
  }
  const sidebarRight = {
    openTabs: { getSnapshot: () => options.openTabs ?? [] },
    close: (id: string) => { closed.push(id); options.close?.(id) },
  }
  const scope = {
    slots,
    sidebarRightTabs,
    get: (name: string) => name === 'sidebarRight' ? sidebarRight : undefined,
    inject: (deps: string[], setup: (s: typeof scope) => unknown) => {
      expect(deps).toEqual(['sidebarRightTabs'])
      const result = setup(scope)
      return { dispose: () => { if (typeof result === 'function') result() } }
    },
  }
  const ctx = {
    inject: (deps: string[], setup: (s: typeof scope) => unknown) => scope.inject(deps, setup),
    get: scope.get,
  }
  return { ctx, registrations, disposed, closed }
}

const noProps = () => ({}) as never
const t = (key: string) => key

describe('registerSidebarTab', () => {
  it('registers the tab type, its body and its chip under one key', () => {
    const h = harness()
    registerSidebarTab(h.ctx as never, noProps, t, 'settings.opencode-ai')
    expect(h.registrations.map(entry => entry.kind)).toEqual(['tab', 'slot', 'slot'])
    const [type, body, title] = h.registrations
    expect(type!.spec).toMatchObject({ id: SIDEBAR_TAB_ID, kind: SIDEBAR_TAB_KIND })
    expect((type!.spec.title as () => string)()).toBe('panelTab')
    const guide = type!.spec.guide as readonly Record<string, unknown>[]
    expect(guide).toHaveLength(1)
    expect(guide[0]).toMatchObject({ id: SIDEBAR_TAB_ID, order: 30 })
    expect((guide[0]!.title as () => string)()).toBe('panelTab')
    expect((guide[0]!.description as () => string)()).toBe('usageTitle')
    expect(typeof guide[0]!.icon).toBe('function')
    expect(body!.spec).toMatchObject({ name: 'sidebar.right.pane.tab', key: SIDEBAR_TAB_ID, locale: 'settings.opencode-ai' })
    expect(title!.spec).toMatchObject({ name: 'sidebar.right.pane.tab.title', key: SIDEBAR_TAB_ID })
  })

  it('withdraws every registration when disposed', () => {
    const h = harness()
    const dispose = registerSidebarTab(h.ctx as never, noProps, t, 'ns')
    dispose()
    expect(h.disposed).toHaveLength(3)
    expect(h.disposed).toContain('tab')
    expect(h.disposed).toContain(`slot:${SIDEBAR_TAB_ID}`)
  })

  it('rolls back a partially applied registration when the kind is refused', () => {
    const h = harness({ failTabRegistration: true })
    const dispose = registerSidebarTab(h.ctx as never, noProps, t, 'ns')
    expect(h.disposed).toEqual([])
    expect(h.registrations).toEqual([])
    expect(() => dispose()).not.toThrow()
  })

  it('closes only its own tabs on disposal', () => {
    const h = harness({
      openTabs: [
        { tabId: 'a', kind: SIDEBAR_TAB_KIND },
        { tabId: 'b', kind: 'dsh-context' },
        { tabId: 'c', kind: SIDEBAR_TAB_KIND },
        { kind: SIDEBAR_TAB_KIND },
      ],
    })
    registerSidebarTab(h.ctx as never, noProps, t, 'ns')()
    expect(h.closed).toEqual(['a', 'c'])
  })

  it('survives a sidebar that refuses a close', () => {
    const h = harness({
      openTabs: [{ tabId: 'a', kind: SIDEBAR_TAB_KIND }],
      close: () => { throw new Error('already gone') },
    })
    expect(() => registerSidebarTab(h.ctx as never, noProps, t, 'ns')()).not.toThrow()
  })

  it('does nothing when the tab registry is absent', () => {
    const h = harness()
    const scope = { slots: h.ctx as never, get: () => undefined }
    registerSidebarTab({ inject: (_d: string[], setup: (s: unknown) => unknown) => setup(scope) } as never, noProps, t, 'ns')
    expect(h.registrations).toEqual([])
  })

  it('keeps working when the sidebar controller is unavailable at teardown', () => {
    const h = harness({ openTabs: [{ tabId: 'a', kind: SIDEBAR_TAB_KIND }] })
    const scope = {
      slots: { inject: (_n: string, setup: () => unknown) => setup(), register: () => () => {} },
      sidebarRightTabs: { register: () => () => {} },
      get: () => undefined,
    }
    registerSidebarTab({ inject: (_d: string[], setup: (s: unknown) => unknown) => setup(scope) } as never, noProps, t, 'ns')
    expect(h.closed).toEqual([])
  })
})
