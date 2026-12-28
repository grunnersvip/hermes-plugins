/**
 * OpenRouter Credits — statusbar chip: icon + remaining credit balance.
 * Colors: below $5 orange, below $2 red; default theme color otherwise.
 * Talks to its Python backend via _ctx.rest('/credits') → /api/plugins/openrouter-credits/credits.
 * Polls every 60s; click to refresh now.
 */

import { cn, haptic, Tip, useQuery } from '@hermes/plugin-sdk'
import { jsx, jsxs } from 'react/jsx-runtime'

const ID = 'openrouter-credits'
const POLL_MS = 60_000

function OpenRouterIcon({ className }) {
  return jsx('svg', {
    viewBox: '0 0 24 24',
    width: '1em',
    height: '1em',
    fill: 'currentColor',
    fillRule: 'evenodd',
    style: { flex: 'none', lineHeight: 1 },
    className,
    dangerouslySetInnerHTML: { __html: '<title>OpenRouter</title><path d="M18.654 3.87a5.087 5.087 0 110 10.174L23.7 19.09c.64.641.187 1.737-.72 1.737H8.48a8.479 8.479 0 010-16.958h10.175zM8.479 7.26a5.087 5.087 0 100 10.176 5.087 5.087 0 000-10.175z"/>' }
  })
}

function colorFor(remaining) {
  if (typeof remaining !== 'number') return null
  if (remaining < 2) return '#e05656'   // red
  if (remaining < 5) return '#e5913c'   // orange
  return null                            // default theme color
}

function amountLabel(v) {
  return typeof v === 'number' ? `$${v.toFixed(2)}` : '—'
}

function Chip() {
  const { data, error, refetch } = useQuery({
    queryKey: ['openrouter-credits'],
    queryFn: () => _ctx.rest('/credits'),
    refetchInterval: POLL_MS,
    retry: 1
  })

  const remaining = data?.remaining
  const color = colorFor(remaining)
  const tip = error
    ? `OpenRouter credits unavailable: ${error.message || error}`
    : data
      ? `OpenRouter — $${data.total.toFixed(2)} purchased · $${data.used.toFixed(2)} used · $${remaining.toFixed(2)} remaining — click to refresh`
      : 'OpenRouter credits — loading'

  return jsx(Tip, {
    label: tip,
    children: jsx('button', {
      className: cn(
        'inline-flex h-full items-center gap-1.5 px-1.5 text-[0.6875rem] transition-colors',
        'text-(--ui-text-tertiary) hover:bg-(--chrome-action-hover) hover:text-foreground'
      ),
      type: 'button',
      onClick: () => {
        haptic('tap')
        void refetch()
      },
      children: jsxs('span', {
        className: 'inline-flex items-center gap-1',
        children: [
          jsx(OpenRouterIcon, {}),
          jsx('span', { style: color ? { color } : undefined, children: amountLabel(remaining) })
        ]
      })
    })
  })
}

let _ctx = null
export default {
  id: ID, // must match the folder name
  name: 'OpenRouter Credits',
  register(pluginCtx) {
    _ctx = pluginCtx
    pluginCtx.register({
      id: 'chip',
      area: 'statusBar.right',
      order: 131,
      render: () => jsx(Chip, {})
    })
  }
}
