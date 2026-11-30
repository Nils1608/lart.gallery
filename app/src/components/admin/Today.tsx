import type { ServerProps } from 'payload'

import { isTeam } from '@/access/roles'
import { loadTodo, relativeTime } from '@/lib/todo'

import { TodoBoard } from './TodoBoard'

/** Block oben auf der Admin-Startseite: Heute zu tun | Erledigt. Nur fürs Team. */
export default async function Today({ payload, user }: ServerProps) {
  if (!isTeam(user ?? null)) return null
  const now = new Date()
  const v = await loadTodo(payload, now)
  return (
    <TodoBoard
      todo={v.todo.map((t) => ({
        ...t,
        when: `seit ${relativeTime(t.since, now).replace(/^vor /, '')}`,
      }))}
      done={v.done.map((d) => ({ ...d, when: relativeTime(d.at, now) }))}
      autoCount={v.autoCount}
      days={v.days}
    />
  )
}
