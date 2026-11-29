import type { RoomData } from '@/components/room/types'
import type { SiteIn } from '@/lib/viewData'

/** Eine Sprache der Demo: die Seitendaten (wie auf der echten Seite) plus Räume und Textseiten. */
export type DLocale = SiteIn & {
  rooms: Record<string, RoomData>
  pages: Record<string, { title: string; description?: string }>
}
export type DLocaleKey = 'de' | 'en'
export type DemoData = {
  locales: Record<DLocaleKey, DLocale>
  shares: Record<string, { url: string; qrSvg: string; qrPng: string; post: string; story: string }>
}
