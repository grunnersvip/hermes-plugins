/**
 * Nous Credits — statusbar chip: icon + remaining Portal credit balance.
 * Data: Python backend via _ctx.rest('/credits') → /api/plugins/nous-credits/credits.
 * Colors: below $5 orange, below $2 red; default theme color otherwise.
 * Polls every 60s; click to refresh now.
 */

import { cn, haptic, Tip, useQuery } from '@hermes/plugin-sdk'
import { jsx, jsxs } from 'react/jsx-runtime'

const ID = 'nous-credits'
const POLL_MS = 60_000

function NousIcon({ className }) {
  return jsx('svg', {
    viewBox: '0 0 24 24',
    width: '1em',
    height: '1em',
    fill: 'currentColor',
    style: { flex: 'none', lineHeight: 1 },
    className,
    dangerouslySetInnerHTML: { __html: '<title>Nous</title><path d="M12 2a10 10 0 100 20 10 10 0 000-20zm0 2.4a7.6 7.6 0 110 15.2 7.6 7.6 0 010-15.2zM12 7a5 5 0 100 10 5 5 0 000-10z"/>' }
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
    queryKey: ['nous-credits'],
    queryFn: () => _ctx.rest('/credits'),
    refetchInterval: POLL_MS,
    retry: 1
  })

  const remaining = data?.remaining
  const color = colorFor(remaining)
  const tip = error
    ? `Nous credits unavailable: ${error.message || error}`
    : data
      ? `Nous — ${data.monthly != null ? `$${data.monthly.toFixed(2)}/mo · ` : ''}$${remaining.toFixed(2)} remaining${data.purchased != null ? ` (top-up $${data.purchased.toFixed(2)})` : ''} — click to refresh`
      : 'Nous credits — loading'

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
          jsx(NousIcon, {}),
          jsx('span', { style: color ? { color } : undefined, children: amountLabel(remaining) })
        ]
      })
    })
  })
}

let _ctx = null
export default {
  id: ID, // must match the folder name
  name: 'Nous Credits',
  register(pluginCtx) {
    _ctx = pluginCtx
    pluginCtx.register({
      id: 'chip',
      area: 'statusBar.right',
      order: 132,
      render: () => jsx(Chip, {})
    })
  }
}
