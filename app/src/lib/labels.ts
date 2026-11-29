import type { Work } from '@/payload-types'

import type { Dict } from './i18n'

export const availabilityText = (w: Pick<Work, 'availability'>, d: Dict) =>
  w.availability === 'verkauft'
    ? d.sold
    : w.availability === 'unverkaeuflich'
      ? d.notForSale
      : d.available

/** Werkschild: Titel, Jahr · Material · Maße (bei Video und Ton die Laufzeit) · Edition */
export function labelParts(w: Work) {
  return {
    title: w.title,
    rest: [w.year, w.material, w.duration || w.dimensions, w.edition].filter(Boolean).join(' · '),
  }
}
