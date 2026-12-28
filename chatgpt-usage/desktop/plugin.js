import { cn, haptic, Tip, useQuery } from '@hermes/plugin-sdk'
import { jsx, jsxs } from 'react/jsx-runtime'

const ID = 'chatgpt-usage'

function Chip({ ctx }) {
  const { data, error, isFetching, refetch } = useQuery({
    queryKey: [ID, 'subscription'],
    queryFn: () => ctx.rest('/usage'),
    refetchInterval: 60_000,
    retry: 1,
    staleTime: 15_000
  })
  const label = w => w && Number.isFinite(w.used_percent) ? `${Math.round(w.used_percent)}%` : '—'
  const reset = w => w?.reset_at ? new Date(w.reset_at).toLocaleString() : 'not reported'
  const tip = error
    ? `ChatGPT usage unavailable${data ? ' — displayed values are from the last successful fetch' : ''}. ${error.message || error}. Click to retry.`
    : data
      ? `ChatGPT / Codex${data.plan ? ` · ${data.plan}` : ''} — percentage USED\n5-hour: ${label(data.five_hour)} · resets ${reset(data.five_hour)}\nWeekly: ${label(data.weekly)} · resets ${reset(data.weekly)}\nUpdated ${new Date(data.fetched_at).toLocaleTimeString()} · refreshes every minute · click to refresh`
      : 'ChatGPT subscription usage — loading'
  return jsx(Tip, { label: tip, children: jsxs('button', {
    type: 'button',
    'aria-label': tip,
    'aria-busy': isFetching,
    className: cn('inline-flex h-full items-center gap-1.5 px-1.5 text-[0.6875rem] transition-colors',
      'text-(--ui-text-tertiary) hover:bg-(--chrome-action-hover) hover:text-foreground'),
    style: error ? { opacity: 0.65 } : undefined,
    onClick: () => { haptic('tap'); void refetch() },
    children: [
      jsx('span', { style: { fontWeight: 600 }, children: 'GPT' }),
      jsx('span', { children: `5h ${label(data?.five_hour)}` }),
      jsx('span', { style: { color: 'var(--ui-text-quaternary)' }, children: '·' }),
      jsx('span', { children: `wk ${label(data?.weekly)}` }),
      error ? jsx('span', { children: '!' }) : null
    ]
  }) })
}

export default {
  id: ID,
  name: 'ChatGPT Usage',
  register(ctx) {
    ctx.register({ id: 'chip', area: 'statusBar.right', order: 134,
      render: () => jsx(Chip, { ctx }) })
  }
}
