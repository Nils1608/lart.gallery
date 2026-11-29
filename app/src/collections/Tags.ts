import type { CollectionConfig } from 'payload'

import { adminOnly, anyone, teamOnly } from '@/access/roles'

/** Die kleine, feste Liste von Schlagworten. Nur das Team legt sie an, keine freie Eingabe. */
export const Tags: CollectionConfig = {
  slug: 'tags',
  labels: { singular: 'Schlagwort', plural: 'Schlagworte' },
  admin: { useAsTitle: 'name', group: 'Seite' },
  access: { read: anyone, create: teamOnly, update: teamOnly, delete: adminOnly },
  fields: [
    { name: 'name', type: 'text', required: true, localized: true, label: 'Name' },
    { name: 'slug', type: 'text', required: true, unique: true, label: 'Kürzel' },
  ],
}
