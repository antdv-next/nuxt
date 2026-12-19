import { extractStyle } from '@antdv-next/cssinjs'

/**
 * Portable server plugin: it imports nothing from `nitropack` / `nitro`, so the
 * same file runs as
 *
 * - a Nuxt renderer plugin (Nuxt 5+, registered through `addRendererPlugin`),
 *   called with the renderer's `{ hooks }`;
 * - a Nitro plugin (Nuxt 4), called with the Nitro app, whose `hooks` are the
 *   ones the renderer calls.
 *
 * Both call `render:html` with the HTML context and the request event.
 */
interface RenderHTMLContext {
  head: string[]
}

interface RenderHTMLExtra {
  event: { context: Record<string, unknown> }
  streaming?: boolean
}

interface RendererPluginContext {
  hooks: {
    hook: (name: 'render:html', handler: (html: RenderHTMLContext, extra: RenderHTMLExtra) => void) => unknown
  }
}

export default function antdvCssInJsRenderer({ hooks }: RendererPluginContext) {
  hooks.hook('render:html', (html, { event }) => {
    const cache = event.context.__antdvCssInJsCache as Parameters<typeof extractStyle>[0] | undefined
    if (cache) {
      try {
        const style = extractStyle(cache)
        if (style) {
          html.head.unshift(style)
        }
      }
      catch (error) {
        console.error('[antdv-next/nuxt] Failed to extract CSS-in-JS styles:', error)
      }
    }
  })
}
