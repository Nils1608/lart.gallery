import type { CollectionConfig } from 'payload'

import { adminOnly, ownedByArtist, ownedByArtistWrite, teamOrArtist } from '@/access/roles'
import { forceOwnArtist } from '@/lib/hooks'

/** Werkreihen ordnen Werke im Profil, keine eigenen Räume. */
export const Series: CollectionConfig = {
  slug: 'series',
  labels: { singular: 'Werkreihe', plural: 'Werkreihen' },
  admin: { useAsTitle: 'title', group: 'Künstler*innen' },
  versions: { drafts: true, maxPerDoc: 20 },
  access: {
    read: ownedByArtist('artist', { publicWhere: { _status: { equals: 'published' } } }),
    create: teamOrArtist,
    update: ownedByArtistWrite('artist'),
    delete: adminOnly,
  },
  hooks: { beforeChange: [forceOwnArtist('artist')] },
  fields: [
    {
      name: 'artist',
      type: 'relationship',
      relationTo: 'artists',
      required: true,
      label: 'Künstler*in',
      index: true,
    },
    { name: 'title', type: 'text', required: true, label: 'Titel der Werkreihe' },
    { name: 'year', type: 'text', label: 'Jahr oder Zeitraum' },
    { name: 'intro', type: 'textarea', localized: true, label: 'Ein Satz Einführung' },
    {
      name: 'pageText',
      type: 'textarea',
      localized: true,
      label: 'Text für eigene Seite (optional)',
    },
  ],
}
