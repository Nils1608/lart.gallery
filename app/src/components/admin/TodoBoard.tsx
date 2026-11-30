'use client'

import { useState } from 'react'

import type { DoneItem, TodoItem } from '@/lib/todo'

type Props = {
  todo: (TodoItem & { when: string })[]
  done: (DoneItem & { when: string })[]
  autoCount: number
  days: number
}

const AREA = { anfrage: 'Anfrage', bewerbung: 'Bewerbung' } as const

/** Gegenüberstellung „Heute zu tun | Erledigt“. Breit zwei Spalten, schmal zwei Reiter. */
export function TodoBoard({ todo, done, autoCount, days }: Props) {
  const [tab, setTab] = useState<'todo' | 'done'>('todo')
  const overdue = todo.filter((t) => t.overdue).length

  return (
    <section className="lart-today" aria-label="Heute zu tun und Erledigt" data-tab={tab}>
      <style>{css}</style>

      <div className="lart-today__tabs" role="tablist" aria-label="Ansicht">
        <button
          type="button"
          role="tab"
          id="lart-tab-todo"
          aria-selected={tab === 'todo'}
          aria-controls="lart-panel-todo"
          onClick={() => setTab('todo')}
        >
          Heute zu tun ({todo.length})
        </button>
        <button
          type="button"
          role="tab"
          id="lart-tab-done"
          aria-selected={tab === 'done'}
          aria-controls="lart-panel-done"
          onClick={() => setTab('done')}
        >
          Erledigt ({done.length})
        </button>
      </div>

      <div className="lart-today__cols">
        <div
          className="lart-today__col"
          id="lart-panel-todo"
          role="tabpanel"
          aria-labelledby="lart-tab-todo"
          data-panel="todo"
        >
          <h2>Heute zu tun</h2>
          <p className="lart-today__sub">
            {todo.length === 0
              ? 'Nichts offen.'
              : overdue > 0
                ? `${todo.length} offen, davon ${overdue} überfällig`
                : `${todo.length} offen`}
          </p>
          <ul>
            {todo.map((t) => (
              <li key={t.key} className={t.overdue ? 'is-overdue' : undefined}>
                <a href={t.href}>
                  <span className="lart-today__kind">{AREA[t.area]}</span>
                  <strong>{t.title}</strong>
                  <span>{t.action}</span>
                  <span className="lart-today__when">
                    {t.overdue ? 'Überfällig · ' : ''}
                    {t.when}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div
          className="lart-today__col"
          id="lart-panel-done"
          role="tabpanel"
          aria-labelledby="lart-tab-done"
          data-panel="done"
        >
          <h2>Erledigt</h2>
          <p className="lart-today__sub">Letzte {days} Tage, was das Team entschieden hat</p>
          {autoCount > 0 && (
            <p className="lart-today__auto">
              {autoCount === 1
                ? '1 Anfrage ist von selbst weitergeleitet worden.'
                : `${autoCount} Anfragen sind von selbst weitergeleitet worden.`}
            </p>
          )}
          <ul>
            {done.map((d) => (
              <li key={d.key}>
                <a href={d.href}>
                  <span className="lart-today__kind">{AREA[d.area]}</span>
                  <strong>{d.title}</strong>
                  <span>{d.outcome}</span>
                  <span className="lart-today__when">{d.when}</span>
                </a>
              </li>
            ))}
          </ul>
          {done.length === 0 && <p className="lart-today__sub">Noch nichts erledigt.</p>}
        </div>
      </div>
    </section>
  )
}

// Nutzt nur die Standard-Variablen des Payload-Admins; das Admin behält sein Standarddesign.
const css = `
.lart-today{margin-bottom:calc(var(--base)*1.5)}
.lart-today h2{margin:0 0 4px}
.lart-today ul{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.lart-today a{display:grid;gap:2px;padding:12px 14px;min-height:44px;border:1px solid var(--theme-elevation-150);border-radius:var(--style-radius-m);background:var(--theme-elevation-50);color:var(--theme-text);text-decoration:none}
.lart-today a:hover{border-color:var(--theme-elevation-400)}
.lart-today a:focus-visible{outline:2px solid var(--theme-text);outline-offset:2px}
.lart-today li.is-overdue a{border-left:4px solid var(--theme-error-500)}
.lart-today__kind,.lart-today__when,.lart-today__sub{font-size:.8125rem;color:var(--theme-elevation-600)}
.lart-today__sub{margin:0 0 12px}
.lart-today__auto{margin:0 0 12px;padding:8px 12px;border-radius:var(--style-radius-m);background:var(--theme-elevation-100);font-size:.875rem}
.lart-today__cols{display:grid;grid-template-columns:1fr 1fr;gap:calc(var(--base)*1.5);align-items:start}
.lart-today__tabs{display:none;gap:8px;margin-bottom:12px}
.lart-today__tabs button{min-height:44px;padding:0 16px;border:1px solid var(--theme-elevation-200);border-radius:var(--style-radius-m);background:transparent;color:var(--theme-text);cursor:pointer;font:inherit}
.lart-today__tabs button[aria-selected=true]{background:var(--theme-elevation-800);color:var(--theme-elevation-0);border-color:var(--theme-elevation-800)}
@media (max-width:900px){
.lart-today__tabs{display:flex}
.lart-today__cols{grid-template-columns:1fr}
.lart-today[data-tab=todo] [data-panel=done],.lart-today[data-tab=done] [data-panel=todo]{display:none}
.lart-today__col>h2{display:none}
}
`
