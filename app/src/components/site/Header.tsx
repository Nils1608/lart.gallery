import Link from 'next/link'

import { type Locale, t } from '@/lib/i18n'

import { LangSwitch, SavedLink } from './HeaderClient'

export function Header({
  locale,
  current,
}: {
  locale: Locale
  current?: 'artists' | 'exhibitions' | 'about' | 'saved'
}) {
  const d = t(locale)
  const cur = (k: string) => (current === k ? { 'aria-current': 'page' as const } : {})
  return (
    <>
      <p className="demo-bar">{d.placeholderNote}</p>
      <header className="site-header">
        <Link className="wordmark" href={`/${locale}`}>
          L’ART<span className="visually-hidden"> – {locale === 'de' ? 'Startseite' : 'home'}</span>
        </Link>
        <nav className="nav" aria-label={locale === 'de' ? 'Hauptmenü' : 'Main'}>
          <Link href={`/${locale}/artists`} {...cur('artists')}>
            {d.artists}
          </Link>
          <Link href={`/${locale}/exhibitions`} {...cur('exhibitions')}>
            {d.exhibitions}
          </Link>
          <Link href={`/${locale}/about`} {...cur('about')}>
            {d.about}
          </Link>
          <LangSwitch locale={locale} label={d.otherLang} name={d.otherLangName} />
          <SavedLink locale={locale} label={d.saved} current={current === 'saved'} />
        </nav>
      </header>
    </>
  )
}
