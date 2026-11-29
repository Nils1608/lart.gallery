/**
 * Schlanke Daten für die Seiten (Start, Künstler*innen, Profil, Ausstellungen, Merkliste).
 *
 * Die Seiten-Bausteine (components/pages) bekommen nur diese Daten und holen nichts selbst.
 * Dieselben Bausteine rendern die echte Seite (Daten aus Payload über lib/adapt.ts)
 * und die Demo-Datei (Daten aus dem Export). So gibt es nur eine Fassung der Seiten.
 */
import type { Work } from '@/payload-types'

import type { Img } from './media'

export type WorkIn = {
  id: number
  slug: string
  title: string
  year?: number
  img: Img | null
  /** Jahr · Material · Maße · Edition (ohne Titel) */
  rest: string
  availability: Work['availability']
  series?: number | null
}

/** Kurzangaben zum Raum (für Badges auf der Startseite), aus den Raumdaten abgeleitet, nicht gepflegt. */
export type RoomInfo = {
  walls: number
  video: boolean
  sound: boolean
  group: boolean
  installation: boolean
}

export type ArtistIn = {
  slug: string
  name: string
  location?: string
  isNew: boolean
  listedAsWoman: boolean
  quote?: string
  shortText?: string
  longText?: string
  bio?: string
  awards?: string
  cvUrl?: string
  thresholdTitle?: string
  /** Nur gesetzt, wo die Raumdaten geladen sind (Startseite). */
  room?: RoomInfo
  /** Erstes Werk im Raum: steht in Listen und auf dem Profil vorn. */
  lead: WorkIn | null
  works: WorkIn[]
  series: { id: number; title: string; year?: string; intro?: string }[]
}

export type EventIn = {
  id: number
  title: string
  kind: string
  place: string
  link?: string
  start: string
  end?: string
  artist?: string | null
  artistName?: string | null
}

export type ExhibitionIn = {
  id: number
  title: string
  opening: string
  end?: string
  artist: string
}

export type HomeIn = {
  spotlight: string | null
  focus: string[]
  newArtists: string[]
  about?: string
  buildingNote?: string
}

/** Alles, was die Seiten einer Sprache brauchen. Auf dem Server nur der benötigte Teil. */
export type SiteIn = {
  artists: ArtistIn[]
  events: EventIn[]
  exhibitions: ExhibitionIn[]
  home: HomeIn
}

export const artistBy = (site: Pick<SiteIn, 'artists'>, slug?: string | null) =>
  site.artists.find((a) => a.slug === slug)
