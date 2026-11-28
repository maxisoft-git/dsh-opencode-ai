/**
 * Right-sidebar tab registration.
 *
 * Three calls make the tab exist: the tab-type registry entry (which also feeds
 * the sidebar guide), the docked pane body, and the chip that names it. All of
 * them are Cordis effects, so the tab disappears exactly when the plugin does.
 */
import type { Context } from '@deepseek-ai/cordis'
import { SidebarGlyph, SidebarPanel, makeSidebarTitle, type SidebarPanelProps } from './SidebarPanel.tsx'

/** Tab identity in the dock; also the key both slots register under. */
export const SIDEBAR_TAB_ID = 'opencode-ai'

/** Kind used by `sidebarRight.openTab`; kept equal to the id so one token serves both. */
export const SIDEBAR_TAB_KIND = 'opencode-ai'

/** Where the tab sits in the sidebar guide relative to other providers. */
const GUIDE_ORDER = 30

interface SlotsFace {
  inject(name: string, setup: () => unknown): unknown
  register(spec: Record<string, unknown>, component: (props: never) => unknown): unknown
}

interface TabsFace {
  register(definition: Record<string, unknown>): unknown
}

type Dispose = () => void

function disposerOf(value: unknown): Dispose | undefined {
  return typeof value === 'function' ? value as Dispose : undefined
}

/**
 * Register the panel for one plugin mount. Returns a disposer that withdraws the
 * type and both slots, and also closes the tabs this plugin opened, so unloading
 * leaves no dead tab behind in a session's saved layout.
 */
export function registerSidebarTab(
  ctx: Context,
  props: () => Omit<SidebarPanelProps, 'useTabInfo'>,
  t: (key: string) => string,
  localeNamespace: string,
): Dispose {
  const owned: Dispose[] = []
  const fiber = (ctx as unknown as {
    inject: (deps: string[], setup: (scope: SidebarScope) => unknown) => unknown
  }).inject(['sidebarRightTabs'], (scope: SidebarScope) => {
      const tabs = scope.sidebarRightTabs
      const slots = scope.slots
      if (tabs === undefined || slots === undefined) return undefined
      try {
        const typeHandle = disposerOf(tabs.register({
          id: SIDEBAR_TAB_ID,
          kind: SIDEBAR_TAB_KIND,
          title: () => t('panelTab'),
          guide: [{
            id: SIDEBAR_TAB_ID,
            order: GUIDE_ORDER,
            title: () => t('panelTab'),
            description: () => t('usageTitle'),
            icon: SidebarGlyph,
          }],
        }))
        if (typeHandle !== undefined) owned.push(typeHandle)

        const bodyHandle = disposerOf(slots.inject('sidebar.right.pane.tab', () => slots.register(
          { name: 'sidebar.right.pane.tab', key: SIDEBAR_TAB_ID, locale: localeNamespace },
          panelProps => SidebarPanel({ ...props(), ...(panelProps as { useTabInfo?: SidebarPanelProps['useTabInfo'] }) }),
        )))
        if (bodyHandle !== undefined) owned.push(bodyHandle)

        const titleHandle = disposerOf(slots.inject('sidebar.right.pane.tab.title', () => slots.register(
          { name: 'sidebar.right.pane.tab.title', key: SIDEBAR_TAB_ID },
          makeSidebarTitle(t),
        )))
        if (titleHandle !== undefined) owned.push(titleHandle)
      } catch {
        for (const dispose of owned.splice(0)) dispose()
        return undefined
      }
      return () => {
        for (const dispose of owned.splice(0)) dispose()
        closeOwnTabs(scope)
      }
    })
  const handle = fiber as { dispose?: () => unknown } | undefined
  return () => {
    for (const dispose of owned.splice(0)) dispose()
    void handle?.dispose?.()
  }
}

/** Close only this plugin's tabs, and only when the service exposes the close face. */
/** The injected scope: the client context plus the services this module needs. */
interface SidebarScope {
  readonly slots?: SlotsFace
  readonly sidebarRightTabs?: TabsFace
  get?: (name: string) => unknown
}

function closeOwnTabs(scope: SidebarScope): void {
  const face = scope.get?.('sidebarRight') as {
    openTabs?: { getSnapshot?: () => readonly { sessionId?: string, tabId?: string, kind?: string }[] }
    close?: (tabId: string) => void
  } | undefined
  if (face?.openTabs?.getSnapshot === undefined || typeof face.close !== 'function') return
  let open: readonly { tabId?: string, kind?: string }[] = []
  try {
    open = face.openTabs.getSnapshot() ?? []
  } catch {
    return
  }
  for (const tab of open) {
    if (tab.kind !== SIDEBAR_TAB_KIND || typeof tab.tabId !== 'string') continue
    try {
      face.close(tab.tabId)
    } catch {
      // A tab that already closed between the snapshot and the call is not an error.
    }
  }
}
