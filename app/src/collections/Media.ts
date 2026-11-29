import type { CollectionConfig, ImageSize } from 'payload'

import { adminOnly, anyone, ownedByArtistWrite, teamOrArtist } from '@/access/roles'
import { forceOwnArtist } from '@/lib/hooks'

/** Lange Seite, ab der ein Foto als ausreichend gilt (Konzept „Werkfotos": etwa 3000 Pixel). */
export const MIN_LONG_SIDE = 3000

/**
 * Größen in WebP und AVIF. Nur Breite angegeben: Höhe folgt dem Seitenverhältnis,
 * nichts wird beschnitten oder verzerrt; kleinere Originale werden nicht vergrößert.
 * Die Zoom-Variante (3000 px) gibt es als WebP; das Original bleibt unverändert gespeichert.
 */
const widths = [480, 960, 1600]
const imageSizes: ImageSize[] = [
  ...widths.map((w) => ({
    name: `w${w}`,
    width: w,
    formatOptions: { format: 'webp' as const, options: { quality: 82 } },
  })),
  ...widths.map((w) => ({
    name: `w${w}avif`,
    width: w,
    formatOptions: { format: 'avif' as const, options: { quality: 60, effort: 4 } },
  })),
  {
    name: 'zoom',
    width: 3000,
    formatOptions: { format: 'webp' as const, options: { quality: 85 } },
  },
]

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'Bild', plural: 'Bilder' },
  admin: {
    group: 'Medien',
    useAsTitle: 'filename',
    defaultColumns: ['filename', 'artist', 'width', 'height', 'aspectRatio'],
  },
  access: {
    read: anyone,
    create: teamOrArtist,
    update: ownedByArtistWrite('artist'),
    delete: adminOnly,
  },
  upload: {
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/tiff'],
    imageSizes,
    crop: false,
    focalPoint: false,
    adminThumbnail: 'w480',
  },
  hooks: {
    beforeChange: [
      forceOwnArtist('artist'),
      ({ data }) => {
        if (data?.width && data?.height) {
          data.aspectRatio = Math.round((data.width / data.height) * 10000) / 10000
          data.meetsMinimum = Math.max(data.width, data.height) >= MIN_LONG_SIDE
        }
        return data
      },
    ],
  },
  fields: [
    {
      name: 'artist',
      type: 'relationship',
      relationTo: 'artists',
      label: 'Künstler*in',
      index: true,
    },
    { name: 'alt', type: 'textarea', localized: true, label: 'Bildbeschreibung' },
    { name: 'credit', type: 'text', label: 'Foto: (optional)' },
    {
      name: 'aspectRatio',
      type: 'number',
      label: 'Seitenverhältnis (Breite / Höhe)',
      admin: { readOnly: true, description: 'Wird beim Upload gelesen.' },
    },
    {
      name: 'meetsMinimum',
      type: 'checkbox',
      label: `Mindestens ${MIN_LONG_SIDE} px an der langen Seite`,
      admin: {
        readOnly: true,
        description: 'Hinweis für die erste Freigabe, kein Hindernis beim Upload.',
      },
    },
  ],
}
