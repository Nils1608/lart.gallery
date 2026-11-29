import Link from 'next/link'

import { currentUser } from '@/lib/data'
import { type Locale, t } from '@/lib/i18n'

import { SignOut } from './SignOut'

export async function Footer({ locale }: { locale: Locale }) {
  const d = t(locale)
  const user = await currentUser()
  return (
    <footer className="site-footer">
      <span className="site-footer__links">
        <Link href={`/${locale}/imprint`}>{d.imprint}</Link>
        <Link href={`/${locale}/privacy`}>{d.privacy}</Link>
        <Link href={`/${locale}/saved`}>{d.saved}</Link>
      </span>
      {user && (
        <span>
          {d.signedInAs} {user.name || user.email} · <SignOut label={d.signOut} />
        </span>
      )}
      <span>© L’ART</span>
    </footer>
  )
}
