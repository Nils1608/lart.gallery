import type { RoomData } from '@/components/room/types'
import type { Img } from '@/lib/media'

export type CardWork = {
  id: number
  slug: string
  title: string
  year?: number
  img: Img | null
  rest: string
  availability: string
  series?: number | null
}
export type DArtist = {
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
  thresholdTitle?: string
  lead: CardWork | null
  works: CardWork[]
  series: { id: number; title: string; year?: string; intro?: string }[]
  events: number[]
}
export type DEvent = {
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
export type DLocale = {
  artists: DArtist[]
  rooms: Record<string, RoomData>
  events: DEvent[]
  exhibitions: { id: number; title: string; opening: string; end?: string; artist: string }[]
  home: {
    spotlight: string | null
    focus: string[]
    newArtists: string[]
    about?: string
    buildingNote?: string
  }
  pages: Record<string, { title: string; description?: string }>
}
export type DemoData = {
  locales: { de: DLocale; en: DLocale }
  shares: Record<string, { url: string; qrSvg: string; qrPng: string; post: string; story: string }>
}
