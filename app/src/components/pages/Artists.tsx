import Link from 'next/link'

import { type Locale, t } from '@/lib/i18n'
import type { ArtistIn } from '@/lib/viewData'

import { Tile } from './Tile'

/** Liste der Künstler*innen: je ein Werk im Fokus, kein Porträt. */
export function ArtistsPage({
  locale,
  artists,
  women,
}: {
  locale: Locale
  artists: ArtistIn[]
  women: boolean
}) {
  const d = t(locale)
  const list = artists.filter((a) => !women || a.listedAsWoman)
  return (
    <main className="wrap">
      <h1 className={`page-title${women ? ' serif' : ''}`}>{women ? d.focus : d.artists}</h1>
      <nav className="filters" aria-label="Filter">
        <Link href={`/${locale}/artists`} {...(!women ? { 'aria-current': 'page' as const } : {})}>
          {d.all}
        </Link>
        <Link
          href={`/${locale}/artists?filter=women`}
          {...(women ? { 'aria-current': 'page' as const } : {})}
        >
          {d.women}
        </Link>
      </nav>
      <div className="artist-grid">
        {list.map((a) => (
          <Link key={a.slug} className="artist-card" href={`/${locale}/artists/${a.slug}`}>
            <Tile work={a.lead} />
            <span className="artist-card__name">
              {a.name}
              {a.isNew && <span className="chip">{d.newArtist}</span>}
            </span>
            <span className="small muted">{a.location}</span>
          </Link>
        ))}
      </div>
    </main>
  )
}
