import { CalendarPlus } from '@phosphor-icons/react/dist/ssr'

import { type Locale, t } from '@/lib/i18n'
import { icsLink } from '@/lib/ics'
import type { EventIn } from '@/lib/viewData'

export function CalLink({ e, locale }: { e: EventIn; locale: Locale }) {
  const { href, download } = icsLink(e, locale)
  return (
    <a className="cal-link" href={href} {...(download ? { download } : {})}>
      <CalendarPlus className="icon" aria-hidden /> <span>{t(locale).addCal}</span>
    </a>
  )
}
