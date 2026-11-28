/**
 * The full-page surface: a `main` panel plus its left-sidebar list entry.
 *
 * The shell owns the entry's button, label and selected state; this module only
 * registers the panel body and the glyph, so the page disappears with the
 * plugin exactly like the docked tab does.
 */
import type { Context } from '@deepseek-ai/cordis'
import { Page, PageGlyph, type PageProps } from './Page.tsx'

/** Identity shared by the `main` panel and the sidebar list entry. */
export const PAGE_ID = 'opencode-ai'

/** Where the entry sits among the sidebar's other destinations. */
export const PAGE_ORDER = 30

interface SlotsFace {
  inject(name: string, setup: () => unknown): unknown
  register(spec: Record<string, unknown>, component: (props: never) => unknown): unknown
}

type Dispose = () => void

function disposerOf(value: unknown): Dispose | undefined {
  return typeof value === 'function' ? value as Dispose : undefined
}

/** Register both seats; the returned disposer withdraws them together. */
export function registerPage(
  ctx: Context,
  props: () => PageProps,
  t: (key: string) => string,
  localeNamespace: string,
): Dispose {
  const owned: Dispose[] = []
  const slots = (ctx as unknown as { slots?: SlotsFace }).slots
  if (slots === undefined) return () => {}
  try {
    const pageHandle = disposerOf(slots.inject('main', () => slots.register(
      { name: 'main', key: PAGE_ID, locale: localeNamespace },
      () => Page(props()),
    )))
    if (pageHandle !== undefined) owned.push(pageHandle)

    const entryHandle = disposerOf(slots.inject('sidebar.panellist', () => slots.register(
      { name: 'sidebar.panellist', id: PAGE_ID, order: PAGE_ORDER, locale: localeNamespace,
        label: () => t('pageTitle') },
      PageGlyph,
    )))
    if (entryHandle !== undefined) owned.push(entryHandle)
  } catch {
    for (const dispose of owned.splice(0)) dispose()
    return () => {}
  }
  return () => { for (const dispose of owned.splice(0)) dispose() }
}
