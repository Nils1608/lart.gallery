import type { Img } from '@/lib/media'

export type RoomWork = {
  id: number
  slug: string
  title: string
  year?: number | null
  rest: string
  material?: string | null
  dimensions?: string | null
  duration?: string | null
  edition?: string | null
  availability: 'verfuegbar' | 'verkauft' | 'unverkaeuflich'
  priceOnRequest: boolean
  /** Nur gesetzt, wenn die Besucher*in den Preis sehen darf */
  price: number | null
  text?: string | null
  curatorNotes?: string | null
  installation: boolean
}

export type Wall =
  | { kind: 'image'; work: number; img: Img; detail?: boolean }
  | { kind: 'group'; work: number; imgs: Img[] }
  | { kind: 'text'; work?: number; text: string; cite?: string | null }
  | {
      kind: 'media'
      work: number
      title?: string
      media: 'video' | 'audio'
      /** Bunny-Stream-Einbettung (nur Video); enthält keinen Schlüssel */
      embedUrl?: string | null
      src?: string | null
      poster?: Img | null
      durationSeconds?: number | null
    }

export type RoomData = {
  locale: 'de' | 'en'
  artist: { name: string; slug: string }
  title: string
  sentence?: string | null
  hasSound: boolean
  walls: Wall[]
  works: Record<number, RoomWork>
  minWallScale: number
  /** Nur Demo-Vergleich: verschiebbar erst ab diesem Format (0 = aus) */
  extremeRatio?: number
  /** needsProfile: Interessent*in ohne Name oder Rolle (Pflichtprofil folgt bei der ersten Anfrage) */
  signedIn: { name: string; role?: string | null; needsProfile?: boolean } | null
  startIndex: number
  showThreshold: boolean
}
