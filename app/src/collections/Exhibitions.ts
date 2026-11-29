import type { CollectionConfig } from 'payload'

import { adminOnly, anyone, teamOnly } from '@/access/roles'

/** Ausstellung bei lart.gallery: Zeitfenster mit Eröffnungsdatum, hebt den Raum einer Künstler*in hervor. */
export const Exhibitions: CollectionConfig = {
  slug: 'exhibitions',
  labels: { singular: 'Ausstellung', plural: 'Ausstellungen' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'artist', 'opening', 'end'],
    group: 'Künstler*innen',
  },
  access: { read: anyone, create: teamOnly, update: teamOnly, delete: adminOnly },
  fields: [
    {
      name: 'artist',
      type: 'relationship',
      relationTo: 'artists',
      required: true,
      label: 'Künstler*in',
    },
    { name: 'title', type: 'text', required: true, localized: true, label: 'Titel' },
    { name: 'curatorialText', type: 'textarea', localized: true, label: 'Kuratorischer Text' },
    {
      name: 'opening',
      type: 'date',
      required: true,
      label: 'Eröffnung',
      admin: { date: { pickerAppearance: 'dayAndTime' } },
    },
    { name: 'end', type: 'date', label: 'Ende' },
    {
      name: 'vernissage',
      type: 'text',
      localized: true,
      label: 'Vernissage (digital oder vor Ort, optional)',
    },
  ],
}
