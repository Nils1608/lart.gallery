import type { CollectionConfig } from 'payload'

import { adminOnly, anyone, ownedByArtistWrite, teamOrArtist } from '@/access/roles'
import { forceOwnArtist } from '@/lib/hooks'

/** Termine für den Kalender: Eröffnungen und Ausstellungen anderswo, nur öffentlich, mit Ort und Link. */
export const Events: CollectionConfig = {
  slug: 'events',
  labels: { singular: 'Termin', plural: 'Termine' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'artist', 'start', 'place'],
    group: 'Künstler*innen',
  },
  access: {
    read: anyone,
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
      label: 'Künstler*in (leer = Termin von lart.gallery)',
    },
    { name: 'title', type: 'text', required: true, localized: true, label: 'Titel' },
    {
      name: 'kind',
      type: 'select',
      required: true,
      label: 'Art',
      options: [
        { value: 'eroeffnung', label: 'Eröffnung' },
        { value: 'ausstellung', label: 'Ausstellung' },
      ],
    },
    { name: 'place', type: 'text', required: true, label: 'Ort' },
    { name: 'link', type: 'text', label: 'Link' },
    { name: 'start', type: 'date', required: true, label: 'Beginn' },
    { name: 'end', type: 'date', label: 'Ende' },
    { name: 'highlight', type: 'checkbox', label: 'Höhepunkt (bis zu drei, mit Ausstellungsfoto)' },
    {
      name: 'photo',
      type: 'upload',
      relationTo: 'media',
      label: 'Ausstellungsfoto',
      admin: { condition: (d) => !!d?.highlight },
    },
  ],
}
