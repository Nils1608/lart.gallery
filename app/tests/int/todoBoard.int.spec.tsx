import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { TodoBoard } from '@/components/admin/TodoBoard'

const base = { since: '', href: '/admin/collections/inquiries/1', area: 'anfrage' as const }

describe('TodoBoard', () => {
  it('stellt Zu tun und Erledigt gegenüber, Überfälliges ist benannt, Automatik eine Zeile', () => {
    const html = renderToStaticMarkup(
      <TodoBoard
        todo={[
          {
            ...base,
            key: 'a',
            id: '1',
            title: 'Anfrage Rot',
            action: 'nachfassen',
            overdue: true,
            when: 'seit 3 Tagen',
          },
          {
            ...base,
            key: 'b',
            id: '2',
            title: 'Anfrage Blau',
            action: 'prüfen',
            overdue: false,
            when: 'seit 2 Stunden',
          },
        ]}
        done={[
          {
            key: 'c',
            area: 'bewerbung',
            title: 'Neu',
            outcome: 'abgelehnt',
            at: '',
            href: '/x',
            when: 'gestern',
          },
        ]}
        autoCount={4}
        days={7}
      />,
    )
    expect(html).toContain('Heute zu tun (2)')
    expect(html).toContain('Erledigt (1)')
    expect(html).toContain('2 offen, davon 1 überfällig')
    // Überfälligkeit steht im Text, nicht nur in der Farbe (WCAG 1.4.1)
    expect(html).toContain('Überfällig · seit 3 Tagen')
    expect(html).toContain('4 Anfragen sind von selbst weitergeleitet worden.')
    expect(html).not.toContain('Wer')
    expect(html).toContain('role="tablist"')
  })

  it('leere Listen sagen es in Worten', () => {
    const html = renderToStaticMarkup(<TodoBoard todo={[]} done={[]} autoCount={0} days={7} />)
    expect(html).toContain('Nichts offen.')
    expect(html).toContain('Noch nichts erledigt.')
  })
})
